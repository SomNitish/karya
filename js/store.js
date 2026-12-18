/* Karya — data, storage, Excel import/export. Everything stays in this browser. */
(function () {
  'use strict';
  const KEY = 'karya.v1';

  /* ---------- utils ---------- */
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const today = () => iso(new Date());
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
  const isWeekend = (s) => { const w = parse(s).getDay(); return w === 0 || w === 6; };

  const DEFAULT_TOOLS = ['Automation', 'SIEM', 'EDR', 'Ticketing', 'Scripting', 'Infra', 'Docs', 'Meeting', 'Other'];
  const STATUSES = ['To do', 'In progress', 'Waiting', 'Done'];
  const PRIORITIES = ['P1', 'P2', 'P3', 'P4'];
  const CHANGE_STATUS = ['Draft', 'Submitted', 'Approved', 'Implemented', 'Verified', 'Rolled back', 'Rejected'];
  const INC_STATUS = ['Open', 'Investigating', 'Mitigated', 'Resolved', 'Closed'];
  const LEARN_STATUS = ['To learn', 'Learning', 'Done'];

  const blank = () => ({
    v: 1,
    settings: { name: '', theme: 'dark', tools: DEFAULT_TOOLS.slice(), clients: [], taskPrefix: 'T', weekends: false, onboarded: false, lockMins: 5 },
    logs: [], tasks: [], learning: [], changes: [], incidents: [], snippets: [],
    checklist: { items: [], done: {} },
    seq: { task: 0, change: 0, incident: 0 }
  });
  let S = blank();

  /* ---------- storage + app lock (AES-256-GCM, key from PBKDF2-SHA256) ---------- */
  const LOCK = 'karya.v1.lock', ITER = 600000;
  let key = null, meta = null, saving = Promise.resolve();
  const te = new TextEncoder(), td = new TextDecoder();
  function b64(buf) { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
  function unb64(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  async function derive(secret, salt, it) {
    const base = await crypto.subtle.importKey('raw', te.encode(secret), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(salt), iterations: it, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function seal(k, obj) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, te.encode(JSON.stringify(obj))); return { iv: b64(iv), ct: b64(ct) }; }
  async function unseal(k, rec) { const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(rec.iv) }, k, unb64(rec.ct)); return JSON.parse(td.decode(pt)); }
  const lockRec = () => { try { return JSON.parse(localStorage.getItem(LOCK) || 'null'); } catch (e) { return null; } };

  function normalize(d) {
    const b = blank();
    if (!d || typeof d !== 'object') return b;
    const x = Object.assign(b, d);
    x.settings = Object.assign(blank().settings, d.settings || {});
    x.seq = Object.assign(blank().seq, d.seq || {});
    x.checklist = Object.assign({ items: [], done: {} }, d.checklist || {});
    ['logs', 'tasks', 'learning', 'changes', 'incidents', 'snippets'].forEach((k) => { if (!Array.isArray(x[k])) x[k] = []; });
    return x;
  }
  // data from the short-lived simple version (karya3): text/tag → items/tool
  function fromSimple(d) {
    const x = blank();
    (d.logs || []).forEach((l) => x.logs.push({ id: uid(), date: l.date, tool: l.tag || '', client: '', items: String(l.text || '').split(/\r?\n/).map((y) => y.trim()).filter(Boolean), learned: '', taskIds: [], minutes: l.minutes || 0, ref: '', created: l.created || Date.now() }));
    (d.tasks || []).forEach((t, i) => x.tasks.push({ id: uid(), num: i + 1, title: t.title, tool: '', client: '', desc: t.note || '', todo: '', priority: 'P3', status: t.done ? 'Done' : 'To do', due: t.due || '', waitingOn: '', checklist: [], learned: '', created: t.created || today(), doneAt: t.doneOn || '' }));
    x.seq.task = x.tasks.length; x.settings.onboarded = true;
    return x;
  }
  function load() {
    if (lockRec()) { S = blank(); return 'locked'; }
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { S = normalize(JSON.parse(raw)); return 'ok'; }
      const simple = localStorage.getItem('karya3');
      if (simple) { S = fromSimple(JSON.parse(simple)); save(); return 'migrated'; }
    } catch (e) { console.warn(e); }
    S = blank(); return 'new';
  }
  function save() {
    if (lockRec()) {
      if (!key) return false;
      const k = key, m = meta, snap = JSON.parse(JSON.stringify(S));
      saving = saving.then(async () => { const r = await seal(k, snap); localStorage.setItem(LOCK, JSON.stringify(Object.assign({}, m, r))); })
        .catch(() => window.App && App.toast('Could not save — browser storage may be full'));
      return true;
    }
    try { localStorage.setItem(KEY, JSON.stringify(S)); return true; }
    catch (e) { window.App && App.toast('Browser storage is full — download a backup and clear old items'); return false; }
  }
  function reset() { S = blank(); save(); }
  function replaceAll(d) {
    if (!d || !Array.isArray(d.logs) || !Array.isArray(d.tasks)) throw new Error('Not a Karya backup file');
    const keep = { lockMins: S.settings.lockMins };
    S = normalize(d); Object.assign(S.settings, keep); save();
  }
  const lockOn = () => !!lockRec();
  const isLocked = () => lockOn() && !key;
  const lockKind = () => (lockRec() || {}).kind || 'pin';
  async function unlock(secret) {
    const rec = lockRec(); if (!rec) return true;
    const k = await derive(secret, rec.salt, rec.it);
    let d; try { d = await unseal(k, rec); } catch (e) { return false; }
    key = k; meta = { kind: rec.kind, salt: rec.salt, it: rec.it }; S = normalize(d); return true;
  }
  function lock() { if (lockOn()) { key = null; S = blank(); } }
  async function enableLock(secret, kind) {
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    key = await derive(secret, salt, ITER); meta = { kind, salt, it: ITER };
    const r = await seal(key, S);
    localStorage.setItem(LOCK, JSON.stringify(Object.assign({}, meta, r)));
    localStorage.removeItem(KEY); localStorage.removeItem('karya3');
  }
  async function disableLock() { await saving; localStorage.removeItem(LOCK); key = null; meta = null; localStorage.setItem(KEY, JSON.stringify(S)); }
  async function eraseAll() { await saving; [KEY, LOCK, 'karya3', 'karya3.lock'].forEach((k) => localStorage.removeItem(k)); key = null; meta = null; S = blank(); }
  async function backupJson() {
    if (lockOn()) { await saving; const r = lockRec(); return JSON.stringify({ app: 'karya', locked: true, kind: r.kind, salt: r.salt, it: r.it, iv: r.iv, ct: r.ct }); }
    return JSON.stringify(S);
  }
  // returns parsed data, or {needSecret}/{wrong} for an encrypted backup
  async function readBackup(text, secret) {
    const d = JSON.parse(text);
    if (d.locked) {
      if (!secret) return { needSecret: true, kind: d.kind };
      const k = await derive(secret, d.salt, d.it);
      try { return { data: normalize(await unseal(k, d)) }; } catch (e) { return { wrong: true, kind: d.kind }; }
    }
    if (d.data && d.app === 'karya') return { data: fromSimple(d.data) };
    if (Array.isArray(d.logs) && d.logs.some((l) => l.text && !l.items)) return { data: fromSimple(d) };
    if (!Array.isArray(d.logs) || !Array.isArray(d.tasks)) throw new Error('Not a Karya backup');
    return { data: normalize(d) };
  }
  // merge a whole backup into current data (skips duplicates)
  function mergeData(d) {
    const p = { logs: d.logs.map((l) => Object.assign({}, l, { taskRefs: [] })), tasks: d.tasks.map((t) => Object.assign({ refText: t.num ? 'T-' + t.num : '' }, t)), learning: d.learning || [], changes: d.changes || [], incidents: d.incidents || [], snippets: d.snippets || [], checklist: (d.checklist && d.checklist.items) || [] };
    return applyImport(p, 'merge');
  }

  /* ---------- ids ---------- */
  function nextTaskNo() { S.seq.task = Math.max(S.seq.task, ...S.tasks.map((t) => t.num || 0)) + 1; return S.seq.task; }
  const taskRef = (t) => `${S.settings.taskPrefix || 'T'}-${String(t.num).padStart(3, '0')}`;
  function nextRef(kind, prefix) { S.seq[kind] = (S.seq[kind] || 0) + 1; return `${prefix}-${String(S.seq[kind]).padStart(3, '0')}`; }
  const taskByRef = (ref) => S.tasks.find((t) => taskRef(t).toLowerCase() === String(ref).trim().toLowerCase() || String(t.num) === String(ref).replace(/^\D+/, '').replace(/^0+/, ''));

  /* ---------- queries ---------- */
  const logsOn = (d) => S.logs.filter((l) => l.date === d);
  const logsIn = (a, b) => S.logs.filter((l) => l.date >= a && l.date <= b);
  const openTasks = () => S.tasks.filter((t) => t.status !== 'Done');
  function streak() {
    // consecutive work days (weekends skipped unless you work weekends) that have at least one log, ending today or yesterday
    const days = new Set(S.logs.map((l) => l.date));
    let d = today(), n = 0;
    if (!days.has(d)) d = prevWorkday(d);
    while (days.has(d) && n < 999) { n++; d = prevWorkday(d); }
    return n;
  }
  function prevWorkday(d) { let x = addDays(d, -1); if (!S.settings.weekends) while (isWeekend(x)) x = addDays(x, -1); return x; }
  function week(offset) {
    const d = parse(today());
    const dow = (d.getDay() + 6) % 7; // Monday = 0
    d.setDate(d.getDate() - dow + 7 * (offset || 0));
    const a = iso(d);
    return { start: a, end: addDays(a, 6) };
  }
  function month(offset) { const d = new Date(); const a = new Date(d.getFullYear(), d.getMonth() + (offset || 0), 1); const b = new Date(a.getFullYear(), a.getMonth() + 1, 0); return { start: iso(a), end: iso(b) }; }
  function dueState(t) {
    if (!t.due || t.status === 'Done') return '';
    const n = daysBetween(today(), t.due);
    return n < 0 ? 'overdue' : n === 0 ? 'today' : n <= 2 ? 'soon' : '';
  }
  function checklistToday() {
    const d = today();
    const done = new Set(S.checklist.done[d] || []);
    return { items: S.checklist.items, done, count: S.checklist.items.filter((i) => done.has(i.id)).length };
  }

  /* summary for a date range: used by reports and the stand-up */
  function summary(a, b) {
    const logs = logsIn(a, b);
    const byTool = {}, byClient = {};
    let minutes = 0, items = 0;
    logs.forEach((l) => {
      const n = (l.items || []).length || 1;
      items += n; minutes += Number(l.minutes) || 0;
      byTool[l.tool || 'Other'] = byTool[l.tool || 'Other'] || { n: 0, m: 0 };
      byTool[l.tool || 'Other'].n += n; byTool[l.tool || 'Other'].m += Number(l.minutes) || 0;
      if (l.client) byClient[l.client] = (byClient[l.client] || 0) + n;
    });
    const done = S.tasks.filter((t) => t.doneAt && t.doneAt >= a && t.doneAt <= b);
    const created = S.tasks.filter((t) => t.created >= a && t.created <= b);
    const learned = logs.filter((l) => l.learned).map((l) => ({ date: l.date, text: l.learned, tool: l.tool }))
      .concat(S.learning.filter((x) => x.doneAt && x.doneAt >= a && x.doneAt <= b).map((x) => ({ date: x.doneAt, text: 'Finished learning: ' + x.topic, tool: '' })));
    const changes = S.changes.filter((c) => (c.planned >= a && c.planned <= b) || (c.implemented >= a && c.implemented <= b));
    const incidents = S.incidents.filter((i) => (i.start || '').slice(0, 10) >= a && (i.start || '').slice(0, 10) <= b);
    const days = new Set(logs.map((l) => l.date)).size;
    return { logs, byTool, byClient, minutes, items, done, created, learned, changes, incidents, days };
  }

  /* ---------- text outputs ---------- */
  function standup() {
    const t = today();
    let y = prevWorkday(t);
    // use the last day that actually has entries, if the previous work day was empty
    const prior = S.logs.filter((l) => l.date < t).map((l) => l.date).sort().pop();
    if (prior && !logsOn(y).length) y = prior;
    const lines = [];
    const fmtLog = (l) => (l.items && l.items.length ? l.items : ['(no details)']).map((x) => `  • ${l.tool ? '[' + l.tool + '] ' : ''}${x}`);
    lines.push(`Stand-up — ${parse(t).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}`);
    lines.push('', `Done (${parse(y).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}):`);
    const yl = logsOn(y);
    if (yl.length) yl.forEach((l) => lines.push(...fmtLog(l))); else lines.push('  • —');
    const tl = logsOn(t);
    if (tl.length) { lines.push('', 'Done today so far:'); tl.forEach((l) => lines.push(...fmtLog(l))); }
    lines.push('', 'Today:');
    const focus = S.tasks.filter((x) => x.status === 'In progress' || (x.status === 'To do' && x.due && x.due <= addDays(t, 1))).slice(0, 6);
    if (focus.length) focus.forEach((x) => lines.push(`  • ${taskRef(x)} ${x.title}${x.due ? ' (due ' + parse(x.due).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ')' : ''}`));
    else lines.push('  • —');
    const waiting = S.tasks.filter((x) => x.status === 'Waiting');
    lines.push('', 'Blockers / waiting on:');
    if (waiting.length) waiting.forEach((x) => lines.push(`  • ${taskRef(x)} ${x.title}${x.waitingOn ? ' — waiting on ' + x.waitingOn : ''}`));
    else lines.push('  • None');
    return lines.join('\n');
  }
  function reportText(a, b, title) {
    const s = summary(a, b);
    const d = (x) => parse(x).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    const L = [];
    L.push(`${title || 'Work report'} (${d(a)} – ${d(b)})`, '');
    L.push(`Summary: ${s.items} work items over ${s.days} day${s.days === 1 ? '' : 's'}${s.minutes ? `, ${(s.minutes / 60).toFixed(1)} h logged` : ''}; ${s.done.length} task${s.done.length === 1 ? '' : 's'} completed; ${s.changes.length} change${s.changes.length === 1 ? '' : 's'}; ${s.incidents.length} incident${s.incidents.length === 1 ? '' : 's'}.`, '');
    const tools = Object.keys(s.byTool).sort((x, y) => s.byTool[y].n - s.byTool[x].n);
    tools.forEach((tool) => {
      L.push(`${tool}:`);
      s.logs.filter((l) => (l.tool || 'Other') === tool).sort((x, y) => (x.date < y.date ? -1 : 1)).forEach((l) => (l.items || []).forEach((it) => L.push(`  • ${it}${l.client ? ' [' + l.client + ']' : ''}`)));
      L.push('');
    });
    if (s.done.length) { L.push('Tasks completed:'); s.done.forEach((t) => L.push(`  • ${taskRef(t)} ${t.title}`)); L.push(''); }
    if (s.changes.length) { L.push('Changes:'); s.changes.forEach((c) => L.push(`  • ${c.ref} ${c.title} — ${c.status}${c.system ? ' (' + c.system + ')' : ''}`)); L.push(''); }
    if (s.incidents.length) { L.push('Incidents:'); s.incidents.forEach((i) => L.push(`  • ${i.ref} [${i.severity}] ${i.title} — ${i.status}`)); L.push(''); }
    const open = openTasks();
    if (open.length) { L.push('Still open:'); open.slice(0, 12).forEach((t) => L.push(`  • ${taskRef(t)} ${t.title} — ${t.status}${t.waitingOn ? ' (waiting on ' + t.waitingOn + ')' : ''}`)); L.push(''); }
    if (s.learned.length) { L.push('Learned:'); s.learned.forEach((x) => L.push(`  • ${x.text}`)); }
    return L.join('\n').trim();
  }

  /* ---------- Excel / JSON ---------- */
  const H = {
    log: ['Date', 'Tool', 'Client', 'Number of Task', 'Worked On', 'What I Learned', 'Task ID', 'Time (min)', 'Reference'],
    task: ['Task ID', 'Created', 'Task Name', 'Tool', 'Client', 'Task Description', 'What needs to be done', 'Priority', 'Status', 'Due', 'Waiting on', 'Checklist', 'Done on', 'What I Learned'],
    learn: ['Topic', 'Why / Context', 'Status', 'Resources', 'Notes', 'Added', 'Finished'],
    change: ['Change ID', 'Title', 'System', 'Client', 'Type', 'Status', 'Planned', 'Implemented', 'Backup taken', 'Rollback plan', 'Notes'],
    inc: ['Incident ID', 'Title', 'Severity', 'Client', 'Started', 'Resolved', 'Status', 'Summary', 'Root cause', 'Fix', 'Follow-ups', 'Lessons'],
    snip: ['Title', 'Tool', 'Language', 'Code', 'Notes'],
    check: ['Checklist item', 'Group']
  };
  const D = (s) => (s ? parse(String(s).slice(0, 10)) : '');
  function workbook(range) {
    const X = window.XLSX;
    const inR = (d) => !range || (d && d >= range.start && d <= range.end);
    const wb = X.utils.book_new();
    const add = (name, header, rows, widths) => {
      const ws = X.utils.aoa_to_sheet([header].concat(rows), { cellDates: true, dateNF: 'dd-mmm-yyyy' });
      ws['!cols'] = header.map((h, i) => ({ wch: (widths && widths[i]) || Math.max(10, h.length + 2) }));
      ws['!autofilter'] = { ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: header.length - 1 } }) };
      X.utils.book_append_sheet(wb, ws, name);
    };
    const logs = S.logs.filter((l) => inR(l.date)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.created - b.created));
    add('Daily Log', H.log, logs.map((l) => [D(l.date), l.tool || '', l.client || '', (l.items || []).length, (l.items || []).map((x, i) => `${i + 1}. ${x}`).join('\n'), l.learned || '', (l.taskIds || []).map((id) => { const t = S.tasks.find((x) => x.id === id); return t ? taskRef(t) : ''; }).filter(Boolean).join(', '), Number(l.minutes) || '', l.ref || '']), [12, 14, 12, 8, 70, 50, 14, 10, 14]);
    const tasks = range ? S.tasks.filter((t) => t.status !== 'Done' || inR(t.doneAt) || inR(t.created)) : S.tasks;
    add('Tasks', H.task, tasks.slice().sort((a, b) => a.num - b.num).map((t) => [taskRef(t), D(t.created), t.title, t.tool || '', t.client || '', t.desc || '', t.todo || '', t.priority || '', t.status, D(t.due), t.waitingOn || '', (t.checklist || []).map((c) => (c.done ? '[x] ' : '[ ] ') + c.t).join('\n'), D(t.doneAt), t.learned || '']), [9, 12, 40, 12, 12, 50, 40, 8, 12, 12, 14, 30, 12, 40]);
    add('Learning', H.learn, S.learning.map((x) => [x.topic, x.why || '', x.status, x.resources || '', x.notes || '', D(x.created), D(x.doneAt)]), [30, 50, 10, 40, 40, 12, 12]);
    add('Changes', H.change, S.changes.filter((c) => !range || inR(c.planned) || inR(c.implemented)).map((c) => [c.ref, c.title, c.system || '', c.client || '', c.kind || '', c.status, D(c.planned), D(c.implemented), c.backup ? 'Yes' : 'No', c.rollback || '', c.notes || '']), [12, 40, 18, 12, 14, 12, 12, 12, 8, 40, 40]);
    add('Incidents', H.inc, S.incidents.filter((i) => !range || inR((i.start || '').slice(0, 10))).map((i) => [i.ref, i.title, i.severity, i.client || '', i.start ? i.start.replace('T', ' ') : '', i.end ? i.end.replace('T', ' ') : '', i.status, i.summary || '', i.rootCause || '', i.fix || '', i.followups || '', i.lessons || '']), [12, 40, 9, 12, 17, 17, 12, 50, 50, 50, 40, 40]);
    if (!range) {
      add('Snippets', H.snip, S.snippets.map((x) => [x.title, x.tool || '', x.lang || '', x.code || '', x.notes || '']), [30, 12, 10, 80, 40]);
      add('Checklist', H.check, S.checklist.items.map((i) => [i.text, i.group || '']), [60, 20]);
    }
    return wb;
  }
  function exportXLSX(name, range) { window.XLSX.writeFile(workbook(range), name, { compression: true }); }

  /* --- import: recognises Karya exports AND a hand-made daily-log workbook --- */
  function cellDate(v) {
    if (v == null || v === '') return null;
    if (v instanceof Date && !isNaN(v)) { const x = new Date(v.getTime() + 60000); return iso(x); } // nudge past any midnight rounding
    if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 86400000)); return iso(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); }
    const s = String(v).trim();
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
    m = s.match(/^(\d{1,2})[/\-. ](\d{1,2}|[A-Za-z]{3,9})[/\-. ](\d{2,4})/);
    if (m) {
      const mon = isNaN(m[2]) ? 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[2].slice(0, 3).toLowerCase()) / 3 + 1 : Number(m[2]);
      let y = Number(m[3]); if (y < 100) y += 2000;
      if (mon >= 1 && mon <= 12) return `${y}-${pad(mon)}-${pad(m[1])}`;
    }
    return null;
  }
  const str = (v) => (v == null ? '' : v instanceof Date ? iso(v) : String(v)).trim();
  function splitItems(text) {
    const t = str(text);
    if (!t) return [];
    let parts = t.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    if (parts.length === 1) { const p = t.split(/\s(?=\d{1,2}[.)]\s)/); if (p.length > 1) parts = p; }
    return parts.map((x) => x.replace(/^(\d{1,2}[.)]|[-•*])\s*/, '').trim()).filter((x) => x && x !== '.');
  }
  function findHeader(rows, test) {
    for (let r = 0; r < Math.min(rows.length, 12); r++) {
      const h = (rows[r] || []).map((x) => str(x).toLowerCase());
      if (test(h)) return { r, h };
    }
    return null;
  }
  const col = (h, ...names) => h.findIndex((x) => names.some((n) => x === n || x.startsWith(n) || x.includes(n)));

  function readWorkbook(buf) {
    const X = window.XLSX;
    const wb = X.read(buf, { type: 'array', cellDates: true });
    const out = { logs: [], tasks: [], learning: [], changes: [], incidents: [], snippets: [], checklist: [], sheets: [] };
    wb.SheetNames.forEach((name) => {
      const rows = X.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: '', blankrows: true });
      let f;
      // daily log: has "worked on"
      if ((f = findHeader(rows, (h) => h.some((x) => x.includes('worked on'))))) {
        const h = f.h, c = { date: col(h, 'date'), tool: col(h, 'tool'), client: col(h, 'client'), work: col(h, 'worked on'), learn: col(h, 'learn'), task: col(h, 'task id'), min: col(h, 'time'), ref: col(h, 'reference', 'ticket') };
        let curDate = null, n = 0;
        rows.slice(f.r + 1).forEach((r) => {
          const dt = c.date >= 0 ? cellDate(r[c.date]) : null;
          if (dt) curDate = dt; // merged date cells: carry the date down
          const items = splitItems(r[c.work]);
          const learned = c.learn >= 0 ? str(r[c.learn]) : '';
          if (!items.length && !learned) return;
          if (!curDate) return;
          let taskText = c.task >= 0 ? str(r[c.task]) : '';
          if (taskText && taskText === learned) taskText = ''; // copied text, not an id
          out.logs.push({ date: curDate, tool: str(r[c.tool]), client: c.client >= 0 ? str(r[c.client]) : '', items, learned, taskRefs: taskText.split(/[,;\s]+/).filter((x) => /\d/.test(x) && x.length < 12), minutes: c.min >= 0 ? Number(r[c.min]) || 0 : 0, ref: c.ref >= 0 ? str(r[c.ref]) : '' });
          n++;
        });
        out.sheets.push(`${name}: ${n} log entr${n === 1 ? 'y' : 'ies'}`);
        return;
      }
      // tasks: has task description / task name
      if ((f = findHeader(rows, (h) => h.some((x) => x.includes('task description') || x.startsWith('task name'))))) {
        const h = f.h, c = { id: col(h, 'task id'), date: h.findIndex((x) => x === 'date' || x === 'created'), name: col(h, 'task name'), tool: h.findIndex((x) => x === 'tool'), client: col(h, 'client'), desc: col(h, 'task description'), todo: col(h, 'what need'), pri: col(h, 'priority'), status: col(h, 'status'), due: col(h, 'due'), wait: col(h, 'waiting'), check: col(h, 'checklist'), done: col(h, 'done on'), learn: col(h, 'learn') };
        let curDate = null, n = 0;
        rows.slice(f.r + 1).forEach((r) => {
          const dt = c.date >= 0 ? cellDate(r[c.date]) : null;
          if (dt) curDate = dt;
          let name = c.name >= 0 ? str(r[c.name]) : '', tool = c.tool >= 0 ? str(r[c.tool]) : '';
          const desc = c.desc >= 0 ? str(r[c.desc]) : '';
          if (!name && !desc) return;
          if (!tool && name.includes(';')) { const p = name.split(';'); name = p[0].trim(); tool = p.slice(1).join(';').trim(); }
          const st = c.status >= 0 ? str(r[c.status]) : '';
          // "Finish by 20/09/2026" inside a name → due date
          let due = c.due >= 0 ? cellDate(r[c.due]) || '' : '';
          const by = (name + ' ' + desc).match(/\b(?:finish|due|complete|deadline)\s*(?:by|on)?\s*[:-]?\s*(\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4})/i);
          if (!due && by) { due = cellDate(by[1]) || ''; name = name.replace(/\s*[-–]?\s*(?:finish|due|complete|deadline)\s*(?:by|on)?\s*[:-]?\s*\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}/i, '').trim(); }
          out.tasks.push({
            refText: c.id >= 0 ? str(r[c.id]) : '', created: curDate || today(), title: name || desc.slice(0, 80), tool, client: c.client >= 0 ? str(r[c.client]) : '',
            desc: name ? desc : '', todo: c.todo >= 0 ? str(r[c.todo]) : '', priority: c.pri >= 0 && PRIORITIES.includes(str(r[c.pri]).toUpperCase()) ? str(r[c.pri]).toUpperCase() : 'P3',
            status: STATUSES.find((s) => s.toLowerCase() === st.toLowerCase()) || 'To do', due, waitingOn: c.wait >= 0 ? str(r[c.wait]) : '',
            checklist: c.check >= 0 ? str(r[c.check]).split(/\r?\n/).filter(Boolean).map((x) => ({ t: x.replace(/^\[[x ]\]\s*/i, ''), done: /^\[x\]/i.test(x) })) : [],
            doneAt: c.done >= 0 ? cellDate(r[c.done]) || '' : '', learned: c.learn >= 0 ? str(r[c.learn]) : ''
          });
          n++;
        });
        out.sheets.push(`${name}: ${n} task${n === 1 ? '' : 's'}`);
        return;
      }
      if ((f = findHeader(rows, (h) => h[0] === 'topic' || h.includes('topic')))) {
        const h = f.h, c = { topic: col(h, 'topic'), why: col(h, 'why'), status: col(h, 'status'), res: col(h, 'resource'), notes: col(h, 'notes'), added: col(h, 'added'), fin: col(h, 'finished') };
        let n = 0;
        rows.slice(f.r + 1).forEach((r) => {
          const topic = str(r[c.topic]);
          if (!topic) return;
          const st = c.status >= 0 ? str(r[c.status]).toLowerCase() : '';
          out.learning.push({ topic, why: c.why >= 0 ? str(r[c.why]) : '', status: st.includes('done') || st.includes('complete') ? 'Done' : st.includes('progress') || st === 'learning' ? 'Learning' : 'To learn', resources: c.res >= 0 ? str(r[c.res]) : '', notes: c.notes >= 0 ? str(r[c.notes]) : '', created: (c.added >= 0 && cellDate(r[c.added])) || today(), doneAt: (c.fin >= 0 && cellDate(r[c.fin])) || '' });
          n++;
        });
        out.sheets.push(`${name}: ${n} learning topic${n === 1 ? '' : 's'}`);
        return;
      }
      if ((f = findHeader(rows, (h) => h.includes('change id')))) {
        const h = f.h, c = (k) => col(h, k);
        let n = 0;
        rows.slice(f.r + 1).forEach((r) => { const title = str(r[c('title')]); if (!title) return; out.changes.push({ ref: str(r[c('change id')]), title, system: str(r[c('system')]), client: str(r[c('client')]), kind: str(r[c('type')]) || 'Approval', status: CHANGE_STATUS.find((s) => s.toLowerCase() === str(r[c('status')]).toLowerCase()) || 'Draft', planned: cellDate(r[c('planned')]) || '', implemented: cellDate(r[c('implemented')]) || '', backup: /^y/i.test(str(r[c('backup')])), rollback: str(r[c('rollback')]), notes: str(r[c('notes')]) }); n++; });
        out.sheets.push(`${name}: ${n} change${n === 1 ? '' : 's'}`);
        return;
      }
      if ((f = findHeader(rows, (h) => h.includes('incident id')))) {
        const h = f.h, c = (k) => col(h, k);
        let n = 0;
        const dt = (v) => { const s = str(v); if (!s) return ''; if (v instanceof Date) return iso(v) + 'T' + pad(v.getHours()) + ':' + pad(v.getMinutes()); return s.replace(' ', 'T').slice(0, 16); };
        rows.slice(f.r + 1).forEach((r) => { const title = str(r[c('title')]); if (!title) return; out.incidents.push({ ref: str(r[c('incident id')]), title, severity: str(r[c('severity')]) || 'Medium', client: str(r[c('client')]), start: dt(r[c('started')]), end: dt(r[c('resolved')]), status: INC_STATUS.find((s) => s.toLowerCase() === str(r[c('status')]).toLowerCase()) || 'Open', summary: str(r[c('summary')]), rootCause: str(r[c('root cause')]), fix: str(r[c('fix')]), followups: str(r[c('follow')]), lessons: str(r[c('lesson')]) }); n++; });
        out.sheets.push(`${name}: ${n} incident${n === 1 ? '' : 's'}`);
        return;
      }
      if ((f = findHeader(rows, (h) => h.includes('code') && h.includes('title')))) {
        const h = f.h, c = (k) => col(h, k);
        let n = 0;
        rows.slice(f.r + 1).forEach((r) => { const title = str(r[c('title')]); if (!title) return; out.snippets.push({ title, tool: str(r[c('tool')]), lang: str(r[c('language')]), code: str(r[c('code')]), notes: str(r[c('notes')]) }); n++; });
        out.sheets.push(`${name}: ${n} snippet${n === 1 ? '' : 's'}`);
        return;
      }
      if ((f = findHeader(rows, (h) => h.includes('checklist item')))) {
        let n = 0;
        rows.slice(f.r + 1).forEach((r) => { const t = str(r[0]); if (t) { out.checklist.push({ text: t, group: str(r[1]) }); n++; } });
        out.sheets.push(`${name}: ${n} checklist item${n === 1 ? '' : 's'}`);
        return;
      }
      out.sheets.push(`${name}: skipped (no recognised columns)`);
    });
    return out;
  }

  /* merge parsed rows; skips exact duplicates so importing the same file twice is safe */
  function applyImport(p, mode) {
    if (mode === 'replace') { const keep = S.settings; S = blank(); S.settings = keep; }
    const sig = (o) => JSON.stringify(o);
    const added = { logs: 0, tasks: 0, learning: 0, changes: 0, incidents: 0, snippets: 0, checklist: 0 };
    const addTool = (t) => { if (t && !S.settings.tools.some((x) => x.toLowerCase() === t.toLowerCase())) S.settings.tools.push(t); };
    const addClient = (c) => { if (c && !S.settings.clients.some((x) => x.toLowerCase() === c.toLowerCase())) S.settings.clients.push(c); };
    // tasks first so log rows can link to them
    const refMap = {};
    p.tasks.forEach((t) => {
      const num = Number(String(t.refText).replace(/\D/g, '')) || 0;
      let ex = num ? S.tasks.find((x) => x.num === num && x.title.toLowerCase() === t.title.toLowerCase()) : S.tasks.find((x) => x.title.toLowerCase() === t.title.toLowerCase());
      if (ex) { if (t.refText) refMap[t.refText] = ex.id; return; }
      const n = num && !S.tasks.some((x) => x.num === num) ? num : nextTaskNo();
      S.seq.task = Math.max(S.seq.task, n);
      const rec = { id: uid(), num: n, title: t.title, tool: t.tool, client: t.client, desc: t.desc, todo: t.todo, priority: t.priority, status: t.status, due: t.due, waitingOn: t.waitingOn, checklist: t.checklist, learned: t.learned, created: t.created, doneAt: t.status === 'Done' ? t.doneAt || t.created : '', updated: Date.now() };
      S.tasks.push(rec); added.tasks++;
      if (t.refText) refMap[t.refText] = rec.id;
      addTool(t.tool); addClient(t.client);
    });
    const have = new Set(S.logs.map((l) => sig([l.date, l.tool, l.items])));
    p.logs.forEach((l) => {
      if (have.has(sig([l.date, l.tool, l.items]))) return;
      const taskIds = (l.taskRefs || []).map((r) => refMap[r] || (taskByRef(r) || {}).id).filter(Boolean);
      S.logs.push({ id: uid(), date: l.date, tool: l.tool, client: l.client, items: l.items, learned: l.learned, taskIds, minutes: l.minutes, ref: l.ref, created: Date.now() + added.logs });
      have.add(sig([l.date, l.tool, l.items])); added.logs++;
      addTool(l.tool); addClient(l.client);
    });
    p.learning.forEach((x) => { if (S.learning.some((y) => y.topic.toLowerCase() === x.topic.toLowerCase())) return; S.learning.push(Object.assign({ id: uid() }, x)); added.learning++; });
    p.changes.forEach((x) => { if (S.changes.some((y) => y.title === x.title && y.ref === x.ref)) return; if (!x.ref) x.ref = nextRef('change', 'CHG'); S.changes.push(Object.assign({ id: uid(), created: today() }, x)); added.changes++; addClient(x.client); });
    p.incidents.forEach((x) => { if (S.incidents.some((y) => y.title === x.title && y.ref === x.ref)) return; if (!x.ref) x.ref = nextRef('incident', 'INC'); S.incidents.push(Object.assign({ id: uid(), created: today() }, x)); added.incidents++; addClient(x.client); });
    p.snippets.forEach((x) => { if (S.snippets.some((y) => y.title === x.title && y.code === x.code)) return; S.snippets.push(Object.assign({ id: uid(), created: Date.now() }, x)); added.snippets++; });
    p.checklist.forEach((x) => { if (S.checklist.items.some((y) => y.text === x.text)) return; S.checklist.items.push({ id: uid(), text: x.text, group: x.group }); added.checklist++; });
    // keep ID counters ahead of imported refs
    const maxRef = (arr) => Math.max(0, ...arr.map((x) => Number(String(x.ref || '').replace(/\D/g, '')) || 0));
    S.seq.change = Math.max(S.seq.change, maxRef(S.changes));
    S.seq.incident = Math.max(S.seq.incident, maxRef(S.incidents));
    save();
    return added;
  }

  /* ---------- sample data (generic, for trying the app) ---------- */
  function demo() {
    const keep = S.settings;
    S = blank();
    S.settings = Object.assign(keep, { tools: DEFAULT_TOOLS.slice(), clients: ['Client A', 'Client B', 'Internal'], onboarded: true });
    const t = today();
    let d = t;
    const days = [];
    while (days.length < 22) { if (!isWeekend(d)) days.push(d); d = addDays(d, -1); }
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const work = {
      Automation: ['Built a workflow to auto-close resolved alerts', 'Fixed webhook timeout in the parent playbook', 'Added ticket creation step to the phishing flow', 'Moved active workflows to the new instance', 'Added retry + error branch to the enrichment flow'],
      SIEM: ['Tuned noisy rule and added an exception', 'Wrote 6 detection rules for script execution', 'Built a dashboard panel for watched IPs', 'Checked log ingestion for all integrations', 'Fixed decoder for a new log source'],
      EDR: ['Installed agents on new endpoints and verified', 'Created exclusion policy for a vendor tool', 'Troubleshot an agent stuck offline', 'Reviewed and resolved threat alerts'],
      Ticketing: ['Set priority mapping for incident tickets', 'Added client email notification on ticket create'],
      Scripting: ['Rewrote report script to read logs from the end', 'Added pagination to the export script'],
      Infra: ['Raised firewall rule request for log forwarding', 'Patched and rebooted test server'],
      Docs: ['Updated the SOP for agent installation', 'Wrote README for the monitoring setup'],
      Meeting: ['Weekly sync with the team', 'Call with vendor about policy behaviour']
    };
    const til = ['A Merge node can join two webhook branches before the next step', 'Rules can match on a specific JSON field to cut false positives', 'Tail-reading a large file avoids missing the newest lines', 'Group moves can take a few minutes to show in the console', '', '', '', ''];
    S.tasks = [
      ['Office 365 event router flow', 'Automation', 'Client A', 'Route each mail/identity event type to its own child flow', 'In progress', 'P2', 2],
      ['AI usage control policy on endpoints', 'EDR', 'Client B', 'Block or alert on unapproved AI tool usage', 'To do', 'P2', 6],
      ['Threat modeling for internal platform', 'Docs', 'Internal', 'STRIDE pass over the main services', 'To do', 'P3', 14],
      ['Dashboard for EDR AI insights', 'SIEM', 'Client A', 'Panels for top detections and trends', 'Waiting', 'P2', -1],
      ['Ticket priority mapping', 'Ticketing', 'Internal', 'Match alert severity to ticket priority', 'In progress', 'P1', 0],
      ['Custom detection rules in client env', 'SIEM', 'Client B', 'Port the rule pack and test', 'To do', 'P3', 9],
      ['Integrate cloud proxy logs', 'SIEM', 'Client A', 'Poller like the EDR one', 'To do', 'P2', 5],
      ['Agent rollout on office laptops', 'EDR', 'Client B', 'Windows via one-line command, Mac in person', 'Done', 'P2', -3]
    ].map((x, i) => ({ id: uid(), num: i + 1, title: x[0], tool: x[1], client: x[2], desc: x[3], todo: '', status: x[4], priority: x[5], due: addDays(t, x[6]), waitingOn: x[4] === 'Waiting' ? 'Network team' : '', checklist: i === 0 ? [{ t: 'Collect event types', done: true }, { t: 'Build router switch', done: true }, { t: 'Child flow per use case', done: false }, { t: 'Test with sample events', done: false }] : [], learned: '', created: addDays(t, -20 + i), doneAt: x[4] === 'Done' ? addDays(t, -2) : '', updated: Date.now() }));
    S.seq.task = S.tasks.length;
    days.forEach((day, i) => {
      const n = 1 + Math.floor(Math.random() * 3);
      const used = new Set();
      for (let k = 0; k < n; k++) {
        const tool = pick(['Automation', 'Automation', 'SIEM', 'SIEM', 'EDR', 'Ticketing', 'Scripting', 'Docs', 'Meeting', 'Infra']);
        if (used.has(tool)) continue; used.add(tool);
        const items = []; const m = 1 + Math.floor(Math.random() * 3);
        for (let j = 0; j < m; j++) { const w = pick(work[tool]); if (!items.includes(w)) items.push(w); }
        const linked = Math.random() < 0.35 ? [pick(S.tasks).id] : [];
        S.logs.push({ id: uid(), date: day, tool, client: pick(S.settings.clients), items, learned: i % 3 === 0 && k === 0 ? pick(til) : '', taskIds: linked, minutes: pick([30, 60, 90, 120, 180]), ref: '', created: Date.now() - i * 1000 - k });
      }
    });
    S.learning = [
      { id: uid(), topic: 'ITIL basics', why: 'Came up in a client call — incident process alignment', status: 'To learn', resources: '', notes: '', created: addDays(t, -10), doneAt: '' },
      { id: uid(), topic: 'Threat modeling (STRIDE)', why: 'Planned for the internal platform', status: 'Learning', resources: 'OWASP threat modeling cheat sheet', notes: '', created: addDays(t, -30), doneAt: '' },
      { id: uid(), topic: 'Queue mode scaling', why: 'Workers crash-looping under load', status: 'Done', resources: '', notes: 'Cooldown ≥ 60 s, min 2 workers', created: addDays(t, -40), doneAt: addDays(t, -12) }
    ];
    S.changes = [
      { id: uid(), ref: 'CHG-001', title: 'Deploy hourly report module', system: 'SIEM manager', client: 'Client B', kind: 'Approval', status: 'Approved', planned: addDays(t, 1), implemented: '', backup: true, rollback: 'Remove cron entry and delete /opt module folder', notes: 'Test email attached', created: addDays(t, -4) },
      { id: uid(), ref: 'CHG-002', title: 'Watched-domain detection rules', system: 'SIEM manager', client: 'Client A', kind: 'Notification', status: 'Implemented', planned: addDays(t, -6), implemented: addDays(t, -6), backup: true, rollback: 'Remove rule file and list, restart manager', notes: '', created: addDays(t, -7) },
      { id: uid(), ref: 'CHG-003', title: 'Config-change monitoring on manager', system: 'SIEM manager', client: 'Internal', kind: 'Approval', status: 'Draft', planned: addDays(t, 4), implemented: '', backup: false, rollback: '', notes: '', created: addDays(t, -1) }
    ];
    S.seq.change = 3;
    S.incidents = [
      { id: uid(), ref: 'INC-001', title: 'Hourly reports missing for 7 hours', severity: 'High', client: 'Internal', start: addDays(t, -9) + 'T16:00', end: addDays(t, -8) + 'T01:00', status: 'Closed', summary: 'Report job ran but sent nothing between 16:00 and 23:00.', rootCause: 'Reader started from the oldest lines with a hard cap, so it never reached the current hour on a busy day.', fix: 'Read from the end of the file, raise cap, trigger catch-up after a skipped run.', followups: 'Add coverage section to the report', lessons: 'A health check that silently skips needs its own alert.' },
      { id: uid(), ref: 'INC-002', title: 'Workers crash-looping after restart', severity: 'Critical', client: 'Internal', start: addDays(t, -2) + 'T09:40', end: '', status: 'Mitigated', summary: 'Secrets store came up sealed; workers could not read keys.', rootCause: '', fix: 'Manual unseal; auto-unseal service planned.', followups: 'Retry loop in key fetch script', lessons: '' }
    ];
    S.seq.incident = 2;
    S.snippets = [
      { id: uid(), title: 'Follow a log for errors', tool: 'SIEM', lang: 'bash', code: 'tail -f /var/log/app/integrations.log | grep -i error', notes: 'Watch for failed deliveries', created: Date.now() },
      { id: uid(), title: 'Restart a service and check it', tool: 'Infra', lang: 'bash', code: 'sudo systemctl restart my-service && systemctl status my-service --no-pager', notes: 'Look for "active (running)"', created: Date.now() },
      { id: uid(), title: 'Container health at a glance', tool: 'Infra', lang: 'bash', code: "docker ps --format 'table {{.Names}}\\t{{.Status}}'", notes: '', created: Date.now() },
      { id: uid(), title: 'Checksum a pasted file', tool: 'Scripting', lang: 'bash', code: 'md5sum script.py', notes: 'Compare with the copy on your laptop', created: Date.now() }
    ];
    S.checklist.items = [
      ['Open SIEM dashboard — any spikes since last shift?', 'Monitoring'], ['Integrations sending logs (EDR, mail, cloud)', 'Monitoring'], ['Disconnected agents', 'Monitoring'],
      ['Automation queue and workers healthy', 'Platform'], ['Last config backup completed', 'Platform'],
      ['Read handover notes / open tickets', 'Handover'], ['Check security advisories and vendor news', 'Intel'], ['First hourly report sent', 'Reporting']
    ].map(([text, group]) => ({ id: uid(), text, group }));
    S.checklist.done[t] = S.checklist.items.slice(0, 3).map((x) => x.id);
    save();
  }

  window.Store = {
    get S() { return S; }, load, save, reset, replaceAll, uid, iso, parse, today, addDays, daysBetween, isWeekend,
    STATUSES, PRIORITIES, CHANGE_STATUS, INC_STATUS, LEARN_STATUS, DEFAULT_TOOLS,
    nextTaskNo, taskRef, nextRef, taskByRef, logsOn, logsIn, openTasks, streak, week, month, dueState, checklistToday,
    summary, standup, reportText, exportXLSX, readWorkbook, applyImport, demo, prevWorkday,
    lockOn, isLocked, lockKind, unlock, lock, enableLock, disableLock, eraseAll, backupJson, readBackup, mergeData
  };
})();
