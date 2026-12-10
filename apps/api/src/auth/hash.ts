import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

/** Hash de token de alta entropia (lookup direto). sha256 basta. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Gera um token aleatório url-safe para o terminal. */
export function gerarToken(): string {
  return randomBytes(32).toString('base64url');
}

// PIN é de baixa entropia → hash lento com sal (scrypt). Formato: "sal:hash".
export async function hashPin(pin: string): Promise<string> {
  const sal = randomBytes(16);
  const derivado = (await scryptAsync(pin, sal, 64)) as Buffer;
  return `${sal.toString('hex')}:${derivado.toString('hex')}`;
}

export async function verificarPinHash(pin: string, armazenado: string): Promise<boolean> {
  const [salHex, hashHex] = armazenado.split(':');
  if (!salHex || !hashHex) return false;
  const derivado = (await scryptAsync(pin, Buffer.from(salHex, 'hex'), 64)) as Buffer;
  const esperado = Buffer.from(hashHex, 'hex');
  return derivado.length === esperado.length && timingSafeEqual(derivado, esperado);
}
