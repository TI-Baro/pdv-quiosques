// Cliente HTTP do totem. Autentica como dispositivo (token de terminal).

const TOKEN_KEY = 'pdv_terminal_token';

export function getTerminalToken(): string {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setTerminalToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token.trim());
  } catch {
    /* ignore */
  }
}

export interface Resposta<T = unknown> {
  ok: boolean;
  status: number;
  body: T;
}

async function req<T = unknown>(path: string, opts: RequestInit = {}): Promise<Resposta<T>> {
  try {
    const res = await fetch(`/api${path}`, {
      ...opts,
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${getTerminalToken()}`,
        ...(opts.headers ?? {}),
      },
    });
    const body = (await res.json().catch(() => null)) as T;
    return { ok: res.ok, status: res.status, body };
  } catch {
    return { ok: false, status: 0, body: null as T };
  }
}

export type IdentificadorCliente = { tipo: 'cpf' | 'socio'; valor: string };

export const api = {
  buscarProduto: (ean: string) =>
    req(`/catalogo/produtos/codigo/${encodeURIComponent(ean)}`),
  buscarProdutosPorNome: (termo: string) =>
    req(`/catalogo/produtos?busca=${encodeURIComponent(termo)}`),
  iniciarIdentificacao: (identificador: IdentificadorCliente) =>
    req('/identidade/iniciar', { method: 'POST', body: JSON.stringify({ identificador }) }),
  verificar: (identificador: IdentificadorCliente, resposta: Record<string, string>) =>
    req('/identidade/verificar', { method: 'POST', body: JSON.stringify({ identificador, resposta }) }),
  fechar: (payload: Record<string, unknown>) =>
    req('/vendas', { method: 'POST', body: JSON.stringify(payload) }),
  chamarAtendente: () => req('/chamados', { method: 'POST', body: JSON.stringify({}) }),
};
