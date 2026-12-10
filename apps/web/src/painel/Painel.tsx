import { formatarCentavos } from '@pdv/shared';
import { useCallback, useEffect, useState } from 'react';
import { catalogoApi, painelApi } from './api';
import logoBaroneza from '../ds/assets/images/logo-baroneza.svg';
import logoBaronezaBege from '../ds/assets/images/logo-baroneza-bege.svg';

type Aba = 'vendas' | 'chamados' | 'catalogo' | 'terminais' | 'limites' | 'auditoria';
interface Supervisor {
  id: string;
  nome: string;
}

const cores = {
  pendente: 'var(--neutral-700)',
  enviando: 'var(--alert-500)',
  enviado: 'var(--success-500)',
  erro: 'var(--error-500)',
  cancelada: 'var(--neutral-600)',
} as Record<string, string>;

export function PainelHome() {
  const [sup, setSup] = useState<Supervisor | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [aba, setAba] = useState<Aba>('vendas');

  useEffect(() => {
    painelApi.eu().then((r) => {
      if (r.ok) setSup(r.body as Supervisor);
      setCarregando(false);
    });
  }, []);

  async function entrar() {
    const r = await painelApi.login();
    if (r.ok) setSup(r.body as Supervisor);
  }
  async function sair() {
    await painelApi.logout();
    setSup(null);
  }

  if (carregando) return <Centro>Carregando…</Centro>;
  if (!sup) return <Login onEntrar={entrar} />;

  return (
    <div style={{ minHeight: '100%', background: 'var(--surface-page)' }}>
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '16px 28px',
          background: 'var(--surface-brand)',
          color: 'var(--white)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <img src={logoBaronezaBege} alt="Quinta da Baroneza" style={{ height: 32, width: 'auto', display: 'block' }} />
          <strong style={{ fontFamily: 'var(--font-display)', letterSpacing: '0.04em' }}>Painel</strong>
        </div>
        <span style={{ fontSize: 14 }}>
          {sup.nome}{' '}
          <button onClick={sair} style={{ ...linkBtn, color: 'var(--white)' }}>
            sair
          </button>
        </span>
      </header>

      <nav style={{ display: 'flex', gap: 8, padding: '12px 28px', borderBottom: '1px solid var(--border-subtle)' }}>
        {(['vendas', 'chamados', 'catalogo', 'terminais', 'limites', 'auditoria'] as Aba[]).map((a) => (
          <button
            key={a}
            onClick={() => setAba(a)}
            style={{
              padding: '8px 18px',
              borderRadius: 'var(--radius-pill)',
              border: 'none',
              cursor: 'pointer',
              textTransform: 'capitalize',
              fontWeight: 'var(--weight-bold)',
              background: aba === a ? 'var(--green-500)' : 'var(--neutral-400)',
              color: aba === a ? 'var(--white)' : 'var(--green-500)',
            }}
          >
            {a}
          </button>
        ))}
      </nav>

      <div style={{ padding: 28, maxWidth: 1100, margin: '0 auto' }}>
        {aba === 'vendas' && <Vendas />}
        {aba === 'chamados' && <Chamados />}
        {aba === 'catalogo' && <Catalogo />}
        {aba === 'terminais' && <Terminais />}
        {aba === 'limites' && <Limites supId={sup.id} />}
        {aba === 'auditoria' && <AuditoriaView />}
      </div>
    </div>
  );
}

