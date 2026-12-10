import { describe, expect, it } from 'vitest';
import { comDigitoEan, eanValido } from './ean';

describe('eanValido', () => {
  it('aceita EAN-13 válido', () => {
    expect(eanValido('4006381333931')).toBe(true);
  });

  it('aceita EAN-8 válido', () => {
    expect(eanValido('96385074')).toBe(true);
  });

  it('rejeita dígito verificador errado', () => {
    expect(eanValido('4006381333930')).toBe(false);
  });

  it('rejeita comprimento inválido ou não-numérico', () => {
    expect(eanValido('123')).toBe(false);
    expect(eanValido('40063813339A1')).toBe(false);
  });
});

describe('comDigitoEan', () => {
  it('gera um EAN que passa na validação', () => {
    const ean = comDigitoEan('789843100001');
    expect(ean).toHaveLength(13);
    expect(eanValido(ean)).toBe(true);
  });
});
