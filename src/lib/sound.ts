let ctx: AudioContext | null = null;

export const soundOn = () => {
  try {
    return localStorage.getItem('sound') !== '0';
  } catch {
    return true;
  }
};
export const setSoundOn = (on: boolean) => {
  try {
    localStorage.setItem('sound', on ? '1' : '0');
  } catch {
    /* nicht kritisch */
  }
};

/** Muss aus einem Tipp heraus aufgerufen werden, sonst blockiert der Browser den Ton */
export function unlockAudio() {
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    void ctx.resume?.();
  } catch {
    /* kein Ton möglich */
  }
}

function beep(freq: number, ms: number, delay = 0) {
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.35, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + ms / 1000 + 0.02);
  } catch {
    /* ignorieren */
  }
}

export const tick = () => beep(660, 90);
export const finished = () => {
  beep(880, 180, 0);
  beep(880, 180, 0.28);
  beep(1175, 420, 0.56);
};
