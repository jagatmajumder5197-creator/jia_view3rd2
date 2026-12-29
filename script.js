// শুধু এই ৩টা URL বদলাবেন
const BASE = 'https://script.google.com/macros/s/';
const TERM_URLS = [
  BASE + 'AKfycbyNApf1tq6L7JMKt37bp_XrRl6PHBrJFSraFzYpK2zHQgIfNmPeSVZACzKG5XfUQE2Pkg/exec', // 1st
  BASE + 'AKfycbyiDr4VgkHxsAOw-sOIE-soh471fH8tY8hZXPGHtVz6U2KAgglLog6wfviNgspOXCuE/exec', // 2nd
  BASE + 'AKfycbyOnxQqelRC93Xmx61AHsmX3XsB6u3qKK_LtY0miKigHQGwH2fz75Ho1hxy8YoYYsYWQQ/exec'  // 3rd
];
let oldTerms = [[], []];
let loadErrors = [];
const SHOW_ANNUAL = true; // false = 3rd Term only, as in the old portal

let allStudents = [];

const subjects = [
  { name: 'BENGALI', fm: 'FMB', written: 'WTB', oral: 'OLB' },
  { name: 'ENGLISH', fm: 'FME', written: 'WTE', oral: 'OLE' },
  { name: 'MATHEMATICS', fm: 'FMM', written: 'WTM', oral: 'OLM' },
  { name: 'HINDI', fm: 'FMHN', written: 'WTHN', oral: 'OLHN' },
  { name: 'COMPUTER', fm: 'FMCM', written: 'WTCM', oral: 'OLCM' },
  { name: 'GK', fm: 'FMGK', written: 'WTGK', oral: 'OLGK' },
  { name: 'EVS', fm: 'FMEV', written: 'WTEV', oral: 'OLEV' },
  { name: 'LSC', fm: 'FMLSC', written: 'WTLSC', oral: 'OLLSC' },
  { name: 'PSC', fm: 'FMPSC', written: 'WTPSC', oral: 'OLPSC' },
  { name: 'BENG RHYM', fm: 'FMRYMB', written: 'WTRYMB', oral: 'OLRYMB' },
  { name: 'ENG RHYM', fm: 'FMRYME', written: 'WTRYME', oral: 'OLRYME' },
  { name: 'HISTORY', fm: 'FMHS', written: 'WTHS', oral: 'OLHS' },
  { name: 'GEOGRAPHY', fm: 'FMG', written: 'WTG', oral: 'OLG' }
];

const CLASS_ORDER = [
  'NUR_A', 'NUR_B', 'LKG_A', 'LKG_B', 'UKG_A', 'UKG_B',
  'I (A)', 'I (B)', 'II (Two)', 'III (Three)', 'IV (Four)',
  'V (Five)', 'VI (Six)', 'VII (Seven)', 'VIII (Eight)',
  'IX (Nine)', 'X (Ten)'
];

function classSortIndex(cls) {
  const idx = CLASS_ORDER.indexOf(cls);
  return idx === -1 ? CLASS_ORDER.length + 1 : idx;
}

function safeNum(val) {
  const n = Number(val);
  return isNaN(n) ? 0 : n;
}

async function fetchTerm(url) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(url + '?t=' + Date.now(), { cache: 'no-store', signal: controller.signal });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const json = await response.json();
    const rows = Array.isArray(json) ? json : json.data || json.students || json.rows;
    if (!Array.isArray(rows)) throw new Error(json.error || 'Invalid JSON Data');
    return rows;
  } finally {
    clearTimeout(timeoutId);
  }
}

window.onload = async () => {
  const loaderWrap = document.getElementById('loaderWrap');
  const errorBox = document.getElementById('errorBox');
  const results = await Promise.allSettled(TERM_URLS.map(fetchTerm));
  loaderWrap.classList.add('hidden');

  loadErrors = results
    .map((r, i) => r.status === 'rejected' ? ['1st', '2nd', '3rd'][i] + ' Term load failed: ' + r.reason.message : '')
    .filter(Boolean);
  if (loadErrors.length) {
    errorBox.classList.remove('hidden');
    errorBox.textContent = loadErrors.join(' | ') + ' (Apps Script access must be "Anyone")';
  }
  if (results[2].status === 'rejected') return;

  oldTerms = [results[0].value || [], results[1].value || []];
  allStudents = results[2].value;
  ['classSelect', 'studentSelect', 'viewResultBtn'].forEach(id => { document.getElementById(id).disabled = false; });
  loadClassDropdown();
};

