import type { Ti9Adapter } from './Ti9Adapter';

// Stub do adapter real. Só o mapeamento do formato real do Ti9 muda aqui quando
// a API/doc chegar — o resto do sistema não muda. Ver pendências no CLAUDE.md.
const PENDENTE = 'RealTi9Adapter não implementado — aguardando doc/API do Ti9 (ver CLAUDE.md).';

export class RealTi9Adapter implements Ti9Adapter {
  async listarItens(): Promise<never> {
    throw new Error(PENDENTE);
  }
  async buscarCliente(): Promise<never> {
    throw new Error(PENDENTE);
  }
  async consultarComanda(): Promise<never> {
    throw new Error(PENDENTE);
  }
  async lancarConsumo(): Promise<never> {
    throw new Error(PENDENTE);
  }
}
