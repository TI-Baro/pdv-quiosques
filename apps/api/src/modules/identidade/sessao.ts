import { randomUUID } from 'node:crypto';

// Sessão de identidade verificada. Guardada SÓ no servidor; o totem recebe
// apenas um token opaco. Assim o CPF/data de nascimento nunca ficam no cliente.
// ponytail: store em memória; teto = instância única (sessão se perde no
// restart, o cliente re-verifica). Upgrade = Redis/DB se houver múltiplas APIs.
export interface SessaoVerificada {
  clienteRef: string;
  comandaId: string;
  dataNascimento: string; // para a regra de idade no fechamento
  primeiroNome: string;
  cpfMascarado: string;
  expiraEm: number;
}

const sessoes = new Map<string, SessaoVerificada>();

export function criarSessao(
  dados: Omit<SessaoVerificada, 'expiraEm'>,
  ttlMs: number,
): string {
  const token = randomUUID();
  sessoes.set(token, { ...dados, expiraEm: Date.now() + ttlMs });
  return token;
}

export function lerSessao(token: string): SessaoVerificada | null {
  const s = sessoes.get(token);
  if (!s) return null;
  if (Date.now() > s.expiraEm) {
    sessoes.delete(token);
    return null;
  }
  return s;
}

export function encerrarSessao(token: string): void {
  sessoes.delete(token);
}
