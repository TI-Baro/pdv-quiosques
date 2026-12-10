import { createHash } from 'node:crypto';
import { mascararCpf, type IdentificadorCliente } from '@pdv/shared';
import { getTi9Adapter } from '../../adapters/ti9';
import { env } from '../../config/env';
import { prisma } from '../../db/prisma';
import { avaliarBloqueio } from './bloqueio';
import { criarSessao } from './sessao';
import { getVerifier } from './verifier';

function primeiroNome(nomeCompleto: string): string {
  return nomeCompleto.trim().split(/\s+/)[0] ?? '';
}

function hashCpf(cpf: string): string {
  return createHash('sha256').update(cpf).digest('hex');
}

async function falhasRecentes(cpfHash: string): Promise<number> {
  const desde = new Date(Date.now() - env.VERIF_JANELA_MIN * 60_000);
  return prisma.tentativaVerificacao.count({
    where: { cpfHash, sucesso: false, criadoEm: { gte: desde } },
  });
}

export type IniciarResultado =
  | { status: 'ok'; primeiroNome: string; cpfMascarado: string; metodo: string; camposEsperados: string[] }
  | { status: 'nao_encontrado' }
  | { status: 'sem_comanda'; primeiroNome: string };

/** Passo 1: localiza o cliente e confere comanda aberta (sem revelar dados de terceiros). */
export async function iniciarIdentificacao(
  identificador: IdentificadorCliente,
): Promise<IniciarResultado> {
  const cliente = await getTi9Adapter().buscarCliente(identificador);
  if (!cliente) return { status: 'nao_encontrado' };

  const comanda = await getTi9Adapter().consultarComanda(cliente.idTi9);
  if (!comanda || !comanda.aberta) {
    return { status: 'sem_comanda', primeiroNome: primeiroNome(cliente.nomeCompleto) };
  }

  const verifier = getVerifier();
  return {
    status: 'ok',
    primeiroNome: primeiroNome(cliente.nomeCompleto),
    cpfMascarado: mascararCpf(cliente.cpf),
    metodo: verifier.metodo,
    camposEsperados: verifier.camposEsperados,
  };
}

export type VerificarResultado =
  | { status: 'verificado'; token: string; primeiroNome: string; cpfMascarado: string }
  | { status: 'falha'; tentativasRestantes: number }
  | { status: 'bloqueado' }
  | { status: 'nao_encontrado' }
  | { status: 'sem_comanda' };

/** Passo 2: verifica a identidade, com bloqueio por tentativas e sessão server-side. */
export async function verificarIdentidade(
  identificador: IdentificadorCliente,
  resposta: Record<string, string>,
  terminalId: string,
): Promise<VerificarResultado> {
  const cliente = await getTi9Adapter().buscarCliente(identificador);
  if (!cliente) return { status: 'nao_encontrado' };

  const cpfHash = hashCpf(cliente.cpf);

  // Já bloqueado antes mesmo de tentar?
  if (avaliarBloqueio(await falhasRecentes(cpfHash), env.VERIF_MAX_TENTATIVAS)) {
    return { status: 'bloqueado' };
  }

  const ok = getVerifier().verificar(cliente, resposta);
  await prisma.tentativaVerificacao.create({ data: { cpfHash, terminalId, sucesso: ok } });

  if (!ok) {
    const falhas = await falhasRecentes(cpfHash);
    if (avaliarBloqueio(falhas, env.VERIF_MAX_TENTATIVAS)) return { status: 'bloqueado' };
    return { status: 'falha', tentativasRestantes: env.VERIF_MAX_TENTATIVAS - falhas };
  }

  const comanda = await getTi9Adapter().consultarComanda(cliente.idTi9);
  if (!comanda || !comanda.aberta) return { status: 'sem_comanda' };

  const token = criarSessao(
    {
      clienteRef: cliente.idTi9,
      comandaId: comanda.idTi9,
      dataNascimento: cliente.dataNascimento,
      primeiroNome: primeiroNome(cliente.nomeCompleto),
      cpfMascarado: mascararCpf(cliente.cpf),
    },
    env.SESSAO_VERIF_TTL_MIN * 60_000,
  );

  return {
    status: 'verificado',
    token,
    primeiroNome: primeiroNome(cliente.nomeCompleto),
    cpfMascarado: mascararCpf(cliente.cpf),
  };
}
