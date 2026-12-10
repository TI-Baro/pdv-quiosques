// Estado puro do carrinho do totem. O backend recalcula tudo no fechamento;
// isto é só a visão local (leitura repetida soma, remover, mudar quantidade).

export interface ItemCarrinho {
  produtoId: string;
  codigoBarras: string;
  nome: string;
  precoCentavos: number;
  quantidade: number;
  restritoIdade: boolean;
}

export type AcaoCarrinho =
  | { tipo: 'adicionar'; item: Omit<ItemCarrinho, 'quantidade'> }
  | { tipo: 'remover'; produtoId: string }
  | { tipo: 'definirQtd'; produtoId: string; quantidade: number }
  | { tipo: 'limpar' };

export function carrinhoReducer(estado: ItemCarrinho[], acao: AcaoCarrinho): ItemCarrinho[] {
  switch (acao.tipo) {
    case 'adicionar': {
      const existe = estado.some((i) => i.produtoId === acao.item.produtoId);
      if (existe) {
        return estado.map((i) =>
          i.produtoId === acao.item.produtoId ? { ...i, quantidade: i.quantidade + 1 } : i,
        );
      }
      return [...estado, { ...acao.item, quantidade: 1 }];
    }
    case 'remover':
      return estado.filter((i) => i.produtoId !== acao.produtoId);
    case 'definirQtd':
      return acao.quantidade <= 0
        ? estado.filter((i) => i.produtoId !== acao.produtoId)
        : estado.map((i) =>
            i.produtoId === acao.produtoId ? { ...i, quantidade: acao.quantidade } : i,
          );
    case 'limpar':
      return [];
  }
}

export const totalCarrinho = (itens: ItemCarrinho[]): number =>
  itens.reduce((s, i) => s + i.precoCentavos * i.quantidade, 0);

export const linhasParaFechamento = (itens: ItemCarrinho[]) =>
  itens.map((i) => ({ produtoId: i.produtoId, quantidade: i.quantidade }));
