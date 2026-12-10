import type { FastifyInstance } from 'fastify';
import { env } from '../config/env';
import { prisma } from '../db/prisma';
import { definirSessaoPainel, limparSessaoPainel, requerSupervisor } from './painel';

// Prefixo: /api/painel
export async function painelAuthRoutes(app: FastifyInstance) {
  app.post('/login', async (_req, reply) => {
    if (!env.AUTH_FAKE_LOGIN) {
      // Produção: OIDC/PKCE com Authentik. Pendência: issuer/client_id/grupo.
      return reply.code(501).send({ erro: 'oidc_nao_configurado' });
    }
    // Dev: login fake — garante um supervisor de desenvolvimento.
    const sup = await prisma.supervisor.upsert({
      where: { authentikSub: 'dev' },
      update: {},
      create: { nome: 'Supervisor Dev', authentikSub: 'dev' },
    });
    definirSessaoPainel(reply, sup.id);
    return { id: sup.id, nome: sup.nome };
  });

  app.post('/logout', async (_req, reply) => {
    limparSessaoPainel(reply);
    return { ok: true };
  });

  app.get('/eu', { preHandler: requerSupervisor }, async (req) => req.supervisor);
}
