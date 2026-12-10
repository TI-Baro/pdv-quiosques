import type { FastifyBaseLogger } from 'fastify';
import { getTi9Adapter } from '../../adapters/ti9';
import { env } from '../../config/env';
import { prisma } from '../../db/prisma';
import { calcularBackoffMs, statusAposFalha } from './backoff';

export interface ResumoCiclo {
  processadas: number;
  enviadas: number;
  falhas: number;
}

/**
 * Processa um lote da fila: envia cada venda pendente ao Ti9 reaproveitando a
 * `idempotencyKey` (Ti9 nunca duplica o lançamento). Sucesso → `enviado`;
 * falha → backoff e `pendente`, ou `erro` após o máximo de tentativas.
 */
export async function processarFilaUmaVez(log?: FastifyBaseLogger): Promise<ResumoCiclo> {
  const agora = new Date();
  const pendentes = await prisma.venda.findMany({
    where: {
      statusEnvio: { in: ['pendente', 'enviando'] },
      OR: [{ proximaTentativaEm: null }, { proximaTentativaEm: { lte: agora } }],
    },
    orderBy: { criadoEm: 'asc' },
    take: env.FILA_LOTE,
    include: { itens: true },
  });

  const adapter = getTi9Adapter();
  const resumo: ResumoCiclo = { processadas: 0, enviadas: 0, falhas: 0 };

  for (const venda of pendentes) {
    resumo.processadas++;
    await prisma.venda.update({ where: { id: venda.id }, data: { statusEnvio: 'enviando' } });

    try {
      const resultado = await adapter.lancarConsumo({
        comandaIdTi9: venda.comandaId,
        idempotencyKey: venda.idempotencyKey,
        itens: venda.itens.map((i) => ({
          produtoIdTi9: i.produtoTi9Id,
          quantidade: i.quantidade,
          precoCentavos: i.precoCentavosSnapshot,
        })),
      });
      await prisma.venda.update({
        where: { id: venda.id },
        data: {
          statusEnvio: 'enviado',
          enviadoEm: new Date(),
          comprovanteTi9: resultado.comprovanteTi9 ?? null,
          erroMsg: null,
        },
      });
      resumo.enviadas++;
    } catch (erro) {
      const tentativas = venda.tentativas + 1;
      const status = statusAposFalha(tentativas, env.FILA_MAX_TENTATIVAS);
      const proximaTentativaEm =
        status === 'pendente'
          ? new Date(
              Date.now() +
                calcularBackoffMs(tentativas, env.FILA_BACKOFF_BASE_MS, env.FILA_BACKOFF_MAX_MS),
            )
          : null;
      await prisma.venda.update({
        where: { id: venda.id },
        data: {
          statusEnvio: status,
          tentativas,
          proximaTentativaEm,
          erroMsg: erro instanceof Error ? erro.message : String(erro),
        },
      });
      resumo.falhas++;
      log?.warn({ vendaId: venda.id, tentativas, status }, 'falha ao enviar venda ao Ti9');
    }
  }

  return resumo;
}

/** Reenvio manual (supervisor) de uma venda com erro: volta para a fila agora. */
export async function reenviarVenda(id: string) {
  const venda = await prisma.venda.findUnique({ where: { id } });
  if (!venda) return { status: 'nao_encontrada' as const };
  if (venda.statusEnvio !== 'erro') return { status: 'nao_aplicavel' as const, venda };
  const atualizada = await prisma.venda.update({
    where: { id },
    data: { statusEnvio: 'pendente', tentativas: 0, proximaTentativaEm: null, erroMsg: null },
  });
  return { status: 'reenfileirada' as const, venda: atualizada };
}

/** Cancelamento (supervisor) de venda ainda não enviada. */
export async function cancelarVenda(id: string) {
  const venda = await prisma.venda.findUnique({ where: { id } });
  if (!venda) return { status: 'nao_encontrada' as const };
  if (venda.statusEnvio === 'enviado' || venda.statusEnvio === 'enviando') {
    return { status: 'nao_aplicavel' as const, venda };
  }
  const atualizada = await prisma.venda.update({
    where: { id },
    data: { statusEnvio: 'cancelada' },
  });
  return { status: 'cancelada' as const, venda: atualizada };
}
