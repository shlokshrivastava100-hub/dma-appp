/* Deepak Memorial Academy – Student Management Portal
   Vanilla JS, no build step. All data lives in localStorage (see README for the implications). */
(() => {
'use strict';

/* ===================== helpers ===================== */
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => iso(new Date());
const fmtDate = s => parseISO(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtShort = s => parseISO(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
const fmtPct = v => (v == null ? '–' : (Number.isInteger(v) ? v : v.toFixed(1)) + '%');
const num = v => (Number.isInteger(v) ? String(v) : v.toFixed(1));
const initials = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const firstName = n => n.split(/\s+/)[0];
const dobToPw = dob => dob.split('-').reverse().join('');
const byRoll = (a, b) => a.roll - b.roll;
const cmpGroup = (a, b) => { const [ac, as] = a.split('-'), [bc, bs] = b.split('-'); return (+ac - +bc) || as.localeCompare(bs); };

/* SHA-256 (sync, works on http/file/https alike) */
function sha256(msg) {
  const bytes = new TextEncoder().encode(msg);
  const primes = []; for (let n = 2; primes.length < 64; n++) if (primes.every(p => n % p)) primes.push(n);
  const frac = x => x - Math.floor(x), T = 4294967296;
  const K = primes.map(p => Math.floor(frac(Math.cbrt(p)) * T));
  const H = primes.slice(0, 8).map(p => Math.floor(frac(Math.sqrt(p)) * T));
  const l = bytes.length, nb = (l + 9 + 63) >> 6;
  const buf = new Uint8Array(nb * 64); buf.set(bytes); buf[l] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(buf.length - 8, Math.floor((l * 8) / T)); dv.setUint32(buf.length - 4, (l * 8) >>> 0);
  const W = new Uint32Array(64), rr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let blk = 0; blk < nb; blk++) {
    for (let t = 0; t < 16; t++) W[t] = dv.getUint32(blk * 64 + t * 4);
    for (let t = 16; t < 64; t++) {
      const s0 = rr(W[t - 15], 7) ^ rr(W[t - 15], 18) ^ (W[t - 15] >>> 3);
      const s1 = rr(W[t - 2], 17) ^ rr(W[t - 2], 19) ^ (W[t - 2] >>> 10);
      W[t] = (W[t - 16] + s0 + W[t - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25), ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[t] + W[t]) >>> 0;
      const S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22), mj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + mj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    [a, b, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) >>> 0; });
  }
  return H.map(x => x.toString(16).padStart(8, '0')).join('');
}
const hashPw = pw => sha256('dma|' + pw);
window.__sha256 = sha256; // exposed for self-test only

/* ===================== storage ===================== */
const KEY = 'dma.db.v1', SKEY = 'dma.session.v1';
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const lsDel = k => { try { localStorage.removeItem(k); } catch { /* ignore */ } };
const persist = () => { if (!lsSet(KEY, JSON.stringify(db))) toast('Could not save – storage is full or blocked.', true); };

const DEFAULT_TEACHER_PW = 'dma@2026';

function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function baseSettings() {
  return { session: '2026-27', classes: ['6', '7', '8', '9', '10', '11', '12'], sections: ['A', 'B', 'C'], subjects: ['English', 'Hindi', 'Mathematics', 'Science', 'Social Science'] };
}
function baseTeachers() {
  return [{ id: 't1', name: 'Demo Teacher', username: 'teacher', hash: hashPw(DEFAULT_TEACHER_PW) }];
}

function seedDemo() {
  const rnd = mulberry32(20261212);
  const first = ['Aarav', 'Ananya', 'Vivaan', 'Diya', 'Aditya', 'Ishita', 'Kabir', 'Meera', 'Arjun', 'Saanvi', 'Rohan', 'Kavya', 'Reyansh', 'Navya', 'Dev', 'Tanvi', 'Yash', 'Riya', 'Harsh', 'Pooja'];
  const last = ['Sharma', 'Verma', 'Patel', 'Gupta', 'Tiwari', 'Yadav', 'Jain', 'Mishra', 'Soni', 'Dubey', 'Rajput', 'Pandey', 'Thakur', 'Agrawal', 'Namdeo', 'Kori', 'Shukla', 'Sahu', 'Bansal', 'Chourasia'];
  const dads = ['Rajesh', 'Sunil', 'Anil', 'Manoj', 'Vikas', 'Sanjay', 'Deepak', 'Ramesh', 'Suresh', 'Ajay'];
  const d = { v: 1, settings: baseSettings(), teachers: baseTeachers(), students: [], attendance: {}, tests: [] };
  let n = 0;
  const ability = {}, presence = {};
  [['9', 2011], ['10', 2010]].forEach(([cls, yr]) => {
    for (let i = 0; i < 10; i++) {
      const surname = last[(n * 7 + 3) % 20];
      const dob = `${yr + (rnd() > 0.6 ? 1 : 0)}-${pad(1 + Math.floor(rnd() * 12))}-${pad(1 + Math.floor(rnd() * 28))}`;
      const s = { id: `DMA26${String(n + 1).padStart(3, '0')}`, roll: i + 1, name: `${first[n]} ${surname}`, cls, sec: 'A', father: `${dads[(n * 3) % 10]} ${surname}`, phone: `90000${String(10000 + n).slice(-5)}`, dob, hash: hashPw(dobToPw(dob)) };
      d.students.push(s); ability[s.id] = 0.42 + rnd() * 0.5; presence[s.id] = 0.74 + rnd() * 0.25; n++;
    }
  });
  const now = new Date();
  for (let k = 1; k <= 42; k++) {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - k);
    if (dt.getDay() === 0) continue;
    const day = {};
    d.students.forEach(s => { const r = rnd(); day[s.id] = r > presence[s.id] ? 'A' : (r < 0.04 ? 'L' : 'P'); });
    d.attendance[iso(dt)] = day;
  }
  const subjects = d.settings.subjects;
  const mk = (cls, title, subject, type, max, date) => {
    const marks = {};
    d.students.filter(s => s.cls === cls).forEach(s => {
      if (rnd() < 0.03) { marks[s.id] = null; return; }
      const v = ability[s.id] + (rnd() - 0.5) * 0.24 + (subject === 'Mathematics' ? -0.04 : 0);
      marks[s.id] = Math.max(0, Math.min(max, Math.round(max * v * 2) / 2));
    });
    d.tests.push({ id: uid(), title, subject, cls, sec: 'A', type, max, date, marks });
  };
  ['9', '10'].forEach(cls => {
    for (let w = 5; w >= 0; w--) {
      let dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 3 - 7 * w);
      if (dt.getDay() === 0) dt = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + 1);
      mk(cls, `Weekly Test ${6 - w}`, subjects[(5 - w) % 5], 'weekly', 20, iso(dt));
    }
    subjects.forEach((sub, i) => {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 38 + i * 2);
      mk(cls, 'Unit Test 1', sub, 'unit', 50, iso(dt));
    });
  });
  return d;
}

function loadDb() {
  try { const raw = lsGet(KEY); if (raw) { const x = JSON.parse(raw); if (x && x.v === 1) return x; } } catch { /* fall through */ }
  const d = seedDemo(); lsSet(KEY, JSON.stringify(d)); return d;
}

