// Learn: every card climbs from level 0 to 3. Right answers move it up to a harder
// question type, wrong ones move it down and bring it back later in the round.
import { cardsInScope, db } from './data.js';
import { levelOf, setLevel } from './store.js';
import { shuffle, wrongFor, hasChoices, isList, check, checkList, partsOf } from './grade.js';
import { esc, show, keys, main, answerHtml, asOf, nothing, plural, sourceLink, announce, doubt } from './ui.js';

const ROUND = 8;
let given = null; // cards handed over by Test ("practice what you missed")
export const practice = cards => { given = cards; };

function kindFor(card) {
  const l = levelOf(card.id);
  if (l === 0) return hasChoices(card) ? 'choice' : 'recall';
  if (isList(card)) return l === 1 ? 'recall' : 'list';
  if (card.a.length > 44) return 'recall';
  return l === 1 && Math.random() < 0.5 ? 'recall' : 'write';
}

export function learn() {
  const cards = given || cardsInScope();
  const special = !!given;
  given = null;
  if (!cards.length) return show(nothing('Nothing matches the filters you picked.'));
  if (special) cards.forEach(c => { if (levelOf(c.id) === 3) setLevel(c.id, 1); });

  let queue = [];
  let now = null;
  let tally = { right: 0, wrong: 0 };
  let answered = false;

  const off = keys(e => {
    if (!now) return;
    if (answered) { if (e.key === 'Enter' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'A') next(); return; }
    if (now.kind === 'choice' && +e.key >= 1 && +e.key <= now.options.length) main.querySelectorAll('.picks button')[e.key - 1].click();
    if (now.kind === 'recall' && e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); main.querySelector('#show')?.click(); }
  });
  show('<section class="stage"><div class="bar"><h1>Learn</h1><span class="n" id="at"></span><span class="meter" id="meter" role="img"></span></div><div id="q"></div></section>', off);
  const box = main.querySelector('#q');

  function meter() {
    const made = cards.filter(c => levelOf(c.id) === 3).length;
    const going = cards.filter(c => [1, 2].includes(levelOf(c.id))).length;
    const m = main.querySelector('#meter');
    m.innerHTML = `<i style="width:${100 * made / cards.length}%"></i><i style="width:${100 * going / cards.length}%"></i>`;
    m.setAttribute('aria-label', `${made} learned, ${going} in progress, ${cards.length - made - going} new`);
    main.querySelector('#at').textContent = `${made} learned, ${going} in progress, ${cards.length - made - going} new`;
  }

  function round() {
    const open = cards.filter(c => levelOf(c.id) < 3);
    meter();
    if (!open.length) {
      now = null;
      box.innerHTML = `<h2>Every card made.</h2><p class="lead">${special ? 'You’ve relearned all of them.' : 'Take a test next, or start this set over.'}</p><div class="row"><a class="btn main" href="#test">Take a test</a><button class="btn" id="again">Start over</button></div>`;
      box.querySelector('#again').onclick = () => { cards.forEach(c => setLevel(c.id, 0)); round(); };
      return;
    }
    const going = shuffle(open.filter(c => levelOf(c.id) > 0)).slice(0, ROUND - 3);
    const fresh = shuffle(open.filter(c => levelOf(c.id) === 0)).slice(0, ROUND - going.length);
    queue = shuffle([...going, ...fresh]);
    tally = { right: 0, wrong: 0 };
    next();
  }

  function next() {
    answered = false;
    const card = queue.shift();
    if (!card) return summary();
    now = { card, kind: kindFor(card) };
    ask();
  }

  function ask() {
    const { card, kind } = now;
    let side = '';
    if (kind === 'choice') {
      now.options = shuffle([card.a, ...wrongFor(card)]);
      side = `<div class="picks">${now.options.map((o, i) => `<button data-i="${i}"><kbd>${i + 1}</kbd><span>${esc(o)}</span></button>`).join('')}</div>`;
    } else if (kind === 'recall') {
      side = '<p>Say the answer to yourself, then check it.</p><button class="btn main" id="show">Show the answer</button>';
    } else if (kind === 'write') {
      side = `<form><label for="typed">Your answer${partsOf(card) ? `, all ${partsOf(card).length} parts` : ''}${card.spell ? '. Spelling counts.' : ''}</label><input type="text" id="typed" autocomplete="off" autocapitalize="off" spellcheck="false"><div class="row"><button class="btn main">Check</button><button type="button" class="link" id="idk">I don’t know</button></div></form>`;
    } else {
      side = `<form><label for="typed">${plural(card.a.length, 'answer')}, one per line${card.ordered ? ', in order' : ''}${card.spell ? '. Spelling counts.' : ''}</label><textarea id="typed" rows="${Math.min(14, card.a.length + 1)}" spellcheck="false"></textarea><div class="row"><button class="btn main">Check</button><button type="button" class="link" id="idk">I don’t know</button></div></form>`;
    }
    box.innerHTML = `<div class="ask"><div><h2>${esc(card.q)}</h2><p class="where">${esc(db.setById[card.set].title)} ${doubt(card, true)}</p></div><div id="side">${side}<div id="fb"></div></div></div>`;
    const typed = box.querySelector('#typed');
    typed?.focus();
    box.querySelector('.picks')?.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || answered) return;
      const ok = now.options[b.dataset.i] === card.a;
      box.querySelectorAll('.picks button').forEach((x, i) => { x.disabled = true; if (now.options[i] === card.a) x.classList.add('yes'); });
      if (!ok) b.classList.add('no');
      settle(ok);
    });
    box.querySelector('#show')?.addEventListener('click', () => {
      box.querySelector('#side').innerHTML = `${reveal(card)}<div class="row"><button class="btn main" id="knew">I knew it</button><button class="btn" id="didnt">I missed it</button></div>`;
      box.querySelector('#knew').onclick = () => { move(true); next(); };
      box.querySelector('#didnt').onclick = () => { move(false); next(); };
      box.querySelector('#knew').focus();
    });
    box.querySelector('form')?.addEventListener('submit', e => {
      e.preventDefault();
      if (answered || !typed.value.trim()) return;
      if (kind === 'write') { const r = check(card, typed.value); settle(r.ok, r.close ? 'Right idea, but check the spelling.' : r.right && !r.ok ? `You got ${r.right} of ${r.of} parts.` : ''); } else {
        const r = checkList(card, typed.value);
        settle(r.ok, `${r.right} of ${card.a.length}.`, r.got);
      }
    });
    box.querySelector('#idk')?.addEventListener('click', () => settle(false));
  }

  const reveal = card => `<div class="say">${answerHtml(card)}${tail(card)}</div>`;
  const tail = card => `${doubt(card)}${card.note || card.live ? `<p>${esc([card.note, asOf(card)].filter(Boolean).join(' '))}</p>` : ''}<p>Source: ${sourceLink(card)}</p>`;

  function move(ok) {
    const { card } = now;
    now.before = levelOf(card.id);
    setLevel(card.id, now.before + (ok ? 1 : -1));
    tally[ok ? 'right' : 'wrong']++;
    if (!ok) queue.splice(Math.min(3, queue.length), 0, card);
    meter();
  }

  function settle(ok, extra = '', got) {
    const { card, kind } = now;
    answered = true;
    move(ok);
    announce(ok ? 'Right' : 'Missed');
    box.querySelectorAll('form button, form input, form textarea').forEach(x => { x.disabled = true; });
    const answer = ok && kind !== 'list' ? '' : got ? `<ul class="hits">${card.a.map((a, i) => `<li${got[i] ? '' : ' class="x"'}>${esc(a)}</li>`).join('')}</ul>` : kind === 'choice' ? '' : `<p><b>${esc(isList(card) ? card.a.join('; ') : card.a)}</b></p>`;
    box.querySelector('#fb').innerHTML = `<div class="say${ok ? '' : ' miss'}"><div class="big">${ok ? 'Swish.' : 'Off the rim.'}</div>${extra ? `<p>${esc(extra)}</p>` : ''}${answer}${tail(card)}
      <div class="row"><button class="btn main" id="go">Next</button>${!ok && kind !== 'choice' ? '<button class="link" id="was">I was right</button>' : ''}</div></div>`;
    const go = box.querySelector('#go');
    go.onclick = next;
    go.focus();
    box.querySelector('#was')?.addEventListener('click', () => {
      const i = queue.indexOf(card);
      if (i >= 0) queue.splice(i, 1);
      setLevel(card.id, now.before + 1);
      tally.wrong--; tally.right++;
      next();
    });
  }

  function summary() {
    now = null;
    meter();
    box.innerHTML = `<div class="ask"><div><h2>${tally.right} for ${tally.right + tally.wrong} this round.</h2><p class="where">${tally.wrong ? 'The ones you missed will come up again.' : 'Nothing missed.'}</p></div>
      <div><div class="row"><button class="btn main" id="more">Next round</button><a class="link" href="#home">Stop here</a></div></div></div>`;
    const b = box.querySelector('#more');
    b.onclick = round;
    b.focus();
  }
  round();
}
