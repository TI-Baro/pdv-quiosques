// Cliente HTTP do painel. Usa cookie de sessão (credentials: include).

async function req(path: string, opts: RequestInit = {}) {
  // content-type JSON só quando há corpo: Fastify recusa POST vazio com esse header (400).
  const res = await fetch(`/api/painel${path}`, {
    credentials: 'include',
    headers: { ...(opts.body ? { 'content-type': 'application/json' } : {}), ...(opts.headers ?? {}) },
    ...opts,
  });
  const body = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, body };
}

export const painelApi = {
  login: () => req('/login', { method: 'POST', body: '{}' }),
  logout: () => req('/logout', { method: 'POST' }),
  eu: () => req('/eu'),
  vendas: (q: Record<string, string>) => req(`/vendas?${new URLSearchParams(q).toString()}`),
  reenviar: (id: string) => req(`/vendas/${id}/reenviar`, { method: 'POST' }),
  cancelar: (id: string) => req(`/vendas/${id}/cancelar`, { method: 'POST' }),
  chamados: () => req('/chamados'),
  atender: (id: string) => req(`/chamados/${id}/atender`, { method: 'POST' }),
  terminais: () => req('/terminais'),
  criarTerminal: (nome: string, local: string) =>
    req('/terminais', { method: 'POST', body: JSON.stringify({ nome, local }) }),
  revogarTerminal: (id: string) => req(`/terminais/${id}/revogar`, { method: 'POST' }),
  regerarToken: (id: string) => req(`/terminais/${id}/regerar-token`, { method: 'POST' }),
  definirPin: (id: string, pin: string) =>
    req(`/supervisores/${id}/pin`, { method: 'POST', body: JSON.stringify({ pin }) }),
  config: () => req('/config'),
  salvarConfig: (d: Record<string, number>) => req('/config', { method: 'PUT', body: JSON.stringify(d) }),
  auditoria: () => req('/auditoria'),
};

async function catReq(path: string, opts: RequestInit = {}) {
  const res = await fetch(`/api/catalogo${path}`, {
    credentials: 'include',
    headers: { ...(opts.body ? { 'content-type': 'application/json' } : {}), ...(opts.headers ?? {}) },
    ...opts,
  });
  const body = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, body };
}

export const catalogoApi = {
  produtos: () => catReq('/produtos'),
  sincronizacao: () => catReq('/sincronizacao'),
  sincronizar: () => catReq('/sincronizar', { method: 'POST' }),
  flags: (id: string, flags: { restritoIdade?: boolean; exigeLiberacao?: boolean }) =>
    catReq(`/produtos/${id}/flags`, { method: 'PATCH', body: JSON.stringify(flags) }),
};
