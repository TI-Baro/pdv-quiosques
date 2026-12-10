import { identificadorClienteSchema } from '@pdv/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { iniciarIdentificacao, verificarIdentidade } from './identidade.service';

const iniciarBody = z.object({ identificador: identificadorClienteSchema });
const verificarBody = z.object({
  identificador: identificadorClienteSchema,
  resposta: z.record(z.string(), z.string()),
});

// Rate limit nas rotas de identificação (requisito). O terminalId vem do header
// enquanto a auth de terminal (Etapa 6) não liga isso ao token do dispositivo.
const rateLimit = { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } };

// Prefixo: /api/identidade
export async function identidadeRoutes(app: FastifyInstance) {
  app.post('/iniciar', rateLimit, async (req) => {
    const { identificador } = iniciarBody.parse(req.body);
    return iniciarIdentificacao(identificador);
  });

  app.post('/verificar', rateLimit, async (req) => {
    const { identificador, resposta } = verificarBody.parse(req.body);
    const terminalId = (req.headers['x-terminal-id'] as string | undefined) ?? 'desconhecido';
    return verificarIdentidade(identificador, resposta, terminalId);
  });
}
