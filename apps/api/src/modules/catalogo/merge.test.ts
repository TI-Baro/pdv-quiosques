import { describe, expect, it } from 'vitest';
import type { ItemCatalogoTi9 } from '../../adapters/ti9/tipos';
import { mesclarProdutoParaUpsert } from './merge';

const item = (over: Partial<ItemCatalogoTi9> = {}): ItemCatalogoTi9 => ({
  idTi9: 'TI9-ITEM-0001',
  nome: 'Chopp Pilsen 300ml',
  precoCentavos: 1800,
  codigoBarras: '7898431000018',
  categoria: 'Cervejas',
  bebidaAlcoolica: true,
  ...over,
});

describe('mesclarProdutoParaUpsert', () => {
  it('item novo alcoólico: restritoIdade default = true', () => {
    const d = mesclarProdutoParaUpsert(null, item({ bebidaAlcoolica: true }));
    expect(d.restritoIdade).toBe(true);
    expect(d.exigeLiberacao).toBe(false);
  });

  it('item novo não-alcoólico: restritoIdade default = false', () => {
    const d = mesclarProdutoParaUpsert(null, item({ bebidaAlcoolica: false }));
    expect(d.restritoIdade).toBe(false);
  });

  it('preserva flags locais do supervisor (override manual) mesmo em item alcoólico', () => {
    const d = mesclarProdutoParaUpsert(
      { restritoIdade: false, exigeLiberacao: true },
      item({ bebidaAlcoolica: true }),
    );
    expect(d.restritoIdade).toBe(false); // supervisor desmarcou — respeitado
    expect(d.exigeLiberacao).toBe(true); // supervisor marcou — respeitado
  });

  it('sempre atualiza nome/preço/categoria/código a partir do Ti9 e reativa', () => {
    const d = mesclarProdutoParaUpsert(
      { restritoIdade: true, exigeLiberacao: false },
      item({ nome: 'Chopp Pilsen 500ml', precoCentavos: 2600, categoria: 'Cervejas' }),
    );
    expect(d.nome).toBe('Chopp Pilsen 500ml');
    expect(d.precoCentavos).toBe(2600);
    expect(d.ativo).toBe(true);
  });
});
