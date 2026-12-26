// Small synthesized sounds, no audio files.
let ctx = null, noise = null;
/** The shared audio context, null until the first click. */
export const audio = () => ({ ctx, noise });
export const sound = {
  on: true,
  /** Browsers only allow audio after a click or key press, so call this from one. */
  wake() {
    try {
      ctx ??= new AudioContext();
      if (ctx.state === 'suspended') ctx.resume();
      if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    } catch { ctx = null; }
  },
  play(name) { if (this.on && ctx?.state === 'running') sounds[name]?.(); },
};
function tone(f, to, len, vol, type = 'square', wait = 0) {
  const t = ctx.currentTime + wait, o = ctx.createOscillator(), v = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(v).connect(ctx.destination); o.start(t); o.stop(t + len);
}
function hiss(freq, len, vol, rise = 0.01, q = 0.8) {
  const t = ctx.currentTime, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain();
  s.buffer = noise; b.type = 'bandpass'; b.frequency.value = freq; b.Q.value = q;
  v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(vol, t + rise); v.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(b).connect(v).connect(ctx.destination); s.start(t, Math.random() * 0.2, len); 
}
const sounds = {
  dribble: () => tone(120, 55, 0.09, 0.16, 'sine'),
  jump: () => tone(210, 420, 0.12, 0.05),
  throw: () => tone(500, 900, 0.1, 0.03, 'triangle'),
  swish: () => { hiss(4200, 0.3, 0.3); tone(660, 660, 0.09, 0.06, 'square', 0.05); tone(990, 990, 0.16, 0.06, 'square', 0.14); hiss(900, 1.7, 0.3, 0.2, 0.5); },
  clank: () => { tone(320, 210, 0.2, 0.09); tone(510, 370, 0.14, 0.05); hiss(350, 0.9, 0.16, 0.12, 0.6); },
  tick: () => tone(880, 880, 0.05, 0.05),
  buzzer: () => { tone(155, 150, 0.7, 0.11, 'sawtooth'); tone(233, 228, 0.7, 0.06, 'square'); },
  slam: () => { tone(90, 38, 0.35, 0.4, 'sine'); hiss(260, 0.3, 0.5, 0.005, 0.6); tone(300, 180, 0.25, 0.09); hiss(900, 2.2, 0.4, 0.2, 0.5); tone(660, 660, 0.09, 0.06, 'square', 0.1); tone(880, 880, 0.09, 0.06, 'square', 0.19); tone(1320, 1320, 0.22, 0.06, 'square', 0.28); },
  ask: () => { tone(520, 520, 0.06, 0.05); tone(780, 780, 0.09, 0.05, 'square', 0.07); },
};
