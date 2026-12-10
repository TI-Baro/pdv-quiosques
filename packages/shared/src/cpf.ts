// CPF: normalização, validação por dígitos verificadores e máscara (LGPD).
// Nunca expor/logar o CPF completo — usar mascararCpf para exibição.

export function apenasDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}

// Calcula um dígito verificador para a base informada (9 ou 10 dígitos).
function dv(base: string): number {
  const pesoInicial = base.length + 1;
  let soma = 0;
  for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (pesoInicial - i);
  const resto = (soma * 10) % 11;
  return resto === 10 ? 0 : resto;
}

/** true se o CPF (com ou sem máscara) tem 11 dígitos e verificadores válidos. */
export function cpfValido(cpf: string): boolean {
  const d = apenasDigitos(cpf);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false; // rejeita sequências repetidas
  return dv(d.slice(0, 9)) === Number(d[9]) && dv(d.slice(0, 10)) === Number(d[10]);
}

/** Completa um CPF a partir de 9 dígitos base — para dados de teste/mock. */
export function gerarCpf(base9: string): string {
  const d1 = dv(base9);
  const d2 = dv(base9 + d1);
  return base9 + d1 + d2;
}

/** Máscara para exibição: 11144477735 -> "***.444.777-**". */
export function mascararCpf(cpf: string): string {
  const d = apenasDigitos(cpf);
  if (d.length !== 11) return '***';
  return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
}
