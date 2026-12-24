import { cardsInScope, db } from './data.js';
import { store, save } from './store.js';
import { shuffle, isList } from './grade.js';
import { esc, show, main, nothing, announce } from './ui.js';

const PAIRS = 6;
const name = id => db.people.find(p => p.id === id)?.name || 'Whole tent';

const scores = () => (store.times.length
  ? `<table><thead><tr><th>Name</th><th>Time</th><th>Date</th></tr></thead><tbody>${store.times.slice(0, 8).map(t => `<tr><td>${esc(name(t.who))}</td><td>${t.t.toFixed(1)}s</td><td>${esc(t.d)}</td></tr>`).join('')}</tbody></table>`
  : '<p>No times yet. Yours will be the first.</p>');

/** Six cards that can't be confused: every answer different, one card per answer pool. */
function pick(cards) {
  const out = [];
  const answers = new Set();
  const heads = new Set();
  for (const strict of [true, false]) {
    for (const c of shuffle(cards)) {
      if (out.length === PAIRS) return out;
      const head = c.pool || c.q.split(' ').slice(0, 3).join(' ');
      if (answers.has(c.a) || (strict && heads.has(head))) continue;
      answers.add(c.a); heads.add(head); out.push(c);
    }
  }
  return out;
}

export function match() {
  const cards = cardsInScope().filter(c => !isList(c) && c.a.length <= 42 && c.q.length <= 105);
  if (new Set(cards.map(c => c.a)).size < PAIRS) return show(nothing('Match needs at least six cards with short, different answers. Add more topics.'));
  show(`<section class="stage"><div class="bar"><h1>Match</h1></div><div class="setup"><div><h2>Clear the board.</h2><p class="lead">Pick a question, then its answer. A wrong pair adds one second.</p><button class="btn main" id="start">Start the clock</button></div>
    <div><h3>Best times on this device</h3>${scores()}</div></div></section>`);
  main.querySelector('#start').onclick = () => play(cards);
}

function play(cards) {
  const set = pick(cards);
  const tiles = shuffle(set.flatMap((c, i) => [{ i, text: c.q }, { i, text: c.a, ans: true }]));
  const t0 = performance.now();
  let extra = 0;
  let first = null;
  let left = PAIRS;
  const time = () => (performance.now() - t0) / 1000 + extra;
  const tick = setInterval(() => { const c = main.querySelector('#clock'); if (c) c.textContent = time().toFixed(1); }, 100);
  show(`<section class="stage"><div class="bar"><h1>Match</h1><span class="clock" id="clock">0.0</span></div><div class="tiles">${tiles.map((t, k) => `<button data-k="${k}" class="${t.ans ? 'ans' : ''}">${esc(t.text)}</button>`).join('')}</div></section>`, () => clearInterval(tick));
  scrollTo(0, 0);
  main.querySelector('.tiles').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.classList.contains('gone')) return;
    if (first === b) { b.classList.remove('on'); first = null; return; }
    b.classList.add('on');
    if (!first) { first = b; return; }
    const a = first;
    first = null;
    const x = tiles[a.dataset.k];
    const y = tiles[b.dataset.k];
    if (x.i === y.i) {
      [a, b].forEach(n => { n.classList.add('gone'); n.disabled = true; });
      announce('Matched');
      if (!--left) finish(time());
    } else {
      extra += 1;
      [a, b].forEach(n => { n.classList.remove('on'); n.classList.add('bad'); setTimeout(() => n.classList.remove('bad'), 350); });
      announce('Not a pair. One second added.');
    }
  });

  function finish(t) {
    clearInterval(tick);
    const best = Math.min(...store.times.filter(r => r.who === store.who).map(r => r.t), Infinity);
    store.times.push({ who: store.who, t, d: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) });
    store.times.sort((p, q) => p.t - q.t);
    store.times = store.times.slice(0, 40);
    save();
    show(`<section class="stage"><div class="bar"><h1>Match</h1></div><div class="setup"><div><div class="score">${t.toFixed(1)}</div><p class="lead">${t < best ? 'seconds. Your best yet.' : `seconds. Your best is ${best.toFixed(1)}.`}</p><div class="row"><button class="btn main" id="again">Play again</button><a class="link" href="#home">Stop here</a></div></div><div><h3>Best times on this device</h3>${scores()}</div></div></section>`);
    const again = main.querySelector('#again');
    again.onclick = () => play(cards);
    again.focus();
  }
}
