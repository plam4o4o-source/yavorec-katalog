'use strict';
/* v2.4.92 — ЗАЩИТИТЕ НА ПРОГРАМАТА, ПРОВЕРЕНИ В ИСТИНСКИ ELECTRON.
   =====================================================================
   Програмата беше пусната в истински Electron 43 (виртуален екран) с истинския
   main.js и от екранния слой беше опитано онова, което би опитал чужд код,
   попаднал там. Намерено и поправено:
     З1  ЧЕТЕНЕ НА ПРОИЗВОЛЕН ЛОКАЛЕН ФАЙЛ. Страницата е file://, а за file://
         CSP 'self' значи всеки локален файл: fetch('file:///…'), XMLHttpRequest
         и <iframe> четяха произволен файл от компютъра. Сега connect-src,
         frame-src, child-src, worker-src и media-src са 'none' — програмата не
         ползва нито едно от тях (всичко минава през window.api).
     З2  РАЗРЕШЕНИЯТА. Electron по подразбиране одобрява всяко искане (камера,
         микрофон, местоположение, известия, USB…). Сега се отказва всичко освен
         копирането в клипборда (бутоните „Копирай“).
     З3  ПЯСЪЧНИКЪТ е изричен (sandbox: true) и за двата прозореца.
     З4  АВАРИЙНИЯТ ПРОЗОРЕЦ за възстановяване нямаше CSP и забрани за навигация;
         сега всеки прозорец е без навигация, без <webview>, без нови прозорци.
     З5  Electron 43.2.0 → 43.9.x (известни уязвимости в 43.0–43.8) и js-yaml.
   Останалото беше потвърдено като работещо: няма Node в екранния слой, eval е
   отказан, нищо не излиза към интернет (fetch, изображение, WebSocket, скрипт,
   iframe), window.open и навигацията са отказани.
   Тези проверки тук са статични и през двойника на electron — истинският Electron
   не може да се пусне в CI за Linux без двоичния модул на базата. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startMainApp } = require('./helpers/main-app.js');

const APP = path.join(__dirname, '..');
const read = (...p) => fs.readFileSync(path.join(APP, ...p), 'utf8');
const MAIN = read('main.js');

const app = startMainApp();
test.before(async () => { await app.ready(); });
test.after(() => app.stop());

const cspOf = (html) => {
  const m = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html);
  assert.ok(m, 'страницата няма Content-Security-Policy');
  return Object.fromEntries(m[1].split(';').map(d => d.trim()).filter(Boolean).map(d => { const [k, ...v] = d.split(/\s+/); return [k, v.join(' ')]; }));
};

test('З1 — главната страница: без fetch/XHR, без рамки, без работници; нищо отвън; без eval', () => {
  const csp = cspOf(read('src', 'index.html'));
  for (const d of ['connect-src', 'frame-src', 'child-src', 'worker-src', 'media-src', 'object-src', 'base-uri', 'form-action']) {
    assert.equal(csp[d], "'none'", d + " трябва да е 'none'");
  }
  assert.equal(csp['default-src'], "'self'");
  assert.equal(csp['img-src'], "'self' data:");
  assert.equal(csp['script-src'], "'self' 'unsafe-inline'", "без 'unsafe-eval' и без външни източници");
  for (const v of Object.values(csp)) assert.doesNotMatch(v, /https?:|\*|unsafe-eval/, 'нито един външен източник');
});

test('З1 — екранният слой наистина не ползва онова, което CSP забранява', () => {
  const dir = path.join(APP, 'src', 'views');
  const src = fs.readdirSync(dir).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')
    + read('src', 'index.html');
  const code = src.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  for (const re of [/\bfetch\s*\(/, /XMLHttpRequest/, /<iframe/i, /createElement\(\s*['"]iframe/, /new\s+Worker\b/, /new\s+WebSocket\b/, /EventSource\b/, /sendBeacon/, /<(audio|video)\b/i]) {
    assert.doesNotMatch(code, re, 'екранният слой ползва ' + re + ' — CSP ще го спре; минете през window.api');
  }
});

test('З4 — аварийната страница за възстановяване има CSP: нищо отвън, само вграденото', () => {
  const m = /function emergencyRestoreHtml\(reason\) \{[\s\S]*?\n\}\n/.exec(MAIN);
  assert.ok(m, 'emergencyRestoreHtml липсва');
  const csp = cspOf(m[0]);
  assert.equal(csp['default-src'], "'none'");
  assert.equal(csp['script-src'], "'unsafe-inline'");
  assert.equal(csp['base-uri'], "'none'");
});

test('З3 — всеки прозорец: изолация на контекста, без Node, в пясъчник; без webSecurity:false и подобни', () => {
  const prefs = [...MAIN.matchAll(/webPreferences:\s*\{([\s\S]*?)\}/g)].map(m => m[1].replace(/\/\*[\s\S]*?\*\//g, ''));
  assert.equal(prefs.length, 2, 'главният и аварийният прозорец');
  for (const p of prefs) {
    assert.match(p, /contextIsolation:\s*true/);
    assert.match(p, /nodeIntegration:\s*false/);
    assert.match(p, /sandbox:\s*true/);
    assert.match(p, /preload:\s*path\.join\(__dirname, 'preload\.js'\)/);
  }
  const code = MAIN.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  for (const bad of [/webSecurity:\s*false/, /allowRunningInsecureContent:\s*true/, /nodeIntegration:\s*true/, /contextIsolation:\s*false/, /sandbox:\s*false/,
    /webviewTag:\s*true/, /enableRemoteModule/, /nodeIntegrationInWorker:\s*true/, /experimentalFeatures:\s*true/, /openDevTools\(/, /\.loadURL\(/, /loadExtension\(/]) {
    assert.doesNotMatch(code, bad, 'опасна настройка: ' + bad);
  }
  // Главният прозорец наистина е създаден с тези настройки.
  const w = app.windows[0];
  assert.ok(w, 'главният прозорец не е създаден');
  assert.equal(w.opts.webPreferences.sandbox, true);
  assert.equal(w.opts.webPreferences.contextIsolation, true);
  assert.equal(w.opts.webPreferences.nodeIntegration, false);
});

test('З2 — разрешенията: всичко се отказва освен копирането в клипборда', () => {
  const s = app.sessionCalls;
  assert.equal(typeof s.request, 'function', 'setPermissionRequestHandler не е закачен');
  assert.equal(typeof s.check, 'function', 'setPermissionCheckHandler не е закачен');
  const ask = (p) => { let r = null; s.request({}, p, (ok) => { r = ok; }, {}); return r; };
  for (const p of ['media', 'geolocation', 'notifications', 'midi', 'midiSysex', 'pointerLock', 'fullscreen', 'openExternal', 'clipboard-read',
    'display-capture', 'hid', 'serial', 'usb', 'bluetooth', 'idle-detection', 'window-management', 'fileSystem', 'storage-access', 'unknown']) {
    assert.equal(ask(p), false, 'искане „' + p + '“ трябва да се откаже');
    assert.equal(s.check({}, p, 'file:///', {}), false, 'проверка „' + p + '“ трябва да се откаже');
  }
  assert.equal(ask('clipboard-sanitized-write'), true, 'бутоните „Копирай“ ползват navigator.clipboard.writeText');
  assert.equal(s.check({}, 'clipboard-sanitized-write', 'file:///', {}), true);
  assert.equal(s.device({}), false, 'USB/HID/сериен порт — отказани');
});

test('З4 — всеки нов прозорец: без навигация, без <webview>, без нови прозорци', () => {
  const fns = app.appEvents.get('web-contents-created') || [];
  assert.equal(fns.length, 1, 'app.on("web-contents-created") липсва');
  const on = {}; let opener = null;
  fns[0]({}, { on: (ev, fn) => { on[ev] = fn; }, setWindowOpenHandler: (fn) => { opener = fn; } });
  for (const ev of ['will-navigate', 'will-attach-webview']) {
    let prevented = false;
    assert.equal(typeof on[ev], 'function', ev + ' не се следи');
    on[ev]({ preventDefault: () => { prevented = true; } });
    assert.ok(prevented, ev + ' не е спряно');
  }
  assert.deepEqual(opener({ url: 'https://example.com/?d=secret' }), { action: 'deny' });
});

test('главният прозорец: към браузъра излиза само точният адрес на сайта', () => {
  const open = app.windowOpenHandler;
  assert.equal(typeof open, 'function');
  const before = app.shellCalls.length;
  for (const url of ['https://example.com/', 'https://invlib.com.evil.example/', 'https://invlib.com/?d=secret', 'http://invlib.com/', 'file:///etc/passwd', 'javascript:alert(1)', '']) {
    assert.deepEqual(open({ url }), { action: 'deny' });
  }
  assert.equal(app.shellCalls.length, before, 'нито един от тези адреси не стига до shell.openExternal');
  assert.deepEqual(open({ url: 'https://invlib.com/' }), { action: 'deny' });
  assert.deepEqual(app.shellCalls.slice(before), ['https://invlib.com/'], 'само сайтът на програмата — и то в браузъра, не в прозорец');
});

test('З5 — Electron е на версия без известните уязвимости на 43.0–43.8; програмата няма уязвими зависимости', () => {
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  const ver = (name) => lock.packages['node_modules/' + name].version.split('.').map(Number);
  const [maj, min] = ver('electron');
  assert.ok(maj > 43 || (maj === 43 && min >= 9), 'Electron ' + ver('electron').join('.') + ' — нужна е 43.9 или по-нова');
  assert.match(pkg.devDependencies.electron, /^\^(43\.(9|\d{2,})|4[4-9]|[5-9]\d)\./, 'package.json не бива да допуска по-стара от 43.9');
  const [ym, yn, yp] = ver('js-yaml');
  assert.ok(ym > 4 || (ym === 4 && (yn > 3 || (yn === 3 && yp >= 2))), 'js-yaml ' + ver('js-yaml').join('.') + ' — нужна е 4.3.2 или по-нова (GHSA-2883-xcg3-v3hh)');
});

test('preload.js: към екранния слой не изтича ipcRenderer, а само именувани канали', () => {
  const pre = read('preload.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.match(pre, /contextBridge\.exposeInMainWorld\(\s*'api'/);
  assert.equal((pre.match(/exposeInMainWorld\(/g) || []).length, 1, 'само един обект е изложен');
  assert.doesNotMatch(pre, /exposeInMainWorld\([^)]*ipcRenderer\s*[,)]/, 'самият ipcRenderer не се излага');
  assert.doesNotMatch(pre, /require\((?!'electron'\))/, 'preload ползва само electron — иначе пясъчникът го спира');
  // Няма „универсален“ канал, който приема името на канала от екранния слой.
  assert.doesNotMatch(pre, /\(\s*channel\s*,[^)]*\)\s*=>\s*ipcRenderer\.(invoke|send)\(\s*channel/, 'канал, избран от екранния слой');
});

/* ---------------------------------------------------------------------
   З6, З7 — две места, където стойност влизаше в HTML без екраниране
   (намерени при прегледа на всички 3 400 вмъквания в екраните).
   --------------------------------------------------------------------- */
