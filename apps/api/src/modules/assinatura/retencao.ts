import type { FastifyBaseLogger } from 'fastify';
import { env } from '../../config/env';
import { prisma } from '../../db/prisma';

/** Apaga imagens de assinatura além do prazo de retenção (LGPD). Retorna quantas. */
export async function limparAssinaturasAntigas(
  dias: number = env.RETENCAO_ASSINATURA_DIAS,
): Promise<number> {
  const corte = new Date(Date.now() - dias * 24 * 60 * 60 * 1000);
  const r = await prisma.assinatura.deleteMany({ where: { criadoEm: { lt: corte } } });
  return r.count;
}

const UM_DIA_MS = 24 * 60 * 60 * 1000;

/** Agenda a limpeza de assinaturas (diária). Devolve função para parar. */
export function iniciarRetencaoAssinaturas(log: FastifyBaseLogger): () => void {
  const rodar = () =>
    limparAssinaturasAntigas()
      .then((n) => n > 0 && log.info(`Retenção: ${n} assinatura(s) removida(s)`))
      .catch((err) => log.error({ err }, 'limpeza de assinaturas falhou'));
  rodar(); // uma vez no boot
  const timer = setInterval(rodar, UM_DIA_MS);
  timer.unref();
  return () => clearInterval(timer);
}
