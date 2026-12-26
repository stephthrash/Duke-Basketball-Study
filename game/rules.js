// Which cards suit a ten-second question, and what each one is worth.
import { kindOf, partsOf, isList, check } from '../js/grade.js';

/** Lists play as "name any one", when every item is a plain name or year. */
const plain = x => /^\d{4}$/.test(x) || !/[\d,:]/.test(x);

/** Can be read and answered in ten seconds, and is confirmed. */
export function quick(c) {
  if (c.confirm || c.q.length > 105) return false;
  if (isList(c)) return !c.ordered && c.a.every(plain);
  const parts = partsOf(c);
  if (parts) return parts.length <= 2;
  return c.a.length <= 36 || (c.alt || []).some(x => x.length <= 24);
}

/** Marks a typed answer. On a list, any one item will do. */
export function right(c, typed, strict) {
  const spell = strict ? c.spell : 0;
  if (!isList(c)) return check({ ...c, spell }, typed).ok;
  return c.a.some((a, i) => check({ a, alt: c.itemAlt?.[i], spell }, typed).ok);
}
export const answerOf = c => (isList(c) ? c.a.join(', ') : c.a);

// Names, places and basics are twos. Exact dates, scores, ranks and stats are threes.
const TWOS = new Set(['number', 'position', 'hometown', 'place', 'height', 'person', 'player', 'support', 'nbateam', 'country', 'school', 'highschool', 'venue', 'year', 'gamedate']);

export function pointsFor(c) {
  if (isList(c)) return 2;
  if (partsOf(c)) return 3;
  const kind = kindOf(c);
  if (kind) return TWOS.has(kind) ? 2 : 3;
  return /\d/.test(c.a) ? 3 : 2;
}

/** Shows the shape of the answer when the question alone doesn't say. */
export function hintFor(c) {
  if (isList(c)) return `Name any one of the ${c.a.length}`;
  if (partsOf(c)) return kindOf(c) === 'leader' || c.pool === 'opptop' ? 'Name and number' : 'Answer both parts';
  const kind = kindOf(c);
  if (kind === 'birthday' || kind === 'fulldate') return 'Month day, year';
  if (kind === 'height') return 'Feet and inches';
  if (kind === 'hometown' || kind === 'place') return 'City and state or country';
  if (kind === 'date' && /\d{4}$/.test(c.a)) return 'Month and year';
  return 'Just start typing';
}