test('З6 — аналитично описание: годината от базата не се изпълнява като HTML, когато се избере във филтъра', async () => {
  const E = require('./helpers/e2e-app');
  /* bootApp() ползва същия (вече пуснат) main.js — един процес, една база. */
  const h = await E.bootApp();
  const evil = '1999<img src=x onerror="window.__xss=1">';
  const r = await h.api.analytics.create({ title: 'Статия', source_kind: 'друго', source_text: 'сборник', year: evil });
  assert.ok(r.ok, JSON.stringify(r));
  await h.go('analytics');
  h.window.anlYear(evil);
  await h.settle();
  const extra = h.document.querySelector('#view .kpi-extra');
  assert.ok(extra, 'плочката с броя липсва');
  assert.equal(extra.querySelectorAll('img').length, 0, 'годината влезе в страницата като HTML');
  assert.equal(h.document.querySelectorAll('#view img[src="x"]').length, 0);
  assert.match(extra.textContent, /за 1999<img src=x/, 'показва се като текст');
  assert.equal(h.window.__xss, undefined);
  // bg(): повредена „дата“ от чужда база също остава текст.
  const bg = (v) => h.window.eval('bg(' + JSON.stringify(v) + ')');   // bg е const, не е върху window
  assert.equal(bg('2026-03-14'), '14.03.2026');
  assert.equal(bg('<img src=x onerror=1>'), '&lt;img src=x onerror=1&gt;');
  assert.equal(bg(''), '');
});

