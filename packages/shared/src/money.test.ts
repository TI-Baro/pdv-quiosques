import { describe, expect, it } from 'vitest';
import { formatarCentavos } from './money';

// Intl usa espaço não-quebrável entre "R$" e o número; normalizamos para asserção.
const n = (s: string) => s.replace(/ /g, ' ');

describe('formatarCentavos', () => {
  it('formata centavos em BRL', () => {
    expect(n(formatarCentavos(1990))).toBe('R$ 19,90');
  });

  it('zero', () => {
    expect(n(formatarCentavos(0))).toBe('R$ 0,00');
  });

  it('milhar', () => {
    expect(n(formatarCentavos(123456))).toBe('R$ 1.234,56');
  });
});
