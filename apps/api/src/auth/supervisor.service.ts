import { prisma } from '../db/prisma';
import { hashPin, verificarPinHash } from './hash';

export function criarSupervisor(nome: string, authentikSub?: string) {
  return prisma.supervisor.create({ data: { nome, authentikSub: authentikSub ?? null } });
}

export async function definirPinSupervisor(id: string, pin: string) {
  return prisma.supervisor.update({ where: { id }, data: { pinHash: await hashPin(pin) } });
}

/**
 * Verifica o PIN contra os supervisores ativos. Retorna o supervisor ou null.
 * ponytail: O(n) scrypt sobre supervisores ativos (poucos). Se um dia houver
 * muitos, indexar por um prefixo/código de supervisor digitado junto do PIN.
 */
export async function verificarPinSupervisor(pin: string) {
  const supervisores = await prisma.supervisor.findMany({
    where: { ativo: true, pinHash: { not: null } },
  });
  for (const s of supervisores) {
    if (s.pinHash && (await verificarPinHash(pin, s.pinHash))) return s;
  }
  return null;
}
