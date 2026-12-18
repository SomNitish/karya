/* Karya — screens and interactions (easy mode: everything still there, nothing in your way). */
(function () {
  'use strict';
  const St = window.Store;
  const S = () => St.S;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const fDay = (s) => { if (!s) return ''; const d = St.parse(s); return `${WD[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`; };
  const fDate = (s) => { if (!s) return ''; const d = St.parse(s); return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; };
  const fShort = (s) => { if (!s) return ''; const d = St.parse(s); return `${d.getDate()} ${MON[d.getMonth()]}`; };
  const fMin = (m) => { m = Math.round(+m || 0); if (!m) return ''; const h = Math.floor(m / 60), r = m % 60; return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`; };
  const fDT = (s) => (s ? fShort(s.slice(0, 10)) + (s.length > 10 ? ' ' + s.slice(11, 16) : '') : '');
  const plural = (n, w, p) => `${n} ${n === 1 ? w : p || w + 's'}`;
  const nowDT = () => { const d = new Date(); return St.today() + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

  const IC = {
    today: '<svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    tasks: '<svg viewBox="0 0 24 24"><path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/></svg>',
    reports: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    more: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12l5 5L20 7"/></svg>',
    left: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
    right: '<svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>'
  };
  const TIMES = [[15, '15m'], [30, '30m'], [60, '1h'], [120, '2h'], [240, '4h']];
  const SEV = ['Low', 'Medium', 'High', 'Critical'];
  const SECRET_RE = /(password|passwd|pwd\s*[=:]|secret|token|api[_-]?key|bearer\s|BEGIN [A-Z ]*PRIVATE KEY|\b10\.\d{1,3}\.\d{1,3}\.\d{1,3}\b|\b192\.168\.\d{1,3}\.\d{1,3}\b|\b172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}\b)/i;

  /* ---------- state ---------- */
  const TABS = ['today', 'tasks', 'reports', 'more'];
  let route = 'today';
  let day = St.today();
  let draft = { text: '', tool: '', min: 0, client: '', ref: '', learned: '', task: '', more: false };
  let taskF = { status: 'open', view: 'list', q: '' };
  let rep = { kind: 'standup', a: '', b: '' };
  let hist = { q: '', tool: '', range: 'all', learned: false, day: '' };
  let checkOpen = false;
  let sheetActs = {};

  /* ---------- helpers ---------- */
  let toastTimer;
  function toast(msg, undo) {
    const t = $('#toast');
    t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-act="undo">Undo</button>' : ''}`;
    t.classList.add('show'); App._undo = undo || null;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), undo ? 5000 : 2600);
  }
  function sheet(html, acts, wide) {
    sheetActs = acts || {};
    const el = $('#sheet');
    el.innerHTML = `<div class="sheet-bg" data-act="closeSheet"></div><div class="sheet-card ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
    el.classList.add('open'); document.body.classList.add('noscroll');
    const f = el.querySelector('[autofocus]'); if (f) setTimeout(() => f.focus(), 60);
  }
  function closeSheet() { $('#sheet').classList.remove('open'); $('#sheet').innerHTML = ''; sheetActs = {}; document.body.classList.remove('noscroll'); }
  function confirmBox(title, body, okLabel, danger, onOk) {
    sheet(`<h3>${esc(title)}</h3><p class="muted">${esc(body)}</p><div class="btns"><span class="grow"></span><button class="ghost" data-act="closeSheet">Cancel</button><button class="${danger ? 'danger' : 'primary'}" data-act="ok">${esc(okLabel)}</button></div>`,
      { ok: () => { closeSheet(); onOk(); } });
  }
  function download(name, text, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  async function copy(text, msg) {
    try { await navigator.clipboard.writeText(text); }
    catch (e) { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
    toast(msg || 'Copied ✓');
  }
  function autoGrow(t) { if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 460) + 'px'; }
  const ref = (t) => St.taskRef(t);
  const isOpenInc = (i) => !['Resolved', 'Closed'].includes(i.status);
  const isActiveChg = (c) => !['Verified', 'Rolled back', 'Rejected'].includes(c.status);
  function dueTag(t) {
    if (!t.due || t.status === 'Done') return '';
    const s = St.dueState(t), n = St.daysBetween(St.today(), t.due);
    const label = n < 0 ? `Overdue ${-n}d` : n === 0 ? 'Due today' : n === 1 ? 'Tomorrow' : fDay(t.due);
    return `<span class="due ${s}">${label}</span>`;
  }
  const prio = (p) => `<span class="prio p${(p || 'P3').slice(1)}">${esc(p || 'P3')}</span>`;
  const items = (l) => (l.items && l.items.length ? l.items : ['(no details)']);
  const lastTool = () => { const l = S().logs.slice().sort((a, b) => (b.created || 0) - (a.created || 0))[0]; return l ? l.tool || '' : ''; };
  const nextFri = () => { let d = St.today(); for (let i = 1; i <= 7; i++) { d = St.addDays(d, 1); if (St.parse(d).getDay() === 5) return d; } return d; };

  /* ---------- generic form sheet ----------
     field types: text, textarea, code, date, datetime, number, chips, list (text + suggestions), toggle, select, steps */
  function formSheet(o) {
    const v = JSON.parse(JSON.stringify(o.value));
    const lists = {};
    const field = (f) => {
      const val = v[f.k] == null ? '' : v[f.k];
      const lab = `${esc(f.label)}${f.req ? ' <b class="req">*</b>' : ''}${f.hint ? ` <span class="muted">(${esc(f.hint)})</span>` : ''}`;
      switch (f.type) {
        case 'chips': return `<div class="field"><div class="flabel">${lab}</div><div class="chips" data-chips="${f.k}">${f.opts.map((x) => `<button type="button" class="chip ${val === x ? 'on' : ''} ${f.tone ? f.tone(x) : ''}" data-act="fchip" data-k="${f.k}" data-v="${esc(x)}" data-clear="${f.clear ? 1 : 0}">${esc(x)}</button>`).join('')}</div></div>`;
        case 'textarea': case 'code': return `<label class="field"><span class="flabel">${lab}</span><textarea data-k="${f.k}" rows="${f.rows || 3}" class="${f.type === 'code' ? 'code' : ''}" placeholder="${esc(f.ph || '')}" ${f.focus ? 'autofocus' : ''} spellcheck="${f.type === 'code' ? 'false' : 'true'}">${esc(val)}</textarea></label>`;
        case 'toggle': return `<label class="field toggle"><input type="checkbox" data-k="${f.k}" ${val ? 'checked' : ''}><span class="sw"></span><span>${lab}</span></label>`;
        case 'select': return `<label class="field"><span class="flabel">${lab}</span><select data-k="${f.k}">${f.opts.map(([x, l]) => `<option value="${esc(x)}" ${String(val) === String(x) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
        case 'list': lists[f.k] = f.opts; return `<label class="field"><span class="flabel">${lab}</span><input data-k="${f.k}" value="${esc(val)}" list="dl-${f.k}" placeholder="${esc(f.ph || '')}" autocomplete="off"></label>`;
        case 'steps': return `<div class="field"><div class="flabel">${lab}</div><div id="steps">${stepsHtml(v[f.k] || [])}</div><div class="addrow sm"><input id="stepIn" placeholder="Add a step…"><button type="button" class="ghost" data-act="stepAdd">Add</button></div></div>`;
        default: return `<label class="field"><span class="flabel">${lab}</span><input data-k="${f.k}" type="${f.type === 'datetime' ? 'datetime-local' : f.type || 'text'}" value="${esc(val)}" placeholder="${esc(f.ph || '')}" ${f.focus ? 'autofocus' : ''} ${f.type === 'number' ? 'min="0" inputmode="numeric"' : ''}></label>`;
      }
    };
    const main = o.fields.filter((f) => !f.more), more = o.fields.filter((f) => f.more);
    const wrapPair = (arr) => { let h = ''; for (let i = 0; i < arr.length; i++) { const f = arr[i], g = arr[i + 1]; if (f.half && g && g.half) { h += `<div class="row2">${field(f)}${field(g)}</div>`; i++; } else h += field(f); } return h; };
    const html = `<h3>${esc(o.title)}</h3>${o.intro || ''}${wrapPair(main)}
      ${more.length ? `<details class="more" ${o.openMore ? 'open' : ''}><summary>${esc(o.moreLabel || 'More details')}</summary>${wrapPair(more)}</details>` : ''}
      ${Object.keys(lists).map((k) => `<datalist id="dl-${k}">${lists[k].map((x) => `<option value="${esc(x)}">`).join('')}</datalist>`).join('')}
      ${o.extra ? `<div class="extra">${o.extra.map((x) => `<button type="button" class="ghost sm" data-act="${x.act}">${x.label}</button>`).join('')}</div>` : ''}
      <div class="btns">${o.del ? '<button class="danger ghost" data-act="fDel">Delete</button>' : ''}<span class="grow"></span><button class="ghost" data-act="closeSheet">Cancel</button><button class="primary" data-act="fSave">${esc(o.saveLabel || 'Save')}</button></div>`;
    const collect = () => {
      $$('#sheet [data-k]').forEach((el) => { const k = el.dataset.k; v[k] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? (+el.value || 0) : el.value.trim(); });
      return v;
    };
    function stepsHtml(arr) { return arr.length ? arr.map((s, i) => `<div class="step ${s.done ? 'done' : ''}"><button type="button" class="tick sm" data-act="stepTick" data-i="${i}">${s.done ? IC.check : ''}</button><span>${esc(s.t)}</span><button type="button" class="x" data-act="stepDel" data-i="${i}" aria-label="Remove step">×</button></div>`).join('') : '<p class="muted small">No steps yet.</p>'; }
    const redrawSteps = () => { $('#steps').innerHTML = stepsHtml(v.checklist || []); };
    const acts = {
      fchip: (b) => { const k = b.dataset.k; v[k] = v[k] === b.dataset.v && b.dataset.clear === '1' ? '' : b.dataset.v; $$(`#sheet [data-chips="${k}"] .chip`).forEach((c) => c.classList.toggle('on', c.dataset.v === v[k])); if (o.onChip) o.onChip(k, v[k]); },
      stepAdd: () => { const i = $('#stepIn'); const t = i.value.trim(); if (!t) return; (v.checklist = v.checklist || []).push({ t, done: false }); i.value = ''; redrawSteps(); i.focus(); },
      stepTick: (b) => { const s = v.checklist[+b.dataset.i]; s.done = !s.done; redrawSteps(); },
      stepDel: (b) => { v.checklist.splice(+b.dataset.i, 1); redrawSteps(); },
      fSave: () => {
        collect();
        const miss = o.fields.find((f) => f.req && !String(v[f.k] || '').trim());
        if (miss) { toast(`${miss.label} is needed`); const el = $(`#sheet [data-k="${miss.k}"]`); if (el) el.focus(); return; }
        if (o.check && !o.check(v)) return;
        o.save(v);
      },
      fDel: () => { closeSheet(); o.del(); }
    };
    (o.extra || []).forEach((x) => { acts[x.act] = () => x.fn(collect()); });
    sheet(html, acts, o.wide);
    $$('#sheet textarea').forEach(autoGrow);
  }

  /* ---------- frame ---------- */
  const tabOf = () => route.split('/')[0];
  function frame() {
    const tab = tabOf();
    const openN = St.openTasks().length;
    const navBtn = (k, label) => `<button data-act="go" data-v="${k}" class="${tab === k ? 'on' : ''}">${IC[k]}<span>${label}</span>${k === 'tasks' && openN ? `<b class="badge">${openN}</b>` : ''}</button>`;
    $('#top').innerHTML = `<button class="brand" data-act="go" data-v="today"><img src="icon.svg" alt=""><span>Karya</span></button>
      <nav class="tabs">${navBtn('today', 'Today')}${navBtn('tasks', 'Tasks')}<button class="fab" data-act="add" aria-label="Add">${IC.plus}<span>Add</span></button>${navBtn('reports', 'Reports')}${navBtn('more', 'More')}</nav>
      <div class="top-act">${St.lockOn() ? `<button class="icon" data-act="lockNow" title="Lock now" aria-label="Lock now">${IC.lock}</button>` : ''}<button class="icon" data-act="go" data-v="more/settings" title="Settings" aria-label="Settings">${IC.gear}</button></div>`;
  }
  function render() {
    keepDraft(); frame();
    const [tab, sub] = route.split('/');
    const v = $('#view');
    v.innerHTML = tab === 'today' ? vToday() : tab === 'tasks' ? vTasks() : tab === 'reports' ? vReports() : sub ? vSub(sub) : vMore();
    if (tab === 'today') { const t = $('#logText'); if (t) { t.value = draft.text; autoGrow(t); } }
    $$('#view textarea.grow-on').forEach(autoGrow);
  }
  function go(r) { route = r; location.hash = r; render(); window.scrollTo(0, 0); }
  function keepDraft() {
    const t = $('#logText'); if (!t) return;
    draft.text = t.value;
    const r = $('#logRef'); if (r) draft.ref = r.value;
    const l = $('#logLearned'); if (l) draft.learned = l.value;
    const k = $('#logTask'); if (k) draft.task = k.value;
  }

  /* ---------- TODAY ---------- */
  function vToday() {
    const st = S().settings;
    const h = new Date().getHours();
    const hello = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    const logs = St.logsOn(day);
    const nItems = logs.reduce((s, l) => s + items(l).length, 0), mins = logs.reduce((s, l) => s + (+l.minutes || 0), 0);
    const wk = St.week(0), ws = St.summary(wk.start, wk.end), streak = St.streak();
    const ck = St.checklistToday();
    const t = St.today();
    const focus = St.openTasks().filter((x) => x.status !== 'Waiting' && (x.status === 'In progress' || (x.due && x.due <= St.addDays(t, 1)) || x.priority === 'P1'))
      .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')).slice(0, 5);
    const waiting = S().tasks.filter((x) => x.status === 'Waiting');
    const incs = S().incidents.filter(isOpenInc);
    const chg = S().changes.filter((c) => isActiveChg(c) && c.planned && c.planned >= t && c.planned <= St.addDays(t, 3) && !c.implemented);
    const tools = st.tools, clients = st.clients;
    const linkable = St.openTasks();
    return `
    <div class="hello"><div><h1>${hello}${st.name ? ', ' + esc(st.name) : ''} 👋</h1><p class="muted">${fDate(t)} · ${WD[new Date().getDay()]}</p></div>
      <div class="pills">${streak ? `<span class="pill">🔥 ${plural(streak, 'day')}</span>` : ''}<span class="pill">This week: ${plural(ws.items, 'item')}${ws.minutes ? ' · ' + fMin(ws.minutes) : ''}</span></div></div>
    ${st.onboarded ? '' : `<div class="card hint"><b>Welcome to Karya — here's all you need:</b>
      <ol><li>Write what you did in the box below and tap <b>Add</b>.</li><li>Tap <b>＋ Add</b> for a task, learning, change, incident or snippet.</li><li>Open <b>Reports</b> for a ready stand-up or weekly report.</li></ol>
      <p class="muted small">Everything stays in this browser — no login.</p>
      <div class="btns wrap"><button class="ghost sm" data-act="upload">⬆️ Upload my Excel</button><button class="ghost sm" data-act="demo">Try sample data</button><span class="grow"></span><button class="primary sm" data-act="onboarded">Got it</button></div></div>`}
    ${incs.length || chg.length ? `<div class="alerts">${incs.map((i) => `<button class="alert red" data-act="editInc" data-v="${i.id}">🚨 <b>${esc(i.ref)}</b> ${esc(i.title)} <span>${esc(i.status)}</span></button>`).join('')}${chg.map((c) => `<button class="alert amber" data-act="editChg" data-v="${c.id}">🔧 <b>${esc(c.ref)}</b> ${esc(c.title)} <span>${fDay(c.planned)}</span></button>`).join('')}</div>` : ''}
    ${ck.items.length ? `<div class="card checklist ${checkOpen ? 'open' : ''}"><button class="ck-head" data-act="ckToggle"><span>☑️ Shift checklist</span><span class="prog"><i style="width:${Math.round(100 * ck.count / ck.items.length)}%"></i></span><b>${ck.count}/${ck.items.length}</b><span class="chev">${checkOpen ? '▴' : '▾'}</span></button>
      ${checkOpen ? `<div class="ck-list">${ck.items.map((i) => `<button class="ck-item ${ck.done.has(i.id) ? 'done' : ''}" data-act="ckTick" data-v="${i.id}"><span class="tick sm">${ck.done.has(i.id) ? IC.check : ''}</span><span>${esc(i.text)}</span>${i.group ? `<small>${esc(i.group)}</small>` : ''}</button>`).join('')}<p class="muted small">Ticks reset every day · <button class="linkbtn inline" data-act="go" data-v="more/checklist">edit list</button></p></div>` : ''}</div>` : ''}

    <div class="card composer">
      <div class="daybar">
        <button class="icon sm" data-act="day" data-v="-1" aria-label="Previous day">${IC.left}</button>
        <button class="daylabel" data-act="pickDay"><b>${day === t ? 'What did you do today?' : 'Log for ' + fDay(day)}</b>${day !== t ? '<span>tap to change day</span>' : ''}</button>
        <input type="date" id="dayPick" class="hidden-date" value="${day}" max="${t}" tabindex="-1" aria-hidden="true">
        <button class="icon sm" data-act="day" data-v="1" ${day >= t ? 'disabled' : ''} aria-label="Next day">${IC.right}</button>
      </div>
      <textarea id="logText" rows="2" placeholder="e.g. Tuned the noisy login rule&#10;One item per line" aria-label="What did you work on"></textarea>
      <div class="chips" id="toolChips">${tools.map((x) => `<button class="chip ${draft.tool === x ? 'on' : ''}" data-act="dTool" data-v="${esc(x)}">${esc(x)}</button>`).join('')}<button class="chip add" data-act="newTool">＋</button></div>
      <div class="chips" id="minChips"><span class="chiplabel muted small">⏱</span>${TIMES.map(([m, l]) => `<button class="chip ${draft.min === m ? 'on' : ''}" data-act="dMin" data-v="${m}">${l}</button>`).join('')}</div>
      <button class="linkbtn" data-act="dMore">${draft.more ? '▴ Fewer details' : '▾ More details (client, ticket, learned, task)'}</button>
      ${draft.more ? `<div class="more-box">
        <div class="flabel">Client / project</div>
        <div class="chips" id="clientChips">${clients.map((x) => `<button class="chip ${draft.client === x ? 'on' : ''}" data-act="dClient" data-v="${esc(x)}">${esc(x)}</button>`).join('')}<button class="chip add" data-act="newClient">＋</button></div>
        <div class="row2"><label class="field"><span class="flabel">Ticket / reference</span><input id="logRef" value="${esc(draft.ref)}" placeholder="e.g. INC12345"></label>
        <label class="field"><span class="flabel">Linked task</span><select id="logTask"><option value="">None</option>${linkable.map((x) => `<option value="${x.id}" ${draft.task === x.id ? 'selected' : ''}>${esc(ref(x) + ' ' + x.title)}</option>`).join('')}</select></label></div>
        <label class="field"><span class="flabel">💡 What I learned</span><textarea id="logLearned" rows="2" placeholder="Something worth remembering">${esc(draft.learned)}</textarea></label></div>` : ''}
      <button class="primary wide" data-act="addLog">Add ${day === t ? '' : 'to ' + fDay(day)}</button>
      <p class="muted small center keyhint">Enter = add · Shift+Enter = new line</p>
    </div>

    <div class="sectionhead"><h2>${day === t ? 'Today' : fDay(day)}</h2><span class="muted small">${nItems ? `${plural(nItems, 'item')}${mins ? ' · ' + fMin(mins) : ''}` : ''}</span></div>
    ${logs.length ? `<div class="list">${logs.map(logCard).join('')}</div>` : `<div class="empty">Nothing logged ${day === t ? 'yet today' : 'for this day'}.</div>`}

    <div class="sectionhead"><h2>🎯 Focus</h2><button class="linkbtn inline" data-act="go" data-v="tasks">All tasks →</button></div>
    ${focus.length ? `<div class="list">${focus.map(taskRow).join('')}</div>` : `<div class="empty small">Nothing urgent. <button class="linkbtn inline" data-act="newTask">Add a task</button></div>`}
    ${waiting.length ? `<p class="muted small waitline">⏳ Waiting on others: ${waiting.slice(0, 4).map((x) => esc(x.title) + (x.waitingOn ? ` (${esc(x.waitingOn)})` : '')).join(' · ')}</p>` : ''}`;
  }
  function logCard(l) {
    const tasks = (l.taskIds || []).map((id) => S().tasks.find((x) => x.id === id)).filter(Boolean);
    return `<button class="item" data-act="editLog" data-v="${l.id}">
      <ul class="items">${items(l).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      ${l.learned ? `<div class="learned">💡 ${esc(l.learned)}</div>` : ''}
      <div class="meta">${l.tool ? `<span class="tag">${esc(l.tool)}</span>` : ''}${l.client ? `<span class="tag alt">${esc(l.client)}</span>` : ''}${l.minutes ? `<span>⏱ ${fMin(l.minutes)}</span>` : ''}${l.ref ? `<span>🎫 ${esc(l.ref)}</span>` : ''}${tasks.map((x) => `<span>🔗 ${esc(ref(x))}</span>`).join('')}</div></button>`;
  }
  function addLog() {
    keepDraft();
    const lines = draft.text.split(/\r?\n/).map((x) => x.replace(/^\s*([-•*]|\d{1,2}[.)])\s*/, '').trim()).filter(Boolean);
    if (!lines.length) { $('#logText').focus(); toast('Write what you worked on first'); return; }
    S().logs.push({ id: St.uid(), date: day, tool: draft.tool, client: draft.client, items: lines, learned: draft.learned.trim(), taskIds: draft.task ? [draft.task] : [], minutes: draft.min, ref: draft.ref.trim(), created: Date.now() });
    if (draft.task) { const tk = S().tasks.find((x) => x.id === draft.task); if (tk && tk.status === 'To do') tk.status = 'In progress'; }
    St.save();
    draft = { text: '', tool: draft.tool, min: 0, client: draft.client, ref: '', learned: '', task: '', more: draft.more };
    render(); toast(`Added ${plural(lines.length, 'item')} ✓`); $('#logText').focus();
  }
  function editLog(id) {
    const l = S().logs.find((x) => x.id === id); if (!l) return;
    formSheet({
      title: 'Edit work entry', value: { text: (l.items || []).join('\n'), tool: l.tool || '', client: l.client || '', minutes: l.minutes || 0, date: l.date, ref: l.ref || '', learned: l.learned || '', task: (l.taskIds || [])[0] || '' },
      fields: [
        { k: 'text', label: 'What you did', type: 'textarea', req: true, rows: 3, hint: 'one item per line' },
        { k: 'tool', label: 'Tool / area', type: 'list', opts: S().settings.tools, half: true }, { k: 'client', label: 'Client / project', type: 'list', opts: S().settings.clients, half: true },
        { k: 'minutes', label: 'Time (minutes)', type: 'number', half: true }, { k: 'date', label: 'Date', type: 'date', half: true },
        { k: 'ref', label: 'Ticket / reference', type: 'text', more: true },
        { k: 'task', label: 'Linked task', type: 'select', opts: [['', 'None']].concat(S().tasks.map((x) => [x.id, ref(x) + ' ' + x.title])), more: true },
        { k: 'learned', label: '💡 What I learned', type: 'textarea', rows: 2, more: true }
      ], openMore: !!(l.ref || l.learned || (l.taskIds || []).length),
      save: (v) => {
        Object.assign(l, { items: v.text.split(/\r?\n/).map((x) => x.trim()).filter(Boolean), tool: v.tool, client: v.client, minutes: v.minutes, date: v.date || l.date, ref: v.ref, learned: v.learned, taskIds: v.task ? [v.task] : [] });
        addKnown(v.tool, v.client); St.save(); closeSheet(); render(); toast('Saved ✓');
      },
      del: () => { const i = S().logs.indexOf(l); S().logs.splice(i, 1); St.save(); render(); toast('Entry deleted', () => { S().logs.push(l); St.save(); render(); }); }
    });
  }
  function addKnown(tool, client) {
    const s = S().settings;
    if (tool && !s.tools.some((x) => x.toLowerCase() === tool.toLowerCase())) s.tools.push(tool);
    if (client && !s.clients.some((x) => x.toLowerCase() === client.toLowerCase())) s.clients.push(client);
  }
  function askName(title, hint, after) {
    sheet(`<h3>${esc(title)}</h3><p class="muted">${esc(hint)}</p><input id="nName" maxlength="30" autofocus><div class="btns"><span class="grow"></span><button class="ghost" data-act="closeSheet">Cancel</button><button class="primary" data-act="ok">Add</button></div>`,
      { ok: () => { const v = $('#nName').value.trim(); if (!v) return; closeSheet(); after(v); } });
  }

  /* ---------- TASKS ---------- */
  function vTasks() {
    const q = taskF.q.toLowerCase();
    let list = S().tasks.slice();
    if (q) list = list.filter((t) => (t.title + ' ' + (t.desc || '') + ' ' + ref(t) + ' ' + (t.client || '') + ' ' + (t.tool || '')).toLowerCase().includes(q));
    const counts = { open: list.filter((t) => t.status !== 'Done').length, 'In progress': list.filter((t) => t.status === 'In progress').length, Waiting: list.filter((t) => t.status === 'Waiting').length, Done: list.filter((t) => t.status === 'Done').length };
    const sortOpen = (a, b) => (a.status === 'In progress' ? 0 : 1) - (b.status === 'In progress' ? 0 : 1) || (a.due || '9999').localeCompare(b.due || '9999') || (a.priority || 'P3').localeCompare(b.priority || 'P3') || a.num - b.num;
    const shown = taskF.status === 'open' ? list.filter((t) => t.status !== 'Done').sort(sortOpen)
      : taskF.status === 'Done' ? list.filter((t) => t.status === 'Done').sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''))
        : list.filter((t) => t.status === taskF.status).sort(sortOpen);
    const board = taskF.view === 'board';
    return `
    <div class="card composer slim">
      <div class="addrow"><input id="quickTask" placeholder="Add a task… (press Enter)" maxlength="200" aria-label="New task"><button class="primary" data-act="quickTask">Add</button></div>
      <div class="chips" id="qtDue"><span class="chiplabel muted small">Due</span>${[['', 'No date'], [St.today(), 'Today'], [St.addDays(St.today(), 1), 'Tomorrow'], [nextFri(), 'Friday']].map(([d, l]) => `<button class="chip ${(App.qtDue || '') === d ? 'on' : ''}" data-act="qtDue" data-v="${d}">${l}</button>`).join('')}<button class="chip add" data-act="newTask">More options…</button></div>
    </div>
    <div class="toolbar">
      <div class="seg">${[['open', 'Open'], ['In progress', 'Doing'], ['Waiting', 'Waiting'], ['Done', 'Done']].map(([k, l]) => `<button class="${taskF.status === k ? 'on' : ''}" data-act="tFilter" data-v="${k}">${l} <small>${counts[k]}</small></button>`).join('')}</div>
      <div class="tools-right"><input id="taskSearch" class="search" placeholder="Search" value="${esc(taskF.q)}"><button class="ghost sm viewbtn" data-act="tView">${board ? '☰ List' : '▦ Board'}</button></div>
    </div>
    ${board ? boardHtml(list) : shown.length ? `<div class="list">${shown.map(taskRow).join('')}</div>` : `<div class="empty">${taskF.status === 'Done' ? 'No completed tasks yet.' : taskF.status === 'open' ? 'No open tasks 🎉' : 'Nothing here.'}</div>`}`;
  }
  function taskRow(t) {
    const steps = t.checklist || [], sd = steps.filter((s) => s.done).length;
    return `<div class="task ${t.status === 'Done' ? 'is-done' : ''} st-${t.status.replace(' ', '-').toLowerCase()}">
      <button class="tick" data-act="tick" data-v="${t.id}" aria-label="${t.status === 'Done' ? 'Mark not done' : 'Mark done'}">${t.status === 'Done' ? IC.check : ''}</button>
      <button class="task-body" data-act="editTask" data-v="${t.id}"><span class="task-title">${esc(t.title)}</span>
      <span class="meta"><span class="ref">${esc(ref(t))}</span>${t.priority && t.priority !== 'P3' ? prio(t.priority) : ''}${t.status === 'In progress' ? '<span class="st doing">Doing</span>' : ''}${t.status === 'Waiting' ? `<span class="st wait">⏳ ${esc(t.waitingOn || 'Waiting')}</span>` : ''}${t.status === 'Done' ? `<span>Done ${fShort(t.doneAt)}</span>` : dueTag(t)}${steps.length ? `<span>☑ ${sd}/${steps.length}</span>` : ''}${t.client ? `<span>${esc(t.client)}</span>` : ''}</span></button></div>`;
  }
  function boardHtml(list) {
    return `<div class="board">${St.STATUSES.map((s) => { const col = list.filter((t) => t.status === s).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')); return `<div class="col" data-drop="${s}"><div class="col-head">${s} <small>${col.length}</small></div>${col.slice(0, s === 'Done' ? 15 : 100).map((t) => `<div class="bcard" draggable="true" data-drag="${t.id}" data-act="editTask" data-v="${t.id}"><div>${esc(t.title)}</div><div class="meta"><span class="ref">${esc(ref(t))}</span>${t.priority !== 'P3' ? prio(t.priority) : ''}${dueTag(t)}</div></div>`).join('')}</div>`; }).join('')}</div><p class="muted small center">Drag cards between columns to change status.</p>`;
  }
  function setStatus(t, s) { t.status = s; t.doneAt = s === 'Done' ? (t.doneAt || St.today()) : ''; St.save(); }
  function tick(id) {
    const t = S().tasks.find((x) => x.id === id); if (!t) return;
    const prev = t.status;
    setStatus(t, t.status === 'Done' ? 'To do' : 'Done'); render();
    if (t.status === 'Done') toast(`${ref(t)} done ✓`, () => { setStatus(t, prev); render(); });
  }
  function quickTask() {
    const i = $('#quickTask'); const title = i.value.trim();
    if (!title) { i.focus(); toast('Type the task first'); return; }
    const n = St.nextTaskNo();
    S().tasks.push({ id: St.uid(), num: n, title, tool: '', client: '', desc: '', todo: '', priority: 'P3', status: 'To do', due: App.qtDue || '', waitingOn: '', checklist: [], learned: '', created: St.today(), doneAt: '' });
    St.save(); render(); toast(`Task ${St.taskRef({ num: n })} added ✓`); $('#quickTask').focus();
  }
  function editTask(id, preset) {
    const ex = id ? S().tasks.find((x) => x.id === id) : null;
    const t = ex || Object.assign({ title: '', tool: '', client: '', desc: '', todo: '', priority: 'P3', status: 'To do', due: '', waitingOn: '', checklist: [], learned: '' }, preset || {});
    const logs = ex ? S().logs.filter((l) => (l.taskIds || []).includes(ex.id)).sort((a, b) => b.date.localeCompare(a.date)) : [];
    formSheet({
      title: ex ? `${ref(ex)} · Task` : 'New task', value: t,
      intro: ex && logs.length ? `<p class="muted small">🔗 Worked on ${plural(logs.length, 'time')} · last ${fShort(logs[0].date)}</p>` : '',
      fields: [
        { k: 'title', label: 'Task', type: 'text', req: true, focus: !ex },
        { k: 'status', label: 'Status', type: 'chips', opts: St.STATUSES },
        { k: 'priority', label: 'Priority', type: 'chips', opts: St.PRIORITIES, tone: (x) => 'pc' + x.slice(1) },
        { k: 'due', label: 'Due date', type: 'date', half: true }, { k: 'waitingOn', label: 'Waiting on', type: 'text', ph: 'person / team', half: true },
        { k: 'checklist', label: 'Steps', type: 'steps' },
        { k: 'desc', label: 'Description', type: 'textarea', rows: 2, more: true },
        { k: 'todo', label: 'What needs to be done', type: 'textarea', rows: 2, more: true },
        { k: 'tool', label: 'Tool / area', type: 'list', opts: S().settings.tools, more: true, half: true }, { k: 'client', label: 'Client / project', type: 'list', opts: S().settings.clients, more: true, half: true },
        { k: 'learned', label: '💡 What I learned', type: 'textarea', rows: 2, more: true }
      ], openMore: !!(t.desc || t.todo || t.learned),
      extra: ex ? [{ act: 'logIt', label: '✍️ Log work on this', fn: () => { closeSheet(); draft.task = ex.id; draft.more = true; draft.text = ''; day = St.today(); go('today'); $('#logText').focus(); } }] : null,
      save: (v) => {
        if (ex) { Object.assign(ex, v); setStatus(ex, v.status); }
        else { const n = St.nextTaskNo(); S().tasks.push(Object.assign({ id: St.uid(), num: n, created: St.today(), doneAt: v.status === 'Done' ? St.today() : '' }, v)); }
        addKnown(v.tool, v.client); St.save(); closeSheet(); render(); toast(ex ? 'Saved ✓' : 'Task added ✓');
      },
      del: ex ? () => { const i = S().tasks.indexOf(ex); S().tasks.splice(i, 1); St.save(); render(); toast('Task deleted', () => { S().tasks.push(ex); St.save(); render(); }); } : null
    });
  }

  /* ---------- REPORTS ---------- */
  function repRange() {
    const t = St.today();
    if (rep.kind === 'eod' || rep.kind === 'standup') return [t, t];
    if (rep.kind === 'week') { const w = St.week(0); return [w.start, w.end]; }
    if (rep.kind === 'lastweek') { const w = St.week(-1); return [w.start, w.end]; }
    if (rep.kind === 'month') { const m = St.month(0); return [m.start, m.end]; }
    if (!rep.a) { rep.a = St.addDays(t, -6); rep.b = t; }
    return rep.a <= rep.b ? [rep.a, rep.b] : [rep.b, rep.a];
  }
  function vReports() {
    const kinds = [['standup', 'Stand-up'], ['eod', 'End of day'], ['week', 'This week'], ['lastweek', 'Last week'], ['month', 'Month'], ['custom', 'Custom']];
    const [a, b] = repRange();
    const s = St.summary(a, b);
    const text = rep.kind === 'standup' ? St.standup() : St.reportText(a, b, rep.kind === 'eod' ? 'End of day update' : 'Work report');
    const tools = Object.entries(s.byTool).sort((x, y) => y[1].n - x[1].n), max = Math.max(1, ...tools.map((x) => x[1].n));
    const explain = { standup: 'Yesterday, today and blockers — ready to paste in your team chat.', eod: "Today's work, ready to send at the end of your shift." }[rep.kind];
    return `
    <div class="seg scroll">${kinds.map(([k, l]) => `<button class="${rep.kind === k ? 'on' : ''}" data-act="rKind" data-v="${k}">${l}</button>`).join('')}</div>
    ${explain ? `<p class="muted small center">${explain}</p>` : rep.kind === 'custom' ? `<div class="row2 card pad-sm"><label class="field"><span class="flabel">From</span><input type="date" id="rA" value="${rep.a}"></label><label class="field"><span class="flabel">To</span><input type="date" id="rB" value="${rep.b}"></label></div>` : `<p class="muted small center">${fDate(a)} – ${fDate(b)}</p>`}
    ${rep.kind !== 'standup' ? `<div class="stats"><div><b>${s.items}</b><span>work items</span></div><div><b>${s.minutes ? fMin(s.minutes) : '–'}</b><span>time logged</span></div><div><b>${s.done.length}</b><span>tasks done</span></div></div>
      ${tools.length > 1 ? `<div class="card bars"><div class="flabel">Where your time went</div>${tools.map(([k, x]) => `<div class="bar"><span>${esc(k)}</span><i style="width:${Math.round(100 * x.n / max)}%"></i><b>${x.n}${x.m ? ' · ' + fMin(x.m) : ''}</b></div>`).join('')}</div>` : ''}` : ''}
    <div class="card"><div class="flabel">Ready to send <span class="muted">— edit if you like</span></div>
      <textarea id="repText" class="report grow-on" spellcheck="false">${esc(text)}</textarea>
      <div class="btns wrap"><button class="primary" data-act="rCopy">📋 Copy</button>${rep.kind !== 'standup' ? '<button class="ghost" data-act="rXlsx">⬇️ Excel</button>' : ''}<button class="ghost" data-act="rMail">✉️ Email</button>${navigator.share ? '<button class="ghost" data-act="rShare">↗ Share</button>' : ''}</div>
    </div>`;
  }

  /* ---------- MORE ---------- */
  function vMore() {
    const s = S();
    const tiles = [
      ['history', '📜', 'Work history', `${plural(s.logs.length, 'entry', 'entries')} · search & heat-map`],
      ['learning', '💡', 'Learning', `${s.learning.filter((x) => x.status !== 'Done').length} to learn · ${s.logs.filter((l) => l.learned).length} notes from your log`],
      ['changes', '🔧', 'Changes', `${s.changes.filter(isActiveChg).length} active`],
      ['incidents', '🚨', 'Incidents & RCA', `${s.incidents.filter(isOpenInc).length} open`],
      ['snippets', '📋', 'Snippets', `${plural(s.snippets.length, 'saved command')}`],
      ['checklist', '☑️', 'Shift checklist', `${plural(s.checklist.items.length, 'item')}`],
      ['settings', '⚙️', 'Settings & data', 'Upload / download · app lock · tools']
    ];
    return `<div class="tiles">${tiles.map(([k, e, t, d]) => `<button class="tile" data-act="go" data-v="more/${k}"><span class="te">${e}</span><b>${t}</b><small>${d}</small></button>`).join('')}</div>`;
  }
  function subHead(title, addAct, addLabel) {
    return `<div class="subhead"><button class="icon sm" data-act="go" data-v="more" aria-label="Back">${IC.left}</button><h2>${title}</h2><span class="grow"></span>${addAct ? `<button class="primary sm" data-act="${addAct}">＋ ${addLabel || 'Add'}</button>` : ''}</div>`;
  }
  function vSub(sub) {
    if (sub === 'history') return vHistory();
    if (sub === 'learning') return vLearning();
    if (sub === 'changes') return vChanges();
    if (sub === 'incidents') return vIncidents();
    if (sub === 'snippets') return vSnippets();
    if (sub === 'checklist') return vChecklist();
    if (sub === 'settings') return vSettings();
    return vMore();
  }

  function vHistory() {
    const t = St.today();
    let logs = S().logs.slice();
    if (hist.day) logs = logs.filter((l) => l.date === hist.day);
    else if (hist.range === 'week') { const w = St.week(0); logs = logs.filter((l) => l.date >= w.start && l.date <= w.end); }
    else if (hist.range === 'month') { const m = St.month(0); logs = logs.filter((l) => l.date >= m.start && l.date <= m.end); }
    if (hist.tool) logs = logs.filter((l) => (l.tool || '') === hist.tool);
    if (hist.learned) logs = logs.filter((l) => l.learned);
    if (hist.q) { const q = hist.q.toLowerCase(); logs = logs.filter((l) => [items(l).join(' '), l.learned, l.tool, l.client, l.ref].join(' ').toLowerCase().includes(q)); }
    logs.sort((a, b) => b.date.localeCompare(a.date) || (b.created || 0) - (a.created || 0));
    // heat-map: 26 weeks
    const counts = {}; S().logs.forEach((l) => { counts[l.date] = (counts[l.date] || 0) + items(l).length; });
    const start = St.addDays(St.week(0).start, -25 * 7);
    let cells = '';
    for (let w = 0; w < 26; w++) for (let d = 0; d < 7; d++) {
      const day2 = St.addDays(start, w * 7 + d); if (day2 > t) { cells += '<i class="fut"></i>'; continue; }
      const n = counts[day2] || 0, lv = n === 0 ? 0 : n < 2 ? 1 : n < 4 ? 2 : n < 6 ? 3 : 4;
      cells += `<i class="l${lv} ${hist.day === day2 ? 'sel' : ''}" data-act="hDay" data-v="${day2}" title="${fDay(day2)}: ${n}"></i>`;
    }
    const tools = [...new Set(S().logs.map((l) => l.tool).filter(Boolean))];
    let cur = '', html = '';
    logs.slice(0, 200).forEach((l) => { if (l.date !== cur) { cur = l.date; html += `<div class="dayhead">${fDay(l.date)}${l.date === t ? ' · Today' : ''}</div>`; } html += logCard(l); });
    return `${subHead('Work history')}
      <div class="card heat"><div class="heatgrid">${cells}</div><div class="muted small heatleg">Last 6 months · tap a day ${hist.day ? `· <button class="linkbtn inline" data-act="hDay" data-v="">show all</button>` : ''}<span class="grow"></span>Less <i class="l0"></i><i class="l2"></i><i class="l4"></i> More</div></div>
      <input id="histSearch" class="search full" placeholder="🔍 Search your work…" value="${esc(hist.q)}">
      <div class="chips filt"><button class="chip ${hist.range === 'all' && !hist.day ? 'on' : ''}" data-act="hRange" data-v="all">All</button><button class="chip ${hist.range === 'week' ? 'on' : ''}" data-act="hRange" data-v="week">This week</button><button class="chip ${hist.range === 'month' ? 'on' : ''}" data-act="hRange" data-v="month">This month</button><button class="chip ${hist.learned ? 'on' : ''}" data-act="hLearned">💡 Learnings</button>
        <select id="histTool" class="chip-select"><option value="">All tools</option>${tools.map((x) => `<option ${hist.tool === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
      ${logs.length ? `<div class="list">${html}</div>${logs.length > 200 ? '<p class="muted small center">Showing the latest 200 — search to narrow down.</p>' : ''}` : '<div class="empty">No entries match.</div>'}`;
  }

  function vLearning() {
    const L = S().learning.slice().sort((a, b) => ['Learning', 'To learn', 'Done'].indexOf(a.status) - ['Learning', 'To learn', 'Done'].indexOf(b.status));
    const notes = S().logs.filter((l) => l.learned).sort((a, b) => b.date.localeCompare(a.date));
    return `${subHead('💡 Learning', 'newLearn', 'Topic')}
      ${L.length ? `<div class="list">${L.map((x) => `<button class="item row" data-act="editLearn" data-v="${x.id}"><span class="dot ${x.status === 'Done' ? 'g' : x.status === 'Learning' ? 'b' : ''}"></span><span class="grow"><b>${esc(x.topic)}</b>${x.why ? `<small class="muted block">${esc(x.why)}</small>` : ''}</span><span class="st">${esc(x.status)}</span></button>`).join('')}</div>` : '<div class="empty">Topics you want to learn go here.</div>'}
      <div class="sectionhead"><h2>From your work log</h2><span class="muted small">${notes.length}</span></div>
      ${notes.length ? `<div class="list">${notes.slice(0, 100).map((l) => `<button class="item" data-act="editLog" data-v="${l.id}"><div>💡 ${esc(l.learned)}</div><div class="meta"><span>${fDay(l.date)}</span>${l.tool ? `<span class="tag">${esc(l.tool)}</span>` : ''}</div></button>`).join('')}</div>` : '<div class="empty small">Add "What I learned" when logging work and it shows up here.</div>'}`;
  }
  function editLearn(id) {
    const ex = id ? S().learning.find((x) => x.id === id) : null;
    formSheet({
      title: ex ? 'Learning topic' : 'New learning topic', value: ex || { topic: '', why: '', status: 'To learn', resources: '', notes: '' },
      fields: [{ k: 'topic', label: 'Topic', type: 'text', req: true, focus: !ex }, { k: 'status', label: 'Status', type: 'chips', opts: St.LEARN_STATUS }, { k: 'why', label: 'Why / where it came up', type: 'textarea', rows: 2 }, { k: 'resources', label: 'Resources / links', type: 'textarea', rows: 2, more: true }, { k: 'notes', label: 'Notes', type: 'textarea', rows: 3, more: true }],
      save: (v) => {
        if (ex) { if (v.status === 'Done' && ex.status !== 'Done') v.doneAt = St.today(); if (v.status !== 'Done') v.doneAt = ''; Object.assign(ex, v); }
        else S().learning.push(Object.assign({ id: St.uid(), created: St.today(), doneAt: v.status === 'Done' ? St.today() : '' }, v));
        St.save(); closeSheet(); render(); toast('Saved ✓');
      },
      del: ex ? () => { S().learning.splice(S().learning.indexOf(ex), 1); St.save(); render(); toast('Deleted', () => { S().learning.push(ex); St.save(); render(); }); } : null
    });
  }

  function vChanges() {
    const C = S().changes.slice().sort((a, b) => (isActiveChg(b) - isActiveChg(a)) || (b.planned || '').localeCompare(a.planned || ''));
    return `${subHead('🔧 Changes', 'newChg', 'Change')}
      <p class="muted small">Change requests (need approval) and change notifications (just informing). Tap one for an email draft.</p>
      ${C.length ? `<div class="list">${C.map((c) => `<button class="item" data-act="editChg" data-v="${c.id}"><div class="row"><b class="ref">${esc(c.ref)}</b><span class="grow">${esc(c.title)}</span><span class="st ${c.status === 'Verified' || c.status === 'Implemented' ? 'ok' : c.status === 'Rolled back' || c.status === 'Rejected' ? 'bad' : ''}">${esc(c.status)}</span></div><div class="meta"><span>${esc(c.kind || 'Approval')}</span>${c.system ? `<span>${esc(c.system)}</span>` : ''}${c.client ? `<span class="tag alt">${esc(c.client)}</span>` : ''}${c.planned ? `<span>📅 ${fShort(c.planned)}</span>` : ''}${c.backup ? '<span>💾 backup</span>' : ''}</div></button>`).join('')}</div>` : '<div class="empty">No changes yet.</div>'}`;
  }
  const chgText = (c) => `${c.kind === 'Notification' ? 'Change notification' : 'Change request'}: ${c.ref} — ${c.title}\n\nSystem: ${c.system || '-'}\nClient: ${c.client || '-'}\nPlanned date: ${c.planned ? fDate(c.planned) : '-'}\nStatus: ${c.status}\nBackup taken: ${c.backup ? 'Yes' : 'No'}\n\nRollback plan:\n${c.rollback || '-'}\n\nNotes:\n${c.notes || '-'}`;
  function editChg(id) {
    const ex = id ? S().changes.find((x) => x.id === id) : null;
    formSheet({
      title: ex ? `${ex.ref} · Change` : 'New change', value: ex || { title: '', kind: 'Approval', status: 'Draft', system: '', client: '', planned: '', implemented: '', backup: false, rollback: '', notes: '' },
      fields: [
        { k: 'title', label: 'What is changing', type: 'text', req: true, focus: !ex },
        { k: 'kind', label: 'Type', type: 'chips', opts: ['Approval', 'Notification'] },
        { k: 'status', label: 'Status', type: 'chips', opts: St.CHANGE_STATUS },
        { k: 'system', label: 'System', type: 'text', half: true }, { k: 'client', label: 'Client', type: 'list', opts: S().settings.clients, half: true },
        { k: 'planned', label: 'Planned date', type: 'date', half: true }, { k: 'implemented', label: 'Done on', type: 'date', half: true },
        { k: 'backup', label: 'Backup taken', type: 'toggle' },
        { k: 'rollback', label: 'Rollback plan', type: 'textarea', rows: 2, more: true }, { k: 'notes', label: 'Notes', type: 'textarea', rows: 2, more: true }
      ], openMore: !!(ex && (ex.rollback || ex.notes)),
      extra: [{ act: 'chgMail', label: '✉️ Email draft', fn: (v) => { location.href = 'mailto:?subject=' + encodeURIComponent((v.kind === 'Notification' ? 'Change notification: ' : 'Change request: ') + v.title) + '&body=' + encodeURIComponent(chgText(Object.assign({ ref: ex ? ex.ref : 'CHG-new' }, v))); } }, { act: 'chgCopy', label: '📋 Copy text', fn: (v) => copy(chgText(Object.assign({ ref: ex ? ex.ref : 'CHG-new' }, v))) }],
      save: (v) => {
        if (v.status === 'Implemented' && !v.implemented) v.implemented = St.today();
        if (ex) Object.assign(ex, v); else S().changes.push(Object.assign({ id: St.uid(), ref: St.nextRef('change', 'CHG'), created: St.today() }, v));
        addKnown('', v.client); St.save(); closeSheet(); render(); toast('Saved ✓');
      },
      del: ex ? () => { S().changes.splice(S().changes.indexOf(ex), 1); St.save(); render(); toast('Deleted', () => { S().changes.push(ex); St.save(); render(); }); } : null
    });
  }

  function vIncidents() {
    const I = S().incidents.slice().sort((a, b) => (isOpenInc(b) - isOpenInc(a)) || (b.start || '').localeCompare(a.start || ''));
    return `${subHead('🚨 Incidents & RCA', 'newInc', 'Incident')}
      ${I.length ? `<div class="list">${I.map((i) => `<button class="item" data-act="editInc" data-v="${i.id}"><div class="row"><b class="ref">${esc(i.ref)}</b><span class="grow">${esc(i.title)}</span><span class="sev s-${(i.severity || 'Medium').toLowerCase()}">${esc(i.severity || 'Medium')}</span></div><div class="meta"><span class="st ${isOpenInc(i) ? 'bad' : 'ok'}">${esc(i.status)}</span>${i.start ? `<span>🕒 ${fDT(i.start)}</span>` : ''}${i.client ? `<span class="tag alt">${esc(i.client)}</span>` : ''}${i.rootCause ? '<span>✓ RCA</span>' : ''}</div></button>`).join('')}</div>` : '<div class="empty">No incidents. 🙌</div>'}`;
  }
  const rcaText = (i) => `RCA: ${i.ref} — ${i.title}\nSeverity: ${i.severity}   Status: ${i.status}${i.client ? '   Client: ' + i.client : ''}\nStarted: ${i.start ? i.start.replace('T', ' ') : '-'}   Resolved: ${i.end ? i.end.replace('T', ' ') : '-'}\n\nWhat happened:\n${i.summary || '-'}\n\nRoot cause:\n${i.rootCause || '-'}\n\nFix:\n${i.fix || '-'}\n\nFollow-ups:\n${i.followups || '-'}\n\nLessons learned:\n${i.lessons || '-'}`;
  function editInc(id) {
    const ex = id ? S().incidents.find((x) => x.id === id) : null;
    formSheet({
      title: ex ? `${ex.ref} · Incident` : 'New incident', value: ex || { title: '', severity: 'Medium', status: 'Open', client: '', start: nowDT(), end: '', summary: '', rootCause: '', fix: '', followups: '', lessons: '' },
      fields: [
        { k: 'title', label: 'What happened (short)', type: 'text', req: true, focus: !ex },
        { k: 'severity', label: 'Severity', type: 'chips', opts: SEV, tone: (x) => 'sv-' + x.toLowerCase() },
        { k: 'status', label: 'Status', type: 'chips', opts: St.INC_STATUS },
        { k: 'start', label: 'Started', type: 'datetime' }, { k: 'end', label: 'Resolved', type: 'datetime', hint: 'leave empty while open' },
        { k: 'summary', label: 'Summary', type: 'textarea', rows: 2 },
        { k: 'client', label: 'Client', type: 'list', opts: S().settings.clients, more: true },
        { k: 'rootCause', label: 'Root cause', type: 'textarea', rows: 2, more: true }, { k: 'fix', label: 'Fix', type: 'textarea', rows: 2, more: true },
        { k: 'followups', label: 'Follow-ups', type: 'textarea', rows: 2, more: true }, { k: 'lessons', label: 'Lessons learned', type: 'textarea', rows: 2, more: true }
      ], moreLabel: 'RCA details (root cause, fix, lessons)', openMore: !!(ex && (ex.rootCause || ex.fix || ex.status === 'Resolved')),
      extra: [{ act: 'rca', label: '📋 Copy RCA write-up', fn: (v) => copy(rcaText(Object.assign({ ref: ex ? ex.ref : 'INC-new' }, v)), 'RCA copied ✓') }],
      save: (v) => {
        if (['Resolved', 'Closed'].includes(v.status) && !v.end) v.end = nowDT();
        if (ex) Object.assign(ex, v); else S().incidents.push(Object.assign({ id: St.uid(), ref: St.nextRef('incident', 'INC'), created: St.today() }, v));
        addKnown('', v.client); St.save(); closeSheet(); render(); toast('Saved ✓');
      },
      del: ex ? () => { S().incidents.splice(S().incidents.indexOf(ex), 1); St.save(); render(); toast('Deleted', () => { S().incidents.push(ex); St.save(); render(); }); } : null
    });
  }

  let snipQ = '';
  function vSnippets() {
    const q = snipQ.toLowerCase();
    const L = S().snippets.filter((x) => !q || [x.title, x.code, x.tool, x.notes].join(' ').toLowerCase().includes(q));
    return `${subHead('📋 Snippets', 'newSnip', 'Snippet')}
      <p class="muted small">Commands, queries and config you reuse. One tap copies. Don't save passwords, tokens or internal IPs.</p>
      ${S().snippets.length > 4 ? `<input id="snipSearch" class="search full" placeholder="🔍 Search snippets" value="${esc(snipQ)}">` : ''}
      ${L.length ? `<div class="list">${L.map((x) => `<div class="snip"><div class="row"><button class="grow left" data-act="editSnip" data-v="${x.id}"><b>${esc(x.title)}</b>${x.tool ? ` <span class="tag">${esc(x.tool)}</span>` : ''}</button><button class="ghost sm" data-act="snipCopy" data-v="${x.id}">Copy</button></div><pre>${esc(x.code)}</pre>${x.notes ? `<small class="muted">${esc(x.notes)}</small>` : ''}</div>`).join('')}</div>` : '<div class="empty">No snippets yet.</div>'}`;
  }
  function editSnip(id) {
    const ex = id ? S().snippets.find((x) => x.id === id) : null;
    formSheet({
      title: ex ? 'Snippet' : 'New snippet', value: ex || { title: '', tool: '', lang: '', code: '', notes: '' },
      fields: [{ k: 'title', label: 'Name', type: 'text', req: true, focus: !ex, ph: 'e.g. Restart the agent' }, { k: 'code', label: 'Command / query / config', type: 'code', req: true, rows: 4 }, { k: 'tool', label: 'Tool', type: 'list', opts: S().settings.tools, half: true }, { k: 'lang', label: 'Language', type: 'text', ph: 'bash, sql…', half: true }, { k: 'notes', label: 'Notes', type: 'textarea', rows: 2 }],
      check: (v) => {
        if (SECRET_RE.test(v.code + ' ' + v.notes) && !v._ok) {
          if (!confirm('This looks like it may contain a password, token, key or internal IP.\n\nThe site is public even though your data is not — save anyway?')) return false;
        }
        return true;
      },
      save: (v) => {
        if (ex) Object.assign(ex, v); else S().snippets.push(Object.assign({ id: St.uid(), created: Date.now() }, v));
        St.save(); closeSheet(); render(); toast('Saved ✓');
      },
      del: ex ? () => { S().snippets.splice(S().snippets.indexOf(ex), 1); St.save(); render(); toast('Deleted', () => { S().snippets.push(ex); St.save(); render(); }); } : null
    });
  }

  function vChecklist() {
    const I = S().checklist.items;
    return `${subHead('☑️ Shift checklist')}
      <p class="muted small">Things to check at the start of every shift. They show on the Today screen and the ticks reset each day.</p>
      <div class="card"><div class="addrow"><input id="ckNew" placeholder="Add an item, e.g. Check disconnected agents" maxlength="140"><button class="primary" data-act="ckAdd">Add</button></div>
      <div class="list tight">${I.map((x, i) => `<div class="ck-edit"><span class="grow">${esc(x.text)}${x.group ? ` <small class="muted">· ${esc(x.group)}</small>` : ''}</span><button class="icon sm" data-act="ckUp" data-v="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Move up">↑</button><button class="icon sm" data-act="ckDel" data-v="${i}" aria-label="Remove">×</button></div>`).join('') || '<p class="muted small">No items yet.</p>'}</div></div>`;
  }

  function vSettings() {
    const s = S().settings, lockOn = St.lockOn(), theme = document.documentElement.dataset.theme;
    const tagList = (key) => `<div class="chips">${s[key].map((t, i) => `<span class="chip on removable">${esc(t)}<button data-act="rmList" data-k="${key}" data-v="${i}" aria-label="Remove ${esc(t)}">×</button></span>`).join('')}<button class="chip add" data-act="addList" data-k="${key}">＋ Add</button></div>`;
    return `${subHead('⚙️ Settings & data')}
      <div class="card set">
        <div class="set-title">Your data</div>
        <button class="set-row" data-act="upload"><span>⬆️ Upload Excel or backup</span><small>Your own daily-log Excel, a Karya export or a backup · duplicates are skipped</small></button>
        <button class="set-row" data-act="dlAll"><span>⬇️ Download everything (Excel)</span><small>Log, tasks, learning, changes, incidents, snippets, checklist</small></button>
        <div class="set-row two"><button class="ghost sm" data-act="dlWeek">This week (Excel)</button><button class="ghost sm" data-act="dlMonth">This month (Excel)</button></div>
        <button class="set-row" data-act="dlJson"><span>💾 Download backup</span><small>${lockOn ? 'Encrypted — needs your PIN/password to restore' : 'Do this every week or two'}</small></button>
      </div>
      <div class="card set">
        <div class="set-title">App lock</div>
        ${lockOn ? `<p class="set-note">🔒 On — your entries are encrypted in this browser.</p>
          <label class="set-inline">Lock after <select id="lockMins">${[1, 5, 15, 30].map((m) => `<option value="${m}" ${(+s.lockMins || 5) === m ? 'selected' : ''}>${m} min</option>`).join('')}</select> of no use</label>
          <div class="set-row two"><button class="ghost sm" data-act="lockNow">Lock now</button><button class="ghost sm" data-act="lockOff">Turn off</button></div>`
        : `<button class="set-row" data-act="lockSetup"><span>🔒 Turn on app lock</span><small>4-digit PIN or password · encrypts everything (AES-256)</small></button>`}
      </div>
      <div class="card set">
        <div class="set-title">You</div>
        <label class="field"><span class="flabel">Your first name <span class="muted">(only for the greeting)</span></span><input id="setName" value="${esc(s.name)}" maxlength="30"></label>
        <label class="field toggle"><input type="checkbox" id="setWeekends" ${s.weekends ? 'checked' : ''}><span class="sw"></span><span>I work weekends (counts them in the streak)</span></label>
        <div class="flabel" style="margin-top:14px">Theme</div>
        <div class="seg"><button class="${theme === 'dark' ? 'on' : ''}" data-act="theme" data-v="dark">🌙 Dark</button><button class="${theme === 'light' ? 'on' : ''}" data-act="theme" data-v="light">☀️ Light</button></div>
      </div>
      <div class="card set"><div class="set-title">Tools / areas</div>${tagList('tools')}<div class="set-title" style="margin-top:16px">Clients / projects</div>${tagList('clients')}</div>
      <div class="card set">
        <div class="set-title">Other</div>
        <button class="set-row" data-act="demo"><span>🧪 Load sample data</span><small>See how Karya looks when full — replaces what's here</small></button>
        <button class="set-row danger-text" data-act="erase"><span>🗑 Erase everything</span></button>
        <p class="muted small">Karya runs only in your browser: no login, no server, nothing is sent anywhere. Clearing browser data deletes it — keep a backup. Don't store passwords, tokens or keys.</p>
        <p class="muted small">Keys (laptop): N add · L log · T task · S stand-up · / search · 1–4 screens · Esc close</p>
      </div>`;
  }

  /* ---------- add menu ---------- */
  function addMenu() {
    const tiles = [['addLogQuick', '✍️', 'Work done', 'Log what you did'], ['newTask', '✅', 'Task', 'Something to do'], ['newLearn', '💡', 'Learning', 'A topic to learn'], ['newChg', '🔧', 'Change', 'Request or notification'], ['newInc', '🚨', 'Incident', 'Track it + RCA'], ['newSnip', '📋', 'Snippet', 'Command to reuse']];
    sheet(`<h3>What do you want to add?</h3><div class="addgrid">${tiles.map(([a, e, t, d]) => `<button class="addtile" data-act="${a}"><span>${e}</span><b>${t}</b><small>${d}</small></button>`).join('')}</div>`, {});
  }

  /* ---------- files ---------- */
  function upload() { $('#fileIn').click(); }
  async function handleFile(file) {
    if (!file) return;
    try {
      const head = await file.slice(0, 1).text();
      if (file.name.toLowerCase().endsWith('.json') || head === '{') {
        const text = await file.text();
        const r = await St.readBackup(text);
        if (r.needSecret) return askSecret(r.kind, 'This backup is locked', 'Enter the PIN or password that was on when the backup was made.', async (sec) => { const x = await St.readBackup(text, sec); if (x.wrong) return false; restoreChoice(x.data); return true; });
        return restoreChoice(r.data);
      }
      const p = St.readWorkbook(new Uint8Array(await file.arrayBuffer()));
      const n = p.logs.length + p.tasks.length + p.learning.length + p.changes.length + p.incidents.length + p.snippets.length + p.checklist.length;
      if (!n) { toast('No Karya columns found in that file'); return; }
      sheet(`<h3>Upload "${esc(file.name)}"</h3><p class="muted">Found:</p><ul class="found">${p.sheets.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        <div class="btns wrap"><button class="ghost" data-act="closeSheet">Cancel</button><span class="grow"></span><button class="ghost danger-text" data-act="rep">Replace all my data</button><button class="primary" data-act="add">Add to my data</button></div>`, {
        add: () => done(St.applyImport(p, 'merge')),
        rep: () => confirmBox('Replace everything?', 'Your current data in this browser is replaced by this file. Download a backup first if unsure.', 'Replace', true, () => done(St.applyImport(p, 'replace')))
      });
    } catch (e) { console.warn(e); toast('Could not read that file'); }
    function done(a) { closeSheet(); render(); const parts = Object.entries(a).filter(([, v]) => v).map(([k, v]) => `${v} ${k}`); toast(parts.length ? 'Added: ' + parts.join(', ') : 'Nothing new — all already here'); }
  }
  function restoreChoice(d) {
    sheet(`<h3>Restore backup</h3><p class="muted">${plural(d.logs.length, 'log entry', 'log entries')}, ${plural(d.tasks.length, 'task')}, ${plural(d.changes.length, 'change')}, ${plural(d.incidents.length, 'incident')}.</p>
      <div class="btns wrap"><button class="ghost" data-act="closeSheet">Cancel</button><span class="grow"></span><button class="ghost danger-text" data-act="rep">Replace all</button><button class="primary" data-act="add">Add missing items</button></div>`, {
      add: () => { const a = St.mergeData(d); closeSheet(); render(); toast(`Added ${a.logs} entries, ${a.tasks} tasks`); },
      rep: () => confirmBox('Replace everything?', 'Your current data in this browser is replaced by the backup.', 'Replace', true, () => { St.replaceAll(d); render(); toast('Backup restored ✓'); })
    });
  }

  /* ---------- app lock ---------- */
  function lockSetup() {
    let kind = 'pin';
    const draw = () => sheet(`<h3>Turn on app lock</h3>
      <div class="seg"><button class="${kind === 'pin' ? 'on' : ''}" data-act="k" data-v="pin">4-digit PIN</button><button class="${kind === 'pass' ? 'on' : ''}" data-act="k" data-v="pass">Password</button></div>
      <label class="field"><span class="flabel">${kind === 'pin' ? 'Choose a PIN' : 'Choose a password (8+ characters)'}</span><input id="s1" type="password" ${kind === 'pin' ? 'inputmode="numeric" maxlength="4"' : ''} autocomplete="new-password" autofocus></label>
      <label class="field"><span class="flabel">Type it again</span><input id="s2" type="password" ${kind === 'pin' ? 'inputmode="numeric" maxlength="4"' : ''} autocomplete="new-password"></label>
      <p class="muted small">⚠️ Forget it and your data can't be opened — only erased. A password is stronger than a PIN.</p>
      <div class="btns"><span class="grow"></span><button class="ghost" data-act="closeSheet">Cancel</button><button class="primary" data-act="ok">Turn on</button></div>`, {
      k: (b) => { kind = b.dataset.v; draw(); },
      ok: async (b) => {
        const a = $('#s1').value, c = $('#s2').value;
        if (kind === 'pin' && !/^\d{4}$/.test(a)) return toast('PIN must be 4 digits');
        if (kind === 'pass' && a.length < 8) return toast('Use at least 8 characters');
        if (a !== c) return toast("They don't match");
        b.disabled = true; b.textContent = 'Encrypting…';
        await St.enableLock(a, kind); closeSheet(); render(); toast('🔒 App lock is on');
      }
    });
    draw();
  }
  function askSecret(kind, title, body, check) {
    sheet(`<h3>${esc(title)}</h3><p class="muted">${esc(body)}</p><input id="sx" type="password" ${kind === 'pin' ? 'inputmode="numeric" maxlength="4"' : ''} autofocus><div class="btns"><span class="grow"></span><button class="ghost" data-act="closeSheet">Cancel</button><button class="primary" data-act="ok">OK</button></div>`, {
      ok: async (b) => { b.disabled = true; const ok = await check($('#sx').value); if (!ok) { b.disabled = false; toast('Wrong PIN / password'); } }
    });
  }
  let pin = '', fails = 0, waitUntil = 0, busy = false;
  function showLock() {
    closeSheet();
    const L = $('#lock'), kind = St.lockKind(); pin = '';
    document.body.classList.add('locked');
    L.innerHTML = `<div class="lock-box"><img src="icon.svg" alt="" class="lock-logo"><h2>Karya is locked</h2>
      ${kind === 'pin' ? `<div class="dots" id="dots">${'<i></i>'.repeat(4)}</div><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-act="pin" data-v="${n}">${n}</button>`).join('')}<span></span><button data-act="pin" data-v="0">0</button><button data-act="pinDel" aria-label="Delete">⌫</button></div>`
      : `<input id="lockPass" type="password" placeholder="Password" autocomplete="current-password"><button class="primary wide" data-act="passGo">Unlock</button>`}
      <p class="muted small" id="lockMsg">&nbsp;</p><button class="linkbtn small" data-act="forgot">Forgot? Erase and start again</button></div>`;
    L.classList.add('open');
    const p = $('#lockPass'); if (p) setTimeout(() => p.focus(), 60);
  }
  function drawDots(state) { const d = $('#dots'); if (!d) return; d.className = 'dots ' + (state || ''); [...d.children].forEach((x, i) => x.classList.toggle('on', i < pin.length)); }
  async function tryUnlock(secret) {
    if (busy) return;
    if (Date.now() < waitUntil) { $('#lockMsg').textContent = `Too many tries — wait ${Math.ceil((waitUntil - Date.now()) / 1000)}s`; pin = ''; drawDots(); return; }
    busy = true; $('#lockMsg').textContent = 'Unlocking…';
    const ok = await St.unlock(secret); busy = false;
    if (ok) { fails = 0; $('#lock').classList.remove('open'); $('#lock').innerHTML = ''; document.body.classList.remove('locked'); lastActive = Date.now(); applyTheme(); render(); return; }
    fails++; if (fails >= 5) waitUntil = Date.now() + 30000 * (fails - 4);
    $('#lockMsg').textContent = fails >= 5 ? 'Too many tries — wait a bit' : 'Wrong ' + (St.lockKind() === 'pin' ? 'PIN' : 'password');
    pin = ''; drawDots('shake'); const p = $('#lockPass'); if (p) { p.value = ''; p.focus(); }
  }
  function doLock() { St.lock(); showLock(); }
  let lastActive = Date.now(), hiddenAt = 0;
  const lockMs = () => (+S().settings.lockMins || 5) * 60000;
  ['pointerdown', 'keydown', 'scroll'].forEach((e) => addEventListener(e, () => { lastActive = Date.now(); }, { passive: true, capture: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (St.lockOn() && !St.isLocked() && hiddenAt && Date.now() - hiddenAt > lockMs()) doLock();
  });
  setInterval(() => { if (St.lockOn() && !St.isLocked() && Date.now() - lastActive > lockMs()) doLock(); }, 15000);

  /* ---------- theme ---------- */
  function applyTheme(t) {
    t = t || localStorage.getItem('karya.theme') || 'dark';
    document.documentElement.dataset.theme = t;
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'light' ? '#f5f7fa' : '#0b0d10';
  }

  /* ---------- actions ---------- */
  const acts = {
    go: (b) => go(b.dataset.v), closeSheet, add: addMenu, lockNow: doLock,
    onboarded: () => { S().settings.onboarded = true; St.save(); render(); },
    demo: () => confirmBox('Load sample data?', 'It replaces what is in this browser now. Use Erase everything later to clear it.', 'Load sample', true, () => { const n = S().settings.name; St.demo(); S().settings.name = n; S().settings.onboarded = true; St.save(); go('today'); toast('Sample data loaded'); }),
    upload,
    // today
    day: (b) => { const d = St.addDays(day, +b.dataset.v); if (d <= St.today()) { day = d; render(); } },
    pickDay: () => { const i = $('#dayPick'); try { i.showPicker(); } catch (e) { i.focus(); i.click(); } },
    dTool: (b) => { draft.tool = draft.tool === b.dataset.v ? '' : b.dataset.v; $$('#toolChips .chip[data-act=dTool]').forEach((c) => c.classList.toggle('on', c.dataset.v === draft.tool)); },
    dMin: (b) => { const m = +b.dataset.v; draft.min = draft.min === m ? 0 : m; $$('#minChips .chip').forEach((c) => c.classList.toggle('on', +c.dataset.v === draft.min)); },
    dClient: (b) => { draft.client = draft.client === b.dataset.v ? '' : b.dataset.v; $$('#clientChips .chip[data-act=dClient]').forEach((c) => c.classList.toggle('on', c.dataset.v === draft.client)); },
    dMore: () => { keepDraft(); draft.more = !draft.more; render(); },
    newTool: () => { keepDraft(); askName('New tool / area', 'e.g. SIEM, Firewall, Client call', (v) => { addKnown(v, ''); St.save(); draft.tool = v; render(); }); },
    newClient: () => { keepDraft(); askName('New client / project', 'Short name', (v) => { addKnown('', v); St.save(); draft.client = v; render(); }); },
    addLog, addLogQuick: () => { closeSheet(); day = St.today(); go('today'); $('#logText').focus(); },
    editLog: (b) => editLog(b.dataset.v),
    ckToggle: () => { checkOpen = !checkOpen; render(); },
    ckTick: (b) => { const d = St.today(); const arr = S().checklist.done[d] = S().checklist.done[d] || []; const i = arr.indexOf(b.dataset.v); if (i >= 0) arr.splice(i, 1); else arr.push(b.dataset.v); Object.keys(S().checklist.done).forEach((k) => { if (k < St.addDays(d, -30)) delete S().checklist.done[k]; }); St.save(); render(); },
    // tasks
    tick: (b) => tick(b.dataset.v), editTask: (b) => editTask(b.dataset.v), newTask: () => { closeSheet(); editTask(null, { due: App.qtDue || '' }); },
    quickTask, qtDue: (b) => { App.qtDue = b.dataset.v; $$('#qtDue .chip[data-act=qtDue]').forEach((c) => c.classList.toggle('on', c.dataset.v === App.qtDue)); $('#quickTask').focus(); },
    tFilter: (b) => { taskF.status = b.dataset.v; render(); }, tView: () => { taskF.view = taskF.view === 'board' ? 'list' : 'board'; render(); },
    // reports
    rKind: (b) => { rep.kind = b.dataset.v; render(); },
    rCopy: () => copy($('#repText').value),
    rXlsx: () => { const [a, b] = repRange(); St.exportXLSX(`Karya-${a}_to_${b}.xlsx`, { start: a, end: b }); toast('Excel downloaded'); },
    rMail: () => { const [a, b] = repRange(); const subj = rep.kind === 'standup' ? 'Stand-up ' + fShort(a) : rep.kind === 'eod' ? 'End of day update ' + fShort(a) : `Work report ${fShort(a)} – ${fShort(b)}`; location.href = 'mailto:?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent($('#repText').value.slice(0, 1800)); },
    rShare: async () => { try { await navigator.share({ title: 'Work report', text: $('#repText').value }); } catch (e) { /* cancelled */ } },
    // more
    hDay: (b) => { hist.day = hist.day === b.dataset.v ? '' : b.dataset.v; if (hist.day) hist.range = 'all'; render(); },
    hRange: (b) => { hist.range = b.dataset.v; hist.day = ''; render(); }, hLearned: () => { hist.learned = !hist.learned; render(); },
    newLearn: () => { closeSheet(); editLearn(null); }, editLearn: (b) => editLearn(b.dataset.v),
    newChg: () => { closeSheet(); editChg(null); }, editChg: (b) => editChg(b.dataset.v),
    newInc: () => { closeSheet(); editInc(null); }, editInc: (b) => editInc(b.dataset.v),
    newSnip: () => { closeSheet(); editSnip(null); }, editSnip: (b) => editSnip(b.dataset.v),
    snipCopy: (b) => { const x = S().snippets.find((y) => y.id === b.dataset.v); if (x) copy(x.code); },
    ckAdd: () => { const i = $('#ckNew'); const t = i.value.trim(); if (!t) return; S().checklist.items.push({ id: St.uid(), text: t, group: '' }); St.save(); render(); $('#ckNew').focus(); },
    ckDel: (b) => { const it = S().checklist.items.splice(+b.dataset.v, 1)[0]; St.save(); render(); toast('Removed', () => { S().checklist.items.splice(+b.dataset.v, 0, it); St.save(); render(); }); },
    ckUp: (b) => { const i = +b.dataset.v, a = S().checklist.items; [a[i - 1], a[i]] = [a[i], a[i - 1]]; St.save(); render(); },
    // settings
    dlAll: () => { St.exportXLSX(`Karya-all-${St.today()}.xlsx`); toast('Excel downloaded'); },
    dlWeek: () => { const w = St.week(0); St.exportXLSX(`Karya-week-${w.start}.xlsx`, w); toast('Excel downloaded'); },
    dlMonth: () => { const m = St.month(0); St.exportXLSX(`Karya-month-${m.start.slice(0, 7)}.xlsx`, m); toast('Excel downloaded'); },
    dlJson: async () => { download(`Karya-backup-${St.today()}.json`, await St.backupJson(), 'application/json'); toast('Backup downloaded'); },
    lockSetup,
    lockOff: () => confirmBox('Turn off app lock?', 'Your entries will be stored without encryption in this browser.', 'Turn off', true, async () => { await St.disableLock(); render(); toast('App lock is off'); }),
    theme: (b) => { localStorage.setItem('karya.theme', b.dataset.v); applyTheme(b.dataset.v); render(); },
    rmList: (b) => { const arr = S().settings[b.dataset.k]; const it = arr.splice(+b.dataset.v, 1)[0]; St.save(); render(); toast(`Removed ${it}`, () => { arr.splice(+b.dataset.v, 0, it); St.save(); render(); }); },
    addList: (b) => askName(b.dataset.k === 'tools' ? 'New tool / area' : 'New client / project', 'Short name', (v) => { b.dataset.k === 'tools' ? addKnown(v, '') : addKnown('', v); St.save(); render(); }),
    erase: () => confirmBox('Erase everything?', 'All your entries, tasks and settings in this browser are deleted. This cannot be undone.', 'Erase everything', true, async () => { await St.eraseAll(); St.load(); draft = { text: '', tool: '', min: 0, client: '', ref: '', learned: '', task: '', more: false }; go('today'); toast('Everything erased'); }),
    // misc
    undo: () => { const u = App._undo; App._undo = null; $('#toast').classList.remove('show'); if (u) u(); },
    pin: (b) => { if (pin.length >= 4) return; pin += b.dataset.v; drawDots(); if (pin.length === 4) tryUnlock(pin); },
    pinDel: () => { pin = pin.slice(0, -1); drawDots(); },
    passGo: () => tryUnlock($('#lockPass').value),
    forgot: () => { $('#lock .lock-box').innerHTML = `<h2>Erase and start again?</h2><p class="muted">Without the ${St.lockKind() === 'pin' ? 'PIN' : 'password'} your data can't be opened. Erasing deletes it from this browser; you can then upload a backup or Excel.</p><div class="btns"><button class="ghost" data-act="backLock">Go back</button><span class="grow"></span><button class="danger" data-act="eraseLock">Erase everything</button></div>`; },
    backLock: showLock,
    eraseLock: async () => { await St.eraseAll(); St.load(); $('#lock').classList.remove('open'); $('#lock').innerHTML = ''; document.body.classList.remove('locked'); go('today'); toast('Erased. Fresh start ✓'); }
  };

  /* ---------- events ---------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    const a = b.dataset.act;
    if (b.closest('#sheet') && sheetActs[a]) { e.preventDefault(); sheetActs[a](b); return; }
    if (acts[a]) { e.preventDefault(); acts[a](b); }
  });
  document.addEventListener('change', (e) => {
    const id = e.target.id;
    if (id === 'dayPick' && e.target.value) { day = e.target.value > St.today() ? St.today() : e.target.value; render(); }
    if (id === 'rA' || id === 'rB') { rep[id === 'rA' ? 'a' : 'b'] = e.target.value; render(); }
    if (id === 'fileIn') { handleFile(e.target.files[0]); e.target.value = ''; }
    if (id === 'lockMins') { S().settings.lockMins = +e.target.value; St.save(); toast('Saved ✓'); }
    if (id === 'setName') { S().settings.name = e.target.value.trim(); St.save(); toast('Saved ✓'); }
    if (id === 'setWeekends') { S().settings.weekends = e.target.checked; St.save(); }
    if (id === 'histTool') { hist.tool = e.target.value; render(); }
  });
  let searchTimer;
  document.addEventListener('input', (e) => {
    const id = e.target.id;
    if (e.target.tagName === 'TEXTAREA') autoGrow(e.target);
    const live = { taskSearch: (v) => { taskF.q = v; }, histSearch: (v) => { hist.q = v; }, snipSearch: (v) => { snipQ = v; } };
    if (live[id]) { live[id](e.target.value); clearTimeout(searchTimer); searchTimer = setTimeout(() => { const pos = e.target.selectionStart; render(); const el = $('#' + id); if (el) { el.focus(); el.setSelectionRange(pos, pos); } }, 220); }
    if (id === 'lockPass') $('#lockMsg').innerHTML = '&nbsp;';
  });
  document.addEventListener('keydown', (e) => {
    const id = e.target.id, tag = e.target.tagName;
    if (document.body.classList.contains('locked')) {
      if (St.lockKind() === 'pin' && /^\d$/.test(e.key)) acts.pin({ dataset: { v: e.key } });
      else if (St.lockKind() === 'pin' && e.key === 'Backspace') acts.pinDel();
      else if (id === 'lockPass' && e.key === 'Enter') tryUnlock(e.target.value);
      return;
    }
    if (e.key === 'Escape' && $('#sheet').classList.contains('open')) { closeSheet(); return; }
    if (id === 'logText' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); addLog(); return; }
    if (id === 'quickTask' && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); quickTask(); return; }
    if (id === 'ckNew' && e.key === 'Enter') { e.preventDefault(); acts.ckAdd(); return; }
    if (id === 'stepIn' && e.key === 'Enter') { e.preventDefault(); sheetActs.stepAdd(); return; }
    if (['nName', 's2', 'sx'].includes(id) && e.key === 'Enter') { e.preventDefault(); const ok = $('#sheet [data-act=ok]'); if (ok) ok.click(); return; }
    if ($('#sheet').classList.contains('open') && e.key === 'Enter' && (e.ctrlKey || e.metaKey) && sheetActs.fSave) { e.preventDefault(); sheetActs.fSave(); return; }
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || e.ctrlKey || e.metaKey || e.altKey || $('#sheet').classList.contains('open')) return;
    const k = e.key.toLowerCase();
    if (k === 'n') { e.preventDefault(); addMenu(); }
    else if (k === 'l') { e.preventDefault(); acts.addLogQuick(); }
    else if (k === 't') { e.preventDefault(); editTask(null); }
    else if (k === 's') { e.preventDefault(); rep.kind = 'standup'; go('reports'); }
    else if (k === '/') { e.preventDefault(); go('more/history'); $('#histSearch').focus(); }
    else if (/^[1-4]$/.test(k)) go(TABS[+k - 1]);
  });
  // board drag & drop
  document.addEventListener('dragstart', (e) => { const c = e.target.closest && e.target.closest('[data-drag]'); if (c) e.dataTransfer.setData('text/karya-task', c.dataset.drag); });
  document.addEventListener('dragover', (e) => { if (St.isLocked()) return; e.preventDefault(); const col = e.target.closest && e.target.closest('[data-drop]'); $$('.col.over').forEach((c) => c !== col && c.classList.remove('over')); if (col) col.classList.add('over'); });
  document.addEventListener('drop', (e) => {
    if (St.isLocked()) return; e.preventDefault();
    const id = e.dataTransfer.getData('text/karya-task'), col = e.target.closest && e.target.closest('[data-drop]');
    if (id && col) { const t = S().tasks.find((x) => x.id === id); if (t) { setStatus(t, col.dataset.drop); render(); toast(`${ref(t)} → ${t.status}`); } return; }
    if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
  });
  addEventListener('hashchange', () => { const h = location.hash.replace('#', ''); if (h && h !== route && TABS.includes(h.split('/')[0])) { route = h; render(); } });

  /* ---------- start ---------- */
  window.App = { toast, _undo: null, qtDue: '' };
  applyTheme();
  const h0 = location.hash.replace('#', '');
  if (h0 && TABS.includes(h0.split('/')[0])) route = h0;
  const st = St.load();
  if (St.isLocked()) { frame(); showLock(); } else { if (!S().settings.tools || !S().settings.tools.length) S().settings.tools = St.DEFAULT_TOOLS.slice(); render(); if (st === 'migrated') toast('Your entries were moved over ✓'); }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