test('З7 — публичната страница: „дата“ от кеширан katalog.json не влиза в страницата като HTML', async () => {
  const { JSDOM } = require('jsdom');
  const E = require('./helpers/e2e-app');
  const open = async (generated) => {
    const cache = JSON.stringify({ generated, items: [{ inv: 1, t: 'Под игото', a: 'Вазов, Иван', av: 1, v: 'книга', l: 'български', o: 'за възрастни', u: '8', d: '2020-01-01' }] });
    const page = fs.readFileSync(path.join(APP, '..', 'site', 'page-katalog.html'), 'utf8')
      .replace(/(<script type="application\/json" id="katCfg">)[\s\S]*?(<\/script>)/, '$1{"ghUser":"biblioteka","ghRepo":"katalog"}$2');
    const dom = new JSDOM(page, {
      runScripts: 'dangerously', url: 'https://localhost/', pretendToBeVisual: true,
      beforeParse(w) {
        Object.defineProperty(w, 'localStorage', { value: { getItem: (k) => (k === 'katalog_cache' ? cache : null), setItem: () => {}, removeItem: () => {} }, configurable: true });
        w.fetch = () => Promise.reject(new Error('няма връзка'));   // и двата живи източника падат → кешът
        w.scrollTo = () => {};
        w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {} });
      }
    });
    const d = dom.window.document;
    const t0 = Date.now();
    while (!/кеширани данни/.test((d.getElementById('katFt') || {}).textContent || '')) {
      if (Date.now() - t0 > 90000) throw new Error('страницата не стигна до кеша');
      await E.sleep(50);
    }
    return dom;
  };
  let dom = await open('<img src=x onerror="window.__xss=1">');
  let ft = dom.window.document.getElementById('katFt');
  assert.equal(ft.querySelectorAll('img[src="x"]').length, 0, 'датата от кеша влезе като HTML');
  assert.equal(dom.window.__xss, undefined);
  assert.match(ft.textContent, /Показват се кеширани данни — свързаност/, 'невалидна дата просто не се показва');
  dom.window.close();
  dom = await open('2026-11-30');
  ft = dom.window.document.getElementById('katFt');
  assert.match(ft.textContent, /Показват се кеширани данни от 30\.11\.2026/, 'истинската дата се показва както досега');
  dom.window.close();
});

