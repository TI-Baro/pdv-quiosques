import { afterAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/server';

const app = buildServer();
afterAll(() => app.close());

describe('GET /health', () => {
  it('responde ok com o adapter ativo', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'ok', adapter: 'mock' });
  });
});
