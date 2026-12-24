// The three menu pages: Study guide, Add notes and To confirm.
import { db, setsInView, merge, person } from './data.js';
import { store, save } from './store.js';
import { isList, answerText } from './grade.js';
import { esc, show, main, plural, sourceLink, asOf } from './ui.js';

const REPO = 'https://github.com/stephthrash/Duke-Basketball-Study';
const opened = new Set();
const nameOf = id => db.people.find(p => p.id === id)?.name;
const owners = s => (s.owners.length ? s.owners.map(nameOf).join(', ') : 'Nobody assigned');

const line = c => `<div class="qa" data-id="${esc(c.id)}"><div>${esc(c.q)}${c.confirm ? `<small class="flag">To confirm: ${esc(c.confirm)}</small>` : ''}</div>
  <div>${isList(c) ? c.a.map(x => `<b>${esc(x)}</b>`).join('<br>') : `<b>${esc(c.a)}</b>`}<small>${esc([c.note, asOf(c)].filter(Boolean).join(' '))} ${sourceLink(c)}</small></div><button class="link" data-edit="${esc(c.id)}">Edit</button></div>`;

function boxScore(id) {
  const g = db.games.find(x => x.set === id);
  if (!g) return '';
  const head = ['#', 'Player', 'Min', 'FG', '3PT', 'FT', 'Reb', 'Ast', 'Blk', 'Stl', 'Pts'];
  return `<p>Duke ${g.duke}, ${esc(g.opp)} ${g.them}. ${esc(g.venue.replace(/\.$/, ''))}. Attendance ${g.att.toLocaleString('en-US')}. Referees: ${esc(g.refs)}.</p>
  <div class="scroll"><table class="box"><thead><tr>${head.map((h, i) => `<th${i === 1 ? ' class="name"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${g.box.map(r => `<tr><td>${r[0]}</td><td class="name">${esc(r[1])}${r[2] ? ' (starter)' : ''}</td>${r.slice(3).map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

export function guide() {
  const who = person();
  show(`<section class="stage"><div class="bar"><h1>Study guide</h1><span class="n" id="found"></span></div>
    <p class="lead">${who && !store.scope.whole ? `${esc(who.name)}’s topics.` : 'Every topic.'} Each answer links to its source. Edit anything that’s wrong.</p>
    <label for="find">Search questions and answers</label><input class="find" type="search" id="find">
    <div class="sets" id="sets"></div></section>`);
  const box = main.querySelector('#sets');
  const find = main.querySelector('#find');

  function draw() {
    const t = find.value.trim().toLowerCase();
    const all = t ? db.cards.filter(c => `${c.q} ${answerText(c)} ${c.note || ''}`.toLowerCase().includes(t)) : db.cards;
    const sets = t ? db.sets.filter(s => all.some(c => c.set === s.id)) : setsInView();
    main.querySelector('#found').textContent = plural(all.filter(c => sets.some(s => s.id === c.set)).length, 'card');
    box.innerHTML = sets.length ? db.groups.filter(g => sets.some(s => s.group === g)).map(g => `<h2>${esc(g)}</h2>${sets.filter(s => s.group === g).map(s => {
      const n = all.filter(c => c.set === s.id).length;
      return `<details data-set="${s.id}"${t || opened.has(s.id) ? ' open' : ''}><summary>${esc(s.title)} <small>${n ? plural(n, 'card') : 'No cards yet'}, ${esc(owners(s))}</small></summary><div class="body"></div></details>`;
    }).join('')}`).join('') : '<p class="lead">Nothing matches that search.</p>';
    box.querySelectorAll('details').forEach(d => {
      const fill = () => {
        const s = db.setById[d.dataset.set];
        const list = all.filter(c => c.set === s.id);
        d.querySelector('.body').innerHTML = `${s.note ? `<p>${esc(s.note)}</p>` : ''}${t ? '' : boxScore(s.id)}${list.map(line).join('')}<p><a class="link" href="#add" data-add="${s.id}">Add notes to this topic</a></p>`;
      };
      if (d.open) fill();
      d.addEventListener('toggle', () => { if (d.open) fill(); if (!t) opened[d.open ? 'add' : 'delete'](d.dataset.set); });
    });
  }
  let wait;
  find.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(draw, 150); });
  box.addEventListener('click', e => {
    if (e.target.dataset.add) store.addTo = e.target.dataset.add;
    const id = e.target.dataset.edit;
    if (!id) return;
    const c = db.byId[id];
    const row = e.target.closest('.qa');
    row.className = 'qa edit';
    row.innerHTML = `<label>Question<input type="text" id="e-q" value="${esc(c.q)}"></label><label>${isList(c) ? 'Answers, one per line' : 'Answer'}<textarea id="e-a" rows="${isList(c) ? c.a.length + 1 : 2}">${esc(isList(c) ? c.a.join('\n') : c.a)}</textarea></label>
      <div class="row"><button class="btn main" data-do="save">Save</button><button class="btn" data-do="cancel">Cancel</button><button class="link" data-do="delete">Delete this card</button></div>`;
    row.querySelector('#e-a').focus();
    row.addEventListener('click', ev => {
      const act = ev.target.dataset.do;
      if (!act) return;
      ev.stopPropagation();
      if (act !== 'cancel') {
        const q = row.querySelector('#e-q').value.trim();
        const text = row.querySelector('#e-a').value.trim();
        if (act === 'save' && (!q || !text)) return;
        const a = isList(c) ? text.split('\n').map(x => x.trim()).filter(Boolean) : text;
        const own = store.added.findIndex(x => x.id === id);
        // A corrected answer drops the old accepted spellings and the "to confirm" flag.
        const change = act === 'delete' ? { gone: 1 } : { q, a, ...(answerText({ a }) === answerText(c) ? {} : { alt: [], confirm: '', parts: [], itemAlt: [] }) };
        if (own >= 0) { if (act === 'delete') store.added.splice(own, 1); else Object.assign(store.added[own], change); } else store.edits[id] = { ...store.edits[id], ...change };
        save(); merge();
      }
      const y = scrollY; draw(); scrollTo(0, y);
    });
  });
  draw();
}

