// Cálculo puro da venda. Recebe o catálogo (fonte da verdade de preço/flags) e
// NUNCA usa preço vindo do totem. Separa dois conceitos:
//  - bloqueio: não dá para prosseguir (ex.: menor com item restrito → remover).
//  - liberação pendente: dá para prosseguir SE um supervisor autorizar.

export interface ProdutoCatalogo {
  id: string;
  nome: string;
  precoCentavos: number;
  restritoIdade: boolean;
  exigeLiberacao: boolean;
}

export interface LinhaCarrinho {
  produtoId: string;
  quantidade: number;
}

export interface LimitesVenda {
  valorMaxCentavos: number;
  qtdMaxItem: number;
  maioridade: number;
}

export interface LinhaCalculada {
  produtoId: string;
  nome: string;
  precoCentavos: number;
  quantidade: number;
  subtotalCentavos: number;
  restritoIdade: boolean;
}

export type Bloqueio =
  | { tipo: 'carrinho_vazio' }
  | { tipo: 'item_nao_encontrado'; produtoId: string }
  | { tipo: 'quantidade_invalida'; produtoId: string }
  | { tipo: 'menor_com_item_restrito'; produtoIds: string[] };

export type LiberacaoPendente =
  | { tipo: 'item_exige_liberacao'; produtoId: string }
  | { tipo: 'limite_quantidade'; produtoId: string; quantidade: number; max: number }
  | { tipo: 'limite_valor'; totalCentavos: number; max: number };

export interface ResultadoCalculo {
  linhas: LinhaCalculada[];
  totalCentavos: number;
  bloqueios: Bloqueio[];
  liberacoesPendentes: LiberacaoPendente[];
}

export function calcularVenda(
  linhas: LinhaCarrinho[],
  catalogo: Map<string, ProdutoCatalogo>,
  idadeCliente: number,
  limites: LimitesVenda,
): ResultadoCalculo {
  const bloqueios: Bloqueio[] = [];
  const liberacoesPendentes: LiberacaoPendente[] = [];

  if (linhas.length === 0) bloqueios.push({ tipo: 'carrinho_vazio' });

  // Agrupa por produto somando quantidades (leitura repetida soma), validando
  // cada linha bruta — não confiamos que o totem já tenha agrupado.
  const quantidades = new Map<string, number>();
  for (const l of linhas) {
    if (!Number.isInteger(l.quantidade) || l.quantidade <= 0) {
      bloqueios.push({ tipo: 'quantidade_invalida', produtoId: l.produtoId });
      continue;
    }
    quantidades.set(l.produtoId, (quantidades.get(l.produtoId) ?? 0) + l.quantidade);
  }

  const calc: LinhaCalculada[] = [];
  const restritosParaMenor: string[] = [];
  const menor = idadeCliente < limites.maioridade;

  for (const [produtoId, quantidade] of quantidades) {
    const p = catalogo.get(produtoId);
    if (!p) {
      bloqueios.push({ tipo: 'item_nao_encontrado', produtoId });
      continue;
    }
    calc.push({
      produtoId: p.id,
      nome: p.nome,
      precoCentavos: p.precoCentavos, // do catálogo, não do totem
      quantidade,
      subtotalCentavos: p.precoCentavos * quantidade,
      restritoIdade: p.restritoIdade,
    });
    if (p.restritoIdade && menor) restritosParaMenor.push(p.id);
    if (p.exigeLiberacao) liberacoesPendentes.push({ tipo: 'item_exige_liberacao', produtoId: p.id });
    if (quantidade > limites.qtdMaxItem) {
      liberacoesPendentes.push({
        tipo: 'limite_quantidade',
        produtoId: p.id,
        quantidade,
        max: limites.qtdMaxItem,
      });
    }
  }

  if (restritosParaMenor.length) {
    bloqueios.push({ tipo: 'menor_com_item_restrito', produtoIds: restritosParaMenor });
  }

  const totalCentavos = calc.reduce((s, l) => s + l.subtotalCentavos, 0);
  if (totalCentavos > limites.valorMaxCentavos) {
    liberacoesPendentes.push({ tipo: 'limite_valor', totalCentavos, max: limites.valorMaxCentavos });
  }

  return { linhas: calc, totalCentavos, bloqueios, liberacoesPendentes };
}
