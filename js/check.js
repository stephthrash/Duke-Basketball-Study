// Check the facts: every topic and answer, for one person or the whole tent, with a way to send corrections back.
import { db, merge, wording } from './data.js';
import { store, save } from './store.js';
import { isList, answerText } from './grade.js';
import { esc, show, main, plural, sourceLink, asOf } from './ui.js';

const nameOf = id => db.people.find(p => p.id === id)?.name;
export const owners = s => (s.owners.length ? s.owners.map(nameOf).join(', ') : 'Nobody assigned');

// Which topics each section holds. "none" catches topics nobody covers.
const topicsFor = view => db.sets.filter(s => view === 'all' || (view === 'none' ? !s.owners.length : s.owners.includes(view)));
const factsIn = sets => { const ids = new Set(sets.map(s => s.id)); return db.cards.filter(c => ids.has(c.set)); };

// A tick belongs to the wording it was given. If the card changes later, it needs checking again.
const isChecked = c => store.checks[c.id] === wording(c);

/** Everything this browser has to report, as plain text to paste into a message. */
export function changes() {
  const out = [];
  const said = id => (store.remarks[id] ? [`Note: ${store.remarks[id]}`] : []);
  const topic = c => db.setById[c.set]?.title;
  for (const old of db.published) {
    const e = store.edits[old.id];
    if (!e && !store.remarks[old.id]) continue;
    const now = { ...old, ...e };
    const lines = [`${topic(old)} (${old.id})`, `Question: ${old.q}`, `Site says: ${answerText(old)}`];
    if (now.gone) lines.push('Should be: removed');
    else {
      if (now.q !== old.q) lines.push(`New question: ${now.q}`);
      if (answerText(now) !== answerText(old)) lines.push(`Should be: ${answerText(now)}`);
    }
    out.push([...lines, ...said(old.id)].join('\n'));
  }
  for (const c of store.added) out.push([`New card for ${topic(c)}`, `${c.q} | ${[c.a].flat().join('; ')}`, ...said(c.id)].join('\n'));
  for (const [id, text] of Object.entries(store.topicNotes)) if (db.setById[id]) out.push(`About the topic ${db.setById[id].title}\nNote: ${text}`);
  // A tick on a flagged card settles an open question, so it's worth sending.
  for (const c of db.published) if (c.confirm && isChecked(c)) out.push(`Confirmed: ${topic(c)} (${c.id})\n${c.q} ${answerText(c)}`);
  return out;
}

/** Shares the report from a phone, or copies it. Returns what to tell the person. */
export async function send() {
  const list = changes();
  const from = nameOf(store.who);
  const text = `Duke tenting test, ${plural(list.length, 'change')}${from ? ` from ${from}` : ''}\n\n${list.join('\n\n')}\n`;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ text }); return 'Shared.'; } catch (err) { if (err.name === 'AbortError') return ''; }
  }
  try { await navigator.clipboard.writeText(text); return 'Copied. Paste it in a message to Stephen.'; } catch { return 'The browser blocked copying. Try another browser.'; }
}

