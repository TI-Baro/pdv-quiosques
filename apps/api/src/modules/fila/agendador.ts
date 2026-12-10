import type { FastifyBaseLogger } from 'fastify';
import { env } from '../../config/env';
import { processarFilaUmaVez } from './fila.service';

/**
 * Worker da fila de envio: processa um lote a cada intervalo. Devolve função
 * para parar. Evita ciclos sobrepostos com um flag.
 * ponytail: worker in-process; teto = instância única (ver CLAUDE.md).
 */
export function iniciarWorkerFila(log: FastifyBaseLogger): () => void {
  let rodando = false;
  const timer = setInterval(() => {
    if (rodando) return;
    rodando = true;
    processarFilaUmaVez(log)
      .catch((err) => log.error({ err }, 'ciclo da fila falhou'))
      .finally(() => {
        rodando = false;
      });
  }, env.FILA_INTERVALO_MS);
  timer.unref();
  log.info(`Worker da fila de envio ativo: a cada ${env.FILA_INTERVALO_MS}ms`);
  return () => clearInterval(timer);
}
