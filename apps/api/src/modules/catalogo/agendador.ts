import type { FastifyBaseLogger } from 'fastify';
import { env } from '../../config/env';
import { sincronizarCatalogo } from './catalogo.service';

/**
 * Agenda a sincronização do catálogo por intervalo (env). Devolve uma função
 * para parar o timer. Intervalo 0 = desativado.
 * ponytail: setInterval in-process; teto = instância única (ver CLAUDE.md).
 */
export function iniciarAgendadorCatalogo(log: FastifyBaseLogger): () => void {
  const minutos = env.CATALOGO_SYNC_INTERVALO_MIN;
  if (minutos <= 0) return () => {};

  const timer = setInterval(
    () => {
      sincronizarCatalogo('agendada').catch((err) =>
        log.error({ err }, 'sincronização agendada do catálogo falhou'),
      );
    },
    minutos * 60_000,
  );
  timer.unref();
  log.info(`Agendador de catálogo ativo: a cada ${minutos} min`);
  return () => clearInterval(timer);
}
