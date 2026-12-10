import { describe, expect, it } from 'vitest';
import { filtrarProdutosPorNome, normalizarBusca } from './catalogo.service';

const catalogo = [
  { nome: 'Água com gás' },
  { nome: 'Chopp Pilsen' },
  { nome: 'Pão de queijo' },
  { nome: 'Açaí 300ml' },
];

describe('busca por nome', () => {
  it('ignora acento e caixa', () => {
    expect(normalizarBusca('Água')).toBe('agua');
    expect(filtrarProdutosPorNome(catalogo, 'agua')).toEqual([{ nome: 'Água com gás' }]);
    expect(filtrarProdutosPorNome(catalogo, 'ACAI')).toEqual([{ nome: 'Açaí 300ml' }]);
  });

  it('casa trecho no meio do nome', () => {
    expect(filtrarProdutosPorNome(catalogo, 'queijo')).toEqual([{ nome: 'Pão de queijo' }]);
  });

  it('termo vazio não retorna tudo', () => {
    expect(filtrarProdutosPorNome(catalogo, '   ')).toEqual([]);
  });
});
