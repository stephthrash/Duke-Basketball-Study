import { db, load } from './data.js';
import { check, shuffle } from './grade.js';
import { pointsFor, hintFor } from './rules.js';
import { makeScene, SPOTS } from './scene.js';
import { sound } from './sound.js';

const $ = id => document.getElementById(id);
const DEFAULTS = { topic: 'all', secs: 10, shots: 12, threes: 50, pace: 100, reveal: 25, crowd: 100, strict: false, sound: true, kit: 'white', number: '6', skin: 2 };
const KEY = 'cameron-shootout';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const saved = read();
const set = { ...DEFAULTS, ...saved.set };
let best = saved.best || 0;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ set, best })); } catch { /* private browsing */ } };

const scene = makeScene($('court'), sound);
const box = $('answer');
let G = null;          // the game being played
let phase = 'menu';    // menu, walk, ask, shoot, show, over
let left = 0, wait = 0, lastSpot = null, decks = {};

/* ---------- questions ---------- */
const inTopic = () => {
  const ids = new Set(db.sets.filter(s => set.topic === 'all' || s.group === set.topic || s.id === set.topic).map(s => s.id));
  return db.cards.filter(c => ids.has(c.set));
};
function deal(only) {
  const cards = shuffle(only || inTopic());
  decks = { 2: cards.filter(c => pointsFor(c) === 2), 3: cards.filter(c => pointsFor(c) === 3) };
}
function draw() {
  if (!decks[2].length && !decks[3].length) deal();
  let worth = Math.random() * 100 < set.threes ? 3 : 2;
  if (!decks[worth].length) worth = 5 - worth;
  return decks[worth].pop();
}

/* ---------- play ---------- */
function start(only) {
  sound.wake();
  G = { score: 0, n: 0, made: 0, streak: 0, misses: [], total: only ? only.length : set.shots, replay: !!only };
  deal(only);
  play();
}
function play() {
  $('cover').hidden = true;
  box.focus({ preventScroll: true });
  next();
}
function next() {
  if (G.total && G.n >= G.total) return finish();
  const card = draw();
  const worth = pointsFor(card);
  G.card = card; G.worth = worth; G.n += 1;
  phase = 'walk'; box.value = '';
  $('verdict').textContent = ''; $('verdict').className = '';
  $('q').textContent = worth === 3 ? 'Heading out for three' : 'Heading inside for two';
  $('q').className = 'soft'; box.placeholder = '';
  scene.clock(set.secs); showClock(set.secs); stats();
  const spot = shuffle(SPOTS[worth]).find(s => s !== lastSpot);
  lastSpot = spot;
  scene.moveTo(spot, ask);
}
function ask() {
  phase = 'ask'; left = set.secs;
  $('q').textContent = G.card.q; $('q').className = '';
  box.value = ''; box.placeholder = hintFor(G.card);
  scene.mood('ask'); sound.play('ask');
}
function submit(buzzer) {
  if (phase !== 'ask') return;
  const typed = box.value.trim();
  if (!typed && !buzzer) return;
  const made = !!typed && check(set.strict ? G.card : { ...G.card, spell: 0 }, typed).ok;
  if (buzzer) sound.play('buzzer');
  if (!typed) { scene.drop(); return settle(false, typed); }
  phase = 'shoot';
  scene.shoot({ made, hot: G.streak >= 3 }, () => settle(made, typed));
}
function settle(made, typed) {
  phase = 'show';
  const { card, worth } = G;
  if (made) { G.score += worth; G.made += 1; G.streak += 1; scene.pop(`+${worth}`, true); }
  else { G.streak = 0; G.misses.push({ id: card.id, typed }); if (typed) scene.pop('MISS', false); }
  const v = $('verdict');
  v.className = made ? 'good' : 'bad';
  v.textContent = made ? `Good! ${card.a}` : typed ? `Answer: ${card.a}` : `Time! Answer: ${card.a}`;
  wait = made ? Math.max(1.1, set.reveal / 20) : set.reveal / 10;
  stats();
}
function finish() {
  phase = 'over'; scene.mood('cheer'); scene.clock('');
  const record = !G.replay && G.score > best;
  if (record) { best = G.score; save(); }
  const missed = G.misses.map(m => ({ ...m, card: db.cards.find(c => c.id === m.id) })).filter(m => m.card);
  $('title').textContent = `${G.score} points`;
  $('blurb').textContent = `You made ${G.made} of ${G.n} shots.${record ? ' That is your best game yet.' : best ? ` Your best game is ${best}.` : ''}`;
  $('misses').replaceChildren(...missed.map(({ card, typed }) => {
    const li = document.createElement('li'), a = document.createElement('strong'), s = document.createElement('span');
    s.textContent = card.q; a.textContent = card.a; li.append(s, a);
    if (typed) { const t = document.createElement('em'); t.textContent = `You typed: ${typed}`; li.append(t); }
    return li;
  }));
  $('go').textContent = 'Play again'; $('again').hidden = !missed.length; $('pickrow').hidden = false;
  $('q').textContent = 'Final buzzer'; $('q').className = 'soft'; $('verdict').textContent = ''; box.value = ''; box.placeholder = '';
  $('cover').hidden = false; $('cover').scrollTop = 0; $('go').focus({ preventScroll: true });
  G.over = true;
}

