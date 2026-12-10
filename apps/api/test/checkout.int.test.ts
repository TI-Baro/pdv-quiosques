import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarSupervisor, definirPinSupervisor } from '../src/auth/supervisor.service';
import { criarTerminal } from '../src/auth/terminal.service';
import { prisma } from '../src/db/prisma';
import { criarSessao } from '../src/modules/identidade/sessao';
import { buildServer } from '../src/server';

const temDb = await prisma.$queryRaw`SELECT 1`.then(() => true).catch(() => false);

const PREFIXO = `testchk-${Date.now()}`;
const idAgua = `${PREFIXO}-agua`;
const idVinho = `${PREFIXO}-vinho`;
const assinaturaOk = Buffer.alloc(1000, 7).toString('base64');
const assinaturaPequena = Buffer.alloc(20, 1).toString('base64');

let app: FastifyInstance;
let token = '';
let terminalId = '';
let supId = '';

function sessao(dataNascimento: string) {
  return criarSessao(
    {
      clienteRef: 'TI9-CLI-001',
      comandaId: 'TI9-CMD-001',
      dataNascimento,
      primeiroNome: 'Helena',
      cpfMascarado: '***.444.777-**',
    },
    60_000,
  );
}

function fechar(body: Record<string, unknown>, comToken = true) {
  return app.inject({
    method: 'POST',
    url: '/api/vendas',
    headers: comToken ? { authorization: `Bearer ${token}` } : {},
    payload: body,
  });
}

describe.skipIf(!temDb)('fechar venda (integração HTTP)', () => {
  beforeAll(async () => {
    app = buildServer();
    await app.ready();
    await prisma.produto.createMany({
      data: [
        { id: idAgua, ti9Id: `${PREFIXO}-ta`, nome: 'Água Chk', precoCentavos: 600, codigoBarras: `${PREFIXO}-ea`, categoria: 'Teste' },
        { id: idVinho, ti9Id: `${PREFIXO}-tv`, nome: 'Vinho Chk', precoCentavos: 14900, codigoBarras: `${PREFIXO}-ev`, categoria: 'Teste', restritoIdade: true, exigeLiberacao: true },
      ],
    });
    const t = await criarTerminal(`Term ${PREFIXO}`, 'Bar');
    token = t.token;
    terminalId = t.terminal.id;
    const sup = await criarSupervisor(`Sup ${PREFIXO}`);
    supId = sup.id;
    await definirPinSupervisor(sup.id, '4321');
  });

  afterAll(async () => {
    await prisma.venda.deleteMany({ where: { terminalId } });
    await prisma.auditoria.deleteMany({ where: { terminalId } });
    await prisma.produto.deleteMany({ where: { id: { in: [idAgua, idVinho] } } });
    await prisma.supervisor.delete({ where: { id: supId } }).catch(() => {});
    await prisma.terminal.delete({ where: { id: terminalId } }).catch(() => {});
    await app.close();
    await prisma.$disconnect();
  });

  it('sem token de terminal → 401', async () => {
    const res = await fechar(
      { sessaoToken: 'x', idempotencyKey: `${PREFIXO}-no`, linhas: [{ produtoId: idAgua, quantidade: 1 }], assinaturaBase64: assinaturaOk },
      false,
    );
    expect(res.statusCode).toBe(401);
  });

  it('fecha com sucesso: grava venda, assinatura e hash', async () => {
    const res = await fechar({
      sessaoToken: sessao('1985-03-12'),
      idempotencyKey: `${PREFIXO}-k1`,
      linhas: [{ produtoId: idAgua, quantidade: 2 }],
      assinaturaBase64: assinaturaOk,
    });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.status).toBe('ok');
    expect(body.totalCentavos).toBe(1200);
    expect(body.hash).toMatch(/^[0-9a-f]{64}$/);

    const venda = await prisma.venda.findUniqueOrThrow({
      where: { idempotencyKey: `${PREFIXO}-k1` },
      include: { assinatura: true },
    });
    expect(venda.hashComprovante).toBe(body.hash);
    expect(venda.assinatura).not.toBeNull();
    expect(venda.statusEnvio).toBe('pendente');
  });

  it('sem sessão (CPF opcional): fecha e fica fora da fila do Ti9', async () => {
    const res = await fechar({
      idempotencyKey: `${PREFIXO}-semid`,
      linhas: [{ produtoId: idAgua, quantidade: 1 }],
      assinaturaBase64: assinaturaOk,
      cpf: '11144477735',
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().status).toBe('ok');
    const venda = await prisma.venda.findUniqueOrThrow({ where: { idempotencyKey: `${PREFIXO}-semid` } });
    expect(venda.statusEnvio).toBe('aguardando_identificacao');
    expect(venda.comandaId).toBe('');
    expect(venda.clienteCpfMascarado).toBe('***.444.777-**');
  });

  it('retry com a mesma chave (sessão já encerrada) → existente', async () => {
    const res = await fechar({
      sessaoToken: 'sessao-ja-morta',
      idempotencyKey: `${PREFIXO}-k1`,
      linhas: [{ produtoId: idAgua, quantidade: 2 }],
      assinaturaBase64: assinaturaOk,
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().status).toBe('existente');
  });

  it('assinatura muito pequena → 422', async () => {
    const res = await fechar({
      sessaoToken: sessao('1985-03-12'),
      idempotencyKey: `${PREFIXO}-k2`,
      linhas: [{ produtoId: idAgua, quantidade: 1 }],
      assinaturaBase64: assinaturaPequena,
    });
    expect(res.statusCode).toBe(422);
    expect(res.json().status).toBe('assinatura_invalida');
  });

  it('menor de idade com item restrito → 422 bloqueada', async () => {
    const res = await fechar({
      sessaoToken: sessao('2010-05-14'),
      idempotencyKey: `${PREFIXO}-k3`,
      linhas: [{ produtoId: idVinho, quantidade: 1 }],
      assinaturaBase64: assinaturaOk,
    });
    expect(res.statusCode).toBe(422);
    expect(res.json().status).toBe('bloqueada');
  });

  it('item que exige liberação: 409 sem PIN, 201 com PIN correto, 403 com PIN errado', async () => {
    const semPin = await fechar({
      sessaoToken: sessao('1985-03-12'),
      idempotencyKey: `${PREFIXO}-k4`,
      linhas: [{ produtoId: idVinho, quantidade: 1 }],
      assinaturaBase64: assinaturaOk,
    });
    expect(semPin.statusCode).toBe(409);
    expect(semPin.json().status).toBe('liberacao_necessaria');

    const pinErrado = await fechar({
      sessaoToken: sessao('1985-03-12'),
      idempotencyKey: `${PREFIXO}-k5`,
      linhas: [{ produtoId: idVinho, quantidade: 1 }],
      assinaturaBase64: assinaturaOk,
      pinSupervisor: '0000',
    });
    expect(pinErrado.statusCode).toBe(403);

    const comPin = await fechar({
      sessaoToken: sessao('1985-03-12'),
      idempotencyKey: `${PREFIXO}-k6`,
      linhas: [{ produtoId: idVinho, quantidade: 1 }],
      assinaturaBase64: assinaturaOk,
      pinSupervisor: '4321',
    });
    expect(comPin.statusCode).toBe(201);
    expect(comPin.json().status).toBe('ok');
  });
});
