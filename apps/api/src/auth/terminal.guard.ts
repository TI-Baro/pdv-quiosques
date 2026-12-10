import type { FastifyReply, FastifyRequest } from 'fastify';
import { autenticarTerminal } from './terminal.service';

declare module 'fastify' {
  interface FastifyRequest {
    terminal?: { id: string; nome: string };
  }
}

/** preHandler: exige token de terminal válido (Authorization: Bearer ou x-terminal-token). */
export async function requerTerminal(req: FastifyRequest, reply: FastifyReply) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ')
    ? header.slice(7)
    : (req.headers['x-terminal-token'] as string | undefined);

  if (!token) return reply.code(401).send({ erro: 'terminal_nao_autenticado' });

  const terminal = await autenticarTerminal(token);
  if (!terminal) return reply.code(401).send({ erro: 'terminal_invalido' });

  req.terminal = { id: terminal.id, nome: terminal.nome };
}
