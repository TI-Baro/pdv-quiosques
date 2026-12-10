import type { ItemCatalogoTi9 } from '../../adapters/ti9/tipos';

export interface FlagsLocais {
  restritoIdade: boolean;
  exigeLiberacao: boolean;
}

export interface DadosProdutoUpsert {
  nome: string;
  precoCentavos: number;
  codigoBarras: string;
  categoria: string;
  ativo: boolean;
  restritoIdade: boolean;
  exigeLiberacao: boolean;
}

/**
 * Decide os campos a gravar no upsert do produto, PRESERVANDO as flags locais
 * que o supervisor editou. Item novo: `restritoIdade` assume a dica do Ti9
 * (bebida alcoólica) como default; `exigeLiberacao` começa false.
 */
export function mesclarProdutoParaUpsert(
  existente: FlagsLocais | null | undefined,
  item: ItemCatalogoTi9,
): DadosProdutoUpsert {
  return {
    nome: item.nome,
    precoCentavos: item.precoCentavos,
    codigoBarras: item.codigoBarras,
    categoria: item.categoria,
    ativo: true,
    restritoIdade: existente?.restritoIdade ?? item.bebidaAlcoolica,
    exigeLiberacao: existente?.exigeLiberacao ?? false,
  };
}
