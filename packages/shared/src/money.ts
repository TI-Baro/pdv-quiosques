// Dinheiro é sempre inteiro em centavos no domínio. Esta é a única camada
// que converte para exibição — ninguém mais faz aritmética com reais/float.

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Formata centavos (inteiro) como moeda pt-BR. Ex.: 1990 -> "R$ 19,90". */
export function formatarCentavos(centavos: number): string {
  // ponytail: Intl resolve locale/símbolo/arredondamento; sem lib de dinheiro.
  return brl.format(centavos / 100);
}