function boxScore(id) {
  const g = db.games.find(x => x.set === id);
  if (!g) return '';
  const head = ['#', 'Player', 'Min', 'FG', '3PT', 'FT', 'Reb', 'Ast', 'Blk', 'Stl', 'Pts'];
  return `<p>Duke ${g.duke}, ${esc(g.opp)} ${g.them}. ${esc(g.venue.replace(/\.$/, ''))}. Attendance ${g.att.toLocaleString('en-US')}. Referees: ${esc(g.refs)}.</p>
  <div class="scroll"><table class="box"><thead><tr>${head.map((h, i) => `<th${i === 1 ? ' class="name"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${g.box.map(r => `<tr><td>${r[0]}</td><td class="name">${esc(r[1])}${r[2] ? ' (starter)' : ''}</td>${r.slice(3).map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

const row = c => {
  const small = [c.note, asOf(c)].filter(Boolean).join(' ');
  const changed = store.edits[c.id] || store.remarks[c.id];
  return `<div class="qa" data-id="${esc(c.id)}"><div>${esc(c.q)}${c.confirm ? `<small class="flag">Not confirmed: ${esc(c.confirm)}</small>` : ''}</div>
    <div>${[c.a].flat().map(x => `<b>${esc(x)}</b>`).join('<br>')}<small>${esc(small)} ${sourceLink(c)}</small>${changed ? `<small class="flag">You changed this.${store.remarks[c.id] ? ` ${esc(store.remarks[c.id])}` : ''}</small>` : ''}</div>
    <div class="acts"><label class="opt"><input type="checkbox" data-tick="${esc(c.id)}"${isChecked(c) ? ' checked' : ''}>Correct</label><button class="link" data-edit="${esc(c.id)}">Fix</button></div></div>`;
};

const form = c => `<label>Question<input type="text" name="q" value="${esc(c.q)}"></label>
  <label>${isList(c) ? 'Answers, one per line' : 'Answer'}<textarea name="a" rows="${isList(c) ? c.a.length + 1 : 2}">${esc([c.a].flat().join('\n'))}</textarea></label>
  <label>What’s wrong, or where you found the right answer<input type="text" name="why" value="${esc(store.remarks[c.id] || '')}"></label>
  <div class="row"><button class="btn main" data-do="save">Save</button><button class="btn" data-do="cancel">Cancel</button><button class="link" data-do="delete">Remove this card</button></div>`;

function saveFix(c, act, { q, a: text, why }) {
  const a = isList(c) ? text.split('\n').map(x => x.trim()).filter(Boolean) : text;
  const same = q === c.q && answerText({ a }) === answerText(c);
  const own = store.added.findIndex(x => x.id === c.id);
  if (why) store.remarks[c.id] = why; else delete store.remarks[c.id];
  if (act === 'save' && same) return;
  // A corrected answer drops the old accepted wordings and the "not confirmed" warning.
  const change = act === 'delete' ? { gone: 1 } : { q, a, ...(answerText({ a }) === answerText(c) ? {} : { alt: [], confirm: '', parts: [], itemAlt: [] }) };
  if (own >= 0) {
    if (act === 'delete') { store.added.splice(own, 1); delete store.remarks[c.id]; } else Object.assign(store.added[own], change);
    return;
  }
  const old = db.published.find(x => x.id === c.id);
  store.was[c.id] = wording(old);
  store.edits[c.id] = { ...store.edits[c.id], ...change };
}

export function guide(asked) {
  const known = asked === 'all' || asked === 'none' || nameOf(asked);
  const view = known ? asked : store.who;
  const mine = topicsFor(view);
  const opened = new Set(view === 'all' ? [] : mine.map(s => s.id));
  const title = view === 'all' ? 'The whole guide' : view === 'none' ? 'Topics nobody is covering' : `${nameOf(view)}’s topics`;
  const tabs = [['all', 'Whole guide'], ...db.people.map(p => [p.id, p.name]), ...(topicsFor('none').length ? [['none', 'Nobody assigned']] : [])];

  show(`<section class="stage"><div class="bar"><h1>Check the facts</h1></div>
    <p class="lead">Tick what’s correct and fix what isn’t. Then send your changes to Stephen, who updates the site for everyone.</p>
    <nav class="people" aria-label="Whose topics">${tabs.map(([id, name]) => `<a href="#guide/${esc(id)}"${id === view ? ' aria-current="page"' : ''}>${esc(name)}</a>`).join('')}</nav>
    <div class="tally"><h2>${esc(title)}</h2><p id="found" role="status"></p>
      <div class="row"><button class="btn main" id="send"></button><button class="link" id="fold"></button><button class="link" id="left" aria-pressed="false">Hide what’s checked</button><span id="sent" role="status"></span></div></div>
    <label for="find">Search these facts</label><input class="find" type="search" id="find">
    <div class="sets" id="sets"></div></section>`);
  const $ = q => main.querySelector(q);
  const box = $('#sets');
  let hide = false;
  let term = '';

  const wanted = c => (!term || `${c.q} ${answerText(c)} ${c.note || ''}`.toLowerCase().includes(term)) && (!hide || !isChecked(c));
  const label = s => {
    const all = db.cards.filter(c => c.set === s.id);
    const done = all.filter(isChecked).length;
    return `${all.length ? `${done ? `${done} of ` : ''}${plural(all.length, 'fact')}${done ? ' checked' : ''}` : 'Nothing here yet'}, ${esc(owners(s))}`;
  };

  function count() {
    const facts = factsIn(mine);
    const empty = mine.filter(s => !facts.some(c => c.set === s.id)).length;
    $('#found').textContent = `${plural(mine.length, 'topic')}, ${plural(facts.length, 'fact')}, ${facts.filter(isChecked).length} checked.${empty ? ` ${plural(empty, 'topic')} still empty.` : ''}`;
    const n = changes().length;
    $('#send').textContent = n ? `Send ${plural(n, 'change')}` : 'No changes to send';
    $('#send').disabled = !n;
    $('#fold').textContent = mine.every(s => opened.has(s.id)) ? 'Close every topic' : 'Open every topic';
  }

  function fill(d) {
    const s = db.setById[d.dataset.set];
    const facts = db.cards.filter(c => c.set === s.id);
    const list = facts.filter(wanted);
    const said = store.topicNotes[s.id];
    d.querySelector('.body').innerHTML = `${s.note ? `<p>${esc(s.note)}</p>` : ''}${term ? '' : boxScore(s.id)}${list.map(row).join('')}
      ${facts.length && !list.length && hide && !term ? '<p>Everything here is checked.</p>' : ''}${said ? `<p class="flag">Your note: ${esc(said)}</p>` : ''}
      <div class="row"><button class="link" data-topic="${s.id}">${said ? 'Change your note' : 'Something wrong or missing in this topic?'}</button><a class="link" href="#add" data-add="${s.id}">Add facts</a></div>`;
  }

  function draw() {
    const sets = term ? mine.filter(s => db.cards.some(c => c.set === s.id && wanted(c))) : mine;
    box.innerHTML = sets.length ? db.groups.filter(g => sets.some(s => s.group === g)).map(g => `<h3 class="group">${esc(g)}</h3>${sets.filter(s => s.group === g).map(s =>
      `<details data-set="${s.id}"${term || opened.has(s.id) ? ' open' : ''}><summary>${esc(s.title)} <small>${label(s)}</small></summary><div class="body"></div></details>`).join('')}`).join('') : '<p class="lead">Nothing matches that search.</p>';
    box.querySelectorAll('details').forEach(d => {
      if (d.open) fill(d);
      d.addEventListener('toggle', () => {
        if (d.open && !d.querySelector('.body').innerHTML) fill(d);
        if (!term) opened[d.open ? 'add' : 'delete'](d.dataset.set);
        count();
      });
    });
    count();
  }
  const redraw = () => { const y = scrollY; draw(); scrollTo({ top: y, behavior: 'instant' }); };

  let wait;
  $('#find').addEventListener('input', e => { clearTimeout(wait); wait = setTimeout(() => { term = e.target.value.trim().toLowerCase(); draw(); }, 150); });
  $('#fold').onclick = () => { const close = mine.every(s => opened.has(s.id)); mine.forEach(s => opened[close ? 'delete' : 'add'](s.id)); draw(); };
  $('#left').onclick = e => { hide = !hide; e.target.setAttribute('aria-pressed', hide); draw(); };
  $('#send').onclick = async () => { $('#sent').textContent = await send(); };

  box.addEventListener('change', e => {
    const c = db.byId[e.target.dataset.tick];
    if (!c) return;
    if (e.target.checked) store.checks[c.id] = wording(c); else delete store.checks[c.id];
    save(); count();
    const d = e.target.closest('details');
    d.querySelector('summary small').innerHTML = label(db.setById[c.set]);
  });

  box.addEventListener('click', e => {
    const { add, edit, topic } = e.target.dataset;
    if (add) store.addTo = add;
    if (edit) {
      const c = db.byId[edit];
      const el = e.target.closest('.qa');
      el.className = 'qa edit';
      el.innerHTML = form(c);
      el.querySelector('textarea').focus();
      el.addEventListener('click', ev => {
        const act = ev.target.dataset.do;
        if (!act) return;
        ev.stopPropagation();
        const v = Object.fromEntries([...el.querySelectorAll('[name]')].map(i => [i.name, i.value.trim()]));
        if (act === 'save' && (!v.q || !v.a)) return;
        if (act !== 'cancel') { saveFix(c, act, v); save(); merge(); }
        redraw();
      });
    }
    if (topic) {
      const el = document.createElement('div');
      el.className = 'qa edit';
      el.innerHTML = `<label>What’s wrong or missing in this topic<textarea rows="3">${esc(store.topicNotes[topic] || '')}</textarea></label><div class="row"><button class="btn main" data-do="save">Save</button><button class="btn" data-do="cancel">Cancel</button></div>`;
      e.target.closest('.row').replaceWith(el);
      el.querySelector('textarea').focus();
      el.addEventListener('click', ev => {
        if (!ev.target.dataset.do) return;
        const text = el.querySelector('textarea').value.trim();
        if (ev.target.dataset.do === 'save') { if (text) store.topicNotes[topic] = text; else delete store.topicNotes[topic]; save(); }
        redraw();
      });
    }
  });
  draw();
}
