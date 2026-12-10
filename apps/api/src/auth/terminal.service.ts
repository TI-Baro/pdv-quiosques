import { prisma } from '../db/prisma';
import { gerarToken, hashToken } from './hash';

/** Cria o terminal e devolve o token em claro UMA vez (só o hash é guardado). */
export async function criarTerminal(nome: string, local: string) {
  const token = gerarToken();
  const terminal = await prisma.terminal.create({
    data: { nome, local, tokenHash: hashToken(token) },
  });
  return { terminal, token };
}

/** Gera um novo token para o terminal (revoga o anterior). */
export async function regerarToken(id: string) {
  const token = gerarToken();
  const terminal = await prisma.terminal.update({
    where: { id },
    data: { tokenHash: hashToken(token), ativo: true, revogadoEm: null },
  });
  return { terminal, token };
}

export function revogarTerminal(id: string) {
  return prisma.terminal.update({
    where: { id },
    data: { ativo: false, revogadoEm: new Date() },
  });
}

export function listarTerminais() {
  return prisma.terminal.findMany({
    orderBy: { criadoEm: 'asc' },
    select: { id: true, nome: true, local: true, ativo: true, criadoEm: true, revogadoEm: true },
  });
}

/** Autentica um token de terminal. Retorna o terminal ativo ou null. */
export async function autenticarTerminal(token: string) {
  const terminal = await prisma.terminal.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!terminal || !terminal.ativo || terminal.revogadoEm) return null;
  return terminal;
}
