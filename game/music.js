// Background music: three original tunes made with the browser's synthesizer, plus the player's own audio files.
import { audio } from './sound.js';

// One character group per sixteenth note; numbers are MIDI notes, dots are rests.
const line = s => s.trim().split(/\s+/).map(n => (n === '.' ? 0 : +n));
const TUNES = {
  bounce: {
    bpm: 142, times: 4, chords: [[52, 59, 64, 67], [55, 59, 62, 67], [50, 57, 62, 66], [57, 61, 64, 69]],
    lead: line(`76 . . 74 . . 71 . 74 . 76 . 79 . 76 .  74 . . 71 . . 67 . 71 . 74 . 71 . 69 .
      69 . . 66 . . 69 . 74 . 73 . 74 . 78 .  76 . . 73 . . 69 . 73 . 76 . . . . .
      83 . 79 . 76 . 79 . 83 . . 81 . . 79 .  79 . 74 . 71 . 74 . 79 . . 78 . . 74 .
      78 . 74 . 69 . 74 . 78 . . 76 . . 74 .  73 . 76 . 81 . . . 80 . 81 . 85 . . .`),
    kick: 'x...x...x...x...', clap: '....x.......x...', hat: '..x...x...x...x.', bass: '..x...x...x...x.', stab: 'x..x..x.........',
  },
  march: {
    bpm: 126, times: 3, chords: [[53, 57, 60, 65], [53, 57, 60, 65], [58, 62, 65, 70], [48, 55, 60, 64], [53, 57, 60, 65], [50, 57, 62, 65], [55, 59, 62, 65], [48, 55, 60, 64]],
    lead: line(`72 . . . 69 . 72 . 77 . . . 72 . . .  74 . 72 . 69 . 65 . 69 . . . . . . .
      70 . . . 74 . 77 . 82 . . . 77 . . .  79 . 77 . 76 . 74 . 72 . . . . . . .
      72 . . . 69 . 72 . 81 . . . 77 . . .  74 . 77 . 81 . 77 . 74 . . . . . . .
      71 . . . 74 . 77 . 79 . . 77 74 . . .  72 . 74 . 76 . 79 . 77 . . . 77 . . .`),
    kick: 'x.......x.......', clap: '....x.......x.xx', hat: 'x...x.x.x...x.x.', bass: 'x.......x.......', stab: '....x.......x...',
  },
  chant: {
    bpm: 116, times: 6, chords: [[50, 57, 62, 66], [50, 57, 62, 66]],
    lead: line(`69 . . . 69 . . . 74 . . . . . . .  . . . . . . . . . . . . . . . .`),
    kick: 'x...x...x.......', clap: '................x...x...x.x.x...', hat: '', bass: 'x...x...x.......', stab: 'x...x...x.......',
  },
};
const ORDER = ['bounce', 'chant', 'march'];
const hz = n => 440 * 2 ** ((n - 69) / 12);

let out = null, playing = '', tune = null, step = 0, nextAt = 0, startAt = 0, turn = 0, timer = 0, wanted = false;
let choice = 'mix', level = 0.5;
let songs = [], place = 0;
const player = new Audio();
player.addEventListener('ended', () => { place += 1; playSong(); });

