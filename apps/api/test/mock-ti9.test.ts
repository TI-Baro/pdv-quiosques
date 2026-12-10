import { cpfValido, eanValido } from '@pdv/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { env } from '../src/config/env';
import { getTi9Adapter } from '../src/adapters/ti9';
import { MockTi9Adapter } from '../src/adapters/ti9/MockTi9Adapter';
import { CLIENTES_MOCK } from '../src/adapters/ti9/dados-mock';

function idade(nascimento: string): number {
  const hoje = new Date();
  const n = new Date(nascimento);
  let a = hoje.getFullYear() - n.getFullYear();
  const m = hoje.getMonth() - n.getMonth();
  if (m < 0 || (m === 0 && hoje.getDate() < n.getDate())) a--;
  return a;
}

describe('catálogo mock', () => {
  it('tem pelo menos 50 itens, todos com EAN válido e preço inteiro positivo', async () => {
    const itens = await new MockTi9Adapter().listarItens();
    expect(itens.length).toBeGreaterThanOrEqual(50);
    for (const item of itens) {
      expect(eanValido(item.codigoBarras), `EAN inválido: ${item.nome}`).toBe(true);
      expect(Number.isInteger(item.precoCentavos)).toBe(true);
      expect(item.precoCentavos).toBeGreaterThan(0);
    }
  });

  it('tem itens marcados como bebida alcoólica', () => {
    // (via mock direto; CATALOGO_MOCK é a fonte)
    return new MockTi9Adapter().listarItens().then((itens) => {
      expect(itens.some((i) => i.bebidaAlcoolica)).toBe(true);
      expect(itens.some((i) => !i.bebidaAlcoolica)).toBe(true);
    });
  });

  it('códigos de barras são únicos', async () => {
    const itens = await new MockTi9Adapter().listarItens();
    const codigos = new Set(itens.map((i) => i.codigoBarras));
    expect(codigos.size).toBe(itens.length);
  });
});

describe('clientes mock', () => {
  it('tem 10 clientes, todos com CPF válido', () => {
    expect(CLIENTES_MOCK).toHaveLength(10);
    for (const c of CLIENTES_MOCK) expect(cpfValido(c.cpf), c.nomeCompleto).toBe(true);
  });

  it('inclui pelo menos um menor de idade', () => {
    expect(CLIENTES_MOCK.some((c) => idade(c.dataNascimento) < 18)).toBe(true);
  });
});

describe('MockTi9Adapter.buscarCliente', () => {
  const mock = new MockTi9Adapter();

  it('encontra por CPF (com ou sem máscara) — busca exata', async () => {
    const alvo = CLIENTES_MOCK[0]!;
    const porDigitos = await mock.buscarCliente({ tipo: 'cpf', valor: alvo.cpf });
    expect(porDigitos?.idTi9).toBe(alvo.idTi9);
    const d = alvo.cpf;
    const comMascara = `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
    expect((await mock.buscarCliente({ tipo: 'cpf', valor: comMascara }))?.idTi9).toBe(alvo.idTi9);
  });

  it('encontra por número de sócio', async () => {
    const comSocio = CLIENTES_MOCK.find((c) => c.numeroSocio)!;
    const achado = await mock.buscarCliente({ tipo: 'socio', valor: comSocio.numeroSocio! });
    expect(achado?.idTi9).toBe(comSocio.idTi9);
  });

  it('retorna null quando não existe', async () => {
    expect(await mock.buscarCliente({ tipo: 'cpf', valor: '00000000000' })).toBeNull();
  });
});

describe('MockTi9Adapter.consultarComanda', () => {
  const mock = new MockTi9Adapter();

  it('retorna a comanda aberta do cliente', async () => {
    const comanda = await mock.consultarComanda(CLIENTES_MOCK[0]!.idTi9);
    expect(comanda?.aberta).toBe(true);
    expect(comanda?.clienteIdTi9).toBe(CLIENTES_MOCK[0]!.idTi9);
  });

  it('retorna null para cliente desconhecido', async () => {
    expect(await mock.consultarComanda('TI9-CLI-999')).toBeNull();
  });
});

describe('MockTi9Adapter.lancarConsumo', () => {
  it('é idempotente: mesma chave não lança duas vezes', async () => {
    const mock = new MockTi9Adapter();
    const input = {
      comandaIdTi9: 'TI9-CMD-001',
      itens: [{ produtoIdTi9: 'TI9-ITEM-0001', quantidade: 2, precoCentavos: 1800 }],
      idempotencyKey: 'chave-fixa-123',
    };
    const primeiro = await mock.lancarConsumo(input);
    const segundo = await mock.lancarConsumo(input);
    expect(primeiro.status).toBe('confirmado');
    expect(segundo.status).toBe('duplicado');
    expect(segundo.comprovanteTi9).toBe(primeiro.comprovanteTi9);
  });

  it('propaga falha simulada quando TI9_MOCK_FALHA_PCT=100', async () => {
    const original = env.TI9_MOCK_FALHA_PCT;
    env.TI9_MOCK_FALHA_PCT = 100;
    try {
      await expect(
        new MockTi9Adapter().lancarConsumo({
          comandaIdTi9: 'TI9-CMD-001',
          itens: [],
          idempotencyKey: 'vai-falhar',
        }),
      ).rejects.toThrow(/falha simulada/);
    } finally {
      env.TI9_MOCK_FALHA_PCT = original;
    }
  });
});

describe('factory getTi9Adapter', () => {
  afterEach(() => {
    env.TI9_ADAPTER = 'mock';
  });

  it('retorna MockTi9Adapter quando TI9_ADAPTER=mock', () => {
    expect(getTi9Adapter()).toBeInstanceOf(MockTi9Adapter);
  });
});
