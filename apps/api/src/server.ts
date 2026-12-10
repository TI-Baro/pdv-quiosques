import { pathToFileURL } from 'node:url';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import { env } from './config/env';
import { painelAdminRoutes } from './auth/painel.admin.routes';
import { painelAuthRoutes } from './auth/painel.routes';
import { catalogoRoutes } from './modules/catalogo/catalogo.routes';
import { iniciarAgendadorCatalogo } from './modules/catalogo/agendador';
import { iniciarWorkerFila } from './modules/fila/agendador';
import { iniciarRetencaoAssinaturas } from './modules/assinatura/retencao';
import { registrarHookAuditoria } from './modules/auditoria/auditoria.hook';
import { chamadoRoutes } from './modules/chamado/chamado.routes';
import { identidadeRoutes } from './modules/identidade/identidade.routes';
import { vendaRoutes } from './modules/venda/venda.routes';

export function buildServer(): FastifyInstance {
  const app = Fastify({
    logger: env.NODE_ENV !== 'test',
  });

  // Erros de validação Zod viram 400 com os problemas detalhados.
  app.setErrorHandler((error: FastifyError, _req, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({ erro: 'validacao', detalhes: error.issues });
    }
    app.log.error(error);
    return reply.code(error.statusCode ?? 500).send({ erro: 'interno' });
  });

  app.register(cookie, { secret: env.SESSION_SECRET });
  // Rate limit disponível por rota (global:false → só onde for configurado).
  app.register(rateLimit, { global: false });

  // Audita toda ação mutante concluída (após as rotas definirem terminal/supervisor).
  registrarHookAuditoria(app);

  app.get('/health', async () => ({ status: 'ok', adapter: env.TI9_ADAPTER }));
  app.register(catalogoRoutes, { prefix: '/api/catalogo' });
  app.register(identidadeRoutes, { prefix: '/api/identidade' });
  app.register(vendaRoutes, { prefix: '/api/vendas' });
  app.register(chamadoRoutes, { prefix: '/api/chamados' });
  app.register(painelAuthRoutes, { prefix: '/api/painel' });
  app.register(painelAdminRoutes, { prefix: '/api/painel' });

  return app;
}

// Só sobe o listener + agendador quando executado direto (não nos testes).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const app = buildServer();
  app
    .listen({ port: env.PORT, host: env.HOST })
    .then((addr) => {
      app.log.info(`PDV API ouvindo em ${addr}`);
      iniciarAgendadorCatalogo(app.log);
      iniciarWorkerFila(app.log);
      iniciarRetencaoAssinaturas(app.log);
    })
    .catch((err) => {
      app.log.error(err);
      process.exit(1);
    });
}
