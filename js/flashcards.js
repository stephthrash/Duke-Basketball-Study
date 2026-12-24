import { db, cardsInScope } from './data.js';
import { toggleStar, starred } from './store.js';
import { shuffle, answerText, isList } from './grade.js';
import { esc, show, keys, main, answerHtml, asOf, nothing, speak, announce, doubt } from './ui.js';

const mode = { mixed: false, flip: false };

export function flashcards() {
  const source = cardsInScope();
  if (!source.length) return show(nothing('Nothing matches the filters you picked.'));
  let deck = mode.mixed ? shuffle(source) : source;
  let i = 0;
  let back = false;

  const question = c => `<div class="big${c.q.length > 90 ? ' long' : ''}">${esc(c.q)}</div>`;

  function draw(focus) {
    const c = deck[i];
    const answer = back !== mode.flip;
    const note = answer ? [c.note, asOf(c), c.confirm && `Not confirmed: ${c.confirm}`].filter(Boolean).join(' ') : '';
    main.querySelector('#fc').innerHTML = `<button class="face${answer ? ' back' : ''}" id="face" aria-label="Flip the card"><div>${answer ? answerHtml(c) : question(c)}${note ? `<small>${esc(note)}</small>` : ''}</div></button>
      <div class="row"><button class="btn" id="prev"${i ? '' : ' disabled'}>Previous</button><button class="btn main" id="next"${i < deck.length - 1 ? '' : ' disabled'}>Next</button>
        <button class="link" id="star" aria-pressed="${starred(c.id)}">${starred(c.id) ? 'Starred' : 'Star this card'}</button><button class="link" id="say">Read aloud</button>
        <span class="push">${doubt(c, true)} ${esc(db.setById[c.set].title)}</span></div>`;
    main.querySelector('#at').textContent = `${i + 1} of ${deck.length}`;
    if (focus) main.querySelector(`#${focus}`)?.focus();
  }
  const go = d => { const n = i + d; if (n < 0 || n >= deck.length) return; i = n; back = false; draw(d > 0 ? 'next' : 'prev'); };
  const flip = () => { back = !back; draw('face'); const c = deck[i]; announce(back !== mode.flip ? answerText(c) : c.q); };

  const off = keys(e => {
    if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === ' ' && !/^(prev|next|star|say|mix|side)$/.test(e.target.id)) { e.preventDefault(); flip(); }
  });
  show(`<section class="stage"><div class="bar"><h1>Flashcards</h1><span class="n" id="at"></span>
    <button class="link" id="mix" aria-pressed="${mode.mixed}">Shuffle</button><button class="link" id="side" aria-pressed="${mode.flip}">Answer first</button></div><div id="fc"></div></section>`,
  () => { off(); window.speechSynthesis?.cancel(); });

  main.querySelector('.stage').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const c = deck[i];
    if (b.id === 'face') flip();
    if (b.id === 'next') go(1);
    if (b.id === 'prev') go(-1);
    if (b.id === 'star') { toggleStar(c.id); draw('star'); }
    if (b.id === 'say' && !speak(back !== mode.flip ? (isList(c) ? c.a.join('. ') : c.a) : c.q)) b.textContent = 'This browser can’t read aloud';
    if (b.id === 'mix') { mode.mixed = !mode.mixed; deck = mode.mixed ? shuffle(source) : source; i = 0; back = false; b.setAttribute('aria-pressed', mode.mixed); draw(); }
    if (b.id === 'side') { mode.flip = !mode.flip; back = false; b.setAttribute('aria-pressed', mode.flip); draw(); }
  });
  draw();
}