// ─── Vendas ───────────────────────────────────────────────────────────────
function Vendas() {
  const [vendas, setVendas] = useState<Record<string, unknown>[]>([]);
  const [status, setStatus] = useState('');

  const carregar = useCallback(async () => {
    const r = await painelApi.vendas(status ? { status } : {});
    if (r.ok) setVendas(r.body as Record<string, unknown>[]);
  }, [status]);
  useEffect(() => {
    carregar();
  }, [carregar]);

  return (
    <Secao titulo="Vendas do dia" acao={<Botao onClick={carregar}>Atualizar</Botao>}>
      <div style={{ marginBottom: 12 }}>
        <label style={{ fontSize: 14, color: 'var(--text-muted)' }}>Status: </label>
        <select value={status} onChange={(e) => setStatus(e.target.value)} style={input}>
          <option value="">todos</option>
          {['pendente', 'enviando', 'enviado', 'erro', 'cancelada'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <Tabela cabecalho={['Hora', 'Cliente', 'Itens', 'Total', 'Status', 'Ações']}>
        {vendas.map((v) => {
          const st = v.statusEnvio as string;
          return (
            <tr key={v.id as string}>
              <Td>{new Date(v.criadoEm as string).toLocaleTimeString('pt-BR')}</Td>
              <Td>
                {v.clienteNomePrimeiro as string}
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{v.clienteCpfMascarado as string}</div>
              </Td>
              <Td>{(v.itens as unknown[]).length}</Td>
              <Td>{formatarCentavos(v.totalCentavos as number)}</Td>
              <Td>
                <span style={{ color: cores[st], fontWeight: 'var(--weight-bold)' }}>{st}</span>
              </Td>
              <Td>
                {st === 'erro' && (
                  <button style={linkBtn} onClick={() => painelApi.reenviar(v.id as string).then(carregar)}>
                    reenviar
                  </button>
                )}
                {(st === 'pendente' || st === 'erro') && (
                  <button
                    style={{ ...linkBtn, color: 'var(--error-700)' }}
                    onClick={() => painelApi.cancelar(v.id as string).then(carregar)}
                  >
                    cancelar
                  </button>
                )}
              </Td>
            </tr>
          );
        })}
      </Tabela>
      {vendas.length === 0 && <Vazio>Nenhuma venda para o filtro.</Vazio>}
    </Secao>
  );
}

// ─── Chamados ─────────────────────────────────────────────────────────────
function Chamados() {
  const [chamados, setChamados] = useState<Record<string, unknown>[]>([]);
  const carregar = useCallback(async () => {
    const r = await painelApi.chamados();
    if (r.ok) setChamados(r.body as Record<string, unknown>[]);
  }, []);
  useEffect(() => {
    carregar();
    const t = setInterval(carregar, 10_000);
    return () => clearInterval(t);
  }, [carregar]);

  return (
    <Secao titulo="Chamados em aberto" acao={<Botao onClick={carregar}>Atualizar</Botao>}>
      {chamados.length === 0 ? (
        <Vazio>Nenhum chamado em aberto.</Vazio>
      ) : (
        chamados.map((c) => (
          <div key={c.id as string} style={cartao}>
            <div>
              <strong>Terminal {(c.terminalId as string).slice(0, 8)}</strong>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                {new Date(c.criadoEm as string).toLocaleTimeString('pt-BR')}
              </div>
            </div>
            <Botao onClick={() => painelApi.atender(c.id as string).then(carregar)}>Atender</Botao>
          </div>
        ))
      )}
    </Secao>
  );
}

// ─── Catálogo ─────────────────────────────────────────────────────────────
function Catalogo() {
  const [produtos, setProdutos] = useState<Record<string, unknown>[]>([]);
  const [sync, setSync] = useState<string>('');

  const carregar = useCallback(async () => {
    const [p, s] = await Promise.all([catalogoApi.produtos(), catalogoApi.sincronizacao()]);
    if (p.ok) setProdutos(p.body as Record<string, unknown>[]);
    const sb = s.body as { concluidaEm?: string; status?: string };
    setSync(sb?.concluidaEm ? new Date(sb.concluidaEm).toLocaleString('pt-BR') : (sb?.status ?? '—'));
  }, []);
  useEffect(() => {
    carregar();
  }, [carregar]);

  async function toggle(id: string, campo: 'restritoIdade' | 'exigeLiberacao', valor: boolean) {
    await catalogoApi.flags(id, { [campo]: valor });
    carregar();
  }

  return (
    <Secao
      titulo="Catálogo"
      acao={<Botao onClick={() => catalogoApi.sincronizar().then(carregar)}>Sincronizar agora</Botao>}
    >
      <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Última sincronização: {sync}</p>
      <Tabela cabecalho={['Produto', 'Categoria', 'Preço', 'Restrito', 'Exige liberação']}>
        {produtos.map((p) => (
          <tr key={p.id as string}>
            <Td>{p.nome as string}</Td>
            <Td>{p.categoria as string}</Td>
            <Td>{formatarCentavos(p.precoCentavos as number)}</Td>
            <Td>
              <input
                type="checkbox"
                checked={p.restritoIdade as boolean}
                onChange={(e) => toggle(p.id as string, 'restritoIdade', e.target.checked)}
              />
            </Td>
            <Td>
              <input
                type="checkbox"
                checked={p.exigeLiberacao as boolean}
                onChange={(e) => toggle(p.id as string, 'exigeLiberacao', e.target.checked)}
              />
            </Td>
          </tr>
        ))}
      </Tabela>
    </Secao>
  );
}

// ─── Terminais ────────────────────────────────────────────────────────────
function Terminais() {
  const [terminais, setTerminais] = useState<Record<string, unknown>[]>([]);
  const [nome, setNome] = useState('');
  const [local, setLocal] = useState('');
  const [tokenNovo, setTokenNovo] = useState('');

  const carregar = useCallback(async () => {
    const r = await painelApi.terminais();
    if (r.ok) setTerminais(r.body as Record<string, unknown>[]);
  }, []);
  useEffect(() => {
    carregar();
  }, [carregar]);

  async function criar() {
    const r = await painelApi.criarTerminal(nome, local);
    if (r.ok) {
      setTokenNovo((r.body as { token: string }).token);
      setNome('');
      setLocal('');
      carregar();
    }
  }

  return (
    <Secao titulo="Terminais">
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <input placeholder="nome" value={nome} onChange={(e) => setNome(e.target.value)} style={input} />
        <input placeholder="local" value={local} onChange={(e) => setLocal(e.target.value)} style={input} />
        <Botao onClick={criar} disabled={!nome || !local}>
          Criar terminal
        </Botao>
      </div>
      {tokenNovo && (
        <div style={{ ...cartao, background: 'var(--alert-100)', display: 'block' }}>
          <strong>Token (copie agora, não será mostrado de novo):</strong>
          <div style={{ fontFamily: 'var(--font-mono)', wordBreak: 'break-all', marginTop: 6 }}>{tokenNovo}</div>
          <button style={linkBtn} onClick={() => setTokenNovo('')}>
            ok, copiei
          </button>
        </div>
      )}
      <Tabela cabecalho={['Nome', 'Local', 'Ativo', 'Ações']}>
        {terminais.map((t) => (
          <tr key={t.id as string}>
            <Td>{t.nome as string}</Td>
            <Td>{t.local as string}</Td>
            <Td>{(t.ativo as boolean) ? 'sim' : 'não'}</Td>
            <Td>
              <button
                style={linkBtn}
                onClick={() => painelApi.regerarToken(t.id as string).then((r) => setTokenNovo((r.body as { token: string }).token))}
              >
                regerar token
              </button>
              {(t.ativo as boolean) && (
                <button
                  style={{ ...linkBtn, color: 'var(--error-700)' }}
                  onClick={() => painelApi.revogarTerminal(t.id as string).then(carregar)}
                >
                  revogar
                </button>
              )}
            </Td>
          </tr>
        ))}
      </Tabela>
    </Secao>
  );
}

// ─── Limites + PIN ────────────────────────────────────────────────────────
function Limites({ supId }: { supId: string }) {
  const [valorMax, setValorMax] = useState('');
  const [qtdMax, setQtdMax] = useState('');
  const [maioridade, setMaioridade] = useState('');
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    painelApi.config().then((r) => {
      const c = r.body as { valorMaxCentavos: number; qtdMaxItem: number; maioridade: number };
      setValorMax(String(c.valorMaxCentavos / 100));
      setQtdMax(String(c.qtdMaxItem));
      setMaioridade(String(c.maioridade));
    });
  }, []);

  async function salvar() {
    await painelApi.salvarConfig({
      valorMaxCentavos: Math.round(Number(valorMax) * 100),
      qtdMaxItem: Number(qtdMax),
      maioridade: Number(maioridade),
    });
    setMsg('Limites salvos.');
  }
  async function salvarPin() {
    const r = await painelApi.definirPin(supId, pin);
    setMsg(r.ok ? 'PIN definido.' : 'Falha ao definir PIN.');
    setPin('');
  }

  return (
    <Secao titulo="Limites e PIN">
      <div style={{ display: 'grid', gap: 12, maxWidth: 360 }}>
        <Campo rotulo="Valor máximo por venda (R$)" valor={valorMax} onChange={setValorMax} />
        <Campo rotulo="Quantidade máxima por item" valor={qtdMax} onChange={setQtdMax} />
        <Campo rotulo="Maioridade (anos)" valor={maioridade} onChange={setMaioridade} />
        <Botao onClick={salvar}>Salvar limites</Botao>
      </div>
      <hr style={{ margin: '24px 0', border: 'none', borderTop: '1px solid var(--border-subtle)' }} />
      <div style={{ display: 'grid', gap: 12, maxWidth: 360 }}>
        <Campo rotulo="Meu PIN de liberação (4-8 dígitos)" valor={pin} onChange={setPin} />
        <Botao onClick={salvarPin} disabled={pin.length < 4}>
          Definir PIN
        </Botao>
      </div>
      {msg && <p style={{ color: 'var(--success-500)' }}>{msg}</p>}
    </Secao>
  );
}

