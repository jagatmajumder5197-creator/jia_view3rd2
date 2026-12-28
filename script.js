'use strict';

/* ===== CONFIG ===== */
const BASE = 'https://script.google.com/macros/s/';
const TERMS = {
  t1: { label: '1st Term', url: BASE + 'AKfycbyNApf1tq6L7JMKt37bp_XrRl6PHBrJFSraFzYpK2zHQgIfNmPeSVZACzKG5XfUQE2Pkg/exec' },
  t2: { label: '2nd Term', url: BASE + 'AKfycbyiDr4VgkHxsAOw-sOIE-soh471fH8tY8hZXPGHtVz6U2KAgglLog6wfviNgspOXCuE/exec' },
  t3: { label: '3rd Term', url: BASE + 'AKfycbyOnxQqelRC93Xmx61AHsmX3XsB6u3qKK_LtY0miKigHQGwH2fz75Ho1hxy8YoYYsYWQQ/exec' }
};
const YEAR = '2026';
/* Class teachers, keyed by normalised class (NURSERY, LKG, UKG, 1, 2 … or LKGA with section).
   Example: LKG: { name: 'Teacher name', sign: 'signs/lkg.png' }
   If a class is not listed, the sheet's CLASS TEACHER column is used. */
const TEACHERS = {};
/* Full marks per subject, per term. 0 = unknown (percentage is then taken from the sheet only). */
const FULL_MARKS = { t1: 0, t2: 0, t3: 0 };

/* ===== HELPERS ===== */
const $ = id => document.getElementById(id);
const cache = {};
let term = 't1';
let student = null; // identity of the student now shown

const key = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');
const digits = s => String(s ?? '').replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function normClass(v) {
  let c = key(digits(v)).replace(/^(CLASS|STD)/, '').replace(/^(\d+)(ST|ND|RD|TH)/, '$1');
  const roman = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8 };
  return String(roman[c] || c);
}
const normRoll = v => key(digits(v).trim().replace(/\.0+$/, '')).replace(/^0+(?=\d)/, '');

const FIELDS = {
  cls: ['CLASS', 'CLASSNAME', 'STD'],
  sec: ['SECTION', 'SEC'],
  roll: ['ROLL', 'ROLLNO', 'ROLLNUMBER'],
  id: ['ID', 'STUDENTID', 'UID'],
  name: ['NAME', 'STUDENTNAME', 'STUDENTSNAME'],
  father: ['FATHERNAME', 'FATHERSNAME', 'FATHER'],
  mother: ['MOTHERNAME', 'MOTHERSNAME', 'MOTHER'],
  total: ['TOTAL', 'TOTALMARKS', 'GRANDTOTAL', 'OBTAINEDMARKS'],
  full: ['FULLMARKS', 'MAXMARKS', 'OUTOF'],
  percent: ['PERCENTAGE', 'PERCENT'],
  grade: ['GRADE'],
  rank: ['RANK', 'POSITION'],
  result: ['RESULT', 'REMARKS'],
  teacher: ['CLASSTEACHER', 'TEACHER', 'TEACHERNAME']
};
// Columns that are never subjects
const IGNORE = new Set(['SL', 'SLNO', 'SERIAL', 'SERIALNO', 'TIMESTAMP', 'DATE', 'DOB', 'DATEOFBIRTH', 'PHONE', 'MOBILE', 'MOBILENO', 'PHONENO', 'ADDRESS', 'GENDER', 'SEX', 'AADHAAR', 'AADHAR', 'YEAR', 'SESSION', 'TERM', 'PHOTO']);
const META = new Set([...Object.values(FIELDS).flat(), ...IGNORE]);

function parse(row) {
  const byKey = {};
  Object.entries(row).forEach(([k, v]) => { byKey[key(k)] = v; });
  const s = {};
  for (const [f, names] of Object.entries(FIELDS)) {
    const hit = names.find(n => byKey[n] !== undefined && byKey[n] !== '');
    s[f] = hit ? String(byKey[hit]).trim() : '';
  }
  s.classKey = normClass(s.cls);
  const sec = key(s.sec);
  if (sec && !s.classKey.endsWith(sec)) s.classKey += sec;
  s.rollKey = normRoll(s.roll);
  s.idKey = key(s.id);
  // A subject is any other column holding a number or "AB"
  s.subjects = Object.entries(row)
    .filter(([k, v]) => key(k) && !META.has(key(k)) && /^(\d+(\.\d+)?|AB|ABSENT)$/i.test(digits(v).trim()))
    .map(([k, v]) => ({ name: k.replace(/_/g, ' '), mark: digits(v).trim() }));
  return s;
}

/* ===== DATA ===== */
function toRows(json) {
  if (json && json.error) throw new Error('Apps Script error: ' + json.error);
  let rows = Array.isArray(json) ? json : json?.data ?? json?.students ?? json?.rows;
  if (!Array.isArray(rows)) throw new Error('No array, data, students or rows found. Keys received: ' + Object.keys(json || {}).join(', '));
  if (Array.isArray(rows[0])) { // header row + value rows
    const [head, ...body] = rows;
    rows = body.map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
  }
  return rows;
}

