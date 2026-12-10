import { Prisma } from '@prisma/client';
import { prisma } from '../../db/prisma';

export interface EventoAuditoria {
  tipo: string;
  terminalId?: string;
  vendaId?: string;
  clienteRef?: string;
  supervisorId?: string;
  payload?: Prisma.InputJsonValue;
}

/** Registra um evento no log de auditoria (append-only). */
export function registrarAuditoria(evento: EventoAuditoria) {
  return prisma.auditoria.create({
    data: {
      tipo: evento.tipo,
      terminalId: evento.terminalId ?? null,
      vendaId: evento.vendaId ?? null,
      clienteRef: evento.clienteRef ?? null,
      supervisorId: evento.supervisorId ?? null,
      payload: evento.payload,
    },
  });
}

// tipo (código) → texto legível em pt-BR. Fallback: o próprio código (nunca some).
const ROTULOS: Record<string, string> = {
  venda_registrada: 'Venda registrada',
  liberacao_supervisor: 'Liberação de supervisor',
  chamado_atendente: 'Atendente chamado',
  painel_login: 'Login no painel',
  painel_logout: 'Logout do painel',
  venda_reenviada: 'Venda reenviada',
  venda_cancelada: 'Venda cancelada',
  chamado_atendido: 'Chamado atendido',
  terminal_criado: 'Terminal criado',
  terminal_revogado: 'Terminal revogado',
  terminal_token_regerado: 'Token do terminal regerado',
  supervisor_criado: 'Supervisor criado',
  supervisor_pin_definido: 'PIN de supervisor definido',
  limites_alterados: 'Limites alterados',
  catalogo_sincronizado: 'Catálogo sincronizado',
  produto_flags_editadas: 'Flags de produto editadas',
};

export async function listarAuditoria(limite = 200) {
  const eventos = await prisma.auditoria.findMany({ orderBy: { criadoEm: 'desc' }, take: limite });
  // ponytail: terminal é String? sem FK; resolve o nome por mapa (terminais são poucos).
  const terminais = await prisma.terminal.findMany({ select: { id: true, nome: true } });
  const nomePorId = new Map(terminais.map((t) => [t.id, t.nome]));
  return eventos.map((e) => ({
    ...e,
    rotulo: ROTULOS[e.tipo] ?? e.tipo,
    terminalNome: e.terminalId ? (nomePorId.get(e.terminalId) ?? null) : null,
  }));
}
