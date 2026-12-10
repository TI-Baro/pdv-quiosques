// Validação de código de barras EAN-13 / EAN-8 pelo dígito verificador (GS1).
// Usado tanto na leitura do totem quanto para gerar os EANs do mock.

function digitoVerificador(corpo: string): number {
  // Soma ponderada 3/1 da direita para a esquerda (padrão GS1).
  let soma = 0;
  for (let i = 0; i < corpo.length; i++) {
    const d = Number(corpo[corpo.length - 1 - i]);
    soma += d * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (soma % 10)) % 10;
}

/** true se o código tem 8 ou 13 dígitos e o verificador confere. */
export function eanValido(codigo: string): boolean {
  if (!/^(\d{8}|\d{13})$/.test(codigo)) return false;
  return digitoVerificador(codigo.slice(0, -1)) === Number(codigo.slice(-1));
}

/** Recebe o corpo (sem o dígito) e devolve o EAN completo com verificador. */
export function comDigitoEan(corpo: string): string {
  return corpo + String(digitoVerificador(corpo));
}
