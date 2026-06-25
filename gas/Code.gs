// วิโรจ ขนส่ง — Google Apps Script backend
// ผูกกับ Google Sheet ของวิโรจ (แยกไฟล์จาก KEEMAOUTO เด็ดขาด)
// Deploy: clasp push + create-deployment -i <id> เพื่อคง /exec URL เดิม (ดู memory keemaouto-redeploy-flow)

const SHEET_ID = '13_uZwhNvLxKiBSU13kiAJ_evurBfRX40JdYS4WSINWM';

// ─── โครงสร้าง 7 แท็บ (หัวคอลัมน์) ───────────────────────────────
const SCHEMA = {
  Runs:       ['id','date','principalId','principalName','vehicle','vehicleFee','perStopRate','fuel','stops','riders','stopCount','revenue','wageTotal','cost','profit','recordedBy'],
  Riders:     ['id','name','dailyRate','phone','active','createdAt'],
  Principals: ['id','name','taxId','address','vehicleFee','perStopRate','active'],
  Invoices:   ['number','date','period','principalId','principalName','principalTaxId','principalAddress','runCount','service','vat','wht','net','recordedBy'],
  Users:      ['id','name','pinHash'],
};

// คอลัมน์ที่ต้องบังคับเป็น text — กัน Google Sheets แปลงเป็นตัวเลข/วันที่ (เลข 0 นำหาย, period เพี้ยน)
const TEXT_COLS = {
  Runs:       ['id','date'],
  Riders:     ['id','phone','createdAt'],
  Principals: ['id','taxId'],
  Invoices:   ['number','date','period','principalId','principalTaxId'],
  Users:      ['id','name','pinHash'],
};

function applyTextFormat(sh, name) {
  const cols = TEXT_COLS[name]; if (!cols) return;
  const head = SCHEMA[name];
  const rows = Math.max(sh.getMaxRows(), 1);
  cols.forEach(function (c) {
    const ci = head.indexOf(c);
    if (ci >= 0) sh.getRange(1, ci + 1, rows, 1).setNumberFormat('@');
  });
}

// ─── Router ─────────────────────────────────────────────────────
function doGet(e) {
  const a = e && e.parameter && e.parameter.action;
  const map = {
    getAll: getAll,
    setup:  function () { return { ok: true, result: setup() }; },
    ping:   function () { return { pong: true }; },
  };
  if (map[a]) return jsonOut(map[a]());
  return jsonOut({ ok: true, service: 'WIROJ', actions: Object.keys(map) });
}

function doPost(e) {
  const b = JSON.parse(e.postData.contents);
  const map = {
    addRun:          function () { return addRun(b); },
    updateRun:       function () { return updateRun(b); },
    deleteRun:       function () { return deleteByCol('Runs', 'id', b.id); },
    addRider:        function () { return addRow('Riders', b); },
    updateRider:     function () { return updateByCol('Riders', 'id', b.id, b); },
    deleteRider:     function () { return deleteByCol('Riders', 'id', b.id); },
    addPrincipal:    function () { return addRow('Principals', b); },
    updatePrincipal: function () { return updateByCol('Principals', 'id', b.id, b); },
    deletePrincipal: function () { return deleteByCol('Principals', 'id', b.id); },
    issueInvoice:    function () { return issueInvoice(b); },
    deleteInvoice:   function () { return deleteByCol('Invoices', 'number', b.number); },
    verifyLogin:     function () { return verifyLogin(b.username, b.pinHash); },
  };
  const fn = map[b.action];
  return fn ? jsonOut(fn()) : jsonOut({ error: 'Unknown action: ' + b.action });
}

