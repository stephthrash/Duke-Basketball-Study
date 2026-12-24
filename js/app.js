import { db, load } from './data.js';
import { store, save } from './store.js';
import { esc, show, main } from './ui.js';
import { home } from './home.js';
import { flashcards } from './flashcards.js';
import { learn } from './learn.js';
import { test } from './test.js';
import { match } from './match.js';
import { guide } from './check.js';
import { add, confirmPage } from './guide.js';

const screens = { home, flashcards, learn, test, match, guide, add, confirm: confirmPage };
// An address can name a section too, such as #guide/joanie.
const parts = () => location.hash.slice(1).split('/');
const here = () => (screens[parts()[0]] ? parts()[0] : 'home');

function route() {
  document.querySelectorAll('.top nav a').forEach(a => {
    if (a.hash === `#${here()}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  screens[here()](parts()[1]);
}

try {
  await load();
  if (store.who !== 'all' && !db.people.some(p => p.id === store.who)) store.who = 'all';
  const who = document.getElementById('who');
  who.innerHTML = `<option value="all">Whole tent</option>${db.people.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}`;
  who.value = store.who;
  who.addEventListener('change', () => { store.who = who.value; store.scope = {}; save(); if (parts()[1]) location.hash = here(); else route(); });
  document.getElementById('skip').addEventListener('click', e => { e.preventDefault(); main.focus(); });
  addEventListener('hashchange', () => { route(); scrollTo(0, 0); main.focus({ preventScroll: true }); });
  route();
} catch (err) {
  console.error(err);
  show(`<section class="stage"><h1>The cards didn’t load</h1><p class="lead">Reload the page. If you opened the file straight from a folder, it needs a local server, which the README explains.</p><p>${esc(err.message)}</p></section>`);
}
