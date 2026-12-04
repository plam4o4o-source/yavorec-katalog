'use strict';
/* v2.4.93 — WINDOWS БЛОКИРА МОДУЛА НА БАЗАТА (Smart App Control).
   =====================================================================
   На нов компютър с Windows 11 инсталираната програма не тръгна: „An Application
   Control policy has blocked this file … better_sqlite3.node“. Програмата показа
   диалога за ЗАКЛЮЧЕНА база — „базата се ползва от друг компютър, затворете
   другите работни места“ — защото проверката /locked|busy/ намира „bLOCKED“.
   Библиотекарят получаваше грешен съвет за грешка, която няма нищо общо с базата.
   Тук истинският main.js се пуска в отделен процес с better-sqlite3, който хвърля
   точно тази грешка, и се чете какво е казал диалогът. */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { spawnSync } = require('child_process');

const CHILD = `
const Module = require('module');
const orig = Module._load;
const msg = process.env.FAKE_DB_ERROR, code = process.env.FAKE_DB_CODE;
class Broken { constructor() { const e = new Error(msg); if (code) e.code = code; throw e; } }
Module._load = function (req, ...a) { return req === 'better-sqlite3' ? Broken : orig.call(this, req, ...a); };
process.on('unhandledRejection', () => {});
process.on('uncaughtException', () => {});
const { startMainApp } = require(${JSON.stringify(path.join(__dirname, 'helpers', 'main-app.js'))});
const app = startMainApp();
app.ready().catch(() => {}).then(() => new Promise(r => setTimeout(r, 200))).then(() => {
  process.stdout.write('\\n@@' + JSON.stringify(app.dialogCalls) + '@@\\n');
  process.exit(0);
});
`;
function startWith(message, code) {
  const r = spawnSync(process.execPath, ['-e', CHILD], {
    encoding: 'utf8', timeout: 60000,
    env: Object.assign({}, process.env, { FAKE_DB_ERROR: message, FAKE_DB_CODE: code || '' })
  });
  const m = /@@(.*)@@/.exec(r.stdout || '');
  assert.ok(m, 'детето не върна диалозите: ' + (r.stderr || r.stdout || '').slice(0, 400));
  return JSON.parse(m[1]);
}
const SAC = 'An Application Control policy has blocked this file.\n\\\\?\\C:\\Program Files\\InvLib\\resources\\app.asar.unpacked\\node_modules\\better-sqlite3\\build\\Release\\better_sqlite3.node';

test('блокиран модул: диалогът казва, че Windows блокира програмата — не „базата се ползва от друг компютър“', () => {
  for (const [msg, code] of [[SAC, 'ERR_DLOPEN_FAILED'], [SAC, ''],
    ['The specified module could not be found.\n\\\\?\\C:\\x\\better_sqlite3.node', 'ERR_DLOPEN_FAILED']]) {
    const boxes = startWith(msg, code);
    assert.equal(boxes.length, 1, 'точно един диалог: ' + JSON.stringify(boxes).slice(0, 300));
    assert.equal(boxes[0].kind, 'errorBox');
    assert.match(boxes[0].title, /Windows блокира част от програмата/);
    assert.match(boxes[0].content, /Базата данни НЕ е повредена и не е докосната/);
    assert.match(boxes[0].content, /Интелигентен контрол на приложенията“ \(Smart App Control\)/);
    assert.match(boxes[0].content, /НЕ позволява да се включи отново без\s+преинсталиране/, 'цената на изключването е казана');
    assert.match(boxes[0].content, /НЕ възстановявайте резервно копие/);
    assert.ok(boxes[0].content.includes(msg), 'точният текст на Windows остава в диалога');
    assert.doesNotMatch(boxes[0].content, /ползва от друг компютър|Затворете програмата на другите работни места/);
  }
});

test('заключена база: диалогът за друго работно място остава — и „blocked“ вече не го задейства', () => {
  for (const msg of ['database is locked', 'SQLITE_BUSY: database is busy']) {
    const boxes = startWith(msg, '');
    assert.equal(boxes.length, 1);
    assert.match(boxes[0].content, /ползва от друг компютър/);
    assert.match(boxes[0].content, /НЕ възстановявайте резервно копие/);
  }
  // Думата „blocked“ сама по себе си (друга грешка) не е „заключена база“.
  const other = startWith('the request was blocked by policy', '');
  assert.equal(other.length, 1);
  assert.equal(other[0].kind, 'messageBoxSync', 'общият диалог (с „Възстанови резервно копие…“), не този за заключена база');
  assert.doesNotMatch(JSON.stringify(other[0]), /ползва от друг компютър/);
});
