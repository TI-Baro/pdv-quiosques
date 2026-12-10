import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { env } from '../src/config/env';
import { prisma } from '../src/db/prisma';
import { cancelarVenda, processarFilaUmaVez, reenviarVenda } from '../src/modules/fila/fila.service';
import { registrarVenda, type DadosClienteVenda } from '../src/modules/venda/venda.service';

const temDb = await prisma.$queryRaw`SELECT 1`.then(() => true).catch(() => false);

const PREFIXO = `testfila-${Date.now()}`;
const idAgua = `${PREFIXO}-agua`;
const adulto: DadosClienteVenda = {
  clienteRef: 'TI9-CLI-001',
  nomePrimeiro: 'Helena',
  cpfMascarado: '***.444.777-**',
  comandaId: 'TI9-CMD-001',
  dataNascimento: '1985-03-12',
};

async function criarVenda(key: string): Promise<string> {
  const r = await registrarVenda({
    terminalId: PREFIXO,
    idempotencyKey: key,
    cliente: adulto,
    linhas: [{ produtoId: idAgua, quantidade: 1 }],
  });
  if (r.status !== 'registrada' && r.status !== 'existente') throw new Error(`status ${r.status}`);
  return r.venda.id;
}

describe.skipIf(!temDb)('fila de envio (integração, requer Postgres)', () => {
  beforeAll(async () => {
    await prisma.produto.create({
      data: {
        id: idAgua,
        ti9Id: `${PREFIXO}-t-agua`,
        nome: 'Água Teste Fila',
        precoCentavos: 600,
        codigoBarras: `${PREFIXO}-ean`,
        categoria: 'Teste',
      },
    });
  });

  afterEach(() => {
    env.TI9_MOCK_FALHA_PCT = 0;
    env.FILA_MAX_TENTATIVAS = 5;
  });

  afterAll(async () => {
    await prisma.venda.deleteMany({ where: { terminalId: PREFIXO } });
    await prisma.produto.deleteMany({ where: { id: idAgua } });
    await prisma.$disconnect();
  });

  it('envia com sucesso: pendente -> enviado com comprovante', async () => {
    const id = await criarVenda(`${PREFIXO}-ok`);
    await processarFilaUmaVez();
    const v = await prisma.venda.findUniqueOrThrow({ where: { id } });
    expect(v.statusEnvio).toBe('enviado');
    expect(v.comprovanteTi9).toBeTruthy();
    expect(v.enviadoEm).not.toBeNull();
  });

  it('falha: reenfileira como pendente com backoff', async () => {
    const id = await criarVenda(`${PREFIXO}-falha`);
    env.TI9_MOCK_FALHA_PCT = 100;
    await processarFilaUmaVez();
    const v = await prisma.venda.findUniqueOrThrow({ where: { id } });
    expect(v.statusEnvio).toBe('pendente');
    expect(v.tentativas).toBe(1);
    expect(v.proximaTentativaEm).not.toBeNull();
    expect(v.proximaTentativaEm!.getTime()).toBeGreaterThan(Date.now());
  });

  it('atinge o máximo de tentativas: vira erro', async () => {
    const id = await criarVenda(`${PREFIXO}-erro`);
    env.TI9_MOCK_FALHA_PCT = 100;
    env.FILA_MAX_TENTATIVAS = 1;
    // 1ª falha -> tentativas 1 (>= max 1) -> erro
    await processarFilaUmaVez();
    const v = await prisma.venda.findUniqueOrThrow({ where: { id } });
    expect(v.statusEnvio).toBe('erro');
    expect(v.tentativas).toBe(1);
  });

  it('reenvio manual: erro -> pendente e depois envia', async () => {
    const id = await criarVenda(`${PREFIXO}-reenvio`);
    env.TI9_MOCK_FALHA_PCT = 100;
    env.FILA_MAX_TENTATIVAS = 1;
    await processarFilaUmaVez(); // vira erro
    expect((await prisma.venda.findUniqueOrThrow({ where: { id } })).statusEnvio).toBe('erro');

    const r = await reenviarVenda(id);
    expect(r.status).toBe('reenfileirada');

    env.TI9_MOCK_FALHA_PCT = 0; // agora o Ti9 aceita
    await processarFilaUmaVez();
    expect((await prisma.venda.findUniqueOrThrow({ where: { id } })).statusEnvio).toBe('enviado');
  });

  it('cancelamento: pendente -> cancelada; enviado não cancela', async () => {
    const idPendente = await criarVenda(`${PREFIXO}-cancel`);
    const c = await cancelarVenda(idPendente);
    expect(c.status).toBe('cancelada');

    const idEnviado = await criarVenda(`${PREFIXO}-enviado`);
    await processarFilaUmaVez();
    const c2 = await cancelarVenda(idEnviado);
    expect(c2.status).toBe('nao_aplicavel');
  });
});