async function load(t) {
  if (cache[t]) return cache[t];
  const res = await fetch(`${TERMS[t].url}?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); }
  catch { throw new Error('Response is not JSON. In Apps Script, check doGet() and deploy with access "Anyone". Start of response: ' + text.slice(0, 120)); }
  const list = toRows(json).map(parse).filter(s => s.name || s.rollKey || s.idKey);
  if (!list.length) throw new Error('The sheet returned no student rows.');
  if (!list.some(s => s.classKey && s.rollKey)) throw new Error('CLASS and ROLL columns were not found.');
  cache[t] = list;
  return list;
}

// CLASS + ROLL first, I_D only as fallback
function find(list, q) {
  let hits = q.classKey && q.rollKey ? list.filter(s => s.classKey === q.classKey && s.rollKey === q.rollKey) : [];
  if (!hits.length && q.idKey) hits = list.filter(s => s.idKey === q.idKey);
  if (hits.length > 1) throw new Error('More than one row matches this Class and Roll / ID. Please correct the sheet.');
  return hits[0];
}

/* ===== VIEW ===== */
function showError(msg) { $('errorBox').textContent = msg; $('errorBox').hidden = !msg; }
function busy(on) {
  $('status').textContent = on ? 'Loading…' : '';
  document.querySelectorAll('.terms button, #searchBtn').forEach(b => { b.disabled = on; });
}

function fillClasses(list) {
  const old = $('classSelect').value;
  const classes = new Map(list.filter(s => s.classKey).map(s => [s.classKey, s.cls + (s.sec ? ' - ' + s.sec : '')]));
  $('classSelect').innerHTML = '<option value="">Select class</option>' +
    [...classes].sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }))
      .map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
  if (classes.has(old)) $('classSelect').value = old;
}

function render(s) {
  const marks = s.subjects.map(x => Number(x.mark) || 0);
  const total = s.total || marks.reduce((a, b) => a + b, 0);
  const full = Number(s.full) || FULL_MARKS[term] * s.subjects.length;
  const percent = s.percent || (full ? (Number(total) / full * 100).toFixed(2) : '');
  const teacher = TEACHERS[s.classKey] || { name: s.teacher };
  const info = [['Name', s.name], ['Student ID', s.id], ['Class', s.cls], ['Section', s.sec], ['Roll', s.roll], ["Father's name", s.father], ["Mother's name", s.mother]];
  const summary = [['Percentage', percent && (String(percent).includes('%') ? percent : percent + '%')], ['Grade', s.grade], ['Rank', s.rank], ['Result', s.result]];

  $('marksheet').innerHTML = `
    <h2>Shripur Kindergarten School</h2>
    <h3>${esc(TERMS[term].label)} Marksheet, ${YEAR}</h3>
    <div class="info">${info.filter(i => i[1]).map(([l, v]) => `<div>${esc(l)}: <strong>${esc(v)}</strong></div>`).join('')}</div>
    <table>
      <thead><tr><th>Subject</th><th>Marks obtained</th></tr></thead>
      <tbody>${s.subjects.map(x => `<tr><td>${esc(x.name)}</td><td>${esc(x.mark)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><th>Total</th><th>${esc(total)}${full ? ' / ' + full : ''}</th></tr></tfoot>
    </table>
    <div class="summary">${summary.filter(i => i[1]).map(([l, v]) => `<span>${l}: ${esc(v)}</span>`).join('')}</div>
    <div class="signs">
      <div><span></span><b>Guardian</b></div>
      <div><span>${teacher.sign ? `<img src="${esc(teacher.sign)}" alt="">` : ''}</span><b>${esc(teacher.name)}<br>Class Teacher</b></div>
      <div><span></span><b>Head Teacher</b></div>
    </div>`;
  $('resultArea').hidden = false;
  $('searchForm').hidden = true;
}

/* ===== ACTIONS ===== */
let request = 0;
async function run(t, query) {
  const mine = ++request;
  term = t;
  document.querySelectorAll('.terms button').forEach(b => b.classList.toggle('active', b.dataset.term === t));
  showError('');
  $('resultArea').hidden = true; // never leave another term's marksheet on screen
  busy(true);
  try {
    const list = await load(t);
    if (mine !== request) return;
    fillClasses(list);
    if (!query) { $('searchForm').hidden = false; return; }
    const s = find(list, query);
    if (!s) throw new Error(`No ${TERMS[t].label} record found for this student. Check Class, Roll or ID.`);
    student = { classKey: s.classKey, rollKey: s.rollKey, idKey: s.idKey || query.idKey };
    render(s);
  } catch (e) {
    if (mine !== request) return;
    $('searchForm').hidden = false;
    showError(`${TERMS[t].label}: ${e.message}`);
  } finally {
    if (mine === request) busy(false);
  }
}

document.querySelectorAll('.terms button').forEach(b => b.addEventListener('click', () => run(b.dataset.term, student)));

$('searchForm').addEventListener('submit', e => {
  e.preventDefault();
  const q = { classKey: $('classSelect').value, rollKey: normRoll($('rollInput').value), idKey: key($('idInput').value) };
  if (!(q.classKey && q.rollKey) && !q.idKey) return showError('Select Class and enter Roll, or enter Student ID.');
  run(term, q);
});

$('againBtn').addEventListener('click', () => {
  student = null;
  $('searchForm').reset();
  $('resultArea').hidden = true;
  $('searchForm').hidden = false;
  showError('');
});

$('printBtn').addEventListener('click', () => window.print());

$('pdfBtn').addEventListener('click', async () => {
  if (!window.html2pdf) return showError('PDF library did not load. Check the internet, or use Print and choose "Save as PDF".');
  $('pdfBtn').disabled = true;
  try {
    await html2pdf().set({
      margin: 10,
      filename: `${student.classKey}_Roll${student.rollKey}_${term}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, scrollX: 0, scrollY: 0, windowWidth: 900 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    }).from($('marksheet')).save();
  } catch (e) {
    showError('PDF failed: ' + e.message);
  } finally {
    $('pdfBtn').disabled = false;
  }
});

run('t1', null);