/* ---------------------------------------------------------------------
   З8–З13 — главният процес (преглед на обработчиците).
   --------------------------------------------------------------------- */
test('З8 — скриптът за антивирусната: типографска кавичка или корен на диск в пътя не влизат в скрипта', async () => {
  const Database = require('better-sqlite3');
  const db = new Database(path.join(app.userData, 'library.db'));
  const set = (v) => db.prepare('UPDATE settings SET catalog_folder = ? WHERE id = 1').run(v);
  try {
    for (const evil of ['C:\\Katalog\u2019; Start-Process calc; \u2018', 'C:\\K\u2018x', 'C:\\K\u201Ax', 'C:\\K\u201Bx', 'C:\\', 'D:', 'c:/']) {
      set(evil);
      const r = await app.invoke('security:exclusionInfo');
      assert.ok(r.ok, JSON.stringify(r));
      assert.ok(r.data.rejected.includes(evil), 'трябва да е отказан: ' + evil);
      assert.ok(!r.data.safe.includes(evil), 'не бива да влезе в скрипта: ' + evil);
    }
    // Обикновени пътища — както досега, включително права кавичка, кирилица, & и мрежов дял.
    for (const fine of ["C:\\Библиотека\\Каталог", "C:\\O'Brien & синове", '\\\\server\\share\\katalog', 'C:\\K']) {
      set(fine);
      const r = await app.invoke('security:exclusionInfo');
      assert.ok(r.data.safe.includes(fine), 'трябва да влезе: ' + fine);
    }
  } finally { set(null); db.close(); }
});

test('З9 — тайните не отиват към екрана и не излизат в „Пълен износ“', async () => {
  const Database = require('better-sqlite3');
  const db = new Database(path.join(app.userData, 'library.db'));
  try {
    db.prepare("UPDATE settings SET online_upload_key = 'КЛЮЧ-ТАЙНА', pdp_salt = 'сол', pdp_verifier = 'проверител' WHERE id = 1").run();
    const r = await app.invoke('settings:get');
    assert.ok(r.ok);
    for (const k of ['online_upload_key', 'pdp_salt', 'pdp_verifier']) assert.ok(!(k in r.data), 'settings:get връща ' + k);
    assert.ok('lib_name' in r.data, 'останалите настройки са си там');
    assert.doesNotMatch(JSON.stringify(r.data), /КЛЮЧ-ТАЙНА/);
  } finally {
    db.prepare('UPDATE settings SET online_upload_key = NULL, pdp_salt = NULL, pdp_verifier = NULL WHERE id = 1').run();
    db.close();
  }
  const exp = read('handlers', 'export-all.js');
  const m = /const PII_ALWAYS = \{([\s\S]*?)\n  \};/.exec(exp);
  assert.ok(m, 'PII_ALWAYS липсва');
  for (const col of ['online_pin_hash', 'online_upload_key', 'online_activation', 'pdp_salt', 'pdp_verifier', 'egn', 'id_card_no']) {
    assert.match(m[1], new RegExp("'" + col + "'"), col + ' трябва винаги да е скрит в пълния износ');
  }
});

