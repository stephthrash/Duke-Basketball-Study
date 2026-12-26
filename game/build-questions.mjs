// Rebuilds questions.json from the site's cards: node game/build-questions.mjs
import fs from 'node:fs';
import { quick, pointsFor } from './rules.js';

const read = n => JSON.parse(fs.readFileSync(new URL(`../data/${n}.json`, import.meta.url)));
const all = read('cards');
const pools = {};
for (const c of all) if (c.pool && typeof c.a === 'string') (pools[c.pool] ??= []).push(c.a);
for (const k in pools) pools[k] = [...new Set(pools[k])];
const keep = ['id', 'set', 'q', 'a', 'alt', 'wrong', 'pool', 'spell', 'parts', 'itemAlt', 'note'];
const cards = all.filter(quick).map(c => Object.fromEntries(keep.filter(k => c[k] !== undefined).map(k => [k, c[k]])));
const sets = read('sets').map(({ id, title, group, owners }) => ({ id, title, group, owners }));
const lines = list => `[\n${list.map(x => JSON.stringify(x)).join(',\n')}\n]`;
fs.writeFileSync(new URL('./questions.json', import.meta.url), `{"people":${lines(read('people'))},\n"sets":${lines(sets)},\n"pools":${JSON.stringify(pools)},\n"cards":${lines(cards)}}\n`);
const threes = cards.filter(c => pointsFor(c) === 3).length;
console.log(`${cards.length} questions: ${cards.length - threes} twos, ${threes} threes`);
