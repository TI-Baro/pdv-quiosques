// Lógica pura de retry/backoff da fila de envio. Testável sem banco.

/** Atraso (ms) antes da próxima tentativa, com backoff exponencial e teto. */
export function calcularBackoffMs(
  tentativasFeitas: number,
  baseMs: number,
  tetoMs: number,
): number {
  const atraso = baseMs * 2 ** tentativasFeitas;
  return Math.min(atraso, tetoMs);
}

/** Status após uma falha: volta para `pendente` (reenfileira) ou `erro` (desiste). */
export function statusAposFalha(
  tentativasFeitas: number,
  maxTentativas: number,
): 'pendente' | 'erro' {
  return tentativasFeitas >= maxTentativas ? 'erro' : 'pendente';
}
