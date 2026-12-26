// Stand-in for the study site's js/data.js, so grade.js runs here unchanged.
// When the game moves into the site, delete this file and grade.js and import the site's own.
export const db = { pools: {}, cards: [], sets: [], people: [] };

export async function load() {
  const r = await fetch('./questions.json');
  if (!r.ok) throw new Error(`questions.json: ${r.status}`);
  const { cards, sets, pools, people } = await r.json();
  db.cards = cards;
  db.sets = sets;
  db.people = people;
  db.pools = Object.fromEntries(Object.entries(pools).map(([k, v]) => [k, new Set(v)]));
}