function voice(type, f, at, len, vol) {
  const { ctx } = audio(), o = ctx.createOscillator(), v = ctx.createGain();
  o.type = type; o.frequency.value = f;
  v.gain.setValueAtTime(vol, at); v.gain.setValueAtTime(vol, at + len * 0.6); v.gain.linearRampToValueAtTime(0.0001, at + len);
  o.connect(v).connect(out); o.start(at); o.stop(at + len);
}
function kick(at) {
  const { ctx } = audio(), o = ctx.createOscillator(), v = ctx.createGain();
  o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.13);
  v.gain.setValueAtTime(0.55, at); v.gain.exponentialRampToValueAtTime(0.0001, at + 0.17);
  o.connect(v).connect(out); o.start(at); o.stop(at + 0.18);
}
function snap(at, freq, len, vol) {
  const { ctx, noise } = audio(), s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain();
  s.buffer = noise; b.type = 'bandpass'; b.frequency.value = freq; b.Q.value = 0.9;
  v.gain.setValueAtTime(vol, at); v.gain.exponentialRampToValueAtTime(0.0001, at + len);
  s.connect(b).connect(v).connect(out); s.start(at, Math.random(), len);
}
function begin(name) { playing = name; tune = TUNES[name]; step = 0; nextAt = startAt = audio().ctx.currentTime + 0.08; }
function schedule() {
  const { ctx } = audio();
  if (!tune || !ctx || ctx.state !== 'running') return;
  if (ctx.currentTime > nextAt + 0.5) { startAt += ctx.currentTime - nextAt; nextAt = ctx.currentTime; }
  while (nextAt < ctx.currentTime + 0.2) {
    const t = tune, six = 15 / t.bpm, i = step % t.lead.length, at = nextAt;
    const chord = t.chords[Math.floor(i / 16) % t.chords.length], on = p => p && p[i % p.length] === 'x';
    if (on(t.kick)) kick(at);
    if (on(t.clap)) snap(at, 1500, 0.16, 0.5);
    if (on(t.hat)) snap(at, 7500, 0.05, 0.16);
    if (on(t.bass)) voice('triangle', hz(chord[0] - 12), at, six * 1.8, 0.34);
    if (on(t.stab)) for (const n of chord.slice(1)) voice('sawtooth', hz(n), at, six * 1.6, 0.035);
    if (t.lead[i]) { let hold = 1; while (hold < 4 && t.lead[i + hold] === 0) hold += 1; voice('square', hz(t.lead[i]), at, six * hold * 0.92, 0.075); }
    step += 1; nextAt += six;
    if (step >= t.lead.length * t.times && choice === 'mix') { turn += 1; const end = nextAt; begin(ORDER[turn % ORDER.length]); nextAt = startAt = end; }
  }
}
function playSong() {
  if (!songs.length) return;
  const s = songs[place % songs.length];
  if (player.dataset.id !== String(s.id)) { if (player.src) URL.revokeObjectURL(player.src); player.src = URL.createObjectURL(s.file); player.dataset.id = s.id; }
  player.volume = level;
  player.play().catch(() => { /* waits for the next click */ });
}
function refresh() {
  const { ctx } = audio();
  const mine = choice === 'mine' && songs.length > 0;
  if (!wanted || !mine) player.pause(); else if (player.paused) playSong();
  if (!ctx) return;
  if (!out) { out = ctx.createGain(); out.connect(ctx.destination); }
  const synth = wanted && choice !== 'off' && !mine;
  out.gain.setTargetAtTime(synth ? level * 0.8 : 0, ctx.currentTime, 0.02);
  if (!synth) { playing = ''; tune = null; clearInterval(timer); timer = 0; return; }
  const name = TUNES[choice] ? choice : ORDER[turn % ORDER.length];
  if (playing !== name) begin(name);
  if (!timer) { timer = setInterval(schedule, 60); schedule(); }
}

/* The player's own files stay in this browser. */
const store = (mode, act) => new Promise((ok, no) => {
  const r = indexedDB.open('cameron-shootout', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('songs', { keyPath: 'id', autoIncrement: true });
  r.onerror = () => no(r.error);
  r.onsuccess = () => { const t = r.result.transaction('songs', mode), q = act(t.objectStore('songs')); t.oncomplete = () => { ok(q.result); r.result.close(); }; t.onerror = () => no(t.error); };
});

export const music = {
  /** Beats since the tune started, so the crowd can bounce in time, or null. */
  beat() { const { ctx } = audio(); return tune && ctx?.state === 'running' ? (ctx.currentTime - startAt) * tune.bpm / 60 : null; },
  set(pick, volume) { choice = pick; level = volume / 100; player.volume = level; refresh(); },
  run(on) { if (on !== wanted) { wanted = on; refresh(); } },
  /** Try again after a click, once the browser allows audio. */
  wake: refresh,
  songs: () => songs,
  async load() { try { songs = await store('readonly', s => s.getAll()); } catch { songs = []; } },
  async add(files) {
    let kept = true;
    for (const file of files) {
      let id = `now-${file.name}-${Math.random()}`;
      try { id = await store('readwrite', s => s.add({ name: file.name, file })); } catch { kept = false; }
      songs.push({ id, name: file.name, file });
    }
    return kept;
  },
  async remove(id) {
    songs = songs.filter(s => s.id !== id);
    if (player.dataset.id === String(id)) { player.pause(); player.dataset.id = ''; }
    try { await store('readwrite', s => s.delete(id)); } catch { /* was never stored */ }
    refresh();
  },
};
