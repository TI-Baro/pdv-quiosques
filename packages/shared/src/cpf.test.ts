import { describe, expect, it } from 'vitest';
import { cpfValido, gerarCpf, mascararCpf } from './cpf';

describe('cpfValido', () => {
  it('aceita CPF válido (com e sem máscara)', () => {
    expect(cpfValido('11144477735')).toBe(true);
    expect(cpfValido('111.444.777-35')).toBe(true);
  });

  it('rejeita verificador errado', () => {
    expect(cpfValido('11144477700')).toBe(false);
  });

  it('rejeita sequência repetida e comprimento inválido', () => {
    expect(cpfValido('00000000000')).toBe(false);
    expect(cpfValido('123')).toBe(false);
  });
});

describe('gerarCpf', () => {
  it('completa um CPF que passa na validação', () => {
    const cpf = gerarCpf('111444777');
    expect(cpf).toBe('11144477735');
    expect(cpfValido(cpf)).toBe(true);
  });
});

describe('mascararCpf', () => {
  it('esconde começo e verificadores', () => {
    expect(mascararCpf('11144477735')).toBe('***.444.777-**');
  });
});
