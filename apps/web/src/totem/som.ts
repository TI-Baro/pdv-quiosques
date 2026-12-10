// Feedback sonoro via WebAudio (sem asset). Silencioso se o navegador bloquear.
type Ctx = typeof AudioContext;

function tocar(freq: number, dur: number, ganho: number) {
  try {
    const AC = (window.AudioContext ?? (window as unknown as { webkitAudioContext: Ctx }).webkitAudioContext);
    const ctx = new AC();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    osc.type = 'square';
    osc.connect(gain);
    gain.connect(ctx.destination);
    gain.gain.setValueAtTime(ganho, ctx.currentTime);
    osc.start();
    osc.stop(ctx.currentTime + dur);
    osc.onended = () => ctx.close();
  } catch {
    /* sem áudio disponível */
  }
}

export const bipOk = () => tocar(660, 0.08, 0.05);
export const bipErro = () => tocar(200, 0.22, 0.09);
