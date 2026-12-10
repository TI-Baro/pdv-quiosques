import { describe, expect, it } from 'vitest';
import { calcularIdade } from './idade';

describe('calcularIdade', () => {
  it('conta anos completos', () => {
    expect(calcularIdade('2000-01-01', new Date('2020-01-01'))).toBe(20);
  });

  it('não conta o ano quando o aniversário ainda não chegou', () => {
    expect(calcularIdade('2000-06-15', new Date('2020-06-14'))).toBe(19);
    expect(calcularIdade('2000-06-15', new Date('2020-06-15'))).toBe(20);
  });

  it('menor de idade', () => {
    expect(calcularIdade('2010-05-14', new Date('2026-12-09'))).toBe(16);
  });
});
