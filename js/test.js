import { cardsInScope, db } from './data.js';
import { setLevel, levelOf } from './store.js';
import { shuffle, wrongFor, hasChoices, isList, check, checkList, partsOf } from './grade.js';
import { esc, show, main, nothing, plural, sourceLink, asOf, doubt } from './ui.js';
import { practice, learn } from './learn.js';

const setup = { n: 20, kinds: ['choice', 'tf', 'write', 'list'], minus: true, timed: true };
const LABEL = { choice: 'Multiple choice', tf: 'True or false', write: 'Written', list: 'Lists' };

export function test() {
  const cards = cardsInScope();
  if (!cards.length) return show(nothing('Nothing matches the filters you picked.'));
  const sizes = [10, 20, 40, 65, 80].filter((n, i) => i === 0 || n <= cards.length);
  if (!sizes.includes(setup.n)) setup.n = sizes.at(-1);
  show(`<section class="stage"><div class="bar"><h1>Test</h1><span class="n">Drawn from ${plural(cards.length, 'card')}</span></div>
    <form class="setup"><div><h2>Set the test up.</h2><p class="lead">The 2025 test had 65 questions and the 2026 test had 80, both in 60 minutes. Wrong answers lost points.</p></div>
    <div><fieldset><legend>Questions</legend><div class="opts">${sizes.map(n => `<label class="opt"><input type="radio" name="n" id="n${n}" value="${n}"${setup.n === n ? ' checked' : ''}>${n}</label>`).join('')}</div></fieldset>
    <fieldset><legend>Question types</legend>${Object.entries(LABEL).map(([k, v]) => `<label class="opt"><input type="checkbox" name="kind" id="k-${k}" value="${k}"${setup.kinds.includes(k) ? ' checked' : ''}>${v}</label>`).join('')}</fieldset>
    <fieldset><legend>Rules</legend><label class="opt"><input type="checkbox" id="minus"${setup.minus ? ' checked' : ''}>Wrong answers lose points</label><label class="opt"><input type="checkbox" id="timed"${setup.timed ? ' checked' : ''}>60-minute clock</label></fieldset>
    <button class="btn main">Start the test</button><p id="err" role="alert"></p></div></form></section>`);
  main.querySelector('form').addEventListener('submit', e => {
    e.preventDefault();
    setup.n = +main.querySelector('[name=n]:checked').value;
    setup.kinds = [...main.querySelectorAll('[name=kind]:checked')].map(x => x.value);
    setup.minus = main.querySelector('#minus').checked;
    setup.timed = main.querySelector('#timed').checked;
    const items = draw(cards);
    if (!items.length) { main.querySelector('#err').textContent = 'No cards fit those question types. Pick another type.'; return; }
    run(items);
  });
}

function draw(cards) {
  const want = setup.kinds;
  const items = [];
  for (const card of shuffle(cards)) {
    if (items.length >= setup.n) break;
    const can = isList(card) ? ['list'] : ['choice', 'tf', 'write'].filter(k => (k === 'write' ? card.a.length <= 44 : hasChoices(card)));
    const kind = shuffle(can.filter(k => want.includes(k)))[0];
    if (!kind) continue;
    const it = { card, kind, points: kind === 'list' ? card.a.length : kind === 'write' ? partsOf(card)?.length || 1 : 1 };
    if (kind === 'choice') it.options = shuffle([card.a, ...wrongFor(card)]);
    if (kind === 'tf') { it.truth = Math.random() < 0.5; it.claim = it.truth ? card.a : wrongFor(card, 1)[0]; }
    items.push(it);
  }
  return items;
}

const field = (it, i) => {
  const id = `q${i}`;
  if (it.kind === 'choice') return it.options.map((o, j) => `<label class="opt"><input type="radio" name="${id}" id="${id}-${j}" value="${j}">${esc(o)}</label>`).join('');
  if (it.kind === 'tf') return `<p>“${esc(it.claim)}”</p>${['True', 'False'].map(v => `<label class="opt"><input type="radio" name="${id}" id="${id}-${v}" value="${v}">${v}</label>`).join('')}`;
  if (it.kind === 'write') return `<input class="line" type="text" name="${id}" id="${id}" aria-label="Answer ${i + 1}" autocomplete="off" spellcheck="false">`;
  return `<textarea class="line" name="${id}" id="${id}" aria-label="Answers ${i + 1}, one per line" rows="${Math.min(14, it.card.a.length + 1)}" spellcheck="false" placeholder="One per line"></textarea>`;
};

