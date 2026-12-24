// Two of the menu pages: Add notes and To confirm.
import { db, merge } from './data.js';
import { changes, owners, send } from './check.js';
import { store, save } from './store.js';
import { answerText } from './grade.js';
import { esc, show, main, plural } from './ui.js';

const REPO = 'https://github.com/stephthrash/Duke-Basketball-Study';
const nameOf = id => db.people.find(p => p.id === id)?.name;

const parseNotes = (text, set) => text.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
  const at = l.indexOf('|');
  if (at < 1 || !l.slice(at + 1).trim()) return { bad: l };
  const parts = l.slice(at + 1).split(';').map(s => s.trim()).filter(Boolean);
  return { set, q: l.slice(0, at).trim(), a: parts.length > 1 ? parts : parts[0] };
});

export function add() {
  const changed = changes().length;
  const own = store.who === 'all' ? [] : db.sets.filter(s => s.owners.includes(store.who));
  const opt = s => `<option value="${s.id}"${store.addTo === s.id ? ' selected' : ''}>${esc(s.title)}</option>`;
  show(`<section class="stage"><div class="bar"><h1>Add notes</h1></div>
    <div class="setup"><div><h2>One line, one card.</h2><p class="lead">Podcast notes, Blue Planet, videoboard facts and new box scores go here.</p>
      <p>Put a bar between the question and the answer. Separate several answers with semicolons.</p>
      <p><b>What is Duke’s mascot? | The Blue Devil</b><br><b>What are Duke’s colors? | Duke blue; White</b></p></div>
    <form><label for="to">Topic</label><select id="to">${own.length ? `<optgroup label="${esc(nameOf(store.who))}’s topics">${own.map(opt).join('')}</optgroup>` : ''}${db.groups.map(g => `<optgroup label="${esc(g)}">${db.sets.filter(s => s.group === g && !own.includes(s)).map(opt).join('')}</optgroup>`).join('')}</select>
      <div class="row"></div><label for="notes">Notes</label><textarea id="notes" rows="9" placeholder="Question | Answer">${esc(store.draft)}</textarea>
      <div class="row"><button class="btn main">Add these cards</button><span id="msg" role="status"></span></div></form></div>
    <div class="gaps" style="margin-top:56px"><h2>Share your changes</h2><div>
      <p>${changed ? `${plural(changed, 'change')} saved in this browser only. Send them to Stephen, who updates the site for everyone.` : 'No unshared changes in this browser.'}</p>
      <div class="row"><button class="btn main" id="send"${changed ? '' : ' disabled'}>Send my changes</button><button class="link" id="drop"${changed ? '' : ' hidden'}>Discard my changes</button><span id="sent" role="status"></span></div>
      <p style="margin-top:28px">Running the site? Copy the updated file and paste it over <a href="${REPO}/edit/main/data/cards.json" target="_blank" rel="noopener">cards.json on GitHub</a>.</p>
      <div class="row"><button class="btn" id="copy"${changed ? '' : ' disabled'}>Copy the updated file</button><span id="copied" role="status"></span></div></div></div></section>`);
  const notes = main.querySelector('#notes');
  const msg = main.querySelector('#msg');
  notes.addEventListener('input', () => { store.draft = notes.value; save(); });
  main.querySelector('form').addEventListener('submit', e => {
    e.preventDefault();
    const set = main.querySelector('#to').value;
    const all = parseNotes(notes.value, set);
    const good = all.filter(x => !x.bad);
    if (!good.length) { msg.textContent = 'No cards added. Each line needs a question, a bar and an answer.'; return; }
    const stamp = Date.now().toString(36);
    good.forEach((c, i) => store.added.push({ id: `${set}-${stamp}${i}`, ...c }));
    store.draft = all.filter(x => x.bad).map(x => x.bad).join('\n');
    store.addTo = set;
    save(); merge(); add();
    main.querySelector('#msg').textContent = `Added ${plural(good.length, 'card')}.${all.length > good.length ? ' The lines still in the box need a bar.' : ''}`;
  });
  main.querySelector('#send').onclick = async () => { main.querySelector('#sent').textContent = await send(); };
  main.querySelector('#copy').onclick = async () => {
    const strip = c => Object.fromEntries(Object.entries(c).filter(([, v]) => v !== '' && !(Array.isArray(v) && !v.length)));
    const text = `[\n${db.cards.map(c => JSON.stringify(strip(c))).join(',\n')}\n]\n`;
    const out = main.querySelector('#copied');
    try { await navigator.clipboard.writeText(text); out.textContent = 'Copied.'; } catch { out.textContent = 'The browser blocked copying. Try again, or use another browser.'; }
  };
  const drop = main.querySelector('#drop');
  drop.onclick = () => {
    if (!drop.dataset.sure) { drop.dataset.sure = 1; drop.textContent = 'Really discard them? Click again'; return; }
    store.edits = {}; store.was = {}; store.added = []; store.remarks = {}; store.topicNotes = {};
    for (const c of db.published) if (c.confirm) delete store.checks[c.id];
    save(); merge(); add();
  };
}

export function confirmPage() {
  const flagged = db.cards.filter(c => c.confirm);
  const empty = db.sets.filter(s => !db.cards.some(c => c.set === s.id));
  show(`<section class="stage"><div class="bar"><h1>To confirm</h1></div>
    <div class="gaps"><h2>Couldn’t find</h2><ul>${db.gaps.map(g => `<li><strong>${esc(g.what)}</strong>${esc(g.why)} <a class="link" href="#add" data-add="${g.set}">Add it</a></li>`).join('')}</ul></div>
    <div class="gaps"><h2>On a card, but check it</h2><ul>${flagged.map(c => `<li><strong>${esc(c.q)} ${esc(answerText(c))}</strong>${esc(c.confirm)}</li>`).join('') || '<li>Nothing flagged.</li>'}</ul></div>
    <div class="gaps"><h2>Topics with no cards</h2><ul>${empty.map(s => `<li><strong>${esc(s.title)}</strong>${esc(owners(s))}. ${esc(s.note || '')} <a class="link" href="#add" data-add="${s.id}">Add notes</a></li>`).join('')}</ul></div></section>`);
  main.querySelector('.stage').addEventListener('click', e => { if (e.target.dataset.add) store.addTo = e.target.dataset.add; });
}
