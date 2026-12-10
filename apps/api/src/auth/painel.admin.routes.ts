import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { atualizarConfiguracao, getConfiguracao } from '../modules/config/config.service';
import { atenderChamado, listarChamadosAbertos } from '../modules/chamado/chamado.service';
import { listarAuditoria } from '../modules/auditoria/auditoria.service';
import { cancelarVenda, reenviarVenda } from '../modules/fila/fila.service';
import { listarVendas } from '../modules/venda/venda.service';
import { requerSupervisor } from './painel';
import { criarTerminal, listarTerminais, regerarToken, revogarTerminal } from './terminal.service';
import { criarSupervisor, definirPinSupervisor } from './supervisor.service';

const idParam = z.object({ id: z.string().min(1) });

// Prefixo: /api/painel. Tudo exige sessão de supervisor.
export async function painelAdminRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requerSupervisor);

  // ── Vendas ──
  app.get('/vendas', (req) => {
    const q = z
      .object({ data: z.string().optional(), status: z.string().optional(), terminalId: z.string().optional() })
      .parse(req.query);
    return listarVendas(q);
  });
  app.post('/vendas/:id/reenviar', (req) => reenviarVenda(idParam.parse(req.params).id));
  app.post('/vendas/:id/cancelar', (req) => cancelarVenda(idParam.parse(req.params).id));

  // ── Chamados ──
  app.get('/chamados', () => listarChamadosAbertos());
  app.post('/chamados/:id/atender', (req) =>
    atenderChamado(idParam.parse(req.params).id, req.supervisor!.id),
  );

  // ── Terminais ──
  app.get('/terminais', () => listarTerminais());
  app.post('/terminais', (req) => {
    const b = z.object({ nome: z.string().min(1), local: z.string().min(1) }).parse(req.body);
    return criarTerminal(b.nome, b.local);
  });
  app.post('/terminais/:id/revogar', (req) => revogarTerminal(idParam.parse(req.params).id));
  app.post('/terminais/:id/regerar-token', (req) => regerarToken(idParam.parse(req.params).id));

  // ── Supervisores ──
  app.post('/supervisores', (req) => {
    const b = z.object({ nome: z.string().min(1) }).parse(req.body);
    return criarSupervisor(b.nome);
  });
  app.post('/supervisores/:id/pin', async (req) => {
    const b = z.object({ pin: z.string().min(4).max(8) }).parse(req.body);
    await definirPinSupervisor(idParam.parse(req.params).id, b.pin);
    return { ok: true };
  });

  // ── Configuração (limites) ──
  app.get('/config', () => getConfiguracao());
  app.put('/config', (req) => {
    const b = z
      .object({
        valorMaxCentavos: z.number().int().positive().optional(),
        qtdMaxItem: z.number().int().positive().optional(),
        maioridade: z.number().int().positive().optional(),
      })
      .parse(req.body);
    return atualizarConfiguracao(b);
  });

  // ── Auditoria ──
  app.get('/auditoria', () => listarAuditoria());
}
