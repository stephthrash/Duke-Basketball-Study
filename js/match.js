import { cardsInScope, db } from './data.js';
import { store, save } from './store.js';
import { shuffle, isList, kindOf, wrongFor, nearMisses, check } from './grade.js';
import { esc, show, main, nothing, announce } from './ui.js';

const TILES = 15;
const FULL = 6; // questions on a full board; the other answers are decoys
const PENALTY = 3;
const name = id => db.people.find(p => p.id === id)?.name || 'Whole tent';

// Times from before decoys were added, or from short boards, aren't comparable.
const ranked = () => store.times.filter(t => t.v === 2);

const scores = () => (ranked().length
  ? `<table><thead><tr><th>Name</th><th>Time</th><th>Date</th></tr></thead><tbody>${ranked().slice(0, 8).map(t => `<tr><td>${esc(name(t.who))}</td><td>${t.t.toFixed(1)}s</td><td>${esc(t.d)}</td></tr>`).join('')}</tbody></table>`
  : '<p>No times yet. Yours will be the first.</p>');

/** True if this text would also be a right answer to one of these cards. */
const fits = (text, cards) => cards.some(c => c.a === text || check(c, text).ok);

/** Up to n cards from a list whose answers can't be swapped for each other. */
function distinct(list, n, taken = []) {
  const out = [];
  for (const c of shuffle(list)) {
    if (out.length === n) break;
    const others = [...taken, ...out];
    if (!fits(c.a, others) && !others.some(o => fits(o.a, [c]))) out.push(c);
  }
  return out;
}

function decoys(cards, n) {
  const kinds = new Set(cards.map(kindOf));
  const kin = kinds.has('') ? [] : db.cards.filter(c => kinds.has(kindOf(c))).map(c => c.a);
  const out = [];
  // Take turns: a near miss for each question, then answers to other questions of the same kind.
  const lists = shuffle(cards).map(c => shuffle([...wrongFor(c), ...nearMisses(c, 3)]));
  const all = [];
  for (let i = 0; i < 8; i++) lists.forEach((l, k) => { if (l[i]) all.push(l[i]); if (k % 2 === 0 && kin.length) all.push(kin[Math.floor(Math.random() * kin.length)]); });
  for (const text of [...all, ...shuffle(kin)]) {
    if (out.length === n) break;
    if (text.length <= 60 && !out.includes(text) && !fits(text, cards)) out.push(text);
  }
  return out;
}

/** A board where every answer has several look-alikes: one kind of answer, or two kinds, three of each. */
function pick(cards, tries = 8) {
  const groups = {};
  for (const c of cards) if (kindOf(c)) (groups[kindOf(c)] ??= []).push(c);
  const six = [];
  const three = [];
  for (const g of shuffle(Object.values(groups))) {
    const set = distinct(g, FULL);
    if (set.length === FULL) six.push(set);
    if (set.length >= 3) three.push(g);
  }
  let set = null;
  if (six.length && (three.length < 2 || Math.random() < 0.6)) [set] = six;
  else if (three.length > 1) {
    const one = distinct(three[0], 3);
    set = [...one, ...distinct(three[1], 3, one)];
  }
  // A small topic may not have enough alike, so ask less and add more decoys.
  if (!set || set.length < FULL) set = distinct(cards.filter(c => wrongFor(c).length > 1), 4);
  const need = TILES - 2 * set.length;
  const extra = decoys(set, need);
  return extra.length < need && tries ? pick(cards, tries - 1) : { set, extra };
}

export function match() {
  const cards = cardsInScope().filter(c => !isList(c) && !c.confirm && c.a.length <= 42 && c.q.length <= 105);
  if (distinct(cards.filter(c => wrongFor(c).length > 1), 4).length < 4) return show(nothing('Match needs at least four cards with short, different answers. Add more topics.'));
  show(`<section class="stage"><div class="bar"><h1>Match</h1></div><div class="setup"><div><h2>Clear the board.</h2><p class="lead">Pick a question, then its answer. The answers all look alike, and some are decoys that match nothing. A wrong pair adds ${PENALTY} seconds.</p><button class="btn main" id="start">Start the clock</button></div>
    <div><h3>Best times on this device</h3>${scores()}</div></div></section>`);
  main.querySelector('#start').onclick = () => play(cards);
}

function play(cards) {
  const { set, extra: fakes } = pick(cards);
  const tiles = shuffle(set.flatMap((c, i) => [{ i, text: c.q }, { i, text: c.a, ans: true }]).concat(fakes.map(text => ({ i: -1, text, ans: true }))));
  const t0 = performance.now();
  let extra = 0;
  let first = null;
  let left = set.length;
  const time = () => (performance.now() - t0) / 1000 + extra;
  const tick = setInterval(() => { const c = main.querySelector('#clock'); if (c) c.textContent = time().toFixed(1); }, 100);
  show(`<section class="stage"><div class="bar"><h1>Match</h1><span class="clock" id="clock">0.0</span></div><div class="tiles">${tiles.map((t, k) => `<button data-k="${k}" class="${t.ans ? 'ans' : ''}">${esc(t.text)}</button>`).join('')}</div></section>`, () => clearInterval(tick));
  scrollTo(0, 0);
  main.querySelector('.tiles').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.classList.contains('gone')) return;
    if (first === b) { b.classList.remove('on'); first = null; return; }
    b.classList.add('on');
    // Picking a second tile from the same side just moves the choice.
    if (first && !tiles[first.dataset.k].ans === !tiles[b.dataset.k].ans) { first.classList.remove('on'); first = null; }
    if (!first) { first = b; return; }
    const a = first;
    first = null;
    const x = tiles[a.dataset.k];
    const y = tiles[b.dataset.k];
    if (x.i === y.i && x.i >= 0) {
      [a, b].forEach(n => { n.classList.add('gone'); n.disabled = true; });
      announce('Matched');
      if (!--left) finish(time());
    } else {
      extra += PENALTY;
      [a, b].forEach(n => { n.classList.remove('on'); n.classList.add('bad'); setTimeout(() => n.classList.remove('bad'), 350); });
      announce(`Not a pair. ${PENALTY} seconds added.`);
    }
  });

  function finish(t) {
    clearInterval(tick);
    const best = Math.min(...ranked().filter(r => r.who === store.who).map(r => r.t), Infinity);
    const full = set.length === FULL;
    if (full) {
      store.times.push({ v: 2, who: store.who, t, d: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) });
      store.times.sort((p, q) => p.t - q.t);
      store.times = store.times.slice(0, 40);
      save();
    }
    const word = !full ? 'seconds. Short boards don’t count toward best times. Add more topics for a full one.'
      : t < best ? 'seconds. Your best yet.' : `seconds. Your best is ${best.toFixed(1)}.`;
    show(`<section class="stage"><div class="bar"><h1>Match</h1></div><div class="setup"><div><div class="score">${t.toFixed(1)}</div><p class="lead">${word}</p><div class="row"><button class="btn main" id="again">Play again</button><a class="link" href="#home">Stop here</a></div></div><div><h3>Best times on this device</h3>${scores()}</div></div></section>`);
    const again = main.querySelector('#again');
    again.onclick = () => play(cards);
    again.focus();
  }
}
