import type { CSSProperties, ReactNode } from 'react';
import logoBaroneza from '../ds/assets/images/logo-baroneza.svg';

// Primitivos do totem, escalados para distância de quiosque (fontes/alvos grandes,
// alto contraste), usando os tokens da marca Quinta da Baroneza.

export function LogoBaroneza({ altura = 40, style }: { altura?: number; style?: CSSProperties }) {
  return (
    <img
      src={logoBaroneza}
      alt="Quinta da Baroneza"
      style={{ height: altura, width: 'auto', display: 'block', ...style }}
    />
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p
      style={{
        fontFamily: 'var(--font-display)',
        fontWeight: 'var(--weight-semibold)',
        textTransform: 'uppercase',
        letterSpacing: 'var(--tracking-label)',
        color: 'var(--text-brand)',
        fontSize: 18,
        margin: 0,
      }}
    >
      {children}
    </p>
  );
}

export function Titulo({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <h1
      style={{
        fontFamily: 'var(--font-display)',
        fontWeight: 'var(--weight-bold)',
        fontSize: 'clamp(36px, 5vw, 56px)',
        lineHeight: 'var(--leading-tight)',
        color: 'var(--text-primary)',
        margin: 0,
        ...style,
      }}
    >
      {children}
    </h1>
  );
}

type Variante = 'primary' | 'secondary' | 'outline' | 'perigo';

export function BotaoGrande({
  children,
  onClick,
  variant = 'primary',
  disabled = false,
  largura,
  style,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: Variante;
  disabled?: boolean;
  largura?: boolean;
  style?: CSSProperties;
}) {
  const variantes: Record<Variante, CSSProperties> = {
    primary: { background: 'var(--green-500)', color: 'var(--white)', border: '2px solid var(--green-500)' },
    secondary: { background: 'var(--neutral-400)', color: 'var(--green-500)', border: '2px solid var(--neutral-400)' },
    outline: { background: 'transparent', color: 'var(--green-500)', border: '2px solid var(--green-500)' },
    perigo: { background: 'transparent', color: 'var(--error-700)', border: '2px solid var(--error-500)' },
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        minHeight: 72,
        padding: '0 36px',
        fontFamily: 'var(--font-body)',
        fontWeight: 'var(--weight-bold)',
        fontSize: 22,
        borderRadius: 'var(--radius-pill)',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.4 : 1,
        width: largura ? '100%' : 'auto',
        transition: 'transform var(--duration-fast) var(--ease-standard)',
        WebkitTapHighlightColor: 'transparent',
        ...variantes[variant],
        ...style,
      }}
      onPointerDown={(e) => !disabled && (e.currentTarget.style.transform = 'scale(0.97)')}
      onPointerUp={(e) => (e.currentTarget.style.transform = 'scale(1)')}
      onPointerLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
    >
      {children}
    </button>
  );
}

export function Tela({
  children,
  rodape,
  onChamarAtendente,
}: {
  children: ReactNode;
  rodape?: ReactNode;
  onChamarAtendente?: () => void;
}) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--surface-page)',
        color: 'var(--text-primary)',
        fontFamily: 'var(--font-body)',
      }}
    >
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '20px 32px',
        }}
      >
        <LogoBaroneza altura={44} />
        {/* ponytail: botão "Chamar atendente" oculto por ora; plumbing (onChamarAtendente, api, backend) mantido — para reexibir, restaurar o bloco abaixo */}
        {false && onChamarAtendente && (
          <BotaoGrande variant="outline" onClick={onChamarAtendente} style={{ minHeight: 56, fontSize: 18 }}>
            Chamar atendente
          </BotaoGrande>
        )}
      </header>
      <main style={{ flex: 1, overflow: 'auto', padding: '8px 32px 24px' }}>{children}</main>
      {rodape && (
        <footer
          style={{
            padding: '20px 32px',
            borderTop: '1px solid var(--border-subtle)',
            background: 'var(--surface-card)',
          }}
        >
          {rodape}
        </footer>
      )}
    </div>
  );
}

const LINHAS_ALFA = ['QWERTYUIOP', 'ASDFGHJKLÇ', 'ZXCVBNM'];

export function TecladoAlfabetico({
  onLetra,
  onApagar,
  onLimpar,
}: {
  onLetra: (c: string) => void;
  onApagar: () => void;
  onLimpar: () => void;
}) {
  const tecla: CSSProperties = {
    minWidth: 60,
    height: 72,
    flex: 1,
    fontSize: 26,
    fontFamily: 'var(--font-body)',
    fontWeight: 'var(--weight-bold)',
    borderRadius: 'var(--radius-md)',
    border: '1px solid var(--border-default)',
    background: 'var(--surface-card)',
    color: 'var(--text-primary)',
    cursor: 'pointer',
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 760, margin: '0 auto', width: '100%' }}>
      {LINHAS_ALFA.map((linha) => (
        <div key={linha} style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
          {linha.split('').map((c) => (
            <button key={c} style={tecla} onClick={() => onLetra(c)}>
              {c}
            </button>
          ))}
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
        <button style={{ ...tecla, background: 'var(--neutral-400)' }} onClick={onLimpar}>
          Limpar
        </button>
        <button style={{ ...tecla, flex: 3 }} onClick={() => onLetra(' ')}>
          espaço
        </button>
        <button style={{ ...tecla, background: 'var(--neutral-400)' }} onClick={onApagar}>
          ⌫
        </button>
      </div>
    </div>
  );
}

export function TecladoNumerico({
  onDigito,
  onApagar,
  onLimpar,
}: {
  onDigito: (d: string) => void;
  onApagar: () => void;
  onLimpar: () => void;
}) {
  const teclas = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'limpar', '0', 'apagar'];
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: 14,
        maxWidth: 420,
        margin: '0 auto',
      }}
    >
      {teclas.map((t) => {
        const acao = t === 'apagar' ? onApagar : t === 'limpar' ? onLimpar : () => onDigito(t);
        const rotulo = t === 'apagar' ? '⌫' : t === 'limpar' ? 'C' : t;
        const especial = t === 'apagar' || t === 'limpar';
        return (
          <button
            key={t}
            onClick={acao}
            style={{
              height: 84,
              fontSize: 32,
              fontFamily: 'var(--font-body)',
              fontWeight: 'var(--weight-bold)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-default)',
              background: especial ? 'var(--neutral-400)' : 'var(--surface-card)',
              color: 'var(--text-primary)',
              cursor: 'pointer',
            }}
          >
            {rotulo}
          </button>
        );
      })}
    </div>
  );
}