// ─── Auditoria ──────────────────────────────────────────────────────────────
function AuditoriaView() {
  const [eventos, setEventos] = useState<Record<string, unknown>[]>([]);
  const carregar = useCallback(async () => {
    const r = await painelApi.auditoria();
    if (r.ok) setEventos(r.body as Record<string, unknown>[]);
  }, []);
  useEffect(() => {
    carregar();
  }, [carregar]);

  return (
    <Secao titulo="Auditoria" acao={<Botao onClick={carregar}>Atualizar</Botao>}>
      <Tabela cabecalho={['Quando', 'Evento', 'Terminal']}>
        {eventos.map((e) => (
          <tr key={e.id as string}>
            <Td>{new Date(e.criadoEm as string).toLocaleString('pt-BR')}</Td>
            <Td>{(e.rotulo as string | undefined) ?? (e.tipo as string)}</Td>
            <Td>{(e.terminalNome as string | null) ?? '—'}</Td>
          </tr>
        ))}
      </Tabela>
      {eventos.length === 0 && <Vazio>Sem eventos.</Vazio>}
    </Secao>
  );
}

// ─── Primitivos ───────────────────────────────────────────────────────────
const input: React.CSSProperties = {
  padding: '8px 12px',
  borderRadius: 'var(--radius-sm)',
  border: '1px solid var(--border-default)',
  fontSize: 14,
};
const linkBtn: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: 'var(--green-500)',
  cursor: 'pointer',
  marginRight: 10,
  textDecoration: 'underline',
};
const cartao: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  background: 'var(--surface-card)',
  borderRadius: 'var(--radius-md)',
  padding: '14px 18px',
  marginBottom: 10,
  boxShadow: 'var(--shadow-sm)',
};