let db = loadDb();
const S = {
  user: null, tab: 'home',
  ui: { role: 'student', q: '', fGroup: '', attGroup: '', attDate: today(), draftKey: null, draft: {}, mGroup: '', mType: '', cal: { y: new Date().getFullYear(), m: new Date().getMonth() }, sMarks: 'weekly' }
};
try { const raw = lsGet(SKEY); if (raw) { const s = JSON.parse(raw); if (s && ((s.role === 'teacher' && db.teachers.some(t => t.id === s.id)) || (s.role === 'student' && db.students.some(t => t.id === s.id)))) S.user = s; } } catch { /* ignore */ }

/* ===================== domain ===================== */
const TYPES = { weekly: 'Weekly', unit: 'Unit', term: 'Half-yearly', annual: 'Annual' };
const TYPE_MAX = { weekly: 20, unit: 50, term: 100, annual: 100 };
const studentById = id => db.students.find(s => s.id === id);
const studentsIn = (cls, sec) => db.students.filter(s => s.cls === cls && s.sec === sec).sort(byRoll);
const groups = () => [...new Set(db.students.map(s => `${s.cls}-${s.sec}`))].sort(cmpGroup);
const gl = g => `Class ${g}`;

function attStats(sid) {
  let p = 0, a = 0, l = 0;
  for (const d in db.attendance) { const v = db.attendance[d][sid]; if (v === 'P') p++; else if (v === 'A') a++; else if (v === 'L') l++; }
  const total = p + a + l;
  return { p, a, l, total, pct: total ? pct(p + l, total) : null };
}
function results(sid) {
  return db.tests.filter(t => t.marks && t.marks[sid] != null).map(t => ({ t, score: t.marks[sid], p: (t.marks[sid] / t.max) * 100 })).sort((x, y) => (x.t.date < y.t.date ? -1 : x.t.date > y.t.date ? 1 : 0));
}
function overall(sid) {
  const r = results(sid); const got = r.reduce((a, x) => a + x.score, 0), max = r.reduce((a, x) => a + x.t.max, 0);
  return { got, max, n: r.length, pct: pct(got, max) };
}
function subjectAvgs(sid) {
  const m = {};
  results(sid).forEach(x => { const o = (m[x.t.subject] ||= { got: 0, max: 0 }); o.got += x.score; o.max += x.t.max; });
  return Object.entries(m).map(([subject, o]) => ({ subject, pct: pct(o.got, o.max) })).sort((a, b) => a.subject.localeCompare(b.subject));
}
function rankOf(sid) {
  const s = studentById(sid); if (!s) return null;
  const list = studentsIn(s.cls, s.sec).map(x => ({ id: x.id, p: overall(x.id).pct })).filter(x => x.p != null).sort((a, b) => b.p - a.p);
  const i = list.findIndex(x => x.id === sid); return i < 0 ? null : { rank: i + 1, of: list.length };
}
function testStats(t) {
  const enrolled = studentsIn(t.cls, t.sec);
  const vals = enrolled.map(s => t.marks[s.id]).filter(v => v != null);
  return { entered: vals.length, total: enrolled.length, avg: vals.length ? pct(vals.reduce((a, b) => a + b, 0), vals.length * t.max) : null, top: vals.length ? Math.max(...vals) : null };
}
const attTone = p => (p == null ? 'n' : p < 75 ? 'low' : p < 90 ? 'mid' : 'good');
const markTone = p => (p == null ? 'n' : p < 40 ? 'low' : p < 60 ? 'mid' : 'good');

/* ===================== icons & logo ===================== */
const ICON = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 010 6.8M18.5 14.4c1.9.8 3 2.7 3 5.6"/>',
  cal: '<rect x="3" y="4.5" width="18" height="16" rx="2"/><path d="M3 9.5h18M8 3v3M16 3v3M8.5 15l2.5 2.5 4.5-5"/>',
  marks: '<path d="M5 20V11M12 20V4M19 20v-6"/>',
  more: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  logout: '<path d="M9 4H5a1 1 0 00-1 1v14a1 1 0 001 1h4M16 8l4 4-4 4M20 12H9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>'
};
const svg = (n, s = 22) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;
const LOGO = `<svg class="logo" viewBox="0 0 48 48" role="img" aria-label="Deepak Memorial Academy crest"><path d="M24 3l17 6v13c0 11-7 19-17 23C14 41 7 33 7 22V9z" fill="#F5B800"/><path d="M24 8l12 4.2V22c0 8-5 14-12 17.5C17 36 12 30 12 22V12.2z" fill="#B3121B"/><text x="24" y="28" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="8.5" letter-spacing=".3" fill="#F5B800">DMA</text></svg>`;

