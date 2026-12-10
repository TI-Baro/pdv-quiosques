import { env } from '../../config/env';
import type { Ti9Adapter } from './Ti9Adapter';
import { MockTi9Adapter } from './MockTi9Adapter';
import { RealTi9Adapter } from './RealTi9Adapter';

let instancia: Ti9Adapter | null = null;

/** Retorna o adapter Ti9 conforme TI9_ADAPTER (singleton). */
export function getTi9Adapter(): Ti9Adapter {
  if (!instancia) {
    instancia = env.TI9_ADAPTER === 'real' ? new RealTi9Adapter() : new MockTi9Adapter();
  }
  return instancia;
}

export type { Ti9Adapter };
export * from './tipos';