function run(items) {
  const end = Date.now() + 3600e3;
  const total = items.reduce((n, it) => n + it.points, 0);
  const tick = setup.timed ? setInterval(() => {
    const s = Math.max(0, Math.round((end - Date.now()) / 1000));
    main.querySelector('#clock').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (!s) grade();
  }, 500) : 0;
  show(`<section class="stage"><div class="bar"><h1>Test</h1><span class="n">${plural(items.length, 'question')}, ${plural(total, 'point')}</span><span class="clock" id="clock">${setup.timed ? '60:00' : ''}</span></div>
    <form><ol class="paper">${items.map((it, i) => `<li><div><h3>${esc(it.card.q)} <small>${plural(it.points, 'point')}${it.card.spell && /write|list/.test(it.kind) ? ', spelling counts' : ''}${it.card.ordered && it.kind === 'list' ? ', in order' : ''}</small> ${doubt(it.card, true)}</h3>${field(it, i)}</div></li>`).join('')}</ol>
    <div class="row"><button class="btn main">Turn it in</button></div></form></section>`, () => clearInterval(tick));
  scrollTo(0, 0);
  const form = main.querySelector('form');
  form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) e.preventDefault(); });
  form.addEventListener('submit', e => { e.preventDefault(); grade(); });

  function grade() {
    clearInterval(tick);
    const data = new FormData(form);
    items.forEach((it, i) => {
      const v = data.get(`q${i}`) ?? '';
      it.typed = v;
      if (it.kind === 'list') { const r = checkList(it.card, v); Object.assign(it, r, { lost: r.wrong }); return; }
      let ok = false;
      if (v === '') it.blank = true;
      else if (it.kind === 'choice') { ok = it.options[v] === it.card.a; it.typed = it.options[v]; } else if (it.kind === 'tf') ok = (v === 'True') === it.truth;
      else { const r = check(it.card, v); ok = r.ok; it.blank = !!r.blank; if (r.of) { Object.assign(it, { ok, right: r.right, lost: r.wrong }); return; } }
      Object.assign(it, { ok, right: ok ? 1 : 0, lost: ok || it.blank ? 0 : 1 });
    });
    items.forEach(it => { if (it.ok) setLevel(it.card.id, Math.max(2, levelOf(it.card.id))); else if (!it.blank) setLevel(it.card.id, levelOf(it.card.id) - 1); });
    results(items, total);
  }
}

function results(items, total) {
  const points = items.reduce((n, it) => n + it.right - (setup.minus ? it.lost : 0), 0);
  const missed = items.filter(it => !it.ok);
  show(`<section class="stage"><div class="bar"><h1>Test results</h1><span class="n">${points} of ${plural(total, 'point')}</span></div>
    <div class="setup"><div class="score">${Math.round(100 * points / total)}%</div>
    <div><p class="lead">You got ${items.filter(i => i.ok).length} of ${plural(items.length, 'question')} fully right and left ${items.filter(i => i.blank).length} blank.</p>
    <p>For scale, the <a href="${esc(db.sources.ordering?.url || 'https://www.espn.com/mens-college-basketball/story/_/id/48115656/duke-basketball-krzyzewskiville-ordering-test')}" target="_blank" rel="noopener">2026 ordering test</a> had a median of 43.17% and a high of 79.1%.</p>
    <div class="row">${missed.length ? `<button class="btn main" id="fix">Practice the ${missed.length} you missed</button>` : ''}<button class="btn" id="new">New test</button></div></div></div>
    <ol class="paper">${items.map((it, i) => `<li><div><h3>${esc(it.card.q)}</h3>${verdict(it)}${it.ok || it.kind === 'choice' || it.kind === 'tf' || it.blank ? '' : `<button class="link" data-fix="${i}">Mark this right</button>`}</div></li>`).join('')}</ol></section>`);
  scrollTo(0, 0);
  main.querySelector('#new').onclick = test;
  main.querySelector('#fix')?.addEventListener('click', () => { practice(missed.map(m => m.card)); if (location.hash === '#learn') learn(); else location.hash = 'learn'; });
  main.querySelector('.paper').addEventListener('click', e => {
    const i = e.target.dataset.fix;
    if (i === undefined) return;
    Object.assign(items[i], { ok: true, right: items[i].points, lost: 0, got: null });
    const y = scrollY;
    results(items, total);
    scrollTo(0, y);
  });
}

function verdict(it) {
  const c = it.card;
  const note = [c.note, asOf(c)].filter(Boolean).join(' ');
  const said = it.kind === 'tf' ? `“${it.claim}”: you said ${String(it.typed).toLowerCase()}` : `You wrote: ${String(it.typed).split('\n').filter(Boolean).join('; ')}`;
  const head = it.ok ? '<p class="right">Right</p>' : it.blank ? '<p class="bad">Blank</p>' : `<p class="bad">${it.kind === 'list' ? `${it.right} of ${c.a.length}` : it.right ? `${it.right} of ${it.points} parts` : 'Missed'}</p><p>${esc(said)}</p>`;
  const answer = isList(c) ? `<ul class="hits">${c.a.map((a, i) => `<li${it.got && !it.got[i] ? ' class="x"' : ''}>${esc(a)}</li>`).join('')}</ul>` : `<p><b>${esc(c.a)}</b></p>`;
  return `${head}${answer}${note ? `<p>${esc(note)}</p>` : ''}${doubt(c)}<p>Source: ${sourceLink(c)}</p>`;
}