function loadClassDropdown() {
  const classSelect = document.getElementById('classSelect');
  classSelect.innerHTML = '<option value="">CLASS_SEC</option>';

  const classes = [...new Set(allStudents.map(s => s.CLASS).filter(Boolean))];
  classes.sort((a, b) => {
    const diff = classSortIndex(a) - classSortIndex(b);
    return diff !== 0 ? diff : String(a).localeCompare(String(b));
  });

  classes.forEach(cls => {
    const option = document.createElement('option');
    option.value = cls;
    option.textContent = cls;
    classSelect.appendChild(option);
  });
}

document.getElementById('classSelect').addEventListener('change', function () {
  const cls = this.value;

  const signatureMap = {
    "NUR_A": "nura.png", "NUR_B": "nurb.png",
    "LKG_A": "lkga.png", "LKG_B": "lkgb.png",
    "UKG_A": "ukga.png", "UKG_B": "ukgb.png",
    "I (A)": "ia.png", "I (B)": "ib.png",
    "II (Two)": "iia.png", "III (Three)": "iiia.png",
    "IV (Four)": "iva.png", "V (Five)": "va.png",
    "VI (Six)": "via.png", "VII (Seven)": "viia.png",
    "VIII (Eight)": "viiia.png", "IX (Nine)": "jagatinfras.png",
    "X (Ten)": "jagatinfras.png"
  };

  const signImg = document.getElementById('classTeacherSign');
  if (signImg) {
    if (cls && signatureMap[cls]) {
      signImg.src = `Images/${signatureMap[cls]}`;
      signImg.style.display = 'block';
    } else {
      signImg.style.display = 'none';
    }
  }

  const studentSelect = document.getElementById('studentSelect');
  studentSelect.innerHTML = '<option value="">STUDENTS_NAME</option>';

  if (!cls) return;

  const students = allStudents.filter(s => String(s.CLASS) === String(cls));
  students.sort((a, b) => safeNum(a.ROLL) - safeNum(b.ROLL));

  students.forEach(student => {
    const option = document.createElement('option');
    option.value = student.I_D;
    option.textContent = student.STUDENTS_NAME || 'Unknown';
    studentSelect.appendChild(option);
  });
});

document.getElementById('viewResultBtn').addEventListener('click', showResult);

