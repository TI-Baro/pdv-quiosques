import { describe, expect, it } from 'vitest';
import { calcularBackoffMs, statusAposFalha } from './backoff';

describe('calcularBackoffMs', () => {
  it('cresce exponencialmente a partir da base', () => {
    expect(calcularBackoffMs(0, 2000, 300_000)).toBe(2000);
    expect(calcularBackoffMs(1, 2000, 300_000)).toBe(4000);
    expect(calcularBackoffMs(2, 2000, 300_000)).toBe(8000);
  });

  it('respeita o teto', () => {
    expect(calcularBackoffMs(20, 2000, 300_000)).toBe(300_000);
  });
});

describe('statusAposFalha', () => {
  it('reenfileira enquanto houver tentativas', () => {
    expect(statusAposFalha(1, 5)).toBe('pendente');
    expect(statusAposFalha(4, 5)).toBe('pendente');
  });

  it('desiste (erro) ao atingir o máximo', () => {
    expect(statusAposFalha(5, 5)).toBe('erro');
    expect(statusAposFalha(6, 5)).toBe('erro');
  });
});
