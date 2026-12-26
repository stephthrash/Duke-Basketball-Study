// Which cards suit a ten-second question, and what each one is worth.
import { kindOf, partsOf, isList } from './grade.js';

/** Short question, one short answer, and a fact that is confirmed and won't change with the next game. */
export const quick = c => !isList(c) && !partsOf(c) && !c.confirm && !c.live && c.a.length <= 24 && c.q.length <= 105;

// Names, places and basics are twos. Exact dates, scores, ranks and stats are threes.
const TWOS = new Set(['number', 'position', 'hometown', 'place', 'height', 'person', 'player', 'support', 'nbateam', 'country', 'school', 'highschool', 'venue', 'year', 'gamedate']);

export function pointsFor(c) {
  const kind = kindOf(c);
  if (kind) return TWOS.has(kind) ? 2 : 3;
  return /\d/.test(c.a) ? 3 : 2;
}

/** Shows the shape of the answer when the question alone doesn't say. */
export function hintFor(c) {
  const kind = kindOf(c);
  if (kind === 'birthday' || kind === 'fulldate') return 'Month day, year';
  if (kind === 'height') return 'Feet and inches';
  if (kind === 'hometown' || kind === 'place') return 'City and state or country';
  if (kind === 'date' && /\d{4}$/.test(c.a)) return 'Month and year';
  return 'Just start typing';
}
