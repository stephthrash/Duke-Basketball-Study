// Loads the JSON files in /data and applies any edits saved in this browser.
import { store, levelOf, starred } from './store.js';

const get = async name => {
  const r = await fetch(`data/${name}.json`);
  if (!r.ok) throw new Error(`data/${name}.json: ${r.status}`);
  return r.json();
};

export const db = {};

/** A card's question and answer as one string, to tell when either has changed. */
export const wording = c => `${c.q} ${[c.a].flat().join('; ')}`;

export async function load() {
  const names = ['cards', 'sets', 'games', 'people', 'sources', 'gaps'];
  const files = await Promise.all(names.map(get));
  names.forEach((n, i) => { db[n] = files[i]; });
  db.published = db.cards;
  db.setById = Object.fromEntries(db.sets.map(s => [s.id, s]));
  db.groups = [...new Set(db.sets.map(s => s.group))];
  merge();
}

/** Published cards plus this browser's edits. */
export function merge() {
  // Once the published card changes, an edit made against the old wording has done its job.
  for (const c of db.published) {
    if (store.was[c.id] && store.was[c.id] !== wording(c)) {
      delete store.was[c.id]; delete store.edits[c.id]; delete store.remarks[c.id];
    }
  }
  db.cards = db.published
    .filter(c => !store.edits[c.id]?.gone)
    .map(c => ({ ...c, ...store.edits[c.id] }))
    .concat(store.added.filter(c => db.setById[c.set]));
  db.byId = Object.fromEntries(db.cards.map(c => [c.id, c]));
  db.pools = {};
  for (const c of db.cards) {
    if (c.pool && typeof c.a === 'string') (db.pools[c.pool] ??= new Set()).add(c.a);
  }
}

export const person = () => db.people.find(p => p.id === store.who);

/** Sets on offer: the selected person's own, or the whole guide. */
export function setsInView() {
  const own = store.who !== 'all' && !store.scope.whole;
  return own ? db.sets.filter(s => s.owners.includes(store.who)) : db.sets;
}

export function cardsInScope() {
  const off = new Set(store.scope.off || []);
  const ids = new Set(setsInView().filter(s => !off.has(s.id)).map(s => s.id));
  const only = store.scope.only || '';
  return db.cards.filter(c => ids.has(c.set)
    && (only !== 'exam' || c.exam)
    && (only !== 'star' || starred(c.id))
    && (only !== 'open' || levelOf(c.id) < 3)
    && (only !== 'live' || c.live));
}