const parseNotes = (text, set) => text.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
  const at = l.indexOf('|');
  if (at < 1 || !l.slice(at + 1).trim()) return { bad: l };
  const parts = l.slice(at + 1).split(';').map(s => s.trim()).filter(Boolean);
  return { set, q: l.slice(0, at).trim(), a: parts.length > 1 ? parts : parts[0] };
});

export function add() {
  const changed = Object.keys(store.edits).length + store.added.length;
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
      <p>${changed ? `${plural(changed, 'change')} saved in this browser only.` : 'No unshared changes in this browser.'} To give them to everyone, copy the updated file and paste it over <a href="${REPO}/edit/main/data/cards.json" target="_blank" rel="noopener">cards.json on GitHub</a>.</p>
      <div class="row"><button class="btn" id="copy"${changed ? '' : ' disabled'}>Copy the updated file</button><button class="link" id="drop"${changed ? '' : ' hidden'}>Discard my changes</button><span id="copied" role="status"></span></div></div></div></section>`);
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
  main.querySelector('#copy').onclick = async () => {
    const strip = c => Object.fromEntries(Object.entries(c).filter(([, v]) => v !== '' && !(Array.isArray(v) && !v.length)));
    const text = `[\n${db.cards.map(c => JSON.stringify(strip(c))).join(',\n')}\n]\n`;
    const out = main.querySelector('#copied');
    try { await navigator.clipboard.writeText(text); out.textContent = 'Copied.'; } catch { out.textContent = 'The browser blocked copying. Try again, or use another browser.'; }
  };
  const drop = main.querySelector('#drop');
  drop.onclick = () => {
    if (!drop.dataset.sure) { drop.dataset.sure = 1; drop.textContent = 'Really discard them? Click again'; return; }
    store.edits = {}; store.added = []; save(); merge(); add();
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
