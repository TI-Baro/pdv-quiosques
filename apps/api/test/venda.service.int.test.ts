import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/db/prisma';
import { registrarVenda, type DadosClienteVenda } from '../src/modules/venda/venda.service';

// Integração: requer Postgres. Pula automaticamente quando o banco não responde.
const temDb = await prisma.$queryRaw`SELECT 1`.then(() => true).catch(() => false);

const PREFIXO = `test-${Date.now()}`;
const idAgua = `${PREFIXO}-agua`;
const idChopp = `${PREFIXO}-chopp`;

const adulto: DadosClienteVenda = {
  clienteRef: 'TI9-CLI-001',
  nomePrimeiro: 'Helena',
  cpfMascarado: '***.444.777-**',
  comandaId: 'TI9-CMD-001',
  dataNascimento: '1985-03-12',
};

describe.skipIf(!temDb)('registrarVenda (integração, requer Postgres)', () => {
  beforeAll(async () => {
    await prisma.produto.createMany({
      data: [
        { id: idAgua, ti9Id: `${PREFIXO}-t-agua`, nome: 'Água Teste', precoCentavos: 600, codigoBarras: `${PREFIXO}-ean-a`, categoria: 'Teste' },
        { id: idChopp, ti9Id: `${PREFIXO}-t-chopp`, nome: 'Chopp Teste', precoCentavos: 1800, codigoBarras: `${PREFIXO}-ean-c`, categoria: 'Teste', restritoIdade: true },
      ],
    });
  });

  afterAll(async () => {
    await prisma.venda.deleteMany({ where: { terminalId: PREFIXO } });
    await prisma.produto.deleteMany({ where: { id: { in: [idAgua, idChopp] } } });
    await prisma.$disconnect();
  });

  it('registra, recalcula do catálogo e grava snapshot', async () => {
    const r = await registrarVenda({
      terminalId: PREFIXO,
      idempotencyKey: `${PREFIXO}-k1`,
      cliente: adulto,
      linhas: [{ produtoId: idAgua, quantidade: 2 }],
    });
    expect(r.status).toBe('registrada');
    if (r.status !== 'registrada') return;
    expect(r.venda.totalCentavos).toBe(1200);
    expect(r.venda.statusEnvio).toBe('pendente');
    expect(r.venda.itens[0]!.precoCentavosSnapshot).toBe(600);
  });

  it('idempotência: mesma chave devolve a mesma venda (uma única linha)', async () => {
    const input = {
      terminalId: PREFIXO,
      idempotencyKey: `${PREFIXO}-k2`,
      cliente: adulto,
      linhas: [{ produtoId: idAgua, quantidade: 1 }],
    };
    const a = await registrarVenda(input);
    const b = await registrarVenda(input);
    expect(a.status).toBe('registrada');
    expect(b.status).toBe('existente');
    if (a.status === 'registrada' && b.status === 'existente') expect(b.venda.id).toBe(a.venda.id);
    expect(await prisma.venda.count({ where: { idempotencyKey: `${PREFIXO}-k2` } })).toBe(1);
  });

  it('idempotência sob concorrência (P2002) não duplica', async () => {
    const input = {
      terminalId: PREFIXO,
      idempotencyKey: `${PREFIXO}-k3`,
      cliente: adulto,
      linhas: [{ produtoId: idAgua, quantidade: 1 }],
    };
    const [a, b] = await Promise.all([registrarVenda(input), registrarVenda(input)]);
    expect(await prisma.venda.count({ where: { idempotencyKey: `${PREFIXO}-k3` } })).toBe(1);
    expect([a.status, b.status].sort()).toEqual(['existente', 'registrada']);
  });

  it('bloqueia menor de idade com item restrito', async () => {
    const r = await registrarVenda({
      terminalId: PREFIXO,
      idempotencyKey: `${PREFIXO}-k4`,
      cliente: { ...adulto, dataNascimento: '2010-05-14' },
      linhas: [{ produtoId: idChopp, quantidade: 1 }],
    });
    expect(r.status).toBe('bloqueada');
  });

  it('sem identificação: registra fora da fila do Ti9 e sem cliente', async () => {
    const r = await registrarVenda({
      terminalId: PREFIXO,
      idempotencyKey: `${PREFIXO}-sem-id`,
      linhas: [{ produtoId: idAgua, quantidade: 1 }],
      cpfMascarado: '***.444.777-**',
    });
    expect(r.status).toBe('registrada');
    if (r.status !== 'registrada') return;
    expect(r.venda.statusEnvio).toBe('aguardando_identificacao');
    expect(r.venda.comandaId).toBe('');
    expect(r.venda.clienteCpfMascarado).toBe('***.444.777-**');
  });

  it('sem identificação bloqueia item restrito (idade desconhecida = menor)', async () => {
    const r = await registrarVenda({
      terminalId: PREFIXO,
      idempotencyKey: `${PREFIXO}-sem-id-restrito`,
      linhas: [{ produtoId: idChopp, quantidade: 1 }],
    });
    expect(r.status).toBe('bloqueada');
  });

  it('exige liberação acima do limite e aceita quando autorizado', async () => {
    const base = {
      terminalId: PREFIXO,
      cliente: adulto,
      linhas: [{ produtoId: idChopp, quantidade: 200 }], // 200*1800=360000 (>200000) e qtd>20
    };
    const semAuth = await registrarVenda({ ...base, idempotencyKey: `${PREFIXO}-k5` });
    expect(semAuth.status).toBe('liberacao_necessaria');

    const comAuth = await registrarVenda({
      ...base,
      idempotencyKey: `${PREFIXO}-k6`,
      autorizacoes: ['limite_valor', 'limite_quantidade'],
    });
    expect(comAuth.status).toBe('registrada');
  });
});
