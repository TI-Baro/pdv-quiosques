import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import SignaturePad from 'signature_pad';

export interface AssinaturaRef {
  limpar: () => void;
  /** PNG em base64, ou null se vazia / com poucos traços. */
  capturar: () => string | null;
  vazia: () => boolean;
}

// Campo de assinatura (signature_pad). Bloqueia assinatura vazia / com poucos
// traços pela contagem de pontos registrados.
const MIN_PONTOS = 12;

export const Assinatura = forwardRef<AssinaturaRef>(function Assinatura(_props, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<SignaturePad | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Ajuste de densidade de pixels para traço nítido.
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    const redimensionar = () => {
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      canvas.getContext('2d')?.scale(ratio, ratio);
      padRef.current?.clear();
    };
    const pad = new SignaturePad(canvas, { penColor: '#302F2D', backgroundColor: '#FFFFFF' });
    padRef.current = pad;
    redimensionar();
    window.addEventListener('resize', redimensionar);
    return () => {
      window.removeEventListener('resize', redimensionar);
      pad.off();
    };
  }, []);

  const contarPontos = () =>
    (padRef.current?.toData() ?? []).reduce((s, traco) => s + traco.points.length, 0);

  useImperativeHandle(ref, () => ({
    limpar: () => padRef.current?.clear(),
    vazia: () => contarPontos() < MIN_PONTOS,
    capturar: () => {
      const pad = padRef.current;
      if (!pad || contarPontos() < MIN_PONTOS) return null;
      return pad.toDataURL('image/png');
    },
  }));

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: '100%',
        height: 260,
        background: 'var(--white)',
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--border-default)',
        touchAction: 'none',
      }}
    />
  );
});
