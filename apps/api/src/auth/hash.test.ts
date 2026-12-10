import { describe, expect, it } from 'vitest';
import { gerarToken, hashPin, hashToken, verificarPinHash } from './hash';

describe('hashToken / gerarToken', () => {
  it('hash é determinístico', () => {
    expect(hashToken('abc')).toBe(hashToken('abc'));
    expect(hashToken('abc')).not.toBe(hashToken('abd'));
  });
  it('token tem entropia suficiente', () => {
    const t = gerarToken();
    expect(t.length).toBeGreaterThanOrEqual(40);
    expect(gerarToken()).not.toBe(t);
  });
});

describe('hashPin / verificarPinHash (scrypt)', () => {
  it('verifica o PIN correto e rejeita o errado', async () => {
    const h = await hashPin('4321');
    expect(h).toContain(':'); // sal:hash
    expect(await verificarPinHash('4321', h)).toBe(true);
    expect(await verificarPinHash('0000', h)).toBe(false);
  });
});
