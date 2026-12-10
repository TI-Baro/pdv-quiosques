import { apenasDigitos, type IdentificadorCliente } from '@pdv/shared';
import { env } from '../../config/env';
import type { Ti9Adapter } from './Ti9Adapter';
import type { LinhaConsumo, ResultadoLancamento } from './tipos';
import { CATALOGO_MOCK, CLIENTES_MOCK, comandaDeCliente } from './dados-mock';

function latencia(): Promise<void> {
  return env.TI9_MOCK_LATENCIA_MS > 0
    ? new Promise((r) => setTimeout(r, env.TI9_MOCK_LATENCIA_MS))
    : Promise.resolve();
}

export class MockTi9Adapter implements Ti9Adapter {
  // Idempotência: lembra as chaves já lançadas para devolver "duplicado".
  private readonly lancamentos = new Map<string, ResultadoLancamento>();

  async listarItens() {
    await latencia();
    return structuredClone(CATALOGO_MOCK);
  }

  async buscarCliente(identificador: IdentificadorCliente) {
    await latencia();
    const cliente = CLIENTES_MOCK.find((c) =>
      identificador.tipo === 'cpf'
        ? c.cpf === apenasDigitos(identificador.valor)
        : c.numeroSocio === identificador.valor.trim(),
    );
    return cliente ? structuredClone(cliente) : null;
  }

  async consultarComanda(clienteIdTi9: string) {
    await latencia();
    const comanda = comandaDeCliente(clienteIdTi9);
    return comanda ? structuredClone(comanda) : null;
  }

  async lancarConsumo(input: {
    comandaIdTi9: string;
    itens: LinhaConsumo[];
    idempotencyKey: string;
  }): Promise<ResultadoLancamento> {
    await latencia();

    // Falha simulada só no envio (lançamento) — é o caminho que a fila de
    // reenvio precisa exercitar. Configurável por TI9_MOCK_FALHA_PCT.
    if (env.TI9_MOCK_FALHA_PCT > 0 && Math.random() * 100 < env.TI9_MOCK_FALHA_PCT) {
      throw new Error('Ti9 mock: falha simulada no lançamento');
    }

    const existente = this.lancamentos.get(input.idempotencyKey);
    if (existente) return { ...existente, status: 'duplicado' };

    const resultado: ResultadoLancamento = {
      status: 'confirmado',
      comprovanteTi9: `TI9-${input.idempotencyKey.slice(0, 8).toUpperCase()}`,
    };
    this.lancamentos.set(input.idempotencyKey, resultado);
    return resultado;
  }
}
