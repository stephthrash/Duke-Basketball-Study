// Question building and answer checking. No page code in here.
import { db } from './data.js';

export const shuffle = list => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export const isList = c => Array.isArray(c.a);
export const answerText = c => (isList(c) ? c.a.join('; ') : c.a);

/** Wrong options for multiple choice, or [] when the card has none that make sense. */
export function wrongFor(card, n = 3) {
  if (isList(card)) return [];
  const from = card.wrong?.length ? card.wrong : [...(db.pools[card.pool] || [])];
  return shuffle([...new Set(from)].filter(x => x !== card.a)).slice(0, n);
}

export const hasChoices = c => !isList(c) && (c.wrong?.length > 0 || (db.pools[c.pool]?.size || 0) > 3);

const MONTHS = 'january february march april may june july august september october november december'.split(' ');
const STATES = {
  'north carolina': 'nc', 'new york': 'ny', 'south carolina': 'sc', florida: 'fla', fl: 'fla', massachusetts: 'mass', ma: 'mass',
  illinois: 'ill', il: 'ill', texas: 'tx', tex: 'tx', michigan: 'mich', mi: 'mich', arizona: 'ariz', az: 'ariz', virginia: 'va',
  california: 'calif', ca: 'calif', georgia: 'ga', wisconsin: 'wis', wi: 'wis', minnesota: 'minn', mn: 'minn', missouri: 'mo',
  nevada: 'nev', nv: 'nev', utah: 'ut', ohio: 'oh',
};
const SKIP = new Set(['jr', 'ii', 'the', 'a', 'an', 'of', 'no', 'vs', 'v', 'at', 'and', 'against', 'in', 'on', 'to', 'by', 'with', 'his', 'pm', 'am', 'et', 'points', 'point', 'games', 'degrees', 'drive', 'dr', 'high', 'school', 'academy', 'university', 'college']);

/** Splits an answer into words and an ordered list of numbers. */
export function parse(text) {
  let s = String(text).replace(/½/g, '.5').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  s = s.replace(/^\s*(\d{1,2})\/(\d{1,2})\b/, (m, a, b) => (MONTHS[a - 1] ? `${MONTHS[a - 1]} ${b}` : m));
  s = s.replace(/(\d),(?=\d{3}\b)/g, '$1');
  s = s.replace(/\b([a-z])\.\s?([a-z])\.(?=\s|,|$)/g, '$1$2');
  for (const [full, short] of Object.entries(STATES)) s = s.replace(new RegExp(`\\b${full}\\b`, 'g'), short);
  const nums = (s.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  const words = (s.replace(/['’]/g, '').match(/[a-z]+/g) || [])
    .map(w => (w.length >= 3 && MONTHS.find(m => m.startsWith(w))) || (w === 'sept' ? 'september' : w));
  const kept = words.filter(w => !SKIP.has(w));
  return { nums, words: [...new Set(kept.length ? kept : words)] };
}

function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length];
}

const same = (a, b, strict) => a === b || (!strict && Math.min(a.length, b.length) > 3
  && distance(a, b) <= (Math.max(a.length, b.length) > 7 ? 2 : 1));

const size = words => words.reduce((n, w) => n + w.length, 0);

function matches(typed, wanted, strict) {
  const t = parse(typed);
  const w = parse(wanted);
  if (t.nums.length !== w.nums.length || t.nums.some((n, i) => n !== w.nums[i])) return false;
  if (!w.words.length) return true;
  const hit = w.words.filter(x => t.words.some(y => same(y, x, strict)));
  const extra = t.words.filter(y => !w.words.some(x => same(y, x, strict)));
  if (strict) return hit.length === w.words.length && !extra.length;
  // A surname is enough, but the words typed have to be mostly right.
  return size(hit) >= size(w.words) / 2 && size(extra) <= size(hit) / 2;
}

/** One typed answer against one card (not a list card). */
export function check(card, typed) {
  if (!String(typed).trim()) return { ok: false, blank: true };
  const all = [card.a, ...(card.alt || [])];
  // Typing one of the card's known wrong options in full is never "close enough".
  const flat = t => JSON.stringify(parse(t));
  const known = [...(card.wrong || []), ...(db.pools?.[card.pool] || [])].map(flat);
  if (known.includes(flat(typed)) && !all.map(flat).includes(flat(typed))) return { ok: false };
  if (all.some(a => matches(typed, a, !!card.spell))) return { ok: true };
  return { ok: false, close: !!card.spell && all.some(a => matches(typed, a, false)) };
}

/** Typed lines against a list card. Order does not matter. */
export function checkList(card, text) {
  const lines = String(text).split(/[\n;]+/).map(s => s.trim()).filter(Boolean);
  const left = [...lines];
  const got = card.a.map(item => {
    const i = left.findIndex(line => matches(line, item, !!card.spell));
    if (i < 0) return false;
    left.splice(i, 1);
    return true;
  });
  const right = got.filter(Boolean).length;
  return { got, right, wrong: left.length, extra: left, ok: right === card.a.length, blank: !lines.length };
}