test('З10 — защитата на личните данни: изтрити настройки при криптирани ЕГН не я „изключват“ тихо', async () => {
  const Database = require('better-sqlite3');
  const db = new Database(path.join(app.userData, 'library.db'));
  const mk = (o) => app.invoke('readers:create', Object.assign({ category: 'възрастен', gdpr_consent: 1, status: 'активен' }, o));
  try {
    assert.equal((await app.invoke('pdp:setup', 'Много-дълга-парола-2026')).ok, true);
    const a = await mk({ name: 'Иван Първи', card_no: '9101', egn: '8032056031' });
    assert.ok(a.ok, JSON.stringify(a));
    const stored = db.prepare("SELECT egn FROM readers WHERE card_no = '9101'").get().egn;
    assert.match(stored, /^PDPv1:/, 'ЕГН е криптирано');
    const keep = db.prepare('SELECT pdp_salt, pdp_verifier FROM settings WHERE id = 1').get();
    // Някой с достъп до файла на базата изтрива солта и проверителя.
    db.prepare('UPDATE settings SET pdp_salt = NULL, pdp_verifier = NULL WHERE id = 1').run();
    const b = await mk({ name: 'Петър Втори', card_no: '9102', egn: '7501010010' });
    assert.equal(b.ok, false, 'ново ЕГН НЕ бива да се запише в чист текст');
    assert.match(b.error, /криптирани ЕГН\/№ ЛК, но настройките на защитата на личните данни липсват/);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM readers WHERE card_no = '9102'").get().n, 0);
    const again = await app.invoke('pdp:setup', 'Друга-дълга-парола-2026');
    assert.equal(again.ok, false, 'повторното „Задай парола“ би криптирало наново вече криптираното');
    assert.equal(db.prepare("SELECT egn FROM readers WHERE card_no = '9101'").get().egn, stored, 'старата стойност е непокътната');
    // Читател без ЕГН може да се запише и в това състояние.
    assert.equal((await mk({ name: 'Без ЕГН', card_no: '9103' })).ok, true);
    // Върнати настройки (резервно копие) — всичко работи пак.
    db.prepare('UPDATE settings SET pdp_salt = ?, pdp_verifier = ? WHERE id = 1').run(keep.pdp_salt, keep.pdp_verifier);
    assert.equal((await mk({ name: 'Петър Втори', card_no: '9102', egn: '7501010010' })).ok, true);
    assert.match(db.prepare("SELECT egn FROM readers WHERE card_no = '9102'").get().egn, /^PDPv1:/);
  } finally { db.close(); }
});

/* Най-малкият възможен ZIP (без компресия) — за да се подаде на parseXlsx. */
function zipStored(entries) {
  const parts = [], central = [];
  let off = 0;
  for (const [name, text, forceOffset] of entries) {
    const n = Buffer.from(name), data = Buffer.from(text);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(n.length, 26);
    const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt32LE(data.length, 20); cd.writeUInt32LE(data.length, 24); cd.writeUInt16LE(n.length, 28);
    cd.writeUInt32LE(forceOffset == null ? off : forceOffset, 42);
    central.push(cd, n);
    if (forceOffset == null) { parts.push(local, n, data); off += 30 + n.length + data.length; }
  }
  const cdBuf = Buffer.concat(central);
  const eocd = Buffer.alloc(22); eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(entries.length, 8); eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12); eocd.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cdBuf, eocd]);
}
const SHEET = 'xl/worksheets/sheet1.xml';
const sheetXml = (rows) => '<worksheet><sheetData>' + rows + '</sheetData></worksheet>';