function Botao({ children, onClick, disabled }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: '10px 20px',
        borderRadius: 'var(--radius-pill)',
        border: 'none',
        background: 'var(--green-500)',
        color: 'var(--white)',
        fontWeight: 'var(--weight-bold)',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.4 : 1,
      }}
    >
      {children}
    </button>
  );
}

function Secao({ titulo, acao, children }: { titulo: string; acao?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 26, margin: 0 }}>{titulo}</h2>
        {acao}
      </div>
      {children}
    </section>
  );
}

function Tabela({ cabecalho, children }: { cabecalho: string[]; children: React.ReactNode }) {
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', background: 'var(--surface-card)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
      <thead>
        <tr>
          {cabecalho.map((c) => (
            <th key={c} style={{ textAlign: 'left', padding: '12px 14px', fontSize: 13, color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}>
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}
function Td({ children }: { children: React.ReactNode }) {
  return <td style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-subtle)', fontSize: 14 }}>{children}</td>;
}
function Vazio({ children }: { children: React.ReactNode }) {
  return <p style={{ color: 'var(--text-muted)', padding: 20, textAlign: 'center' }}>{children}</p>;
}
function Centro({ children }: { children: React.ReactNode }) {
  return <div style={{ display: 'grid', placeItems: 'center', height: '100%', color: 'var(--text-muted)' }}>{children}</div>;
}
function Campo({ rotulo, valor, onChange }: { rotulo: string; valor: string; onChange: (v: string) => void }) {
  return (
    <label style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
      {rotulo}
      <input value={valor} onChange={(e) => onChange(e.target.value)} style={{ ...input, width: '100%', marginTop: 4 }} />
    </label>
  );
}

function Login({ onEntrar }: { onEntrar: () => void }) {
  return (
    <Centro>
      <div style={{ textAlign: 'center', display: 'grid', gap: 16, justifyItems: 'center' }}>
        <img src={logoBaroneza} alt="Quinta da Baroneza" style={{ height: 64, width: 'auto', marginBottom: 8 }} />
        <h1 style={{ fontFamily: 'var(--font-display)' }}>Painel do supervisor</h1>
        <p style={{ color: 'var(--text-muted)' }}>Entre para administrar o PDV.</p>
        <Botao onClick={onEntrar}>Entrar</Botao>
      </div>
    </Centro>
  );
}
