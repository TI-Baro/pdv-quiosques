import type { FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from '../db/prisma';

declare module 'fastify' {
  interface FastifyRequest {
    supervisor?: { id: string; nome: string };
  }
}

const COOKIE = 'painel_sessao';

export function definirSessaoPainel(reply: FastifyReply, supervisorId: string) {
  reply.setCookie(COOKIE, supervisorId, {
    signed: true,
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
  });
}

export function limparSessaoPainel(reply: FastifyReply) {
  reply.clearCookie(COOKIE, { path: '/' });
}

/** preHandler: exige sessão de supervisor (cookie assinado). */
export async function requerSupervisor(req: FastifyRequest, reply: FastifyReply) {
  const raw = req.cookies[COOKIE];
  if (!raw) return reply.code(401).send({ erro: 'nao_autenticado' });

  const unsigned = req.unsignCookie(raw);
  if (!unsigned.valid || !unsigned.value) return reply.code(401).send({ erro: 'sessao_invalida' });

  const sup = await prisma.supervisor.findUnique({ where: { id: unsigned.value } });
  if (!sup || !sup.ativo) return reply.code(401).send({ erro: 'supervisor_inativo' });

  req.supervisor = { id: sup.id, nome: sup.nome };
}
