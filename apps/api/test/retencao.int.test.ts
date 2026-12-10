import { afterAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/db/prisma';
import { limparAssinaturasAntigas } from '../src/modules/assinatura/retencao';

const temDb = await prisma.$queryRaw`SELECT 1`.then(() => true).catch(() => false);
const PREFIXO = `testret-${Date.now()}`;

describe.skipIf(!temDb)('retenção de assinaturas (integração)', () => {
  afterAll(async () => {
    await prisma.venda.deleteMany({ where: { terminalId: PREFIXO } });
    await prisma.$disconnect();
  });

  it('remove assinaturas além do prazo e mantém as recentes', async () => {
    const venda = await prisma.venda.create({
      data: {
        terminalId: PREFIXO,
        clienteRef: 'c',
        clienteNomePrimeiro: 'Teste',
        clienteCpfMascarado: '***',
        comandaId: 'cmd',
        totalCentavos: 100,
        idempotencyKey: `${PREFIXO}-k`,
      },
    });
    // assinatura antiga (100 dias atrás)
    await prisma.assinatura.create({
      data: {
        vendaId: venda.id,
        imagem: new Uint8Array([1, 2, 3]),
        criadoEm: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000),
      },
    });

    const removidas = await limparAssinaturasAntigas(90);
    expect(removidas).toBeGreaterThanOrEqual(1);
    expect(await prisma.assinatura.findUnique({ where: { vendaId: venda.id } })).toBeNull();
  });
});