/* ---------- display ---------- */
let shown = null;
function showClock(s) {
  if (shown === s) return;
  shown = s; $('clock').textContent = s; $('clock').classList.toggle('low', s <= 3);
}
function stats() {
  $('score').textContent = G ? G.score : 0;
  $('worth').textContent = G?.card ? `${G.worth}-pointer` : '';
  $('count').textContent = G ? (G.total ? `Shot ${Math.min(G.n, G.total)} of ${G.total}` : `Shot ${G.n}`) : '';
  $('streak').textContent = G?.streak >= 3 ? `On fire: ${G.streak} straight` : G?.streak > 1 ? `${G.streak} straight` : '';
}

const paused = () => document.hidden || $('tune').open;
function tick(dt) {
  const quick = phase === 'shoot' || phase === 'walk' ? set.pace / 100 : 1;
  if (phase === 'ask') {
    const before = Math.ceil(left);
    left = Math.max(0, left - dt);
    const now = Math.ceil(left);
    if (now !== before && now > 0 && now <= 3) sound.play('tick');
    showClock(now); scene.clock(now);
    $('bar').style.transform = `scaleX(${left / set.secs})`;
    if (!left) submit(true);
  } else if (phase === 'show') { wait -= dt; if (wait <= 0) next(); }
  else if (phase === 'walk') $('bar').style.transform = 'scaleX(1)';
  scene.step(dt * quick);
}
let then = 0;
function frame(now) {
  const dt = Math.min(0.25, (now - then) / 1000 || 0); then = now;
  // Small fixed steps keep the ball's path the same on slow and fast screens.
  if (!paused()) { for (let t = dt; t > 1e-4; t -= 1 / 60) tick(Math.min(t, 1 / 60)); scene.draw(); }
  requestAnimationFrame(frame);
}

/* ---------- typing ---------- */
addEventListener('keydown', e => {
  if ($('tune').open || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
  if (e.key === 'Enter') {
    if (phase === 'ask') { e.preventDefault(); if (!e.repeat) submit(false); } 
    else if (phase === 'show' && !e.repeat && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); next(); }
    else if ((phase === 'menu' || phase === 'over') && !e.repeat && !/BUTTON|SELECT/.test(e.target.tagName)) { e.preventDefault(); $('go').click(); }
  } else if (phase === 'ask' && e.key.length === 1 && e.target !== box) box.focus({ preventScroll: true });
});
// The box keeps focus between questions so a phone's keyboard stays up, but only takes text while the clock runs.
box.addEventListener('beforeinput', e => { if (phase !== 'ask' && e.cancelable) e.preventDefault(); });
box.addEventListener('input', () => { if (phase !== 'ask') box.value = ''; });
$('form').addEventListener('submit', e => { e.preventDefault(); if (phase === 'ask') submit(false); });
$('stage').addEventListener('pointerdown', e => { if ($('cover').hidden) { e.preventDefault(); box.focus({ preventScroll: true }); } });

$('go').addEventListener('click', () => { if (G && !G.over && phase === 'menu') { sound.wake(); G.n -= 1; play(); } else start(); });
$('again').addEventListener('click', () => start(G.misses.map(m => db.cards.find(c => c.id === m.id)).filter(Boolean)));