function showResult() {
  const id = document.getElementById('studentSelect').value;
  if (!id) {
    alert('Please select a student.');
    return;
  }

  const student = allStudents.find(s => String(s.I_D) === String(id));
  if (!student) {
    alert('No result found.');
    return;
  }

  renderResult(student);

  document.querySelector('.portal-container').classList.add('hidden');
  const resultWrapper = document.getElementById('resultWrapper');
  resultWrapper.classList.remove('hidden');
  resultWrapper.classList.add('animate-pop');

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function searchAgain() {
  const resultWrapper = document.getElementById('resultWrapper');
  resultWrapper.classList.add('hidden');
  resultWrapper.classList.remove('animate-pop');
  document.querySelector('.portal-container').classList.remove('hidden');

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function getGrade(percent) {
  const p = Number(percent);
  if (p >= 90) return 'AA';
  if (p >= 80) return 'A+';
  if (p >= 60) return 'A';
  if (p >= 45) return 'B+';
  if (p >= 35) return 'B';
  if (p >= 25) return 'C';
  return 'D';
}

function getFmBreakdown(fm, writtenVal, studentClass, subject) {
  if (fm === 100) return { written: 90, oral: 10 };
  if (fm === 25) return { written: '', oral: 25 };

  if (fm === 50) {
    const gkClasses = ['NUR_A', 'NUR_B', 'LKG_A', 'LKG_B'];
    const isGk = (subject === 'GK');

    if (gkClasses.includes(studentClass) && isGk) {
      return { written: '', oral: 50 };
    }

    return { written: 45, oral: 5 };
  }

  return { written: fm, oral: 0 };
}

function calculateRank(cls, studentId) {
  const classStudents = allStudents
    .filter(s => String(s.CLASS) === String(cls))
    .map(s => {
      let total = 0;
      subjects.forEach(sub => {
        const fm = safeNum(s[sub.fm]);
        if (fm > 0) {
          total += safeNum(s[sub.written]) + safeNum(s[sub.oral]);
        }
      });
      return { id: s.I_D, totalMarks: total };
    })
    .sort((a, b) => b.totalMarks - a.totalMarks);

  let rank = 1;
  for (let i = 0; i < classStudents.length; i++) {
    if (i > 0 && classStudents[i].totalMarks < classStudents[i - 1].totalMarks) {
      rank = i + 1;
    }
    if (String(classStudents[i].id) === String(studentId)) return rank;
  }
  return '-';
}

function renderResult(student) {
  document.getElementById('studentName').innerText = student.STUDENTS_NAME || '';
  document.getElementById('fatherName').innerText = student.FATHERS_NAME || '';
  document.getElementById('studentClass').innerText = student.CLASS || '';
  document.getElementById('rollNumber').innerText = student.ROLL || '';

  const tbody = document.getElementById('subjectTableBody');
  tbody.innerHTML = '';

  let grandFullMarks = 0;
  let grandObtained = 0;
  let hasFailed = false;
  let rowsHtml = '';

  subjects.forEach(sub => {
    const fm = safeNum(student[sub.fm]);
    if (fm <= 0) return;

    const obtainedWritten = safeNum(student[sub.written]);
    const obtainedOral = safeNum(student[sub.oral]);
    const total = obtainedWritten + obtainedOral;
    const percentage = fm > 0 ? (total / fm) * 100 : 0;
    const grade = getGrade(percentage);

    if (grade === 'D') {
      hasFailed = true;
    }

    grandFullMarks += fm;
    grandObtained += total;

    const writtenDisplay = (obtainedWritten === 0) ? '-' : obtainedWritten;
    const oralDisplay = (obtainedOral === 0) ? '-' : obtainedOral;

    const fmStructure = getFmBreakdown(fm, student[sub.written], student.CLASS, sub.name);

    rowsHtml += `
      <tr>
        <td><b>${sub.name}</b></td>
        <td>${fmStructure.written}</td>
        <td>${fmStructure.oral}</td>
        <td>${fm}</td>
        <td class="spacer-col"></td>
        <td><b>${writtenDisplay}</b></td>
        <td><b>${oralDisplay}</b></td>
        <td><b>${total}</b></td>
        <td><b>${Math.round(percentage)}%</b></td>
        <td><b>${grade}</b></td>
      </tr>
    `;
  });

  tbody.innerHTML = rowsHtml;

  const grandPercentage = grandFullMarks > 0 ? (grandObtained / grandFullMarks) * 100 : 0;
  const grandGrade = getGrade(grandPercentage);
  const calculatedRank = calculateRank(student.CLASS, student.I_D);

  const artVal = student.ART || student.Art || 'A<sup>+</sup>';
  document.getElementById('artGrade').innerHTML = `<b>${artVal}</b>`;

  document.getElementById('grandFullMarks').innerText = grandFullMarks;
  document.getElementById('grandTotal').innerHTML = `<b>${grandObtained}</b>`;
  document.getElementById('grandPercentage').innerHTML = `<b>${grandPercentage.toFixed(2)}%</b>`;
  
  const resultElem = document.getElementById('grandResult');
  resultElem.innerHTML = `<b>${hasFailed ? 'SUPPL.' : 'Pass'}</b>`;

  document.getElementById('grandGrade').innerHTML = `<b>${grandGrade}</b>`;
  document.getElementById('grandRank').innerHTML = `<b>${formatOrdinal(calculatedRank)}</b>`;

  if (SHOW_ANNUAL) renderAnnual(student);
}

function formatOrdinal(value) {
  const n = parseInt(value, 10);
  if (isNaN(n) || value === '' || value === '-') return value;

  const lastTwo = n % 100;
  const lastOne = n % 10;

  if (lastTwo >= 11 && lastTwo <= 13) return n + '<sup>th</sup>';
  if (lastOne === 1) return n + '<sup>st</sup>';
  if (lastOne === 2) return n + '<sup>nd</sup>';
  if (lastOne === 3) return n + '<sup>rd</sup>';
  return n + '<sup>th</sup>';
}

const clean = v => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

// CLASS + ROLL দিয়ে মেলানো, না পেলে I_D; নাম আলাদা হলে নেওয়া হবে না
function findOld(list, student) {
  const sameClass = list.filter(s => clean(s.CLASS) === clean(student.CLASS));
  const found = sameClass.find(s => safeNum(s.ROLL) === safeNum(student.ROLL)) ||
    sameClass.find(s => clean(s.I_D) && clean(s.I_D) === clean(student.I_D));
  return found && clean(found.STUDENTS_NAME) === clean(student.STUDENTS_NAME) ? found : null;
}

function termData(record) {
  const rows = {};
  let fm = 0, obt = 0, entered = false;
  subjects.forEach(sub => {
    const full = record ? safeNum(record[sub.fm]) : 0;
    if (full <= 0) return;
    const w = record[sub.written], o = record[sub.oral];
    const has = [w, o].some(v => String(v ?? '').trim() !== '');
    const total = safeNum(w) + safeNum(o);
    rows[sub.name] = { w: safeNum(w) || '-', o: safeNum(o) || '-', total: has ? total : '-' };
    fm += full;
    obt += total;
    entered = entered || has;
  });
  return { rows, fm, obt, entered };
}

function renderAnnual(student) {
  const terms = [findOld(oldTerms[0], student), findOld(oldTerms[1], student), student].map(termData);
  const names = subjects.map(s => s.name).filter(n => terms.some(t => t.rows[n]));

  const side = (label, t) => `
    <div class="term-box">
      <div class="term-title">${label} Summative Evaluation</div>
      <table>
        <tr><th rowspan="2">Subject</th><th colspan="3">Obt. Marks</th></tr>
        <tr><th>Written</th><th>Oral</th><th>Total</th></tr>
        ${names.map(n => {
          const r = t.rows[n] || { w: '-', o: '-', total: '-' };
          return `<tr><td>${n}</td><td>${r.w}</td><td>${r.o}</td><td>${r.total}</td></tr>`;
        }).join('')}
      </table>
    </div>`;

  const done = terms.filter(t => t.entered);
  const overall = {
    entered: done.length > 0,
    fm: done.reduce((a, t) => a + t.fm, 0),
    obt: done.reduce((a, t) => a + t.obt, 0)
  };
  const missing = ['1st', '2nd', '3rd'].filter((x, i) => !terms[i].entered);

  document.getElementById('annualSection').innerHTML = `
    <div class="term-row">${side('1<sup>St</sup>', terms[0])}${side('2<sup>Nd</sup>', terms[1])}</div>
    <div class="term-title">Annual Progress Report - 2026</div>
    <div class="annual-grid">${[['1<sup>St</sup> Summative', terms[0]], ['2<sup>Nd</sup> Summative', terms[1]], ['3<sup>Rd</sup> Summative', terms[2]], ['Overall', overall]].map(([label, t], i) => `
      <table class="annual-card card${i}">
        <tr><th colspan="3">${label}</th></tr>
        <tr><th>Full Marks</th><th>Obt. Marks</th><th>%</th></tr>
        <tr>${t.entered ? `<td>${t.fm}</td><td>${t.obt}</td><td>${(t.obt / t.fm * 100).toFixed(2)}</td>` : '<td>-</td><td>-</td><td>-</td>'}</tr>
      </table>`).join('')}
    </div>
    ${missing.length ? `<div class="term-note">${missing.join(', ')} Term result not available (not counted in Overall)</div>` : ''}`;
}

// এক A4 page-এ আঁটানোর জন্য প্রস্থ ঠিক করা
function fitToA4(el) {
  el.classList.add('exporting');
  let width = 700;
  el.style.width = el.style.maxWidth = width + 'px';
  while (el.offsetHeight > width * 1.41 && width < 1600) {
    width += 20;
    el.style.width = el.style.maxWidth = width + 'px';
  }
  el.style.minHeight = Math.floor(width * 1.41) + 'px';
  return width;
}

function resetFit(el) {
  el.classList.remove('exporting');
  el.style.width = el.style.maxWidth = el.style.minHeight = el.style.zoom = '';
}

window.addEventListener('beforeprint', () => {
  const el = document.getElementById('marksheet');
  el.style.zoom = 793 / fitToA4(el);
});
window.addEventListener('afterprint', () => resetFit(document.getElementById('marksheet')));

async function downloadPDF() {
  const element = document.getElementById('marksheet');
  const studentName = document.getElementById('studentName').innerText || 'Student';
  const width = fitToA4(element);
  try {
    await html2pdf().set({
      margin: 0,
      filename: 'Annual_Result_' + studentName + '.pdf',
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, scrollX: 0, scrollY: 0, width },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: 'avoid-all' }
    }).from(element).save();
  } finally {
    resetFit(element);
  }
}