/* ===================== UI plumbing ===================== */
let toastTimer;
function toast(msg, bad = false) {
  const t = $('#toast'); t.textContent = msg; t.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = ''; }, 2600);
}
function modal(title, body) {
  $('#modal-root').innerHTML = `<div class="scrim" data-act="closeModal"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheet-h"><h3>${esc(title)}</h3><button type="button" data-act="closeModal" aria-label="Close">${svg('x', 18)}</button></div>${body}</div>`;
  document.body.classList.add('lock');
}
function closeModal() { $('#modal-root').innerHTML = ''; document.body.classList.remove('lock'); }
function confirmBox(title, text, yesLabel, onYes) {
  confirmBox.cb = onYes;
  modal(title, `<p>${text}</p><div class="actions"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button type="button" class="btn" data-act="confirmYes">${esc(yesLabel)}</button></div>`);
}
const opts = (list, sel) => list.map(v => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(v)}</option>`).join('');
const gopts = (sel, all) => (all ? `<option value="">${all}</option>` : '') + groups().map(g => `<option value="${g}"${g === sel ? ' selected' : ''}>${gl(g)}</option>`).join('');
const chip = (txt, tone) => `<span class="chip ${tone}">${txt}</span>`;
const bar = (p, tone) => `<div class="bar ${tone}"><i style="width:${Math.max(0, Math.min(100, p ?? 0))}%"></i></div>`;
const pageH = (title, right = '') => `<div class="page-h"><h2>${title}</h2>${right}</div>`;

function render(keep = false) {
  const y = keep ? window.scrollY : 0;
  const root = $('#app');
  if (!S.user) { root.innerHTML = loginView(); }
  else {
    const teacher = S.user.role === 'teacher';
    const tabs = teacher
      ? [['home', 'Home', 'home'], ['students', 'Students', 'users'], ['attendance', 'Attendance', 'cal'], ['marks', 'Marks', 'marks'], ['more', 'More', 'more']]
      : [['home', 'Home', 'home'], ['attendance', 'Attendance', 'cal'], ['marks', 'Marks', 'marks'], ['profile', 'Profile', 'user']];
    const views = teacher ? { home: tHome, students: tStudents, attendance: tAttendance, marks: tMarks, more: tMore } : { home: sHome, attendance: sAttendance, marks: sMarks, profile: sProfile };
    if (!views[S.tab]) S.tab = 'home';
    root.innerHTML = `<div class="shell"><header class="topbar">${LOGO}<div class="brand"><b>Deepak Memorial Academy</b><small>${teacher ? 'Teacher portal' : 'Student portal'}</small></div><button class="icon-btn" data-act="logout" aria-label="Log out">${svg('logout', 22)}</button></header><main class="main" id="main">${views[S.tab]()}</main><nav class="tabbar" aria-label="Main">${tabs.map(([k, l, i]) => `<button class="tab${S.tab === k ? ' on' : ''}" data-act="tab" data-tab="${k}" aria-label="${l}"${S.tab === k ? ' aria-current="page"' : ''}>${svg(i, 22)}<span>${l}</span></button>`).join('')}</nav></div>`;
  }
  window.scrollTo(0, y);
}

/* ===================== login ===================== */
function loginView() {
  const r = S.ui.role;
  return `<div class="login"><div class="login-hero">${LOGO}<h1 class="serif">Deepak Memorial Academy</h1><p>Student Management Portal</p></div>
  <form class="login-card" data-form="login" autocomplete="off" novalidate>
    <div class="seg block" role="tablist"><button type="button" class="${r === 'student' ? 'on' : ''}" data-act="setRole" data-role="student">Student</button><button type="button" class="${r === 'teacher' ? 'on' : ''}" data-act="setRole" data-role="teacher">Teacher</button></div>
    <div class="field"><label for="u">${r === 'student' ? 'Student ID' : 'Username'}</label><input id="u" name="u" autocapitalize="off" autocomplete="off" placeholder="${r === 'student' ? 'e.g. DMA26001' : 'Your username'}"></div>
    <div class="field"><label for="p">Password</label><input id="p" name="p" type="password" autocomplete="off"></div>
    <div class="err" id="login-err" role="alert"></div>
    <button class="btn block">Sign in</button>
    <p class="hint">${r === 'student' ? 'First sign-in password: your date of birth as DDMMYYYY.' : 'Teacher accounts are created by the school.'}</p>
  </form><div class="login-foot">Session ${esc(db.settings.session)}</div></div>`;
}

/* ===================== teacher: home ===================== */
function tHome() {
  const t = db.teachers.find(x => x.id === S.user.id);
  const td = today(), rec = db.attendance[td] || {};
  const present = db.students.filter(s => rec[s.id] === 'P' || rec[s.id] === 'L').length;
  const marked = db.students.filter(s => rec[s.id]).length;
  const all = db.students.map(s => attStats(s.id)); const tp = all.reduce((a, x) => a + x.p + x.l, 0), tt = all.reduce((a, x) => a + x.total, 0);
  const avgs = db.students.map(s => overall(s.id)).filter(x => x.n); const mp = avgs.length ? pct(avgs.reduce((a, x) => a + x.got, 0), avgs.reduce((a, x) => a + x.max, 0)) : null;
  const gs = groups();
  const low = db.students.map(s => ({ s, a: attStats(s.id) })).filter(x => x.a.pct != null && x.a.pct < 75).sort((a, b) => a.a.pct - b.a.pct).slice(0, 5);
  const weak = db.students.map(s => ({ s, o: overall(s.id) })).filter(x => x.o.pct != null && x.o.pct < 40).sort((a, b) => a.o.pct - b.o.pct).slice(0, 5);
  const recent = [...db.tests].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 4);
  return `${t && t.hash === hashPw(DEFAULT_TEACHER_PW) ? `<div class="banner"><span>You are still using the default password. Change it before real use.</span><button class="btn sm yellow" data-act="changePw">Change</button></div>` : ''}
  ${pageH('Overview', `<small>${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</small>`)}
  <div class="tiles">
    <div class="tile"><div class="v">${db.students.length}</div><div class="k">Students enrolled</div></div>
    <div class="tile"><div class="v">${marked ? `${present}<small>/${marked}</small>` : '–'}</div><div class="k">${marked ? 'Present today' : 'Today not marked'}</div></div>
    <div class="tile"><div class="v">${fmtPct(pct(tp, tt))}</div><div class="k">Average attendance</div></div>
    <div class="tile"><div class="v">${fmtPct(mp)}</div><div class="k">Average marks</div></div>
  </div>
  <div class="card"><h3>Today’s attendance</h3>${gs.length ? gs.map(g => {
    const [c, s] = g.split('-'); const list = studentsIn(c, s); const m = list.filter(x => rec[x.id]); const p = m.filter(x => rec[x.id] !== 'A').length;
    return `<div class="row"><div class="row-main"><b>${gl(g)}</b><small>${m.length ? `${p} of ${list.length} present` : 'Not marked yet'}</small></div>${m.length ? `<div style="width:90px">${bar(pct(p, list.length), attTone(pct(p, list.length)))}</div>` : `<button class="btn sm" data-act="goMark" data-g="${g}">Mark</button>`}</div>`;
  }).join('') : '<div class="empty">No students yet. Add students to begin.</div>'}</div>
  <div class="card"><h3>Attendance below 75%</h3>${low.length ? low.map(x => `<button class="row" data-act="viewStudent" data-id="${x.s.id}"><span class="avatar">${initials(x.s.name)}</span><span class="row-main"><b>${esc(x.s.name)}</b><small>${gl(x.s.cls + '-' + x.s.sec)}</small></span>${chip(fmtPct(x.a.pct), 'low')}</button>`).join('') : '<div class="empty">Nobody is below the threshold.</div>'}</div>
  <div class="card"><h3>Marks below 40%</h3>${weak.length ? weak.map(x => `<button class="row" data-act="viewStudent" data-id="${x.s.id}"><span class="avatar">${initials(x.s.name)}</span><span class="row-main"><b>${esc(x.s.name)}</b><small>${gl(x.s.cls + '-' + x.s.sec)}</small></span>${chip(fmtPct(x.o.pct), 'low')}</button>`).join('') : '<div class="empty">Nobody is below the threshold.</div>'}</div>
  <div class="card"><h3>Recent tests</h3>${recent.length ? recent.map(t => { const st = testStats(t); return `<button class="row" data-act="openTest" data-id="${t.id}"><span class="row-main"><b>${esc(t.title)} · ${esc(t.subject)}</b><small>${gl(t.cls + '-' + t.sec)} · ${fmtShort(t.date)}</small></span><span class="row-end">${chip(fmtPct(st.avg), markTone(st.avg))}<small>class avg</small></span></button>`; }).join('') : '<div class="empty">No tests yet.</div>'}</div>`;
}

/* ===================== teacher: students ===================== */
function studentRow(s) {
  const a = attStats(s.id), o = overall(s.id);
  return `<button class="row" data-act="viewStudent" data-id="${s.id}"><span class="avatar">${initials(s.name)}</span><span class="row-main"><b>${esc(s.name)}</b><small>${s.id} · ${gl(s.cls + '-' + s.sec)} · Roll ${s.roll}</small></span><span class="row-end">${chip('Att ' + fmtPct(a.pct), attTone(a.pct))}<small>Marks ${fmtPct(o.pct)}</small></span></button>`;
}
function filteredStudents() {
  const q = S.ui.q.trim().toLowerCase(), g = S.ui.fGroup;
  return db.students.filter(s => (!g || `${s.cls}-${s.sec}` === g) && (!q || s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q))).sort((a, b) => cmpGroup(`${a.cls}-${a.sec}`, `${b.cls}-${b.sec}`) || a.roll - b.roll);
}
function studentListHtml() {
  const l = filteredStudents();
  return l.length ? l.map(studentRow).join('') : '<div class="empty">No students match.</div>';
}
function tStudents() {
  return `${pageH('Students', `<button class="btn sm" data-act="addStudent">${svg('plus', 16)} Add</button>`)}
  <div class="toolbar"><input type="search" placeholder="Search name or ID" value="${esc(S.ui.q)}" data-in="search" aria-label="Search students"><select data-ch="fGroup" aria-label="Filter by class">${gopts(S.ui.fGroup, 'All classes')}</select></div>
  <div class="card" style="margin-top:8px"><div id="student-list">${studentListHtml()}</div></div>
  <p class="hint">${filteredStudents().length} of ${db.students.length} students shown.</p>`;
}

function studentForm(s) {
  const edit = !!s; const g0 = (S.ui.fGroup || groups()[0] || '9-A').split('-');
  s = s || { cls: g0[0], sec: g0[1], roll: studentsIn(g0[0], g0[1]).reduce((m, x) => Math.max(m, x.roll), 0) + 1 };
  return `<form data-form="student" data-id="${edit ? s.id : ''}" novalidate>
  <div class="field"><label>Full name</label><input name="name" value="${esc(s.name || '')}" autocomplete="off"></div>
  <div class="grid2"><div class="field"><label>Class</label><select name="cls">${opts(db.settings.classes, s.cls)}</select></div><div class="field"><label>Section</label><select name="sec">${opts(db.settings.sections, s.sec)}</select></div></div>
  <div class="grid2"><div class="field"><label>Roll no.</label><input name="roll" type="number" min="1" value="${esc(s.roll)}"></div><div class="field"><label>Date of birth</label><input name="dob" type="date" max="${today()}" value="${esc(s.dob || '')}"></div></div>
  <div class="field"><label>Parent / guardian</label><input name="father" value="${esc(s.father || '')}" autocomplete="off"></div>
  <div class="field"><label>Phone</label><input name="phone" inputmode="tel" value="${esc(s.phone || '')}" autocomplete="off"></div>
  <div class="err" id="form-err" role="alert"></div>
  ${edit ? '' : '<p class="hint">A Student ID is generated automatically. The first password is the date of birth as DDMMYYYY.</p>'}
  <div class="actions"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn">${edit ? 'Save changes' : 'Add student'}</button></div></form>`;
}

