// Small helpers shared by every screen.
import { db } from './data.js';
import { isList } from './grade.js';

export const main = document.getElementById('main');

const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => MAP[c]);
export const plural = (n, word) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;
export const announce = text => { document.getElementById('live').textContent = text; };

let cleanup = null;
/** Draws a screen. `stop` runs when the next screen replaces it. */
export function show(html, stop) {
  cleanup?.();
  cleanup = stop || null;
  main.innerHTML = html;
}

/** Keyboard shortcuts for one screen. Returns the function that removes them. */
export function keys(handler) {
  const fn = e => {
    if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    handler(e);
  };
  addEventListener('keydown', fn);
  return () => removeEventListener('keydown', fn);
}

export function sourceLink(card) {
  const s = db.sources[card.src];
  if (!s) return card.src ? esc(card.src) : 'Added by hand';
  return s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>` : esc(s.name);
}

export function answerHtml(card) {
  if (isList(card)) return `<ul>${card.a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  return `<div class="big${card.a.length > 70 ? ' long' : ''}">${esc(card.a)}</div>`;
}

export const asOf = card => (card.live ? `As of ${card.asof || 'December 31'}.` : '');

export const nothing = why => `<section class="stage"><h1>No cards here</h1><p class="lead">${why}</p><a class="btn" href="#home">Change what you’re studying</a></section>`;

export function speak(text) {
  if (!('speechSynthesis' in window)) return false;
  speechSynthesis.cancel();
  speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  return true;
}

/** The warning on a card nobody has confirmed. The short form goes beside a question. */
export const doubt = (card, short) => (!card.confirm ? '' : short ? '<small class="flag">Not confirmed yet</small>' : `<p class="flag">Not confirmed: ${esc(card.confirm)}</p>`);
