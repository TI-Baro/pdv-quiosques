import { describe, expect, it } from 'vitest';
import { calcularVenda, type LimitesVenda, type ProdutoCatalogo } from './calculo';

const LIMITES: LimitesVenda = { valorMaxCentavos: 200_000, qtdMaxItem: 20, maioridade: 18 };

const catalogo = new Map<string, ProdutoCatalogo>([
  ['p-chopp', { id: 'p-chopp', nome: 'Chopp', precoCentavos: 1800, restritoIdade: true, exigeLiberacao: false }],
  ['p-agua', { id: 'p-agua', nome: 'Água', precoCentavos: 600, restritoIdade: false, exigeLiberacao: false }],
  ['p-vinho', { id: 'p-vinho', nome: 'Garrafa Malbec', precoCentavos: 14900, restritoIdade: true, exigeLiberacao: true }],
]);

describe('calcularVenda — total', () => {
  it('soma subtotais usando o preço do catálogo (ignora totem)', () => {
    const r = calcularVenda(
      [
        { produtoId: 'p-chopp', quantidade: 2 },
        { produtoId: 'p-agua', quantidade: 3 },
      ],
      catalogo,
      30,
      LIMITES,
    );
    expect(r.totalCentavos).toBe(2 * 1800 + 3 * 600); // 5400
    expect(r.bloqueios).toEqual([]);
    expect(r.liberacoesPendentes).toEqual([]);
  });

  it('agrupa leituras repetidas do mesmo produto', () => {
    const r = calcularVenda(
      [
        { produtoId: 'p-agua', quantidade: 1 },
        { produtoId: 'p-agua', quantidade: 1 },
      ],
      catalogo,
      30,
      LIMITES,
    );
    expect(r.linhas).toHaveLength(1);
    expect(r.linhas[0]!.quantidade).toBe(2);
    expect(r.totalCentavos).toBe(1200);
  });
});

describe('calcularVenda — bloqueios', () => {
  it('carrinho vazio', () => {
    expect(calcularVenda([], catalogo, 30, LIMITES).bloqueios).toContainEqual({ tipo: 'carrinho_vazio' });
  });

  it('produto inexistente', () => {
    const r = calcularVenda([{ produtoId: 'x', quantidade: 1 }], catalogo, 30, LIMITES);
    expect(r.bloqueios).toContainEqual({ tipo: 'item_nao_encontrado', produtoId: 'x' });
  });

  it('quantidade inválida', () => {
    const r = calcularVenda([{ produtoId: 'p-agua', quantidade: 0 }], catalogo, 30, LIMITES);
    expect(r.bloqueios).toContainEqual({ tipo: 'quantidade_invalida', produtoId: 'p-agua' });
  });

  it('menor de idade com item restrito é bloqueado', () => {
    const r = calcularVenda([{ produtoId: 'p-chopp', quantidade: 1 }], catalogo, 16, LIMITES);
    expect(r.bloqueios).toContainEqual({ tipo: 'menor_com_item_restrito', produtoIds: ['p-chopp'] });
  });

  it('maior de idade com item restrito NÃO é bloqueado', () => {
    const r = calcularVenda([{ produtoId: 'p-chopp', quantidade: 1 }], catalogo, 18, LIMITES);
    expect(r.bloqueios).toEqual([]);
  });
});

describe('calcularVenda — liberações pendentes', () => {
  it('item que exige liberação', () => {
    const r = calcularVenda([{ produtoId: 'p-vinho', quantidade: 1 }], catalogo, 30, LIMITES);
    expect(r.liberacoesPendentes).toContainEqual({ tipo: 'item_exige_liberacao', produtoId: 'p-vinho' });
  });

  it('quantidade acima do limite por item', () => {
    const r = calcularVenda([{ produtoId: 'p-agua', quantidade: 25 }], catalogo, 30, LIMITES);
    expect(r.liberacoesPendentes).toContainEqual({
      tipo: 'limite_quantidade',
      produtoId: 'p-agua',
      quantidade: 25,
      max: 20,
    });
  });

  it('valor total acima do limite', () => {
    const r = calcularVenda([{ produtoId: 'p-vinho', quantidade: 15 }], catalogo, 30, LIMITES);
    // 15 * 14900 = 223500 > 200000
    expect(r.liberacoesPendentes).toContainEqual({
      tipo: 'limite_valor',
      totalCentavos: 223500,
      max: 200_000,
    });
  });
});