function studentReport(sid) {
  const a = attStats(sid), o = overall(sid), rk = rankOf(sid), subs = subjectAvgs(sid), res = results(sid).slice().reverse();
  return `<div class="tiles" style="margin-top:6px">
    <div class="tile"><div class="v">${fmtPct(a.pct)}</div><div class="k">Attendance (${a.p + a.l}/${a.total})</div></div>
    <div class="tile"><div class="v">${fmtPct(o.pct)}</div><div class="k">Overall marks</div></div>
    <div class="tile"><div class="v">${rk ? `${rk.rank}<small>/${rk.of}</small>` : '–'}</div><div class="k">Class rank</div></div>
    <div class="tile"><div class="v">${a.a}</div><div class="k">Days absent</div></div></div>
  <div class="card"><h3>Subject averages</h3>${subs.length ? subs.map(x => `<div class="srow"><span>${esc(x.subject)}</span>${bar(x.pct, markTone(x.pct))}<span>${fmtPct(x.pct)}</span></div>`).join('') : '<div class="empty">No marks recorded yet.</div>'}</div>
  <div class="card"><h3>All tests</h3>${res.length ? `<div class="tblwrap"><table class="tbl"><thead><tr><th>Test</th><th class="r">Score</th><th class="r">%</th></tr></thead><tbody>${res.map(x => `<tr><td><b>${esc(x.t.title)}</b><br><small>${esc(x.t.subject)} · ${fmtShort(x.t.date)}</small></td><td class="r">${num(x.score)}/${x.t.max}</td><td class="r">${chip(fmtPct(Math.round(x.p * 10) / 10), markTone(x.p))}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No tests yet.</div>'}</div>`;
}

function viewStudent(id) {
  const s = studentById(id); if (!s) return;
  modal(s.name, `<p class="muted" style="margin-bottom:6px">${s.id} · ${gl(s.cls + '-' + s.sec)} · Roll ${s.roll}</p>
  <dl class="kv" style="margin:10px 0 4px"><dt>Date of birth</dt><dd>${fmtDate(s.dob)}</dd><dt>Guardian</dt><dd>${esc(s.father) || '–'}</dd><dt>Phone</dt><dd>${esc(s.phone) || '–'}</dd></dl>
  ${studentReport(id)}
  <div class="actions"><button type="button" class="btn danger sm" data-act="deleteStudent" data-id="${id}">Delete</button><button type="button" class="btn ghost sm" data-act="resetPw" data-id="${id}">Reset password</button><button type="button" class="btn sm" data-act="editStudent" data-id="${id}">Edit</button></div>`);
}

/* ===================== teacher: attendance ===================== */
function loadDraft() {
  const gs = groups(); if (!S.ui.attGroup || !gs.includes(S.ui.attGroup)) S.ui.attGroup = gs[0] || '';
  const key = S.ui.attGroup + '|' + S.ui.attDate;
  if (S.ui.draftKey === key) return;
  S.ui.draftKey = key; S.ui.draft = {}; S.ui.saved = false;
  if (!S.ui.attGroup) return;
  const [c, sec] = S.ui.attGroup.split('-'); const saved = db.attendance[S.ui.attDate] || {};
  const list = studentsIn(c, sec); S.ui.saved = list.some(s => saved[s.id]);
  list.forEach(s => { S.ui.draft[s.id] = saved[s.id] || 'P'; });
}
function tAttendance() {
  loadDraft();
  if (!groups().length) return pageH('Attendance') + '<div class="empty">Add students first.</div>';
  const [c, sec] = S.ui.attGroup.split('-'); const list = studentsIn(c, sec);
  const cnt = { P: 0, A: 0, L: 0 }; list.forEach(s => { cnt[S.ui.draft[s.id]]++; });
  const sunday = parseISO(S.ui.attDate).getDay() === 0;
  return `${pageH('Attendance')}
  <div class="toolbar"><select data-ch="attGroup" aria-label="Class">${gopts(S.ui.attGroup)}</select><input type="date" value="${S.ui.attDate}" max="${today()}" data-ch="attDate" aria-label="Date"></div>
  ${sunday ? '<div class="banner" style="margin-top:10px">This date is a Sunday.</div>' : ''}
  <div class="card" style="margin-top:8px"><h3><span>${gl(S.ui.attGroup)} · ${fmtDate(S.ui.attDate)}</span>${S.ui.saved ? chip('Saved', 'good') : chip('Not saved', 'mid')}</h3>
  ${list.map(s => `<div class="row"><span class="roll">${s.roll}</span><span class="row-main"><b>${esc(s.name)}</b></span><div class="att" role="group" aria-label="${esc(s.name)}">${['P', 'A', 'L'].map(v => `<button type="button" class="${v}${S.ui.draft[s.id] === v ? ' on' : ''}" data-act="att" data-id="${s.id}" data-v="${v}" aria-pressed="${S.ui.draft[s.id] === v}" aria-label="${{ P: 'Present', A: 'Absent', L: 'Late' }[v]}">${v}</button>`).join('')}</div></div>`).join('')}</div>
  <div class="sticky-save"><span class="sum"><b>${cnt.P}</b> present · <b>${cnt.A}</b> absent · <b>${cnt.L}</b> late</span><span style="display:flex;gap:8px"><button class="btn ghost sm" data-act="attAll">All present</button><button class="btn sm" data-act="attSave">Save</button></span></div>
  <p class="hint">P present · A absent · L late (late counts as present). Every student starts as present; correct it before saving.</p>`;
}

/* ===================== teacher: marks ===================== */
function tMarks() {
  const g = S.ui.mGroup, ty = S.ui.mType;
  const list = db.tests.filter(t => (!g || `${t.cls}-${t.sec}` === g) && (!ty || t.type === ty)).sort((a, b) => (a.date < b.date ? 1 : -1));
  return `${pageH('Tests & marks', `<button class="btn sm" data-act="newTest">${svg('plus', 16)} New test</button>`)}
  <div class="toolbar"><select data-ch="mGroup" aria-label="Class">${gopts(g, 'All classes')}</select><select data-ch="mType" aria-label="Type"><option value="">All types</option>${Object.entries(TYPES).map(([k, v]) => `<option value="${k}"${ty === k ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
  <div class="card" style="margin-top:8px">${list.length ? list.map(t => { const st = testStats(t); return `<button class="row" data-act="openTest" data-id="${t.id}"><span class="row-main"><b>${esc(t.title)} · ${esc(t.subject)}</b><small>${gl(t.cls + '-' + t.sec)} · ${fmtShort(t.date)} · ${TYPES[t.type]} · max ${t.max} · ${st.entered}/${st.total} entered</small></span><span class="row-end">${chip(fmtPct(st.avg), markTone(st.avg))}<small>avg</small></span></button>`; }).join('') : '<div class="empty">No tests found.</div>'}</div>`;
}
function testForm() {
  const gs = groups(); if (!gs.length) { toast('Add students first.', true); return; }
  modal('New test', `<form data-form="test" novalidate>
  <div class="field"><label>Title</label><input name="title" value="Weekly Test" autocomplete="off"></div>
  <div class="grid2"><div class="field"><label>Type</label><select name="type" data-ch="testType">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div><div class="field"><label>Max marks</label><input name="max" type="number" min="1" value="20"></div></div>
  <div class="grid2"><div class="field"><label>Subject</label><select name="subject">${opts(db.settings.subjects)}</select></div><div class="field"><label>Class</label><select name="group">${gopts(S.ui.mGroup || gs[0])}</select></div></div>
  <div class="field"><label>Date</label><input name="date" type="date" max="${today()}" value="${today()}"></div>
  <div class="err" id="form-err" role="alert"></div>
  <div class="actions"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn">Create &amp; enter marks</button></div></form>`);
}
function openTest(id) {
  const t = db.tests.find(x => x.id === id); if (!t) return;
  const list = studentsIn(t.cls, t.sec);
  modal(`${t.title} · ${t.subject}`, `<form data-form="marks" data-id="${t.id}" novalidate>
  <p class="muted">${gl(t.cls + '-' + t.sec)} · ${fmtDate(t.date)} · ${TYPES[t.type]} · maximum ${t.max}. Leave blank if the student was absent.</p>
  <div style="margin-top:8px">${list.length ? list.map(s => `<div class="mrow"><span class="roll">${s.roll}</span><span class="nm">${esc(s.name)}</span><input type="number" inputmode="decimal" step="0.5" min="0" max="${t.max}" name="m_${s.id}" value="${t.marks[s.id] ?? ''}" placeholder="AB" aria-label="Marks for ${esc(s.name)}"></div>`).join('') : '<div class="empty">No students in this class.</div>'}</div>
  <div class="err" id="form-err" role="alert"></div>
  <div class="actions"><button type="button" class="btn danger sm" data-act="deleteTest" data-id="${t.id}">Delete test</button><span class="grow"></span><button type="button" class="btn ghost" data-act="closeModal">Close</button><button class="btn"${list.length ? '' : ' disabled'}>Save marks</button></div></form>`);
}

/* ===================== teacher: more ===================== */
function tMore() {
  const me = db.teachers.find(t => t.id === S.user.id);
  return `${pageH('More')}
  <div class="card" style="margin-top:0"><h3>Account</h3><div class="row"><span class="avatar">${initials(me.name)}</span><span class="row-main"><b>${esc(me.name)}</b><small>@${esc(me.username)}</small></span><button class="btn ghost sm" data-act="changePw">Change password</button></div></div>
  <div class="card"><h3>Export (CSV)</h3><div class="actions" style="margin-top:0;justify-content:flex-start"><button class="btn ghost sm" data-act="export" data-k="students">Students</button><button class="btn ghost sm" data-act="export" data-k="attendance">Attendance</button><button class="btn ghost sm" data-act="export" data-k="marks">Marks</button></div></div>
  <div class="card"><h3>Academic setup</h3><form data-form="settings" novalidate>
    <div class="field"><label>Session</label><input name="session" value="${esc(db.settings.session)}"></div>
    <div class="field"><label>Classes (comma separated)</label><input name="classes" value="${esc(db.settings.classes.join(', '))}"></div>
    <div class="field"><label>Sections</label><input name="sections" value="${esc(db.settings.sections.join(', '))}"></div>
    <div class="field"><label>Subjects</label><input name="subjects" value="${esc(db.settings.subjects.join(', '))}"></div>
    <button class="btn sm">Save setup</button></form></div>
  <div class="card"><h3>Teacher accounts</h3>${db.teachers.map(t => `<div class="row"><span class="row-main"><b>${esc(t.name)}</b><small>@${esc(t.username)}</small></span>${t.id === me.id ? chip('You', 'n') : `<button class="btn danger sm" data-act="delTeacher" data-id="${t.id}">Remove</button>`}</div>`).join('')}<div class="actions" style="justify-content:flex-start"><button class="btn ghost sm" data-act="addTeacher">${svg('plus', 16)} Add teacher</button></div></div>
  <div class="card"><h3>Data</h3><p class="muted" style="margin-bottom:10px">The app currently holds sample students, attendance and marks. Clear them before entering real records.</p><div class="actions" style="justify-content:flex-start;margin-top:0"><button class="btn danger sm" data-act="clearData">Clear all student data</button><button class="btn ghost sm" data-act="resetDemo">Reload sample data</button></div></div>
  <p class="hint" style="text-align:center">Deepak Memorial Academy portal · v1.0</p>`;
}

/* ===================== student views ===================== */
function ring(p, size = 86) {
  const r = 36, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, p ?? 0));
  return `<div class="ringwrap" style="width:${size}px;height:${size}px"><svg viewBox="0 0 86 86" width="${size}" height="${size}" aria-hidden="true"><circle cx="43" cy="43" r="${r}" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="8"/><circle cx="43" cy="43" r="${r}" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(c * v) / 100} ${c}" transform="rotate(-90 43 43)"/></svg><div class="rv">${p == null ? '–' : Math.round(p) + '%'}</div></div>`;
}
function trendChart(points) {
  if (points.length < 2) return '<div class="empty">Trend appears after two tests.</div>';
  const W = 320, H = 130, L = 28, R = 10, T = 10, B = 24;
  const x = i => L + (i * (W - L - R)) / (points.length - 1), y = p => T + (1 - p / 100) * (H - T - B);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.p).toFixed(1)}`).join(' ');
  const area = `${line} L${x(points.length - 1).toFixed(1)} ${H - B} L${x(0).toFixed(1)} ${H - B} Z`;
  return `<svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weekly test percentage trend">${[0, 50, 100].map(g => `<line x1="${L}" x2="${W - R}" y1="${y(g)}" y2="${y(g)}" stroke="#eae5e1"/><text x="${L - 6}" y="${y(g) + 3}" text-anchor="end" font-size="9" fill="#6f6a68">${g}</text>`).join('')}<path d="${area}" fill="#F5B800" opacity=".22"/><path d="${line}" fill="none" stroke="#B3121B" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>${points.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.p).toFixed(1)}" r="3.4" fill="#fff" stroke="#B3121B" stroke-width="2"/><text x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="9" fill="#6f6a68">${esc(p.l)}</text>`).join('')}</svg>`;
}
function sHome() {
  const s = studentById(S.user.id), a = attStats(s.id), o = overall(s.id), rk = rankOf(s.id);
  const wk = results(s.id).filter(x => x.t.type === 'weekly'); const last = wk[wk.length - 1];
  return `<div class="hero"><div><h2>Hello, ${esc(firstName(s.name))}</h2><p>${gl(s.cls + '-' + s.sec)} · Roll ${s.roll} · ${s.id}</p></div>${ring(a.pct)}</div>
  ${a.pct != null && a.pct < 75 ? `<div class="banner" style="margin-top:14px">Your attendance is ${fmtPct(a.pct)}, below the 75% requirement.</div>` : ''}
  <div class="tiles" style="margin-top:14px"><div class="tile"><div class="v">${fmtPct(a.pct)}</div><div class="k">Attendance</div></div><div class="tile"><div class="v">${fmtPct(o.pct)}</div><div class="k">Overall marks</div></div><div class="tile"><div class="v">${rk ? `${rk.rank}<small>/${rk.of}</small>` : '–'}</div><div class="k">Class rank</div></div><div class="tile"><div class="v">${last ? `${num(last.score)}<small>/${last.t.max}</small>` : '–'}</div><div class="k">Latest weekly test</div></div></div>
  <div class="card"><h3>Weekly test trend</h3>${trendChart(wk.slice(-8).map((x, i) => ({ p: x.p, l: fmtShort(x.t.date).replace(/ \w+$/, '') + '/' + (parseISO(x.t.date).getMonth() + 1) })))}</div>
  <div class="card"><h3>Subject averages</h3>${subjectAvgs(s.id).map(x => `<div class="srow"><span>${esc(x.subject)}</span>${bar(x.pct, markTone(x.pct))}<span>${fmtPct(x.pct)}</span></div>`).join('') || '<div class="empty">No marks recorded yet.</div>'}</div>`;
}
function sAttendance() {
  const s = studentById(S.user.id), a = attStats(s.id); const { y, m } = S.ui.cal;
  const first = new Date(y, m, 1), off = (first.getDay() + 6) % 7, dim = new Date(y, m + 1, 0).getDate(), td = today();
  let cells = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<div class="dow">${d}</div>`).join('') + '<div></div>'.repeat(off);
  let mp = 0, ma = 0, ml = 0;
  for (let d = 1; d <= dim; d++) {
    const k = `${y}-${pad(m + 1)}-${pad(d)}`, v = db.attendance[k]?.[s.id]; if (v === 'P') mp++; else if (v === 'A') ma++; else if (v === 'L') ml++;
    cells += `<div class="d ${v || ''}${new Date(y, m, d).getDay() === 0 ? ' off' : ''}${k === td ? ' today' : ''}" ${v ? `aria-label="${d}: ${{ P: 'present', A: 'absent', L: 'late' }[v]}"` : ''}>${d}${v ? `<i class="dot ${v}"></i>` : ''}</div>`;
  }
  return `${pageH('Attendance')}
  <div class="tiles"><div class="tile"><div class="v">${fmtPct(a.pct)}</div><div class="k">Overall</div></div><div class="tile"><div class="v">${a.p}</div><div class="k">Present</div></div><div class="tile"><div class="v">${a.a}</div><div class="k">Absent</div></div><div class="tile"><div class="v">${a.l}</div><div class="k">Late</div></div></div>
  <div class="card"><div class="monthnav"><button data-act="calPrev" aria-label="Previous month">${svg('left', 18)}</button><b>${first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</b><button data-act="calNext" aria-label="Next month">${svg('right', 18)}</button></div><div class="cal">${cells}</div>
  <div class="legend"><span><i class="dot P"></i>Present</span><span><i class="dot A"></i>Absent</span><span><i class="dot L"></i>Late</span><span>This month: ${mp} P · ${ma} A · ${ml} L</span></div></div>`;
}
function sMarks() {
  const s = studentById(S.user.id), tab = S.ui.sMarks;
  let res = results(s.id).slice().reverse(); if (tab === 'weekly') res = res.filter(x => x.t.type === 'weekly');
  return `${pageH('Marks')}
  <div class="seg" style="margin-bottom:6px"><button class="${tab === 'weekly' ? 'on' : ''}" data-act="sMarksTab" data-v="weekly">Weekly tests</button><button class="${tab === 'all' ? 'on' : ''}" data-act="sMarksTab" data-v="all">All tests</button></div>
  <div class="card"><h3>Subject averages</h3>${subjectAvgs(s.id).map(x => `<div class="srow"><span>${esc(x.subject)}</span>${bar(x.pct, markTone(x.pct))}<span>${fmtPct(x.pct)}</span></div>`).join('') || '<div class="empty">No marks recorded yet.</div>'}</div>
  <div class="card"><h3>${tab === 'weekly' ? 'Weekly tests' : 'All tests'}</h3>${res.length ? `<div class="tblwrap"><table class="tbl"><thead><tr><th>Test</th><th class="r">Score</th><th class="r">Class avg</th></tr></thead><tbody>${res.map(x => { const st = testStats(x.t); return `<tr><td><b>${esc(x.t.title)}</b><br><small>${esc(x.t.subject)} · ${fmtShort(x.t.date)}</small></td><td class="r"><b>${num(x.score)}/${x.t.max}</b><br>${chip(fmtPct(Math.round(x.p * 10) / 10), markTone(x.p))}</td><td class="r"><small>${fmtPct(st.avg)}</small></td></tr>`; }).join('')}</tbody></table></div>` : '<div class="empty">No tests to show.</div>'}</div>`;
}
function sProfile() {
  const s = studentById(S.user.id);
  return `${pageH('Profile')}<div class="card" style="margin-top:0"><div class="row"><span class="avatar">${initials(s.name)}</span><span class="row-main"><b>${esc(s.name)}</b><small>${s.id}</small></span></div>
  <dl class="kv" style="margin-top:12px"><dt>Class</dt><dd>${gl(s.cls + '-' + s.sec)}</dd><dt>Roll number</dt><dd>${s.roll}</dd><dt>Date of birth</dt><dd>${fmtDate(s.dob)}</dd><dt>Guardian</dt><dd>${esc(s.father) || '–'}</dd><dt>Phone</dt><dd>${esc(s.phone) || '–'}</dd><dt>Session</dt><dd>${esc(db.settings.session)}</dd></dl></div>
  <div class="actions" style="justify-content:flex-start"><button class="btn ghost" data-act="changePw">Change password</button><button class="btn danger" data-act="logout">Log out</button></div>`;
}

/* ===================== export ===================== */
const csvCell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
async function saveCsv(name, rows) {
  const text = '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  const cap = window.Capacitor?.Plugins;
  try {
    if (cap?.Filesystem && cap?.Share) {
      const w = await cap.Filesystem.writeFile({ path: name, data: text, directory: 'CACHE', encoding: 'utf8' });
      await cap.Share.share({ title: name, url: w.uri, dialogTitle: 'Save or share ' + name }); return;
    }
  } catch (e) { if (String(e?.message || e).toLowerCase().includes('cancel')) return; }
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Exported ' + name);
}
function doExport(k) {
  const stamp = today();
  if (k === 'students') return saveCsv(`students-${stamp}.csv`, [['Student ID', 'Name', 'Class', 'Section', 'Roll', 'DOB', 'Guardian', 'Phone', 'Attendance %', 'Overall marks %'], ...db.students.map(s => [s.id, s.name, s.cls, s.sec, s.roll, s.dob, s.father, s.phone, attStats(s.id).pct ?? '', overall(s.id).pct ?? ''])]);
  if (k === 'attendance') { const rows = [['Date', 'Student ID', 'Name', 'Class', 'Section', 'Status']]; Object.keys(db.attendance).sort().forEach(d => db.students.forEach(s => { const v = db.attendance[d][s.id]; if (v) rows.push([d, s.id, s.name, s.cls, s.sec, { P: 'Present', A: 'Absent', L: 'Late' }[v]]); })); return saveCsv(`attendance-${stamp}.csv`, rows); }
  const rows = [['Date', 'Test', 'Type', 'Subject', 'Class', 'Section', 'Student ID', 'Name', 'Marks', 'Max']];
  [...db.tests].sort((a, b) => (a.date < b.date ? -1 : 1)).forEach(t => studentsIn(t.cls, t.sec).forEach(s => rows.push([t.date, t.title, TYPES[t.type], t.subject, t.cls, t.sec, s.id, s.name, t.marks[s.id] ?? 'AB', t.max])));
  return saveCsv(`marks-${stamp}.csv`, rows);
}

/* ===================== actions ===================== */
function pwForm(title) {
  modal(title, `<form data-form="pw" novalidate><div class="field"><label>Current password</label><input name="cur" type="password" autocomplete="off"></div><div class="field"><label>New password (min. 6 characters)</label><input name="n1" type="password" autocomplete="off"></div><div class="field"><label>Repeat new password</label><input name="n2" type="password" autocomplete="off"></div><div class="err" id="form-err" role="alert"></div><div class="actions"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn">Update password</button></div></form>`);
}
const setErr = m => { const e = $('#form-err'); if (e) e.textContent = m; };

const act = {
  closeModal: () => closeModal(),
  confirmYes: () => { const cb = confirmBox.cb; closeModal(); cb && cb(); },
  setRole: el => { S.ui.role = el.dataset.role; render(); },
  tab: el => { S.tab = el.dataset.tab; render(); },
  logout: () => { S.user = null; lsDel(SKEY); S.tab = 'home'; closeModal(); render(); },
  addStudent: () => modal('Add student', studentForm()),
  editStudent: el => { const s = studentById(el.dataset.id); modal('Edit student', studentForm(s)); },
  viewStudent: el => viewStudent(el.dataset.id),
  deleteStudent: el => { const s = studentById(el.dataset.id); confirmBox('Delete student?', `This permanently removes <b>${esc(s.name)}</b> along with their attendance and marks.`, 'Delete', () => { db.students = db.students.filter(x => x.id !== s.id); Object.values(db.attendance).forEach(d => delete d[s.id]); db.tests.forEach(t => delete t.marks[s.id]); S.ui.draftKey = null; persist(); toast('Student deleted'); render(true); }); },
  resetPw: el => { const s = studentById(el.dataset.id); confirmBox('Reset password?', `${esc(s.name)}’s password will go back to their date of birth (DDMMYYYY).`, 'Reset', () => { s.hash = hashPw(dobToPw(s.dob)); persist(); toast('Password reset'); }); },
  att: el => { S.ui.draft[el.dataset.id] = el.dataset.v; S.ui.saved = false; render(true); },
  attAll: () => { Object.keys(S.ui.draft).forEach(k => { S.ui.draft[k] = 'P'; }); S.ui.saved = false; render(true); },
  attSave: () => { if (!S.ui.attGroup) return; (db.attendance[S.ui.attDate] ||= {}); Object.assign(db.attendance[S.ui.attDate], S.ui.draft); persist(); S.ui.saved = true; toast('Attendance saved'); render(true); },
  goMark: el => { S.ui.attGroup = el.dataset.g; S.ui.attDate = today(); S.ui.draftKey = null; S.tab = 'attendance'; render(); },
  newTest: () => testForm(),
  openTest: el => openTest(el.dataset.id),
  deleteTest: el => { const t = db.tests.find(x => x.id === el.dataset.id); confirmBox('Delete test?', `<b>${esc(t.title)} · ${esc(t.subject)}</b> and all its marks will be removed.`, 'Delete', () => { db.tests = db.tests.filter(x => x.id !== t.id); persist(); toast('Test deleted'); render(true); }); },
  changePw: () => pwForm('Change password'),
  export: el => doExport(el.dataset.k),
  addTeacher: () => modal('Add teacher', `<form data-form="teacher" novalidate><div class="field"><label>Name</label><input name="name" autocomplete="off"></div><div class="field"><label>Username</label><input name="username" autocapitalize="off" autocomplete="off"></div><div class="field"><label>Password (min. 6 characters)</label><input name="pw" type="password" autocomplete="off"></div><div class="err" id="form-err" role="alert"></div><div class="actions"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn">Add teacher</button></div></form>`),
  delTeacher: el => { const t = db.teachers.find(x => x.id === el.dataset.id); confirmBox('Remove teacher?', `${esc(t.name)} will no longer be able to sign in.`, 'Remove', () => { db.teachers = db.teachers.filter(x => x.id !== t.id); persist(); render(true); }); },
  clearData: () => confirmBox('Clear all student data?', 'Every student, attendance record and test will be deleted. Teacher accounts and setup are kept. This cannot be undone.', 'Clear everything', () => { db.students = []; db.attendance = {}; db.tests = []; S.ui.draftKey = null; S.ui.fGroup = S.ui.mGroup = S.ui.attGroup = ''; persist(); toast('All student data cleared'); render(); }),
  resetDemo: () => confirmBox('Reload sample data?', 'This replaces ALL current students, attendance, tests and accounts with the sample set.', 'Replace', () => { db = seedDemo(); S.ui.draftKey = null; S.ui.fGroup = S.ui.mGroup = S.ui.attGroup = ''; persist(); S.user = { role: 'teacher', id: 't1' }; lsSet(SKEY, JSON.stringify(S.user)); toast('Sample data loaded'); render(); }),
  calPrev: () => { const c = S.ui.cal; c.m--; if (c.m < 0) { c.m = 11; c.y--; } render(true); },
  calNext: () => { const c = S.ui.cal; c.m++; if (c.m > 11) { c.m = 0; c.y++; } render(true); },
  sMarksTab: el => { S.ui.sMarks = el.dataset.v; render(true); }
};

const forms = {
  login(f) {
    const u = f.u.value.trim(), p = f.p.value, err = $('#login-err');
    if (!u || !p) { err.textContent = 'Enter your ID and password.'; return; }
    const h = hashPw(p); let user = null;
    if (S.ui.role === 'teacher') { const t = db.teachers.find(x => x.username.toLowerCase() === u.toLowerCase()); if (t && t.hash === h) user = { role: 'teacher', id: t.id }; }
    else { const s = db.students.find(x => x.id.toUpperCase() === u.toUpperCase()); if (s && s.hash === h) user = { role: 'student', id: s.id }; }
    if (!user) { err.textContent = 'Incorrect ID or password.'; f.p.value = ''; return; }
    S.user = user; S.tab = 'home'; lsSet(SKEY, JSON.stringify(user)); render();
  },
  student(f) {
    const id = f.dataset.id, name = f.elements.name.value.trim().replace(/\s+/g, ' '), cls = f.cls.value, sec = f.sec.value, roll = parseInt(f.roll.value, 10), dob = f.dob.value;
    if (name.length < 2) return setErr('Enter the student’s full name.');
    if (!(roll > 0)) return setErr('Enter a valid roll number.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || dob > today()) return setErr('Enter a valid date of birth.');
    if (db.students.some(s => s.id !== id && s.cls === cls && s.sec === sec && s.roll === roll)) return setErr(`Roll ${roll} is already taken in ${gl(cls + '-' + sec)}.`);
    const data = { name, cls, sec, roll, dob, father: f.father.value.trim(), phone: f.phone.value.trim() };
    if (id) { const s = studentById(id); const dobChanged = s.dob !== dob; Object.assign(s, data); if (dobChanged) s.hash = hashPw(dobToPw(dob)); toast('Changes saved'); }
    else {
      const max = db.students.reduce((m, s) => Math.max(m, parseInt(s.id.replace(/\D/g, '').slice(2), 10) || 0), 0);
      const yy = String(new Date().getFullYear()).slice(2);
      db.students.push({ id: `DMA${yy}${String(max + 1).padStart(3, '0')}`, ...data, hash: hashPw(dobToPw(dob)) }); toast('Student added');
    }
    S.ui.draftKey = null; persist(); closeModal(); render(true);
  },
  test(f) {
    const title = f.elements.title.value.trim(), max = parseFloat(f.max.value), date = f.date.value, [cls, sec] = f.group.value.split('-');
    if (!title) return setErr('Enter a title.'); if (!(max > 0)) return setErr('Maximum marks must be above zero.'); if (!date) return setErr('Pick a date.');
    const t = { id: uid(), title, subject: f.subject.value, cls, sec, type: f.type.value, max, date, marks: {} };
    db.tests.push(t); persist(); render(true); openTest(t.id);
  },
  marks(f) {
    const t = db.tests.find(x => x.id === f.dataset.id), marks = {};
    for (const s of studentsIn(t.cls, t.sec)) {
      const raw = f.elements['m_' + s.id].value.trim();
      if (raw === '') { marks[s.id] = null; continue; }
      const v = Number(raw);
      if (!Number.isFinite(v) || v < 0 || v > t.max) return setErr(`${s.name}: marks must be between 0 and ${t.max}.`);
      marks[s.id] = v;
    }
    t.marks = marks; persist(); closeModal(); toast('Marks saved'); render(true);
  },
  pw(f) {
    const me = S.user.role === 'teacher' ? db.teachers.find(t => t.id === S.user.id) : studentById(S.user.id);
    if (hashPw(f.cur.value) !== me.hash) return setErr('Current password is incorrect.');
    if (f.n1.value.length < 6) return setErr('New password needs at least 6 characters.');
    if (f.n1.value !== f.n2.value) return setErr('New passwords do not match.');
    if (f.n1.value === f.cur.value) return setErr('Choose a different password.');
    me.hash = hashPw(f.n1.value); persist(); closeModal(); toast('Password updated'); render(true);
  },
  teacher(f) {
    const name = f.elements.name.value.trim(), username = f.username.value.trim().toLowerCase();
    if (!name || !/^[a-z0-9._-]{3,}$/.test(username)) return setErr('Name required; username needs 3+ letters, digits, . _ -');
    if (f.pw.value.length < 6) return setErr('Password needs at least 6 characters.');
    if (db.teachers.some(t => t.username === username)) return setErr('That username is taken.');
    db.teachers.push({ id: uid(), name, username, hash: hashPw(f.pw.value) }); persist(); closeModal(); toast('Teacher added'); render(true);
  },
  settings(f) {
    const list = v => [...new Set(v.split(',').map(x => x.trim()).filter(Boolean))];
    const classes = list(f.classes.value), sections = list(f.sections.value), subjects = list(f.subjects.value);
    if (!classes.length || !sections.length || !subjects.length) return toast('Classes, sections and subjects cannot be empty.', true);
    if (!classes.every(c => /^\d{1,2}$/.test(c))) return toast('Classes must be numbers, e.g. 6, 7, 8.', true);
    Object.assign(db.settings, { session: f.session.value.trim() || db.settings.session, classes, sections, subjects }); persist(); toast('Setup saved'); render(true);
  }
};

const changes = {
  fGroup: el => { S.ui.fGroup = el.value; render(true); },
  attGroup: el => { S.ui.attGroup = el.value; S.ui.draftKey = null; render(true); },
  attDate: el => { if (!el.value || el.value > today()) return; S.ui.attDate = el.value; S.ui.draftKey = null; render(true); },
  mGroup: el => { S.ui.mGroup = el.value; render(true); },
  mType: el => { S.ui.mType = el.value; render(true); },
  testType: el => { const f = el.form; f.max.value = TYPE_MAX[el.value]; if (/^(Weekly Test|Unit Test|Half-yearly|Annual)/.test(f.elements.title.value)) f.elements.title.value = { weekly: 'Weekly Test', unit: 'Unit Test', term: 'Half-yearly Exam', annual: 'Annual Exam' }[el.value]; }
};
const inputs = {
  search: el => { S.ui.q = el.value; const l = $('#student-list'); if (l) l.innerHTML = studentListHtml(); }
};

document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && act[el.dataset.act]) act[el.dataset.act](el, e); });
document.addEventListener('change', e => { const el = e.target.closest('[data-ch]'); if (el && changes[el.dataset.ch]) changes[el.dataset.ch](el, e); });
document.addEventListener('input', e => { const el = e.target.closest('[data-in]'); if (el && inputs[el.dataset.in]) inputs[el.dataset.in](el, e); });
document.addEventListener('submit', e => { const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault(); forms[f.dataset.form] && forms[f.dataset.form](f); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#modal-root').firstChild) closeModal(); });

render();
})();