test('З11 — внос от XLSX: повреден файл не замразява и не изяжда паметта', () => {
  const { parseXlsx, tagInner } = require('../importers');
  // Истински малък файл — чете се както досега (вкл. самозатваряща се клетка до пълна).
  const ok = parseXlsx(zipStored([[SHEET, sheetXml(
    '<row r="1"><c r="A1" t="inlineStr"><is><t>Заглавие</t></is></c><c r="B1"/><c r="C1"><v>1999</v></c></row>'
    + '<row r="2"><c r="A2" t="inlineStr"><is><t>Под </t><t>игото</t></is></c><c r="C2"><v>1894</v></c></row>')]]));
  assert.deepEqual(ok, [['Заглавие', '', '1999'], ['Под игото', '', '1894']]);
  // Колона отвъд XFD: дотук ~260 МБ на ред.
  assert.throws(() => parseXlsx(zipStored([[SHEET, sheetXml('<row r="1"><c r="ZZZZZ1"><v>1</v></c></row>')]])), /отвъд последната възможна \(ZZZZZ1\)/);
  // Стотици хиляди отварящи тагове без затварящ: дотук квадратично (минути).
  const t0 = Date.now();
  const r1 = parseXlsx(zipStored([[SHEET, sheetXml('<row r="1"><c r="A1"><v>1</v></c>' + '<c r="B1">'.repeat(300000) + '</row>')]]));
  assert.deepEqual(r1, [['1']]);
  assert.equal(tagInner('<t>'.repeat(300000), 't').length, 0);
  assert.deepEqual(tagInner('<t>а</t><tx>не</tx><t xml:space="preserve"> б</t><t/>', 't'), ['а', ' б']);
  assert.ok(Date.now() - t0 < 5000, 'разборът трябва да е линеен: ' + (Date.now() - t0) + ' ms');
  // Два записа в архива, които сочат едни и същи данни (умножаване на паметта).
  const base = zipStored([[SHEET, sheetXml('<row r="1"><c r="A1"><v>1</v></c></row>')]]);
  assert.ok(parseXlsx(base).length === 1);
  assert.throws(() => parseXlsx(zipStored([[SHEET, sheetXml('<row r="1"><c r="A1"><v>1</v></c></row>')], ['xl/worksheets/sheet2.xml', '', 0]])),
    /сочат едни и същи данни/);
});

test('З12 — търсене по ISBN: отговор над 1 MB не се чете; XML с хиляди полета не се разбира', async () => {
  const registerIsbnLookupHandlers = require('../handlers/isbn-lookup');
  const handlers = new Map();
  const ipc = { handle: (c, f) => handlers.set(c, f) };
  let reply = null;
  const db = { prepare: () => ({ get: () => ({ sru_endpoint: 'https://sru.example/sru' }) }) };
  registerIsbnLookupHandlers(ipc, { net: { fetch: async () => reply }, getDb: () => db });
  const sru = () => handlers.get('sru:lookup')({}, '9789540000017');
  const big = '<x>' + 'а'.repeat(1024 * 1024 + 10) + '</x>';
  reply = { ok: true, status: 200, text: async () => big };
  let r = await sru();
  assert.equal(r.ok, false, JSON.stringify(r).slice(0, 200));
  // Поточно: спира се на тавана, без да изчете всичко.
  let served = 0;
  reply = { ok: true, status: 200, headers: { get: () => null }, body: { getReader: () => ({
    read: async () => { served++; return served > 5000 ? { done: true } : { done: false, value: new Uint8Array(64 * 1024) }; },
    cancel: async () => {} }) } };
  r = await sru();
  assert.equal(r.ok, false);
  assert.ok(served < 40, 'четенето трябва да спре при ~1 MB, а прочете ' + served + ' парчета по 64 KB');
  reply = { ok: true, status: 200, text: async () => '<records>' + '<datafield tag="245" ind1=" ">'.repeat(3000) + '</records>' };
  r = await sru();
  assert.equal(r.ok, false);
  // Истински малък отговор — работи.
  reply = { ok: true, status: 200, text: async () => '<searchRetrieveResponse><numberOfRecords>1</numberOfRecords><record><recordData><record><leader>00000nam a2200000 a 4500</leader>'
    + '<datafield tag="245" ind1="1" ind2="0"><subfield code="a">Под игото</subfield></datafield>'
    + '<datafield tag="100" ind1="1" ind2=" "><subfield code="a">Вазов, Иван</subfield></datafield></record></recordData></record></searchRetrieveResponse>' };
  r = await sru();
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  assert.match(JSON.stringify(r.data), /Под игото/);
});
