import { describe, expect, it } from 'vitest';
import { resolverTipoAuditoria } from './auditoria.hook';

describe('resolverTipoAuditoria', () => {
  it('mapeia rota conhecida para tipo legível', () => {
    expect(resolverTipoAuditoria('POST', '/api/painel/terminais')).toBe('terminal_criado');
    expect(resolverTipoAuditoria('PUT', '/api/painel/config')).toBe('limites_alterados');
  });

  it('ignora leitura e rotas sem rota casada', () => {
    expect(resolverTipoAuditoria('GET', '/api/painel/terminais')).toBeNull();
    expect(resolverTipoAuditoria('POST', undefined)).toBeNull();
  });

  it('pula rotas com rastreio próprio (vendas/chamados/identidade)', () => {
    expect(resolverTipoAuditoria('POST', '/api/vendas')).toBeNull();
    expect(resolverTipoAuditoria('POST', '/api/identidade/verificar')).toBeNull();
  });

  it('audita rota mutante desconhecida com tipo derivado (nunca silenciosa)', () => {
    expect(resolverTipoAuditoria('DELETE', '/api/painel/novo-recurso/:id')).toBe(
      'delete_api_painel_novo_recurso_id',
    );
  });
});
