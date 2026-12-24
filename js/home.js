import { db, cardsInScope, setsInView, person } from './data.js';
import { store, save, levelOf } from './store.js';
import { esc, show, plural, main } from './ui.js';

const openGroups = new Set();

/** One spot on the floor per card, spiralling out from the rim. */
function spots(n) {
  const out = [];
  for (let i = 1; out.length < n && i < 9000; i++) {
    const r = 11.6 * Math.sqrt(i) * Math.max(1, Math.sqrt(560 / Math.max(n, 40)));
    const t = i * 2.39996;
    const x = 250 + r * Math.cos(t);
    const y = 52 + r * Math.sin(t);
    if (x > 8 && x < 492 && y > 8 && y < 462) out.push([x, y]);
    if (r > 900) break;
  }
  return out;
}

function court(cards) {
  const at = spots(cards.length);
  const dots = at.map(([x, y], i) => {
    const l = levelOf(cards[i].id);
    return `<circle class="l${l}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${l === 3 ? 6.4 : l ? 5 : 2.6}"/>`;
  }).join('');
  return `<svg viewBox="-2 -78 504 550" role="img" aria-label="Half court with one dot per card">
    <g class="court"><text x="256" y="-20" text-anchor="middle">DUKE</text>
    <rect class="paint" x="190" y="0" width="120" height="190"/><path d="M0 472V0h500v472"/><circle cx="250" cy="190" r="60"/>
    <path d="M34 0v101A221.5 221.5 0 0 0 466 101V0M210 40v12a40 40 0 0 0 80 0V40M190 470a60 60 0 0 1 120 0"/><line x1="220" x2="280" y1="40" y2="40"/><circle cx="250" cy="52" r="8"/></g>
    <g class="shots">${dots}</g></svg>`;
}

export function home() {
  const who = person();
  const cards = cardsInScope();
  const made = cards.filter(c => levelOf(c.id) === 3).length;
  const off = new Set(store.scope.off || []);
  const sets = setsInView();
  const count = {};
  for (const c of db.cards) count[c.set] = (count[c.set] || 0) + 1;
  const only = store.scope.only || '';
  const best = store.times.find(t => t.who === store.who);
  const days = Math.round((new Date(2027, 0, 6) - new Date().setHours(0, 0, 0, 0)) / 864e5);
  const left = days > 0 ? `${days} day${days === 1 ? '' : 's'}` : days === 0 ? 'Today' : 'Done';
  const when = days < 0 ? 'The test was January 6, 2027.' : 'The test is Wednesday, January 6.';

  const groups = db.groups.map(g => {
    const own = sets.filter(s => s.group === g);
    if (!own.length) return '';
    const n = own.reduce((t, s) => t + (off.has(s.id) ? 0 : count[s.id] || 0), 0);
    return `<details data-g="${esc(g)}"${openGroups.has(g) ? ' open' : ''}><summary>${esc(g)} <small>${plural(n, 'card')}</small></summary><div>
      <button class="link" data-all="${esc(g)}">${own.every(s => off.has(s.id)) ? 'Select all' : 'Clear all'}</button>
      ${own.map(s => (count[s.id]
    ? `<label class="opt"><input type="checkbox" id="s-${s.id}" data-set="${s.id}"${off.has(s.id) ? '' : ' checked'}><span>${esc(s.title)}</span><small>${count[s.id]}</small></label>`
    : `<div class="opt off"><span>${esc(s.title)}</span><small><a href="#add" data-add="${s.id}">Add notes</a></small></div>`)).join('')}
    </div></details>`;
  }).join('');

  const radio = (v, label) => `<label class="opt"><input type="radio" name="only" id="only-${v || 'all'}" value="${v}"${only === v ? ' checked' : ''}><span>${label}</span></label>`;

  show(`<section class="hero">
    <div class="pitch"><h1>Count Down to Test <strong>${left}</strong></h1>
      <p>${esc(when)} ${who && !store.scope.whole ? `These are the parts ${esc(who.name)} is covering.` : 'This is the whole study guide.'}</p>
      ${cards.length ? `<a class="btn main" href="#learn">Start learning ${plural(cards.length, 'card')}</a>` : '<p>No cards match. Change the filters below.</p>'}</div>
    <figure class="floor">${court(cards)}<figcaption>${made} of ${plural(cards.length, 'card')} made. Each dot is a card. It fills in once you’ve learned it.</figcaption></figure>
  </section>
  <section class="split">
    <div class="scope"><h2>What to study</h2>
      ${who ? `<fieldset><legend>Topics</legend>
        <label class="opt"><input type="radio" name="whole" id="own" value=""${store.scope.whole ? '' : ' checked'}><span>${esc(who.name)}’s topics</span></label>
        <label class="opt"><input type="radio" name="whole" id="whole" value="1"${store.scope.whole ? ' checked' : ''}><span>The whole guide</span></label></fieldset>` : ''}
      <fieldset><legend>Cards</legend>${radio('', 'All cards')}${radio('exam', 'Asked on the 2025 test')}${radio('open', 'Not learned yet')}${radio('star', 'Starred')}${radio('live', 'Changes after each game')}</fieldset>
      ${groups}
    </div>
    <ul class="modes">
      <li><a href="#learn"><strong>Learn</strong><em>${plural(cards.length - made, 'card')} left</em><span>Starts with multiple choice, then makes you recall and write it. Misses come back.</span></a></li>
      <li><a href="#flashcards"><strong>Flashcards</strong><em></em><span>Flip, shuffle, star, or have them read aloud.</span></a></li>
      <li><a href="#test"><strong>Test</strong><em>60 minutes</em><span>Set up like the real one, where wrong answers cost points.</span></a></li>
      <li><a href="#match"><strong>Match</strong><em>${best ? `Best ${best.t.toFixed(1)}s` : ''}</em><span>Pair six questions with six answers against the clock.</span></a></li>
    </ul>
  </section>`);

  main.querySelectorAll('.scope details').forEach(d => d.addEventListener('toggle', () => openGroups[d.open ? 'add' : 'delete'](d.dataset.g)));
  const redraw = id => { save(); const y = scrollY; home(); scrollTo(0, y); document.getElementById(id)?.focus({ preventScroll: true }); };
  main.querySelector('.scope').addEventListener('change', e => {
    const t = e.target;
    if (t.name === 'whole') store.scope.whole = !!t.value;
    else if (t.name === 'only') store.scope.only = t.value;
    else if (t.dataset.set) { if (t.checked) off.delete(t.dataset.set); else off.add(t.dataset.set); store.scope.off = [...off]; }
    redraw(t.id);
  });
  main.querySelector('.scope').addEventListener('click', e => {
    if (e.target.dataset.add) store.addTo = e.target.dataset.add;
    const g = e.target.dataset.all;
    if (!g) return;
    const ids = sets.filter(s => s.group === g).map(s => s.id);
    const clear = !ids.every(i => off.has(i));
    ids.forEach(i => (clear ? off.add(i) : off.delete(i)));
    store.scope.off = [...off];
    redraw('');
  });
}
