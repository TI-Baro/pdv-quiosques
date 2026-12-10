/** Idade em anos completos na data de referência (default: hoje). */
export function calcularIdade(dataNascimentoISO: string, referencia: Date = new Date()): number {
  const n = new Date(dataNascimentoISO);
  let idade = referencia.getFullYear() - n.getFullYear();
  const m = referencia.getMonth() - n.getMonth();
  if (m < 0 || (m === 0 && referencia.getDate() < n.getDate())) idade--;
  return idade;
}
