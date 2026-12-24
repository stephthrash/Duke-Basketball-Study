// Everything saved in this browser: who is studying, progress, stars, best times, checked facts and local edits.
const KEY = 'tent-study-v1';
const blank = () => ({ who: 'all', scope: {}, people: {}, times: [], edits: {}, was: {}, added: [], checks: {}, remarks: {}, topicNotes: {}, draft: '' });

let state = blank();
try {
  state = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
} catch { /* Private mode or blocked storage: keep going in memory. */ }

export const store = state;

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* see above */ }
}

/** Progress for the person now selected: { level: {cardId: 0-3}, star: {cardId: 1} } */
export function mine() {
  return (state.people[state.who] ??= { level: {}, star: {} });
}

export const levelOf = id => mine().level[id] || 0;

export function setLevel(id, n) {
  mine().level[id] = Math.max(0, Math.min(3, n));
  save();
}

export function toggleStar(id) {
  const s = mine().star;
  if (s[id]) delete s[id]; else s[id] = 1;
  save();
  return !!s[id];
}

export const starred = id => !!mine().star[id];
