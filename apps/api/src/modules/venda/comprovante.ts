import { createHash } from 'node:crypto';

export interface DadosComprovante {
  vendaId: string;
  terminalId: string;
  clienteRef: string;
  comandaId: string;
  totalCentavos: number;
  criadoEmISO: string;
  itens: { produtoTi9Id: string; quantidade: number; precoCentavos: number }[];
}

/**
 * Hash SHA-256 que vincula a assinatura à venda (itens, total, cliente, terminal,
 * data/hora). Canônico e determinístico: mesma venda → mesmo hash.
 */
export function gerarHashComprovante(d: DadosComprovante): string {
  const itens = [...d.itens]
    .sort((a, b) => a.produtoTi9Id.localeCompare(b.produtoTi9Id))
    .map((i) => `${i.produtoTi9Id}x${i.quantidade}@${i.precoCentavos}`)
    .join('|');
  const canonico = [
    d.vendaId,
    d.terminalId,
    d.clienteRef,
    d.comandaId,
    d.totalCentavos,
    d.criadoEmISO,
    itens,
  ].join(';');
  return createHash('sha256').update(canonico).digest('hex');
}
