import { formatarCentavos } from '@pdv/shared';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { api, getTerminalToken, setTerminalToken } from './api';
import { Assinatura, type AssinaturaRef } from './Assinatura';
import {
  carrinhoReducer,
  linhasParaFechamento,
  totalCarrinho,
  type ItemCarrinho,
} from './carrinho';
import { bipErro, bipOk } from './som';
import { BotaoGrande, Eyebrow, LogoBaroneza, TecladoAlfabetico, TecladoNumerico, Tela, Titulo } from './ui';

type ProdutoLido = {
  id: string;
  nome: string;
  precoCentavos: number;
  codigoBarras: string;
  restritoIdade: boolean;
};

type Passo = 'config' | 'atracao' | 'carrinho' | 'assinatura' | 'resumo' | 'sucesso';

// Inatividade (ms). ponytail: constantes aqui; se virar configurável no painel,
// mover para /api/config.
const INATIVIDADE_AVISO_MS = 45_000;
const INATIVIDADE_CANCELA_MS = 15_000;
const SUCESSO_MS = 6_000;

function novaChave(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `k-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

// Captura o leitor de código de barras (teclado-wedge) globalmente, sem exibir
// teclado virtual. Ativo só quando `ativo`.
function useLeitor(ativo: boolean, onLer: (codigo: string) => void) {
  const buf = useRef('');
  useEffect(() => {
    if (!ativo) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        if (buf.current.length >= 6) onLer(buf.current);
        buf.current = '';
      } else if (/^[0-9]$/.test(e.key)) {
        buf.current += e.key;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ativo, onLer]);
}

export function TotemHome() {
  const [passo, setPasso] = useState<Passo>(getTerminalToken() ? 'atracao' : 'config');
  const [carrinho, dispatch] = useReducer(carrinhoReducer, [] as ItemCarrinho[]);
  // CPF na nota: opcional, sem verificação. A identificação será redesenhada depois.
  const [cpf, setCpf] = useState('');
  const [cpfAberto, setCpfAberto] = useState(false);
  const [chaveIdem, setChaveIdem] = useState('');
  const [aviso, setAviso] = useState('');
  const [pinAberto, setPinAberto] = useState(false);
  const [pin, setPin] = useState('');
  const [mostrarInatividade, setMostrarInatividade] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  // Adição manual no carrinho: por nome ou digitando o código de barras.
  const [modoAdicao, setModoAdicao] = useState<'nenhum' | 'nome' | 'codigo'>('nenhum');
  const [codigoDigitado, setCodigoDigitado] = useState('');
  const [termoBusca, setTermoBusca] = useState('');
  const [resultados, setResultados] = useState<ProdutoLido[]>([]);
  const assinaturaRef = useRef<AssinaturaRef>(null);
  const assinaturaBase64 = useRef('');

  const total = totalCarrinho(carrinho);

  const reiniciar = useCallback(() => {
    dispatch({ tipo: 'limpar' });
    setCpf('');
    setCpfAberto(false);
    setChaveIdem('');
    setAviso('');
    setPinAberto(false);
    setPin('');
    assinaturaBase64.current = '';
    setMostrarInatividade(false);
    setModoAdicao('nenhum');
    setCodigoDigitado('');
    setTermoBusca('');
    setResultados([]);
    setPasso('atracao');
  }, []);

  const adicionarProduto = useCallback((p: ProdutoLido) => {
    bipOk();
    dispatch({
      tipo: 'adicionar',
      item: {
        produtoId: p.id,
        nome: p.nome,
        precoCentavos: p.precoCentavos,
        codigoBarras: p.codigoBarras,
        restritoIdade: p.restritoIdade,
      },
    });
  }, []);

  // Leitura de código de barras (leitor físico, digitação manual ou busca).
  const aoLer = useCallback(
    async (codigo: string): Promise<boolean> => {
      const res = await api.buscarProduto(codigo);
      if (!res.ok || !res.body) {
        bipErro();
        setAviso('Código não encontrado. Chame um atendente se precisar de ajuda.');
        return false;
      }
      adicionarProduto(res.body as ProdutoLido);
      setAviso('');
      setPasso((atual) => (atual === 'atracao' ? 'carrinho' : atual));
      return true;
    },
    [adicionarProduto],
  );

  useLeitor(passo === 'atracao' || passo === 'carrinho', aoLer);

  // Busca por nome (debounce). Só ativa com o overlay aberto.
  useEffect(() => {
    if (modoAdicao !== 'nome') return;
    const termo = termoBusca.trim();
    if (termo.length < 2) {
      setResultados([]);
      return;
    }
    const t = setTimeout(async () => {
      const res = await api.buscarProdutosPorNome(termo);
      setResultados(Array.isArray(res.body) ? (res.body as ProdutoLido[]) : []);
    }, 250);
    return () => clearTimeout(t);
  }, [termoBusca, modoAdicao]);

  function fecharAdicao() {
    setModoAdicao('nenhum');
    setCodigoDigitado('');
    setTermoBusca('');
    setResultados([]);
  }

  async function confirmarCodigo() {
    if (codigoDigitado.length < 6) return;
    const ok = await aoLer(codigoDigitado);
    if (ok) fecharAdicao();
    else setCodigoDigitado('');
  }

  // Inatividade: avisa e, sem resposta, cancela a sessão.
  useEffect(() => {
    if (passo === 'atracao' || passo === 'sucesso' || passo === 'config') return;
    let t1: ReturnType<typeof setTimeout>;
    let t2: ReturnType<typeof setTimeout>;
    const armar = () => {
      clearTimeout(t1);
      clearTimeout(t2);
      setMostrarInatividade(false);
      t1 = setTimeout(() => {
        setMostrarInatividade(true);
        t2 = setTimeout(reiniciar, INATIVIDADE_CANCELA_MS);
      }, INATIVIDADE_AVISO_MS);
    };
    const atividade = () => armar();
    armar();
    window.addEventListener('pointerdown', atividade);
    window.addEventListener('keydown', atividade);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener('pointerdown', atividade);
      window.removeEventListener('keydown', atividade);
    };
  }, [passo, reiniciar]);

  async function chamarAtendente() {
    await api.chamarAtendente();
    setAviso('Um atendente foi chamado. Aguarde um instante.');
  }

  function irParaAssinatura() {
    setChaveIdem(novaChave());
    setAviso('');
    setPasso('assinatura');
  }

  function confirmarAssinatura() {
    const img = assinaturaRef.current?.capturar();
    if (!img) {
      bipErro();
      setAviso('Assine no quadro para continuar.');
      return;
    }
    assinaturaBase64.current = img;
    setAviso('');
    setPasso('resumo');
  }

  async function fechar(pinSupervisor?: string) {
    setOcupado(true);
    const res = await api.fechar({
      idempotencyKey: chaveIdem,
      linhas: linhasParaFechamento(carrinho),
      assinaturaBase64: assinaturaBase64.current,
      ...(cpf.length === 11 ? { cpf } : {}),
      ...(pinSupervisor ? { pinSupervisor } : {}),
    });
    setOcupado(false);
    const body = res.body as { status: string; bloqueios?: unknown };
    if (body?.status === 'ok' || body?.status === 'existente') {
      bipOk();
      setPinAberto(false);
      setPasso('sucesso');
    } else if (body?.status === 'liberacao_necessaria') {
      setPin('');
      setPinAberto(true);
    } else if (body?.status === 'pin_invalido') {
      bipErro();
      setAviso('PIN inválido.');
    } else if (body?.status === 'bloqueada') {
      bipErro();
      setPinAberto(false);
      setAviso('Há itens com restrição de idade. Remova-os para continuar.');
      setPasso('carrinho');
    } else {
      setAviso('Não foi possível concluir. Procure um atendente.');
    }
  }

  // Volta automática na tela de sucesso.
  useEffect(() => {
    if (passo !== 'sucesso') return;
    const t = setTimeout(reiniciar, SUCESSO_MS);
    return () => clearTimeout(t);
  }, [passo, reiniciar]);

  // ─── Render por passo ────────────────────────────────────────────────
  if (passo === 'config') {
    return <ConfigTerminal onPronto={() => setPasso('atracao')} />;
  }

  if (passo === 'atracao') {
    return (
      <Tela onChamarAtendente={chamarAtendente}>
        <div style={colunaCentral}>
          <LogoBaroneza altura={96} style={{ marginBottom: 8 }} />
          <Eyebrow>Autoatendimento de consumo</Eyebrow>
          <Titulo style={{ fontSize: 'clamp(44px, 7vw, 72px)' }}>Toque para começar</Titulo>
          <p style={{ fontSize: 22, color: 'var(--text-secondary)', maxWidth: 560 }}>
            Leia o código de barras dos itens, assine e confirme o lançamento.
          </p>
          <BotaoGrande onClick={() => setPasso('carrinho')} style={{ fontSize: 26, minHeight: 84 }}>
            Começar
          </BotaoGrande>
          {aviso && <Banner texto={aviso} />}
        </div>
      </Tela>
    );
  }

  if (passo === 'carrinho') {
    return (
      <Tela
        onChamarAtendente={chamarAtendente}
        rodape={
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
            <div>
              <div style={{ fontSize: 16, color: 'var(--text-muted)' }}>Total</div>
              <div style={{ fontSize: 34, fontWeight: 'var(--weight-bold)', fontFamily: 'var(--font-display)' }}>
                {formatarCentavos(total)}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <BotaoGrande variant="perigo" onClick={reiniciar}>
                Cancelar
              </BotaoGrande>
              <BotaoGrande onClick={irParaAssinatura} disabled={carrinho.length === 0}>
                Revisar e assinar
              </BotaoGrande>
            </div>
          </div>
        }
      >
        <Titulo style={{ fontSize: 34, marginBottom: 8 }}>Seu carrinho</Titulo>
        <p style={{ color: 'var(--text-muted)', marginTop: 0 }}>
          Passe o código de barras no leitor ou use as opções abaixo.
        </p>
        <div style={{ display: 'flex', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
          <BotaoGrande variant="outline" onClick={() => setModoAdicao('nome')} style={{ minHeight: 56, fontSize: 18 }}>
            Buscar por nome
          </BotaoGrande>
          <BotaoGrande variant="outline" onClick={() => setModoAdicao('codigo')} style={{ minHeight: 56, fontSize: 18 }}>
            Digitar código de barras
          </BotaoGrande>
        </div>
        {aviso && <Banner texto={aviso} />}
        {carrinho.length === 0 ? (
          <p style={{ fontSize: 22, color: 'var(--text-muted)', marginTop: 40 }}>
            Nenhum item ainda. Faça a leitura do primeiro produto.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 }}>
            {carrinho.map((i) => (
              <LinhaItem
                key={i.produtoId}
                item={i}
                onMais={() => dispatch({ tipo: 'definirQtd', produtoId: i.produtoId, quantidade: i.quantidade + 1 })}
                onMenos={() => dispatch({ tipo: 'definirQtd', produtoId: i.produtoId, quantidade: i.quantidade - 1 })}
                onRemover={() => dispatch({ tipo: 'remover', produtoId: i.produtoId })}
              />
            ))}
          </div>
        )}
        {modoAdicao === 'codigo' && (
          <OverlayCodigo
            codigo={codigoDigitado}
            aviso={aviso}
            onDigito={(d) => setCodigoDigitado((v) => (v.length < 14 ? v + d : v))}
            onApagar={() => setCodigoDigitado((v) => v.slice(0, -1))}
            onLimpar={() => setCodigoDigitado('')}
            onConfirmar={confirmarCodigo}
            onCancelar={fecharAdicao}
          />
        )}
        {modoAdicao === 'nome' && (
          <OverlayNome
            termo={termoBusca}
            resultados={resultados}
            onLetra={(c) => setTermoBusca((v) => (v.length < 40 ? v + c : v))}
            onApagar={() => setTermoBusca((v) => v.slice(0, -1))}
            onLimpar={() => setTermoBusca('')}
            onAdicionar={adicionarProduto}
            onFechar={fecharAdicao}
          />
        )}
      </Tela>
    );
  }

  if (passo === 'assinatura') {
    return (
      <Tela onChamarAtendente={chamarAtendente}>
        <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Eyebrow>Assinatura</Eyebrow>
          <Titulo style={{ fontSize: 30 }}>
            Confirmo o lançamento de {formatarCentavos(total)} do meu consumo
          </Titulo>
          <Assinatura ref={assinaturaRef} />
          {aviso && <Banner texto={aviso} />}
          <div style={{ display: 'flex', gap: 12, justifyContent: 'space-between' }}>
            <BotaoGrande variant="outline" onClick={() => assinaturaRef.current?.limpar()}>
              Limpar
            </BotaoGrande>
            <div style={{ display: 'flex', gap: 12 }}>
              <BotaoGrande variant="secondary" onClick={() => setPasso('carrinho')}>
                Voltar
              </BotaoGrande>
              <BotaoGrande onClick={confirmarAssinatura}>Assinar</BotaoGrande>
            </div>
          </div>
        </div>
      </Tela>
    );
  }

  if (passo === 'resumo') {
    return (
      <Tela onChamarAtendente={chamarAtendente}>
        <div style={{ maxWidth: 640, margin: '0 auto' }}>
          <Eyebrow>Confira antes de confirmar</Eyebrow>
          <Titulo style={{ fontSize: 32 }}>Seu consumo</Titulo>
          <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {carrinho.map((i) => (
              <div key={i.produtoId} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 20 }}>
                <span>
                  {i.quantidade}× {i.nome}
                </span>
                <span>{formatarCentavos(i.precoCentavos * i.quantidade)}</span>
              </div>
            ))}
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginTop: 16,
              paddingTop: 16,
              borderTop: '1px solid var(--border-subtle)',
              fontSize: 28,
              fontWeight: 'var(--weight-bold)',
              fontFamily: 'var(--font-display)',
            }}
          >
            <span>Total</span>
            <span>{formatarCentavos(total)}</span>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginTop: 16,
              color: 'var(--text-secondary)',
              fontSize: 18,
            }}
          >
            <span>{cpf.length === 11 ? `CPF na nota: ${formatarCpfParcial(cpf)}` : 'CPF na nota (opcional)'}</span>
            <BotaoGrande
              variant="outline"
              onClick={() => (cpf.length === 11 ? setCpf('') : setCpfAberto(true))}
              style={{ minHeight: 48, fontSize: 16 }}
            >
              {cpf.length === 11 ? 'Remover' : 'Informar CPF'}
            </BotaoGrande>
          </div>
          {aviso && <Banner texto={aviso} />}
          <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
            <BotaoGrande variant="secondary" onClick={() => setPasso('assinatura')}>
              Voltar
            </BotaoGrande>
            <BotaoGrande largura onClick={() => fechar()} disabled={ocupado}>
              Confirmar lançamento
            </BotaoGrande>
          </div>
        </div>
        {cpfAberto && (
          <OverlayCpf
            cpf={cpf}
            onDigito={(d) => setCpf((v) => (v.length < 11 ? v + d : v))}
            onApagar={() => setCpf((v) => v.slice(0, -1))}
            onLimpar={() => setCpf('')}
            onConfirmar={() => setCpfAberto(false)}
            onCancelar={() => {
              setCpf('');
              setCpfAberto(false);
            }}
          />
        )}
        {pinAberto && (
          <OverlayPin
            pin={pin}
            onDigito={(d) => setPin((v) => (v.length < 8 ? v + d : v))}
            onApagar={() => setPin((v) => v.slice(0, -1))}
            onLimpar={() => setPin('')}
            onConfirmar={() => fechar(pin)}
            onCancelar={() => setPinAberto(false)}
            aviso={aviso}
          />
        )}
      </Tela>
    );
  }

  // sucesso
  return (
    <Tela>
      <div style={colunaCentral}>
        <Eyebrow>Tudo certo</Eyebrow>
        <Titulo style={{ fontSize: 'clamp(40px, 6vw, 64px)' }}>Consumo registrado</Titulo>
        <p style={{ fontSize: 22, color: 'var(--text-secondary)' }}>
          Obrigado! Você já pode retirar seus itens.
        </p>
        <BotaoGrande variant="outline" onClick={reiniciar}>
          Novo atendimento
        </BotaoGrande>
      </div>
      {mostrarInatividade && <OverlayInatividade onContinuar={() => setMostrarInatividade(false)} />}
    </Tela>
  );
}

// ─── Componentes auxiliares ──────────────────────────────────────────────

const colunaCentral: React.CSSProperties = {
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  gap: 20,
};

function Banner({ texto }: { texto: string }) {
  return (
    <div
      style={{
        background: 'var(--alert-100)',
        color: 'var(--wine-500)',
        padding: '14px 20px',
        borderRadius: 'var(--radius-md)',
        fontSize: 18,
        maxWidth: 640,
      }}
    >
      {texto}
    </div>
  );
}

function Display({ valor, vazio }: { valor: string; vazio: string }) {
  return (
    <div
      style={{
        fontFamily: 'var(--font-mono)',
        fontSize: 40,
        letterSpacing: 2,
        color: valor ? 'var(--text-primary)' : 'var(--text-muted)',
        background: 'var(--surface-card)',
        padding: '16px 28px',
        borderRadius: 'var(--radius-md)',
        minWidth: 320,
        textAlign: 'center',
      }}
    >
      {valor || vazio}
    </div>
  );
}

function LinhaItem({
  item,
  onMais,
  onMenos,
  onRemover,
}: {
  item: ItemCarrinho;
  onMais: () => void;
  onMenos: () => void;
  onRemover: () => void;
}) {
  const botaoQtd: React.CSSProperties = {
    width: 52,
    height: 52,
    borderRadius: 'var(--radius-pill)',
    border: '2px solid var(--green-500)',
    background: 'transparent',
    color: 'var(--green-500)',
    fontSize: 26,
    fontWeight: 'var(--weight-bold)',
    cursor: 'pointer',
  };
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
        background: 'var(--surface-card)',
        borderRadius: 'var(--radius-lg)',
        padding: '16px 20px',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 22, fontWeight: 'var(--weight-bold)' }}>{item.nome}</div>
        <div style={{ color: 'var(--text-muted)', fontSize: 16 }}>
          {formatarCentavos(item.precoCentavos)} cada
          {item.restritoIdade && ' · requer maioridade'}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <button style={botaoQtd} onClick={onMenos}>
          −
        </button>
        <span style={{ fontSize: 24, minWidth: 32, textAlign: 'center' }}>{item.quantidade}</span>
        <button style={botaoQtd} onClick={onMais}>
          +
        </button>
      </div>
      <div style={{ width: 120, textAlign: 'right', fontSize: 20, fontWeight: 'var(--weight-bold)' }}>
        {formatarCentavos(item.precoCentavos * item.quantidade)}
      </div>
      <button
        onClick={onRemover}
        style={{
          background: 'transparent',
          border: 'none',
          color: 'var(--error-700)',
          fontSize: 16,
          cursor: 'pointer',
        }}
      >
        remover
      </button>
    </div>
  );
}

function OverlayPin({
  pin,
  onDigito,
  onApagar,
  onLimpar,
  onConfirmar,
  onCancelar,
  aviso,
}: {
  pin: string;
  onDigito: (d: string) => void;
  onApagar: () => void;
  onLimpar: () => void;
  onConfirmar: () => void;
  onCancelar: () => void;
  aviso: string;
}) {
  return (
    <Overlay>
      <Eyebrow>Liberação de supervisor</Eyebrow>
      <Titulo style={{ fontSize: 28 }}>Este consumo precisa de liberação</Titulo>
      <p style={{ color: 'var(--text-secondary)' }}>Um supervisor deve digitar o PIN para continuar.</p>
      <Display valor={'•'.repeat(pin.length)} vazio="PIN" />
      {aviso && <Banner texto={aviso} />}
      <TecladoNumerico onDigito={onDigito} onApagar={onApagar} onLimpar={onLimpar} />
      <div style={{ display: 'flex', gap: 12 }}>
        <BotaoGrande variant="outline" onClick={onCancelar}>
          Cancelar
        </BotaoGrande>
        <BotaoGrande onClick={onConfirmar} disabled={pin.length < 4}>
          Liberar
        </BotaoGrande>
      </div>
    </Overlay>
  );
}

function OverlayCpf({
  cpf,
  onDigito,
  onApagar,
  onLimpar,
  onConfirmar,
  onCancelar,
}: {
  cpf: string;
  onDigito: (d: string) => void;
  onApagar: () => void;
  onLimpar: () => void;
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  return (
    <Overlay>
      <Eyebrow>CPF na nota</Eyebrow>
      <Titulo style={{ fontSize: 28 }}>Quer o CPF na nota?</Titulo>
      <p style={{ color: 'var(--text-secondary)' }}>Opcional. Deixe em branco se não quiser informar.</p>
      <Display valor={formatarCpfParcial(cpf)} vazio="___.___.___-__" />
      <TecladoNumerico onDigito={onDigito} onApagar={onApagar} onLimpar={onLimpar} />
      <div style={{ display: 'flex', gap: 12 }}>
        <BotaoGrande variant="outline" onClick={onCancelar}>
          Sem CPF
        </BotaoGrande>
        <BotaoGrande onClick={onConfirmar} disabled={cpf.length !== 11}>
          Usar este CPF
        </BotaoGrande>
      </div>
    </Overlay>
  );
}

function OverlayInatividade({ onContinuar }: { onContinuar: () => void }) {
  return (
    <Overlay>
      <Titulo style={{ fontSize: 36 }}>Ainda está aí?</Titulo>
      <p style={{ fontSize: 20, color: 'var(--text-secondary)' }}>
        Vamos encerrar em instantes para o próximo cliente.
      </p>
      <BotaoGrande onClick={onContinuar} style={{ fontSize: 24, minHeight: 80 }}>
        Sim, continuar
      </BotaoGrande>
    </Overlay>
  );
}

function OverlayCodigo({
  codigo,
  aviso,
  onDigito,
  onApagar,
  onLimpar,
  onConfirmar,
  onCancelar,
}: {
  codigo: string;
  aviso: string;
  onDigito: (d: string) => void;
  onApagar: () => void;
  onLimpar: () => void;
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  return (
    <Overlay>
      <Eyebrow>Adicionar item</Eyebrow>
      <Titulo style={{ fontSize: 28 }}>Digite o código de barras</Titulo>
      <Display valor={codigo} vazio="código" />
      {aviso && <Banner texto={aviso} />}
      <TecladoNumerico onDigito={onDigito} onApagar={onApagar} onLimpar={onLimpar} />
      <div style={{ display: 'flex', gap: 12 }}>
        <BotaoGrande variant="outline" onClick={onCancelar}>
          Voltar
        </BotaoGrande>
        <BotaoGrande onClick={onConfirmar} disabled={codigo.length < 6}>
          Adicionar
        </BotaoGrande>
      </div>
    </Overlay>
  );
}

function OverlayNome({
  termo,
  resultados,
  onLetra,
  onApagar,
  onLimpar,
  onAdicionar,
  onFechar,
}: {
  termo: string;
  resultados: ProdutoLido[];
  onLetra: (c: string) => void;
  onApagar: () => void;
  onLimpar: () => void;
  onAdicionar: (p: ProdutoLido) => void;
  onFechar: () => void;
}) {
  return (
    <Overlay largo>
      <Eyebrow>Adicionar item</Eyebrow>
      <Titulo style={{ fontSize: 28 }}>Buscar por nome</Titulo>
      <Display valor={termo} vazio="nome do produto" />
      <div
        style={{
          width: '100%',
          height: 260,
          overflow: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        {termo.trim().length < 2 ? (
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>Digite ao menos 2 letras.</p>
        ) : resultados.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>Nenhum produto encontrado.</p>
        ) : (
          resultados.map((p) => (
            <button
              key={p.id}
              onClick={() => onAdicionar(p)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
                background: 'var(--surface-card)',
                border: '1px solid var(--border-default)',
                borderRadius: 'var(--radius-md)',
                padding: '14px 18px',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <span style={{ fontSize: 20, fontWeight: 'var(--weight-bold)', color: 'var(--text-primary)' }}>
                {p.nome}
                {p.restritoIdade && (
                  <span style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 'var(--weight-regular)' }}>
                    {' '}
                    · requer maioridade
                  </span>
                )}
              </span>
              <span style={{ fontSize: 20, color: 'var(--text-primary)' }}>
                {formatarCentavos(p.precoCentavos)}
              </span>
            </button>
          ))
        )}
      </div>
      <TecladoAlfabetico onLetra={onLetra} onApagar={onApagar} onLimpar={onLimpar} />
      <BotaoGrande onClick={onFechar}>Concluir</BotaoGrande>
    </Overlay>
  );
}

function Overlay({ children, largo }: { children: React.ReactNode; largo?: boolean }) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(48,47,45,0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10,
      }}
    >
      <div
        style={{
          background: 'var(--surface-page)',
          borderRadius: 'var(--radius-xl)',
          padding: 40,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 18,
          textAlign: 'center',
          boxShadow: 'var(--shadow-overlay)',
          maxWidth: largo ? 820 : 520,
          width: largo ? '92%' : undefined,
        }}
      >
        {children}
      </div>
    </div>
  );
}

// Provisionamento do terminal (dev): cola o token gerado pelo supervisor.
function ConfigTerminal({ onPronto }: { onPronto: () => void }) {
  const [valor, setValor] = useState(getTerminalToken());
  return (
    <Tela>
      <div style={{ maxWidth: 520, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Eyebrow>Configuração do terminal</Eyebrow>
        <Titulo style={{ fontSize: 30 }}>Token do terminal</Titulo>
        <p style={{ color: 'var(--text-secondary)' }}>
          Cole o token gerado pelo supervisor no painel. Fica salvo neste dispositivo.
        </p>
        <input
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          placeholder="token do terminal"
          style={{
            fontSize: 18,
            padding: '14px 16px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-default)',
            fontFamily: 'var(--font-mono)',
          }}
        />
        <BotaoGrande
          onClick={() => {
            setTerminalToken(valor);
            onPronto();
          }}
          disabled={valor.trim().length < 10}
        >
          Salvar e iniciar
        </BotaoGrande>
      </div>
    </Tela>
  );
}

function formatarCpfParcial(d: string): string {
  if (!d) return '';
  const p = [d.slice(0, 3), d.slice(3, 6), d.slice(6, 9), d.slice(9, 11)].filter(Boolean);
  let s = p[0] ?? '';
  if (p[1]) s += `.${p[1]}`;
  if (p[2]) s += `.${p[2]}`;
  if (p[3]) s += `-${p[3]}`;
  return s;
}
