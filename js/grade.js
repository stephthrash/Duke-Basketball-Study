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

const MONTH = 'January|February|March|April|May|June|July|August|September|October|November|December';
const rand = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));

/** What sort of answer a card has, so it can be mixed with answers that look just like it. */
export function kindOf(card) {
  const { a, q } = card;
  if (isList(card)) return '';
  if (card.pool === 'hometown') return 'place';
  if (card.pool && !['player', 'gamedate'].includes(card.pool)) return card.pool;
  if (/attendance/i.test(q)) return 'attendance';
  if (/^Who (led|has)\b/.test(q) && /, [\d.]+%?$/.test(a)) return 'leader';
  if (/^(19|20)\d\d$/.test(a)) return 'year';
  if (new RegExp(`^(${MONTH}) \\d+$`).test(a)) return 'date';
  if (new RegExp(`^(${MONTH}) (\\d+, )?\\d{4}$`).test(a)) return 'fulldate';
  if (/^\d+-\d+$/.test(a)) return 'record';
  if (/^[\d.]+%$/.test(a)) return 'percent';
  if (/^No\. \d+$/.test(a)) return 'rank';
  if (/^[\d,]+$/.test(a)) return 'count';
  if (/^Where was the .* game played/.test(q)) return 'venue';
  if (/^(Who|Whom|Which (Duke |former |2027 )*(player|coach|freshman|Blue Devil|signee))\b/.test(q) && !/[\d,:]/.test(a)) return 'person';
  if (/(school|college)\b/i.test(q) && !/[\d%]/.test(a)) return 'school';
  if (/^(Which|From which) country/.test(q)) return 'country';
  if (/^(In which city|Where (is|was) .* (from|born)|What town)/.test(q) && /, /.test(a)) return 'place';
  return '';
}

/** Near misses for an answer built around a number: 5,437 might give 5,347 and 5,892. */
export function nearMisses(card, n = 5) {
  if (isList(card)) return [];
  const { a } = card;
  let make = null;
  const near = (v, floor = 0) => {
    const reach = v < 20 ? 5 : Math.max(6, Math.round(v * 0.12));
    return Math.max(floor, v + (rand(1, reach) * (Math.random() < 0.5 ? -1 : 1)));
  };
  let m;
  if (/^(19|20)\d\d$/.test(a)) make = () => String(+a + rand(-6, 6));
  else if ((m = a.match(/^(20\d\d)-(\d\d)$/))) make = () => { const y = +m[1] + rand(-3, 3); return `${y}-${String(y + 1).slice(2)}`; };
  else if ((m = a.match(new RegExp(`^(${MONTH}) (\\d{4})$`)))) make = () => `${MONTH.split('|')[rand(0, 11)]} ${+m[2] + rand(-1, 1)}`;
  else if ((m = a.match(new RegExp(`^(${MONTH}) (\\d+)(, .*)?$`)))) make = () => `${m[1]} ${Math.min(28, near(+m[2], 1))}${m[3] || ''}`;
  else if ((m = a.match(/^(\d+)-(\d+)$/))) make = () => `${Math.max(0, +m[1] + rand(-3, 3))}-${Math.max(0, +m[2] + rand(-3, 3))}`;
  else if ((m = a.match(/^(\d+)\.(\d+)(%?)$/))) make = () => `${Math.max(0, +`${m[1]}.${m[2]}` + (rand(6, 45) / 10) * (rand(0, 1) ? 1 : -1)).toFixed(m[2].length)}${m[3]}`;
  else if ((m = a.match(/^(\d)'(\d+)(½?)"$/))) make = () => `${m[1]}'${Math.max(0, Math.min(11, +m[2] + rand(-3, 4)))}${rand(0, 1) ? '½' : ''}"`;
  else if ((m = a.match(/^(\d+):(\d\d) ([AP]M)$/))) make = () => `${rand(1, 9)}:${['00', '15', '30'][rand(0, 2)]} ${m[3]}`;
  else if ((m = a.match(/^(No\. |\+)?([\d,]+)( [a-z]+)?$/))) make = () => `${m[1] || ''}${near(+m[2].replace(/,/g, ''), 1).toLocaleString('en-US')}${m[3] || ''}`;
  else if ((m = a.match(/^(\d+) of (\d+)$/))) make = () => { const y = near(+m[2], 6); return `${Math.min(y, near(+m[1], 1))} of ${y}`; };
  if (!make) return [];
  const out = new Set();
  for (let i = 0; i < 60 && out.size < n; i++) out.add(make());
  out.delete(a);
  return [...out];
}

const firstNumber = s => +(String(s).replace(/,/g, '').match(/\d+(\.\d+)?/) || [NaN])[0];

/** Wrong options for multiple choice, all of the same sort as the answer. */
export function wrongFor(card, n = 5) {
  if (isList(card)) return [];
  const pool = [...(db.pools[card.pool] || [])];
  const known = card.wrong?.length ? card.wrong : pool;
  if (kindOf(card) === 'leader' || card.pool === 'opptop') {
    // Three names, each with the same two totals, so neither half gives it away.
    const split = s => s.match(/^(.+), ([\d.]+)(%?)$/);
    const [, name, total, unit] = split(card.a);
    const names = shuffle([...new Set(known.map(k => split(k)?.[1]).filter(x => x && x !== name))]).slice(0, 2);
    const part = total.includes('.');
    const other = (Math.max(1, +total + (rand(1, +total > 40 ? 9 : 3) * (Math.random() < 0.5 && +total > 3 ? -1 : 1)))).toFixed(part ? 1 : 0);
    if (names.length === 2) return shuffle([name, ...names].flatMap(x => [`${x}, ${total}${unit}`, `${x}, ${other}${unit}`]).filter(x => x !== card.a)).slice(0, n);
  }
  const right = new Set([card.a, ...(card.alt || [])]);
  let list = shuffle([...new Set(known)]);
  const at = firstNumber(card.a);
  // From a big pool of real answers, favour the closest ones.
  if (known === pool && !Number.isNaN(at) && !/[A-Z]/.test(card.a)) {
    list = shuffle(list.sort((x, y) => Math.abs(firstNumber(x) - at) - Math.abs(firstNumber(y) - at)).slice(0, n + 3));
  }
  if (list.length < n) list = list.concat(nearMisses(card, n + 3).filter(x => !check(card, x).ok));
  return [...new Set(list)].filter(x => !right.has(x)).slice(0, n);
}

export const hasChoices = c => !isList(c) && (c.wrong?.length > 0 || (db.pools[c.pool]?.size || 0) > 3 || nearMisses(c).length > 2);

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
