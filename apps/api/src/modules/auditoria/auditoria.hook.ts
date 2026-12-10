import type { FastifyInstance } from 'fastify';
import { registrarAuditoria } from './auditoria.service';

const MUTANTES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// Rotas que NÃO passam por aqui:
// - vendas/chamados já auditam internamente (com vendaId/payload ricos);
// - identidade é alta frequência e carrega PII (CPF) — tem rastreio próprio na
//   tabela tentativa_verificacao. ponytail: não logar body evita vazar CPF (LGPD).
const PULAR = new Set([
  'POST /api/vendas',
  'POST /api/chamados',
  'POST /api/identidade/iniciar',
  'POST /api/identidade/verificar',
]);

// Rota → tipo do evento. Toda rota mutante conhecida aparece aqui; uma rota nova
// que escape ainda é auditada com um tipo derivado (nunca silenciosa).
const TIPOS: Record<string, string> = {
  'POST /api/painel/login': 'painel_login',
  'POST /api/painel/logout': 'painel_logout',
  'POST /api/painel/vendas/:id/reenviar': 'venda_reenviada',
  'POST /api/painel/vendas/:id/cancelar': 'venda_cancelada',
  'POST /api/painel/chamados/:id/atender': 'chamado_atendido',
  'POST /api/painel/terminais': 'terminal_criado',
  'POST /api/painel/terminais/:id/revogar': 'terminal_revogado',
  'POST /api/painel/terminais/:id/regerar-token': 'terminal_token_regerado',
  'POST /api/painel/supervisores': 'supervisor_criado',
  'POST /api/painel/supervisores/:id/pin': 'supervisor_pin_definido',
  'PUT /api/painel/config': 'limites_alterados',
  'POST /api/catalogo/sincronizar': 'catalogo_sincronizado',
  'PATCH /api/catalogo/produtos/:id/flags': 'produto_flags_editadas',
};

/**
 * Decide o tipo do evento para uma requisição mutante. `null` = não auditar
 * (método de leitura, rota ausente ou rota com rastreio próprio).
 */
export function resolverTipoAuditoria(method: string, url: string | undefined): string | null {
  if (!MUTANTES.has(method) || !url) return null;
  const chave = `${method} ${url}`;
  if (PULAR.has(chave)) return null;
  return TIPOS[chave] ?? chave.replace(/[^a-z0-9]+/gi, '_').toLowerCase();
}

/** Audita automaticamente toda ação mutante concluída com sucesso. */
export function registrarHookAuditoria(app: FastifyInstance) {
  app.addHook('onResponse', async (req, reply) => {
    if (reply.statusCode >= 400) return; // só ações que deram certo
    const url = req.routeOptions?.url;
    const tipo = resolverTipoAuditoria(req.method, url);
    if (!tipo) return;

    const vendaId = url!.includes('/vendas/') ? (req.params as { id?: string }).id : undefined;

    try {
      await registrarAuditoria({
        tipo,
        terminalId: req.terminal?.id,
        supervisorId: req.supervisor?.id,
        vendaId,
      });
    } catch (err) {
      req.log.error({ err }, 'falha ao auditar ação');
    }
  });
}