// ─── Helpers ────────────────────────────────────────────────────
function jsonOut(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
function ss() { return SpreadsheetApp.openById(SHEET_ID); }

// คืน sheet ที่มีหัวคอลัมน์พร้อม (สร้างให้ถ้ายังไม่มี)
function sheetOf(name) {
  const s = ss();
  let sh = s.getSheetByName(name);
  if (!sh) { sh = s.insertSheet(name); }
  if (SCHEMA[name] && sh.getLastRow() === 0) {
    sh.appendRow(SCHEMA[name]);
    sh.setFrozenRows(1);
    applyTextFormat(sh, name);
  }
  return sh;
}

// รัน 1 ครั้งหลัง deploy เพื่อสร้างครบ 7 แท็บ + seed users
function setup() {
  Object.keys(SCHEMA).forEach(function (name) {
    const sh = sheetOf(name);
    applyTextFormat(sh, name);   // บังคับ text กับแท็บที่มีอยู่แล้วด้วย
  });
  // ลบแท็บ default 'Sheet1' ถ้าว่าง
  const def = ss().getSheetByName('Sheet1');
  if (def && def.getLastRow() === 0 && ss().getSheets().length > 1) ss().deleteSheet(def);
  // เลิกใช้เบิกล่วงหน้า — ลบแท็บ Advances ทิ้งถ้ามี
  const adv = ss().getSheetByName('Advances');
  if (adv) ss().deleteSheet(adv);
  // seed users (PIN 1234)
  const u = sheetOf('Users');
  if (u.getLastRow() <= 1) {
    const h = '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4';
    [['ball','BALL',h],['1000','1000',h],['bbtk','BBTK',h]].forEach(r => u.appendRow(r));
  }
  return 'setup done';
}

// แปลง object → row ตามลำดับ SCHEMA
function rowFromObj(name, obj) {
  return SCHEMA[name].map(function (k) {
    var v = obj[k];
    return v === undefined || v === null ? '' : v;
  });
}

// เขียน 1 แถว — ใช้ setValues ลงเซลล์ที่ตั้ง text format ไว้ก่อน
// (appendRow จะ coerce "0812..." เป็นเลข 812... แม้ format เป็น text → ห้ามใช้)
function addRow(name, obj) {
  const sh = sheetOf(name);
  const head = SCHEMA[name];
  const row = sh.getLastRow() + 1;
  const tcols = TEXT_COLS[name] || [];
  tcols.forEach(function (c) {
    const ci = head.indexOf(c);
    if (ci >= 0) sh.getRange(row, ci + 1).setNumberFormat('@');
  });
  sh.getRange(row, 1, 1, head.length).setValues([rowFromObj(name, obj)]);
  return { ok: true };
}

function addRun(b) {
  // stops/riders ส่งมาเป็น JSON string อยู่แล้ว — เก็บลง cell ตรงๆ
  return addRow('Runs', b);
}

// อ่านทั้งแท็บเป็น array of objects
function readSheet(name) {
  const sh = sheetOf(name);
  const data = sh.getDataRange().getValues();
  const head = data[0] || SCHEMA[name];
  const out = [];
  for (let i = 1; i < data.length; i++) {
    const o = {}; let blank = true;
    for (let c = 0; c < head.length; c++) {
      let v = data[i][c];
      // Google Sheets แปลง "2026-06-25" เป็น Date+TZ → normalize กลับเป็น yyyy-MM-dd (โซนกรุงเทพ)
      if (v instanceof Date) v = Utilities.formatDate(v, 'Asia/Bangkok', 'yyyy-MM-dd');
      o[head[c]] = v;
      if (v !== '' && v !== null) blank = false;
    }
    if (!blank) { o.rowIndex = i + 1; out.push(o); }
  }
  return out;
}

function updateByCol(name, col, val, patch) {
  const sh = sheetOf(name);
  const data = sh.getDataRange().getValues();
  const head = data[0];
  const ci = head.indexOf(col);
  const tcols = TEXT_COLS[name] || [];
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][ci]) === String(val)) {
      head.forEach(function (h, c) {
        if (patch[h] === undefined) return;
        const cell = sh.getRange(i + 1, c + 1);
        if (tcols.indexOf(h) >= 0) cell.setNumberFormat('@');   // กันเลข 0 นำหาย
        cell.setValue(patch[h]);
      });
      return { ok: true };
    }
  }
  return { ok: false, error: 'not found' };
}

// แก้ไข Run ทั้งแถว (overwrite by id) — text-safe
function updateRun(b) {
  const sh = sheetOf('Runs');
  const head = SCHEMA['Runs'];
  const data = sh.getDataRange().getValues();
  const ci = head.indexOf('id');
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][ci]) === String(b.id)) {
      (TEXT_COLS['Runs'] || []).forEach(function (c) {
        const k = head.indexOf(c);
        if (k >= 0) sh.getRange(i + 1, k + 1).setNumberFormat('@');
      });
      sh.getRange(i + 1, 1, 1, head.length).setValues([rowFromObj('Runs', b)]);
      return { ok: true };
    }
  }
  return { ok: false, error: 'not found' };
}

function deleteByCol(name, col, val) {
  const sh = sheetOf(name);
  const data = sh.getDataRange().getValues();
  const ci = data[0].indexOf(col);
  for (let i = data.length - 1; i >= 1; i--) {
    if (String(data[i][ci]) === String(val)) sh.deleteRow(i + 1);
  }
  return { ok: true };
}

// ─── getAll (โหลดตอนเปิดแอพ) ────────────────────────────────────
function getAll() {
  const runs = readSheet('Runs').map(function (r) {
    try { r.stops  = JSON.parse(r.stops  || '[]'); } catch (e) { r.stops  = []; }
    try { r.riders = JSON.parse(r.riders || '[]'); } catch (e) { r.riders = []; }
    return r;
  });
  return {
    runs:       runs,
    riders:     readSheet('Riders'),
    principals: readSheet('Principals'),
    invoices:   readSheet('Invoices'),
  };
}

// ─── ใบกำกับภาษี: ออกเลขรันนิ่งฝั่ง server (กันชนหลายเครื่องด้วย Lock) ─
function issueInvoice(b) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheetOf('Invoices');
    const yy = String(new Date().getFullYear()).slice(-2);
    // เลขรันนิ่งทั้งระบบ = จำนวนใบที่ออกแล้ว + 1
    const seq = sh.getLastRow();   // มี header 1 แถว → ใบแรก = seq 1
    const number = 'INV' + yy + '-' + ('0000' + seq).slice(-4);
    b.number = number;
    addRow('Invoices', b);   // ใช้ setValues+text format (กันเลข 0 นำหายของ taxId/period)
    return { ok: true, number: number };
  } finally {
    lock.releaseLock();
  }
}

function verifyLogin(username, pinHash) {
  const u = readSheet('Users');
  const q = String(username || '').toLowerCase();
  const hit = u.filter(function (x) {
    return (String(x.id).toLowerCase() === q || String(x.name).toLowerCase() === q)
        && x.pinHash === pinHash;
  })[0];
  return hit ? { ok: true, user: { id: hit.id, name: hit.name } } : { ok: false };
}
