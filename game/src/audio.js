// WORDWELL — synthesised sound. One job: every blip and chime the game
// makes, built from WebAudio oscillators, no audio files.
export function createAudio() {
  const audio = { ctx: null, muted: false, ready: false };

  function ensure() {
    if (!audio.ctx) {
      try {
        audio.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        audio.ctx = null;
      }
    }
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
    audio.ready = !!audio.ctx;
    return audio.ctx;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (audio.muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  audio.unlock = () => ensure();
  audio.toggleMute = () => {
    audio.muted = !audio.muted;
    return audio.muted;
  };
  audio.grab = () => tone(520, 0.07, 'triangle', 0.12, 0, 760);
  audio.ungrab = () => tone(340, 0.06, 'triangle', 0.08, 0, 260);
  audio.good = () => {
    tone(523, 0.12, 'sine', 0.16);
    tone(659, 0.12, 'sine', 0.16, 0.07);
    tone(784, 0.2, 'sine', 0.18, 0.14);
  };
  audio.chain = () => {
    tone(659, 0.1, 'sine', 0.14);
    tone(880, 0.1, 'sine', 0.14, 0.06);
    tone(1047, 0.18, 'sine', 0.16, 0.12);
  };
  audio.bad = () => tone(180, 0.18, 'sawtooth', 0.09, 0, 120);
  audio.land = () => tone(220, 0.05, 'triangle', 0.05, 0, 180);
  audio.overflow = () => {
    tone(320, 0.25, 'sawtooth', 0.12, 0, 90);
    tone(160, 0.3, 'sawtooth', 0.1, 0.1, 60);
  };
  audio.levelUp = () => {
    tone(440, 0.1, 'triangle', 0.14);
    tone(554, 0.1, 'triangle', 0.14, 0.08);
    tone(659, 0.16, 'triangle', 0.14, 0.16);
  };
  audio.win = () => {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'sine', 0.16, i * 0.11));
  };
  audio.lose = () => {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, 'triangle', 0.13, i * 0.14));
  };
  return audio;
}
