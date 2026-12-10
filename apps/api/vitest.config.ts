import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Testes de integração compartilham o mesmo Postgres; roda os arquivos em
    // série para não haver corrida entre eles (o worker da fila varre a fila toda).
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      TI9_MOCK_LATENCIA_MS: '0',
      TI9_MOCK_FALHA_PCT: '0',
      // Testes de integração usam este banco quando ele está no ar; sem DB,
      // pulam sozinhos. Respeita um DATABASE_URL já definido no ambiente.
      DATABASE_URL:
        process.env.DATABASE_URL ?? 'postgresql://pdv:pdv@localhost:5440/pdv?schema=public',
    },
  },
});
