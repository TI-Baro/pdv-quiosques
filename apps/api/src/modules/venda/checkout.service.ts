import { apenasDigitos, cpfValido, mascararCpf } from '@pdv/shared';
import { verificarPinSupervisor } from '../../auth/supervisor.service';
import { prisma } from '../../db/prisma';
import { registrarAuditoria } from '../auditoria/auditoria.service';
import { encerrarSessao, lerSessao } from '../identidade/sessao';
import { gerarHashComprovante } from './comprovante';
import { registrarVenda, type DadosClienteVenda, type RegistrarVendaResultado } from './venda.service';

const TODAS_LIBERACOES = ['item_exige_liberacao', 'limite_valor', 'limite_quantidade'];
const MIN_ASSINATURA_BYTES = 500; // assinatura vazia/com poucos traços gera imagem minúscula

export interface FecharVendaInput {
  terminalId: string;
  // Opcional: identificação será redesenhada depois. Sem sessão, fecha sem cliente.
  sessaoToken?: string;
  // "CPF na nota": opcional, apenas registro (sem verificação).
  cpf?: string;
  idempotencyKey: string;
  linhas: { produtoId: string; quantidade: number }[];
  assinaturaBase64: string;
  pinSupervisor?: string;
}

export type FecharVendaResultado =
  | { status: 'ok'; vendaId: string; totalCentavos: number; primeiroNome: string; hash: string }
  | { status: 'existente'; vendaId: string; totalCentavos: number }
  | { status: 'sessao_invalida' }
  | { status: 'assinatura_invalida' }
  | { status: 'pin_invalido' }
  | { status: 'bloqueada'; bloqueios: Extract<RegistrarVendaResultado, { status: 'bloqueada' }>['bloqueios'] }
  | { status: 'liberacao_necessaria'; pendentes: Extract<RegistrarVendaResultado, { status: 'liberacao_necessaria' }>['pendentes'] };

function decodificarAssinatura(b64: string): Buffer | null {
  try {
    return Buffer.from(b64.replace(/^data:image\/\w+;base64,/, ''), 'base64');
  } catch {
    return null;
  }
}

/**
 * Fecha a venda: valida a sessão verificada, a assinatura e (se houver) o PIN do
 * supervisor; recalcula e grava a venda (fila cuida do envio); guarda a imagem
 * da assinatura + hash SHA-256 que a vincula; audita. Idempotente pela chave.
 */
export async function fecharVenda(input: FecharVendaInput): Promise<FecharVendaResultado> {
  // Idempotência primeiro: um retry de rede do totem (sessão já encerrada) deve
  // devolver a venda existente, não "sessão inválida".
  const jaExiste = await prisma.venda.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    select: { id: true, totalCentavos: true },
  });
  if (jaExiste) {
    return { status: 'existente', vendaId: jaExiste.id, totalCentavos: jaExiste.totalCentavos };
  }

  // Com token, a sessão precisa ser válida; sem token, segue sem identificação.
  const sessao = input.sessaoToken ? lerSessao(input.sessaoToken) : undefined;
  if (input.sessaoToken && !sessao) return { status: 'sessao_invalida' };

  const cliente: DadosClienteVenda | undefined = sessao
    ? {
        clienteRef: sessao.clienteRef,
        nomePrimeiro: sessao.primeiroNome,
        cpfMascarado: sessao.cpfMascarado,
        comandaId: sessao.comandaId,
        dataNascimento: sessao.dataNascimento,
      }
    : undefined;

  // CPF na nota (opcional, só quando sem sessão): registra mascarado se válido.
  const cpfDigitos = input.cpf ? apenasDigitos(input.cpf) : '';
  const cpfMascarado = !sessao && cpfDigitos && cpfValido(cpfDigitos) ? mascararCpf(cpfDigitos) : undefined;

  const imagem = decodificarAssinatura(input.assinaturaBase64);
  if (!imagem || imagem.length < MIN_ASSINATURA_BYTES) return { status: 'assinatura_invalida' };

  let autorizacoes: string[] = [];
  let supervisorId: string | undefined;
  if (input.pinSupervisor) {
    const sup = await verificarPinSupervisor(input.pinSupervisor);
    if (!sup) return { status: 'pin_invalido' };
    autorizacoes = TODAS_LIBERACOES;
    supervisorId = sup.id;
  }

  const r = await registrarVenda({
    terminalId: input.terminalId,
    idempotencyKey: input.idempotencyKey,
    cliente,
    cpfMascarado,
    linhas: input.linhas,
    autorizacoes,
  });

  if (r.status === 'bloqueada') return { status: 'bloqueada', bloqueios: r.bloqueios };
  if (r.status === 'liberacao_necessaria') return { status: 'liberacao_necessaria', pendentes: r.pendentes };
  if (r.status === 'existente') {
    return { status: 'existente', vendaId: r.venda.id, totalCentavos: r.venda.totalCentavos };
  }

  const { venda } = r;
  const hash = gerarHashComprovante({
    vendaId: venda.id,
    terminalId: venda.terminalId,
    clienteRef: venda.clienteRef,
    comandaId: venda.comandaId,
    totalCentavos: venda.totalCentavos,
    criadoEmISO: venda.criadoEm.toISOString(),
    itens: venda.itens.map((i) => ({
      produtoTi9Id: i.produtoTi9Id,
      quantidade: i.quantidade,
      precoCentavos: i.precoCentavosSnapshot,
    })),
  });

  await prisma.$transaction([
    prisma.assinatura.create({ data: { vendaId: venda.id, imagem: new Uint8Array(imagem) } }),
    prisma.venda.update({ where: { id: venda.id }, data: { hashComprovante: hash } }),
  ]);

  if (supervisorId) {
    await registrarAuditoria({
      tipo: 'liberacao_supervisor',
      terminalId: input.terminalId,
      vendaId: venda.id,
      supervisorId,
      payload: { autorizacoes },
    });
  }
  await registrarAuditoria({
    tipo: 'venda_registrada',
    terminalId: input.terminalId,
    vendaId: venda.id,
    clienteRef: venda.clienteRef,
    payload: { totalCentavos: venda.totalCentavos },
  });

  if (input.sessaoToken) encerrarSessao(input.sessaoToken);
  return {
    status: 'ok',
    vendaId: venda.id,
    totalCentavos: venda.totalCentavos,
    primeiroNome: sessao?.primeiroNome ?? '',
    hash,
  };
}
