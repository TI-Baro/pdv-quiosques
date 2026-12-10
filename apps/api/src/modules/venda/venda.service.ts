import { calcularIdade } from '@pdv/shared';
import { Prisma } from '@prisma/client';
import { prisma } from '../../db/prisma';
import { limitesAtuais } from '../config/config.service';
import { calcularVenda, type Bloqueio, type LiberacaoPendente } from './calculo';

export interface DadosClienteVenda {
  clienteRef: string;
  nomePrimeiro: string;
  cpfMascarado: string;
  comandaId: string;
  dataNascimento: string; // ISO — usado só para a regra de idade; não é persistido
}

export interface RegistrarVendaInput {
  terminalId: string;
  idempotencyKey: string;
  // Identificação é opcional (será redesenhada depois). Sem cliente, a venda fica
  // `aguardando_identificacao` e não é enviada ao Ti9.
  cliente?: DadosClienteVenda;
  // "CPF na nota": opcional, só registro, sem verificação nem comanda.
  cpfMascarado?: string;
  linhas: { produtoId: string; quantidade: number }[];
  // Tipos de liberação já autorizados por um supervisor (PIN validado na Etapa 6).
  autorizacoes?: string[];
}

type VendaComItens = Prisma.VendaGetPayload<{ include: { itens: true } }>;

export type RegistrarVendaResultado =
  | { status: 'registrada'; venda: VendaComItens }
  | { status: 'existente'; venda: VendaComItens }
  | { status: 'bloqueada'; bloqueios: Bloqueio[] }
  | { status: 'liberacao_necessaria'; pendentes: LiberacaoPendente[] };

/**
 * Grava a venda localmente (status `pendente`) após recalcular tudo a partir do
 * catálogo. Idempotente pela `idempotencyKey`: mesma chave devolve a venda já
 * registrada, mesmo sob concorrência (constraint única + tratamento de P2002).
 */
export async function registrarVenda(
  input: RegistrarVendaInput,
): Promise<RegistrarVendaResultado> {
  const existente = await prisma.venda.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    include: { itens: true },
  });
  if (existente) return { status: 'existente', venda: existente };

  const produtos = await prisma.produto.findMany({
    where: { id: { in: input.linhas.map((l) => l.produtoId) }, ativo: true },
    select: { id: true, ti9Id: true, nome: true, precoCentavos: true, restritoIdade: true, exigeLiberacao: true },
  });
  const catalogo = new Map(produtos.map((p) => [p.id, p]));
  const ti9IdPorProduto = new Map(produtos.map((p) => [p.id, p.ti9Id]));
  // Sem identificação não há como provar maioridade: trata como menor, o que
  // bloqueia itens restritos (segurança). Deixa de bloquear quando a identidade
  // for redesenhada.
  const idade = input.cliente ? calcularIdade(input.cliente.dataNascimento) : 0;

  const r = calcularVenda(input.linhas, catalogo, idade, await limitesAtuais());

  if (r.bloqueios.length) return { status: 'bloqueada', bloqueios: r.bloqueios };

  const autorizadas = new Set(input.autorizacoes ?? []);
  const pendentes = r.liberacoesPendentes.filter((p) => !autorizadas.has(p.tipo));
  if (pendentes.length) return { status: 'liberacao_necessaria', pendentes };

  try {
    const venda = await prisma.venda.create({
      data: {
        terminalId: input.terminalId,
        clienteRef: input.cliente?.clienteRef ?? '',
        clienteNomePrimeiro: input.cliente?.nomePrimeiro ?? '',
        clienteCpfMascarado: input.cliente?.cpfMascarado ?? input.cpfMascarado ?? '',
        comandaId: input.cliente?.comandaId ?? '',
        totalCentavos: r.totalCentavos,
        idempotencyKey: input.idempotencyKey,
        // Sem comanda não há para onde enviar: fica fora da fila do Ti9.
        statusEnvio: input.cliente ? 'pendente' : 'aguardando_identificacao',
        itens: {
          create: r.linhas.map((l) => ({
            produtoId: l.produtoId,
            produtoTi9Id: ti9IdPorProduto.get(l.produtoId)!,
            nomeSnapshot: l.nome,
            precoCentavosSnapshot: l.precoCentavos,
            quantidade: l.quantidade,
            restritoIdadeSnapshot: l.restritoIdade,
          })),
        },
      },
      include: { itens: true },
    });
    return { status: 'registrada', venda };
  } catch (erro) {
    // Corrida: outra requisição com a mesma chave criou a venda primeiro.
    if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
      const venda = await prisma.venda.findUniqueOrThrow({
        where: { idempotencyKey: input.idempotencyKey },
        include: { itens: true },
      });
      return { status: 'existente', venda };
    }
    throw erro;
  }
}

export function buscarVenda(id: string) {
  return prisma.venda.findUnique({ where: { id }, include: { itens: true } });
}

/** Lista para o painel. Default: vendas do dia. Já traz só dados mascarados. */
export function listarVendas(filtro: { data?: string; status?: string; terminalId?: string }) {
  const where: Prisma.VendaWhereInput = {};
  if (filtro.status) where.statusEnvio = filtro.status;
  if (filtro.terminalId) where.terminalId = filtro.terminalId;

  const dia = filtro.data ? new Date(filtro.data) : new Date();
  const inicio = new Date(dia);
  inicio.setHours(0, 0, 0, 0);
  const fim = new Date(inicio);
  fim.setDate(fim.getDate() + 1);
  where.criadoEm = { gte: inicio, lt: fim };

  return prisma.venda.findMany({ where, include: { itens: true }, orderBy: { criadoEm: 'desc' } });
}
