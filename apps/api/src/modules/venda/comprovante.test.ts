import { describe, expect, it } from 'vitest';
import { gerarHashComprovante, type DadosComprovante } from './comprovante';

const base: DadosComprovante = {
  vendaId: 'v1',
  terminalId: 't1',
  clienteRef: 'c1',
  comandaId: 'cmd1',
  totalCentavos: 5400,
  criadoEmISO: '2026-12-09T12:00:00.000Z',
  itens: [
    { produtoTi9Id: 'TI9-ITEM-0002', quantidade: 3, precoCentavos: 600 },
    { produtoTi9Id: 'TI9-ITEM-0001', quantidade: 2, precoCentavos: 1800 },
  ],
};

describe('gerarHashComprovante', () => {
  it('é determinístico e independe da ordem dos itens', () => {
    const h1 = gerarHashComprovante(base);
    const h2 = gerarHashComprovante({ ...base, itens: [...base.itens].reverse() });
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
  });

  it('muda quando o total muda', () => {
    expect(gerarHashComprovante(base)).not.toBe(gerarHashComprovante({ ...base, totalCentavos: 5401 }));
  });
});
