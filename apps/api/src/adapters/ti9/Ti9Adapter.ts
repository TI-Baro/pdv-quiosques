import type { IdentificadorCliente } from '@pdv/shared';
import type {
  ClienteTi9,
  ComandaTi9,
  ItemCatalogoTi9,
  LinhaConsumo,
  ResultadoLancamento,
} from './tipos';

// Única porta de entrada para o Ti9. Troca mock<->real sem tocar no resto do
// sistema (ver factory em ./index.ts, seleção por env TI9_ADAPTER).
export interface Ti9Adapter {
  /** Catálogo completo. */
  listarItens(): Promise<ItemCatalogoTi9[]>;

  /** Busca EXATA por CPF ou número de sócio. Nunca listagem por nome. */
  buscarCliente(identificador: IdentificadorCliente): Promise<ClienteTi9 | null>;

  /** Comanda aberta do cliente, ou null se não houver. */
  consultarComanda(clienteIdTi9: string): Promise<ComandaTi9 | null>;

  /** Lança o consumo na comanda. idempotencyKey evita lançamento duplicado. */
  lancarConsumo(input: {
    comandaIdTi9: string;
    itens: LinhaConsumo[];
    idempotencyKey: string;
  }): Promise<ResultadoLancamento>;
}
