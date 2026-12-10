import { describe, expect, it } from 'vitest';
import { carrinhoReducer, totalCarrinho, type ItemCarrinho } from './carrinho';

const base = { produtoId: 'p1', codigoBarras: '789', nome: 'Água', precoCentavos: 600, restritoIdade: false };

describe('carrinhoReducer', () => {
  it('adiciona e soma leitura repetida', () => {
    let e: ItemCarrinho[] = [];
    e = carrinhoReducer(e, { tipo: 'adicionar', item: base });
    e = carrinhoReducer(e, { tipo: 'adicionar', item: base });
    expect(e).toHaveLength(1);
    expect(e[0]!.quantidade).toBe(2);
  });

  it('remove e zera quantidade remove o item', () => {
    let e = carrinhoReducer([], { tipo: 'adicionar', item: base });
    expect(carrinhoReducer(e, { tipo: 'remover', produtoId: 'p1' })).toHaveLength(0);
    expect(carrinhoReducer(e, { tipo: 'definirQtd', produtoId: 'p1', quantidade: 0 })).toHaveLength(0);
    e = carrinhoReducer(e, { tipo: 'definirQtd', produtoId: 'p1', quantidade: 5 });
    expect(e[0]!.quantidade).toBe(5);
  });

  it('total usa preço * quantidade', () => {
    let e = carrinhoReducer([], { tipo: 'adicionar', item: base });
    e = carrinhoReducer(e, { tipo: 'definirQtd', produtoId: 'p1', quantidade: 3 });
    expect(totalCarrinho(e)).toBe(1800);
  });
});
