import { prisma } from '../../db/prisma';

export function abrirChamado(terminalId: string, motivo?: string) {
  return prisma.chamadoAtendente.create({ data: { terminalId, motivo: motivo ?? null } });
}

export function listarChamadosAbertos() {
  return prisma.chamadoAtendente.findMany({
    where: { status: 'aberto' },
    orderBy: { criadoEm: 'asc' },
  });
}

export function atenderChamado(id: string, supervisorId: string) {
  return prisma.chamadoAtendente.update({
    where: { id },
    data: { status: 'atendido', atendidoEm: new Date(), atendidoPor: supervisorId },
  });
}
