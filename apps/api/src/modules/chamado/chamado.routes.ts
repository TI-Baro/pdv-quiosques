import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requerTerminal } from '../../auth/terminal.guard';
import { registrarAuditoria } from '../auditoria/auditoria.service';
import { abrirChamado } from './chamado.service';

const corpo = z.object({ motivo: z.string().max(200).optional() });

// Prefixo: /api/chamados. Abertura pelo totem (list/atender ficam no painel).
export async function chamadoRoutes(app: FastifyInstance) {
  app.post('/', { preHandler: requerTerminal }, async (req) => {
    const { motivo } = corpo.parse(req.body ?? {});
    const chamado = await abrirChamado(req.terminal!.id, motivo);
    await registrarAuditoria({ tipo: 'chamado_atendente', terminalId: req.terminal!.id });
    return chamado;
  });
}
