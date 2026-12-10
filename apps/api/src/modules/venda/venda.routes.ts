import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requerTerminal } from '../../auth/terminal.guard';
import { fecharVenda } from './checkout.service';

const fecharBody = z.object({
  sessaoToken: z.string().min(1).optional(),
  cpf: z.string().optional(),
  idempotencyKey: z.string().min(8),
  linhas: z
    .array(z.object({ produtoId: z.string().min(1), quantidade: z.number().int().positive() }))
    .min(1),
  assinaturaBase64: z.string().min(1),
  pinSupervisor: z.string().optional(),
});

// Prefixo: /api/vendas. Fechamento do totem — exige token de terminal.
export async function vendaRoutes(app: FastifyInstance) {
  app.post('/', { preHandler: requerTerminal }, async (req, reply) => {
    const body = fecharBody.parse(req.body);
    const r = await fecharVenda({ terminalId: req.terminal!.id, ...body });

    switch (r.status) {
      case 'sessao_invalida':
        return reply.code(401).send(r);
      case 'pin_invalido':
        return reply.code(403).send(r);
      case 'assinatura_invalida':
      case 'bloqueada':
        return reply.code(422).send(r);
      case 'liberacao_necessaria':
        return reply.code(409).send(r);
      default:
        return reply.code(201).send(r); // ok | existente
    }
  });
}