/* ---------- adjusting ---------- */
const FIELDS = ['topic', 'secs', 'shots', 'threes', 'pace', 'reveal', 'crowd', 'strict', 'sound', 'kit', 'number', 'skin'];
const LABEL = {
  secs: v => `${v} seconds`, shots: v => (v ? `${v} shots` : 'No limit'), threes: v => `${v}% threes`, pace: v => `${v}% speed`,
  reveal: v => `${(v / 10).toFixed(1)} seconds`, crowd: v => (v ? `${v}% full` : 'Empty gym'), skin: () => '',
};
function apply() {
  Object.assign(scene.look, { number: set.number, skin: set.skin, kit: set.kit, crowd: set.crowd });
  sound.on = set.sound; $('mute').textContent = set.sound ? 'Sound on' : 'Sound off'; $('mute').setAttribute('aria-pressed', set.sound);
  for (const f of FIELDS) {
    const el = $(`set-${f}`);
    if (el.type === 'checkbox') el.checked = set[f]; else el.value = set[f];
    if (LABEL[f] && $(`out-${f}`)) $(`out-${f}`).textContent = LABEL[f](set[f]);
  }
  $('pick').value = set.topic;
  scene.draw();
}
function change(f, raw) {
  set[f] = f === 'number' ? String(raw).replace(/\D/g, '').slice(0, 2) : typeof DEFAULTS[f] === 'number' ? +raw : raw;
  if (f === 'topic' && G && !G.over) deal();
  if (f === 'shots' && G && !G.over && !G.replay) G.total = set.shots;
  if (f === 'secs') left = Math.min(left, set.secs);
  save(); apply(); if (G) stats();
}
for (const f of FIELDS) $(`set-${f}`).addEventListener('input', e => change(f, e.target.type === 'checkbox' ? e.target.checked : e.target.value));
$('pick').addEventListener('input', e => change('topic', e.target.value));
$('mute').addEventListener('click', () => { sound.wake(); change('sound', !set.sound); if (!$('cover').hidden) return; box.focus({ preventScroll: true }); });
$('open').addEventListener('click', () => $('tune').showModal());
$('close').addEventListener('click', () => $('tune').close());
$('tune').addEventListener('click', e => { if (e.target === $('tune')) $('tune').close(); });
$('tune').addEventListener('close', () => { if ($('cover').hidden) box.focus({ preventScroll: true }); });
$('reset').addEventListener('click', () => { for (const f of FIELDS) set[f] = DEFAULTS[f]; save(); apply(); });
$('copy').addEventListener('click', async () => {
  const diff = FIELDS.filter(f => set[f] !== DEFAULTS[f]).map(f => `${f}: ${set[f]}`).join(', ') || 'all defaults';
  const line = `Shootout settings: ${diff}`;
  try { await navigator.clipboard.writeText(line); $('copied').textContent = 'Copied. Paste it to Claude.'; } catch { $('copied').textContent = line; }
});

/* ---------- layout ---------- */
function fit() {
  // Leave room for a phone's keyboard.
  const v = window.visualViewport;
  document.body.style.height = v && v.scale === 1 ? `${v.height}px` : '';
  scrollTo(0, 0);
  const r = $('stage').getBoundingClientRect();
  if (r.width && r.height) scene.size(r.width, r.height);
}
window.visualViewport?.addEventListener('resize', fit);
const watchStage = new ResizeObserver(fit);

/* ---------- start ---------- */
async function boot(data) {
  try { await load(); } catch (e) { $('blurb').textContent = `The questions didn't load (${e.message}). Reload the page to try again.`; return; }
  const groups = [...new Set(db.sets.map(s => s.group))];
  const has = id => db.cards.some(c => c.set === id);
  for (const id of ['pick', 'set-topic']) {
    const sel = $(id);
    sel.append(new Option('Every topic', 'all'));
    for (const g of groups) {
      const sets = db.sets.filter(s => s.group === g && has(s.id));
      if (!sets.length) continue;
      const og = document.createElement('optgroup'); og.label = g;
      if (sets.length > 1) og.append(new Option(`All of ${g}`, g));
      og.append(...sets.map(s => new Option(s.title, s.id)));
      sel.append(og);
    }
  }
  if (!$('pick').querySelector(`option[value="${CSS.escape(set.topic)}"]`)) set.topic = 'all';
  if (data?.G && !data.G.over && db.cards.some(c => c.id === data.G.card?.id)) {
    G = data.G; deal(); $('title').textContent = 'Game paused'; $('blurb').textContent = `You have ${G.score} points. Pick up where you left off.`; $('go').textContent = 'Keep playing'; $('pickrow').hidden = true;
  }
  apply(); stats(); $('go').disabled = false; $('go').focus({ preventScroll: true });
  watchStage.observe($('stage')); fit();
  requestAnimationFrame(frame);
}
window.claude?.hot?.snapshot?.(() => ({ G }));
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data);
