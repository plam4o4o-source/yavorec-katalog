'use strict';
/* Работа в локална мрежа (v2.4.96) — т. 1–9 от прегледа на мрежовата работа.
 *   1. локално копие на дневното копие при обща база;
 *   2. прекъсната връзка — проверка на папката, разбираемо съобщение;
 *   3. промени от друг компютър — data_version + одитната следа, без собствените;
 *   4. „Провери мрежовата папка“ и облачните папки;
 *   5. свързани компютри — файлове до базата;
 *   6. защита от презаписване: настройки, шаблони, партида, периодика, номенклатури;
 *   7. по-нова схема докато програмата работи; инсталаторът в общата папка;
 *   8. един компютър публикува онлайн каталога;
 *   9. дълги операции — бележка „прави внос от 14:02“.
 * Тестват се истинските модули (network-presence.js, handlers/network.js,
 * handlers/backup.js, handlers/settings.js…) върху временни папки и бази. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Database = require('better-sqlite3');
const { APP_DIR, freshDb, fakeIpcMain, runDep, cleanupTmpDirs, mkTmpDir } = require('./helpers/audit-fixtures');
const P = require('../network-presence');

test.after(cleanupTmpDirs);
const SRC = (f) => fs.readFileSync(path.join(APP_DIR, f), 'utf8');
const tmp = (p) => mkTmpDir(p);

/* ======================== network-presence.js ======================== */

test('5: файлът на компютъра — само безопасни знаци; собственият и остарелите не се броят', async () => {
  assert.equal(P.workstationId('PC Читалня/1', 'maria'), 'PC_1__maria');
  assert.match(P.workstationId('Читалня', 'Мария'), /^[A-Za-z0-9._-]+__[A-Za-z0-9._-]+$/, 'кирилица и знаци — безопасно име на файл');
  const dir = tmp('inv-presence-');
  await P.writeHeartbeat(dir, 'AZ__a', { host: 'AZ', user: 'Аз', version: '2.4.96', op: null });
  await P.writeHeartbeat(dir, 'PC2__b', { host: 'PC2', user: 'Мария', version: '2.4.95', op: { text: 'внос на данни', since: '2026-12-15T12:02:00Z' } });
  // Остарял файл (отпреди 10 минути) и счупен файл.
  const pdir = P.presenceDir(dir);
  fs.writeFileSync(path.join(pdir, 'OLD__c.json'), JSON.stringify({ id: 'OLD__c', host: 'OLD', seen: new Date(Date.now() - 600000).toISOString() }));
  fs.writeFileSync(path.join(pdir, 'BAD__d.json'), '{полу');
  const others = await P.readOthers(dir, 'AZ__a');
  assert.deepEqual(others.map(o => o.host), ['PC2'], 'само живият чужд компютър');
  assert.equal(others[0].op.text, 'внос на данни');
  assert.equal(others[0].version, '2.4.95');
  assert.deepEqual(P.readOthersSync(dir, 'AZ__a').map(o => o.host), ['PC2'], 'синхронният вариант — същото');
  assert.equal(P.describeOthers(others), 'PC2 (Мария, v2.4.95)');
  P.removeHeartbeatSync(dir, 'PC2__b');
  assert.deepEqual(await P.readOthers(dir, 'AZ__a'), []);
  // Чуждият файл не пренася нищо извън показваните полета.
  const e = P.publicEntry({ id: 'x', host: 'H', user: 'U', version: '1', seen: 's', secret: 'парола', op: { text: 'т', since: 's', extra: 1 } });
  assert.deepEqual(Object.keys(e).sort(), ['host', 'id', 'op', 'seen', 'user', 'version']);
  assert.deepEqual(Object.keys(e.op).sort(), ['since', 'text']);
});

test('2: проверката на папката — „ok“ за жива, „down“ за липсваща; таванът на времето работи', async () => {
  const dir = tmp('inv-probe-');
  fs.writeFileSync(path.join(dir, 'library.db'), 'x');
  assert.equal(await P.probeFolder(path.join(dir, 'library.db'), 2000), 'ok');
  assert.equal(await P.probeFolder(path.join(dir, 'няма', 'library.db'), 2000), 'down');
  await assert.rejects(P.withTimeout(new Promise(() => {}), 30, 'Пробата'), /Пробата не отговори/);
});

test('4: облачните папки се познават (OneDrive и по променливата на Windows), локалната мрежа — не', () => {
  assert.equal(P.cloudFolderName('C:\\Users\\m\\OneDrive\\InvLib', {}), 'OneDrive');
  assert.equal(P.cloudFolderName('D:\\Работна\\Обща', { OneDrive: 'D:\\Работна' }), 'OneDrive');
  assert.equal(P.cloudFolderName('C:\\Users\\m\\Dropbox\\lib', {}), 'Dropbox');
  assert.equal(P.cloudFolderName('G:\\My Drive\\InvLib', {}), 'Google Drive');
  assert.equal(P.cloudFolderName('\\\\SERVER\\InvLib', {}), null);
  assert.equal(P.cloudFolderName('Z:\\InvLib', {}), null);
});

test('4: „Провери мрежовата папка“ — скорост, заключване, пробните файлове се трият', async () => {
  const dir = tmp('inv-check-');
  const r = await P.checkFolder(dir, { env: {} });
  assert.equal(r.cloud, null);
  assert.equal(typeof r.writeMs, 'number');
  assert.equal(typeof r.readMs, 'number');
  assert.equal(r.lockOk, true, 'втората връзка получава „заето“, докато първата държи заключването');
  assert.deepEqual(r.problems, []);
  assert.deepEqual(fs.readdirSync(dir), [], 'в папката не остава нищо от проверката');
  // Облачна папка → проблем с обяснение, а останалото пак се проверява.
  const cloud = path.join(tmp('inv-check2-'), 'Dropbox');
  fs.mkdirSync(cloud);
  const r2 = await P.checkFolder(cloud, { env: {} });
  assert.equal(r2.cloud, 'Dropbox');
  assert.match(r2.problems[0], /папка на Dropbox.*НЕ са споделена папка/);
  // Бавна папка → проблем (часовникът е подменен: всяка мярка „трае“ 4 s).
  let t = 0;
  const r3 = await P.checkFolder(tmp('inv-check3-'), { env: {}, now: () => (t += 4000) });
  assert.ok(r3.problems.some(p => /много бавна/.test(p)), JSON.stringify(r3.problems));
});

/* ======================== handlers/network.js ======================== */

function netSetup(opts) {
  const o = opts || {};
  const { db, dir } = freshDb('inv-net-');
  const ipcMain = fakeIpcMain();
  const sent = [];
  const audit = [];
  const schemaHits = [];
  const deps = {
    app: { getVersion: () => '2.4.96' },
    getDb: () => db, run: runDep, resolveDbDir: () => dir, dbIsNetwork: () => o.network !== false,
    getMainWindow: () => ({ isDestroyed: () => false, webContents: { send: (ch, data) => sent.push({ ch, data }) } }),
    getCurrentUser: () => 'Мария', schemaVersion: 20, hostname: 'PC-ТУК', osUser: 'maria',
    logAudit: (a, d) => audit.push({ action: a, detail: d }),
    onSchemaNewer: (v) => schemaHits.push(v),
    shell: { openPath: () => {} },
    tickMs: 3600000, pollMs: 3600000   // таймерите не тръгват сами — тестът вика tick/pollChanges
  };
  const net = require('../handlers/network')(ipcMain, deps);
  return { db, dir, ipcMain, sent, audit, schemaHits, net, deps };
}
const lastSent = (sent, ch) => sent.filter(s => s.ch === ch).pop();

test('5/2: при обща база файлът на компютъра се пише, другите се четат и стигат до екрана', async () => {
  const t = netSetup();
  try {
    t.net.start();
    await t.net.tick();
    const mine = path.join(P.presenceDir(t.dir), t.net.selfId() + '.json');
    assert.ok(fs.existsSync(mine), 'файлът на този компютър');
    const me = JSON.parse(fs.readFileSync(mine, 'utf8'));
    assert.equal(me.user, 'Мария');
    assert.equal(me.version, '2.4.96');
    await P.writeHeartbeat(t.dir, 'PC2__x', { host: 'PC2', user: 'Иван', version: '2.4.95', op: null });
    await t.net.tick();
    const st = lastSent(t.sent, 'net:status').data;
    assert.equal(st.isNetwork, true);
    assert.equal(st.state, 'ok');
    assert.deepEqual(st.others.map(x => x.host), ['PC2']);
    const viaIpc = t.ipcMain.invoke('net:status').data;
    assert.deepEqual(viaIpc.others.map(x => x.host), ['PC2']);
    t.net.stop();
    assert.ok(!fs.existsSync(mine), 'при затваряне файлът се маха');
  } finally { t.net.stop(); t.db.close(); }
});

test('2: изчезнала папка → „down“ на екрана; входно-изходна грешка → при връщане се предлага рестарт', async () => {
  const t = netSetup();
  try {
    t.net.start();
    await t.net.tick();
    const moved = t.dir + '-moved';
    fs.renameSync(t.dir, moved);
    await t.net.tick();
    assert.equal(lastSent(t.sent, 'net:status').data.state, 'down');
    t.net.noteIoError();
    fs.renameSync(moved, t.dir);
    await new Promise(r => setTimeout(r, 50));
    await t.net.tick();
    const st = lastSent(t.sent, 'net:status').data;
    assert.equal(st.state, 'ok');
    assert.equal(st.ioError, true, 'екранът знае, че трябва рестарт');
  } finally { t.net.stop(); t.db.close(); }
});

test('2: при локална база не се пише нищо и не тръгва нищо', async () => {
  const t = netSetup({ network: false });
  try {
    const st = t.net.start();
    assert.equal(st.isNetwork, false);
    await t.net.tick();
    assert.ok(!fs.existsSync(P.presenceDir(t.dir)), 'без папка с работни места');
    t.net.noteIoError();
    assert.equal(t.ipcMain.invoke('net:status').data.ioError, false);
  } finally { t.net.stop(); t.db.close(); }
});

test('3: запис от ДРУГА връзка с ред в следата → „друг компютър записа“; собственият и записът без следа — не', () => {
  const t = netSetup();
  const other = new Database(path.join(t.dir, 'library.db'));
  try {
    t.net.start();
    // Собствен ред (през logAudit на тази връзка) — не е „промяна от друг“.
    const own = t.db.prepare("INSERT INTO audit_log (user, action, detail) VALUES ('Мария', 'Нов документ', 'инв. № 1')").run();
    t.net.noteOwnAudit(own.lastInsertRowid);
    // Друг компютър: запис БЕЗ ред в следата (история на търсенията) — не е промяна за показване.
    other.prepare("INSERT INTO search_history (kind, query) VALUES ('books', 'вазов')").run();
    t.net.pollChanges();
    assert.equal(t.sent.filter(s => s.ch === 'db:externalChange').length, 0, JSON.stringify(t.sent));
    // Друг компютър вписва книга.
    other.prepare("INSERT INTO audit_log (user, action, detail) VALUES ('Иван', 'Нов документ', 'инв. № 2 — Тютюн')").run();
    t.net.pollChanges();
    const ev = lastSent(t.sent, 'db:externalChange');
    assert.ok(ev, 'събитието стига до екрана');
    assert.equal(ev.data.count, 1);
    assert.deepEqual([ev.data.items[0].action, ev.data.items[0].user], ['Нов документ', 'Иван']);
    assert.match(ev.data.items[0].detail, /Тютюн/);
  } finally { other.close(); t.net.stop(); t.db.close(); }
});

test('3: проверката на 5 s НЕ чака, когато друг компютър държи базата — пропуска кръга и пази busy_timeout', () => {
  const t = netSetup();
  const other = new Database(path.join(t.dir, 'library.db'));
  try {
    t.db.pragma('journal_mode = DELETE');
    t.db.pragma('busy_timeout = 20000');
    t.net.start();
    other.exec('BEGIN EXCLUSIVE');   // друг компютър пише дълго
    other.prepare("INSERT INTO audit_log (user, action, detail) VALUES ('Иван', 'Внос', 'x')").run();
    const t0 = Date.now();
    t.net.pollChanges();
    assert.ok(Date.now() - t0 < 1000, 'без чакане — ' + (Date.now() - t0) + ' ms');
    assert.equal(t.db.pragma('busy_timeout', { simple: true }), 20000, 'чакането на връзката е върнато');
    other.exec('COMMIT');
    t.net.pollChanges();
    assert.ok(lastSent(t.sent, 'db:externalChange'), 'следващият кръг вижда промяната');
  } finally { other.close(); t.net.stop(); t.db.close(); }
});

test('7: по-нова схема, записана от друг компютър, докато програмата работи → спиране и събитие', () => {
  const t = netSetup();
  const other = new Database(path.join(t.dir, 'library.db'));
  try {
    t.net.start();
    fs.mkdirSync(path.join(t.dir, 'invlib-obnovyavane'));
    fs.writeFileSync(path.join(t.dir, 'invlib-obnovyavane', 'InvLib-Setup-2.4.97.exe'), 'x');
    other.pragma('user_version = 21');
    t.net.pollChanges();
    assert.deepEqual(t.schemaHits, [21], 'main.js научава и спира run()');
    const ev = lastSent(t.sent, 'db:schemaNewer');
    assert.equal(ev.data.version, 21);
    assert.equal(ev.data.installerDir, path.join(t.dir, 'invlib-obnovyavane'));
    assert.equal(t.ipcMain.invoke('net:openInstallerDir').ok, true);
  } finally { other.close(); t.net.stop(); t.db.close(); }
});

test('7: изтегленият инсталатор се копира в общата папка, по-старият се маха', async () => {
  const t = netSetup();
  try {
    t.net.start();
    const src = path.join(tmp('inv-dl-'), 'InvLib-Setup-2.4.97.exe');
    fs.writeFileSync(src, 'нов');
    const upd = path.join(t.dir, 'invlib-obnovyavane');
    fs.mkdirSync(upd);
    fs.writeFileSync(path.join(upd, 'InvLib-Setup-2.4.96.exe'), 'стар');
    const dest = await t.net.shareInstaller(src);
    assert.equal(dest, path.join(upd, 'InvLib-Setup-2.4.97.exe'));
    assert.deepEqual(fs.readdirSync(upd), ['InvLib-Setup-2.4.97.exe']);
    assert.equal(fs.readFileSync(dest, 'utf8'), 'нов');
  } finally { t.net.stop(); t.db.close(); }
});

test('9: дълга операция — бележката е във файла ДОКАТО тече и изчезва след нея; обвиват се само изброените канали', async () => {
  const t = netSetup();
  try {
    t.net.start();
    await t.net.tick();
    const file = path.join(P.presenceDir(t.dir), t.net.selfId() + '.json');
    let seenDuring = null;
    const wrapped = t.net.wrapBusy('внос на данни', () => { seenDuring = JSON.parse(fs.readFileSync(file, 'utf8')).op; return 7; });
    assert.equal(wrapped(), 7);
    assert.equal(seenDuring && seenDuring.text, 'внос на данни');
    await new Promise(r => setTimeout(r, 50));
    assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).op, null, 'след операцията бележката я няма');
    // И при грешка бележката се маха.
    assert.throws(t.net.wrapBusy('x', () => { throw new Error('счупено'); }), /счупено/);
    assert.equal(t.ipcMain.invoke('net:status').data.busy, null);
    // busyIpc обвива само изброените канали.
    const proxy = t.net.busyIpc({ 'import:run': 'внос на данни' });
    let during = null;
    proxy.handle('import:run', () => { during = t.ipcMain.invoke('net:status').data.busy; return 'ok'; });
    proxy.handle('import:load', () => t.ipcMain.invoke('net:status').data.busy);
    assert.equal(t.ipcMain.invoke('import:run'), 'ok');
    assert.equal(during && during.text, 'внос на данни');
    assert.equal(t.ipcMain.invoke('import:load'), null);
  } finally { t.net.stop(); t.db.close(); }
});

test('8: „Само от този компютър“ / „От всеки компютър“ — в базата и в следата', () => {
  const t = netSetup();
  try {
    t.net.start();
    assert.equal(t.ipcMain.invoke('net:setPublisher', { here: true }).data, 'PC-ТУК');
    assert.equal(t.db.prepare('SELECT catalog_publisher AS p FROM settings').get().p, 'PC-ТУК');
    assert.match(t.audit.pop().detail, /само от компютъра PC-ТУК/);
    assert.equal(t.ipcMain.invoke('net:setPublisher', { here: false }).data, null);
    assert.equal(t.db.prepare('SELECT catalog_publisher AS p FROM settings').get().p, null);
    assert.match(t.audit.pop().detail, /от всеки компютър \(дотук само от PC-ТУК\)/);
  } finally { t.net.stop(); t.db.close(); }
});

/* ======================== т. 1 — локалното копие ======================== */

function backupSetup(network) {
  const dir = tmp('inv-shared-');
  const local = tmp('inv-local-');
  const dbPath = path.join(dir, 'library.db');
  let db = new Database(dbPath);
  db.exec(fs.readFileSync(path.join(APP_DIR, 'db', 'schema.sql'), 'utf8'));
  const audit = [];
  const deps = {
    app: { getPath: (n) => (n === 'temp' ? os.tmpdir() : dir), relaunch: () => {}, exit: () => {} },
    dialog: {}, fs, path,
    getDb: () => db, setDb: (v) => { db = v; },
    getMainWindow: () => null,
    run: runDep, logAudit: (a, d) => audit.push({ action: a, detail: d }),
    resolveDbDir: () => dir, resolveDbPath: () => dbPath,
    defaultDbDir: () => local, dbIsNetwork: () => network
  };
  const h = require('../handlers/backup')(fakeIpcMain(), deps);
  return { dir, local, h, audit, close: () => db.close(), ipc: null };
}
const todayStr = () => require('../local-date').localDate();

test('1: при обща база дневното копие се пази и на този компютър; при локална — не', () => {
  const a = backupSetup(true);
  try {
    a.h.autoBackupIfNeeded();
    const shared = path.join(a.dir, 'backups', 'auto-' + todayStr() + '.db');
    const mine = path.join(a.local, 'backups-obshta-baza', 'auto-' + todayStr() + '.db');
    assert.ok(fs.existsSync(shared), 'копието в общата папка');
    assert.ok(fs.existsSync(mine), 'и на диска на този компютър');
    assert.deepEqual(fs.readFileSync(mine), fs.readFileSync(shared));
  } finally { a.close(); }
  const b = backupSetup(false);
  try {
    b.h.autoBackupIfNeeded();
    assert.ok(!fs.existsSync(path.join(b.local, 'backups-obshta-baza')), 'самостоятелен компютър — без второ копие');
  } finally { b.close(); }
});

test('1: копието за деня е направено от ДРУГ компютър — тук само се сваля; пазят се последните 14 дни', () => {
  const a = backupSetup(true);
  try {
    const bk = path.join(a.dir, 'backups');
    fs.mkdirSync(bk, { recursive: true });
    fs.writeFileSync(path.join(bk, 'auto-' + todayStr() + '.db'), 'направено от PC2');
    const keep = path.join(a.local, 'backups-obshta-baza');
    fs.mkdirSync(keep, { recursive: true });
    for (let i = 1; i <= 15; i++) fs.writeFileSync(path.join(keep, 'auto-2025-01-' + String(i).padStart(2, '0') + '.db'), 'стар');
    a.h.autoBackupIfNeeded();
    assert.equal(fs.readFileSync(path.join(keep, 'auto-' + todayStr() + '.db'), 'utf8'), 'направено от PC2');
    const left = fs.readdirSync(keep).sort();
    assert.equal(left.length, 14, left.join(', '));
    assert.ok(!left.includes('auto-2025-01-01.db') && !left.includes('auto-2025-01-02.db'), 'най-старите си отиват');
  } finally { a.close(); }
});

/* ======================== т. 6 — защита от презаписване ======================== */

function settingsSetup() {
  const { db } = freshDb('inv-rev-');
  const ipcMain = fakeIpcMain();
  const audit = [];
  const deps = { getDb: () => db, run: runDep, logAudit: (a, d) => audit.push({ a, d }), dialog: {}, getMainWindow: () => null, fs, path,
    BOOK_SELECT: 'SELECT b.* FROM books b', yearOf: (d) => String(d || '2026').slice(0, 4), today: () => '2026-12-15' };
  for (const m of ['settings', 'acquisitions', 'periodicals', 'av']) require(path.join(APP_DIR, 'handlers', m))(ipcMain, deps);
  return { db, ipcMain };
}

test('6: настройките — чужда промяна след отварянето спира записа; непипнатият брояч на инв. № не се връща назад', () => {
  const { db, ipcMain } = settingsSetup();
  db.prepare("UPDATE settings SET org = 'Читалище', next_inv_number = 512 WHERE id = 1").run();
  const A = ipcMain.invoke('settings:get').data;   // компютър А отваря „Настройки“
  const B = ipcMain.invoke('settings:get').data;   // компютър Б — също
  assert.ok(A._rev && A._rev_notices);
  // Междувременно се вписват книги — броячът расте; това НЕ е чужда промяна на формата.
  db.prepare('UPDATE settings SET next_inv_number = 530 WHERE id = 1').run();
  const formA = Object.assign({}, A, { loan_days: 21, _next_inv_open: String(A.next_inv_number) });
  assert.equal(ipcMain.invoke('settings:update', formA).ok, true);
  assert.equal(db.prepare('SELECT next_inv_number AS n FROM settings').get().n, 530, 'броячът от базата остава');
  assert.equal(db.prepare('SELECT loan_days AS n FROM settings').get().n, 21);
  // Б записва от старата си форма — отказ, срокът на А остава.
  const r = ipcMain.invoke('settings:update', Object.assign({}, B, { place: 'Яворец', _next_inv_open: String(B.next_inv_number) }));
  assert.equal(r.ok, false);
  assert.match(r.error, /Настройките са променени от друго работно място/);
  assert.equal(db.prepare('SELECT loan_days AS n FROM settings').get().n, 21);
  // Изрично сменен брояч се записва.
  const C = ipcMain.invoke('settings:get').data;
  assert.equal(ipcMain.invoke('settings:update', Object.assign({}, C, { next_inv_number: '600', _next_inv_open: String(C.next_inv_number) })).ok, true);
  assert.equal(db.prepare('SELECT next_inv_number AS n FROM settings').get().n, 600);
  // Без отпечатък (стар екран, тестове) — както досега.
  assert.equal(ipcMain.invoke('settings:update', Object.assign({}, B, { _rev: undefined })).ok, true);
});

test('6: шаблоните за напомняния — същата защита', () => {
  const { ipcMain } = settingsSetup();
  const A = ipcMain.invoke('settings:get').data;
  assert.equal(ipcMain.invoke('settings:updateNotices', { notice_subject: 'Тема Б', _rev: A._rev_notices }).ok, true);
  const r = ipcMain.invoke('settings:updateNotices', { notice_subject: 'Тема А', _rev: A._rev_notices });
  assert.equal(r.ok, false);
  assert.match(r.error, /Шаблоните са променени/);
});

test('6: партида и картон на периодично издание — вторият запис от стара форма се отказва', () => {
  const { db, ipcMain } = settingsSetup();
  const acqId = ipcMain.invoke('acquisitions:create', { no: 1, date: '2026-12-01', how: 'закупуване', from_source: 'Книжарница', doc_type: 'фактура', doc_no: '1', doc_date: '2026-12-01', total_count: 3 }).data;
  const A = ipcMain.invoke('acquisitions:get', acqId).data;
  const acq = (extra) => Object.assign({ date: A.date, how: A.how, from_source: A.from_source, doc_type: A.doc_type,
    doc_no: A.doc_no, doc_date: A.doc_date, total_count: A.total_count, _rev: A._rev }, extra);
  assert.equal(ipcMain.invoke('acquisitions:update', { id: acqId, acq: acq({ note: 'от А' }) }).ok, true);
  const r = ipcMain.invoke('acquisitions:update', { id: acqId, acq: acq({ note: 'от Б' }) });
  assert.equal(r.ok, false);
  assert.match(r.error, /Партидата е променена от друго работно място/);
  assert.equal(db.prepare('SELECT note FROM acquisitions WHERE id = ?').get(acqId).note, 'от А');

  const pid = ipcMain.invoke('periodicals:create', { title: 'Труд', freq: 'всекидневно' }).data;
  const P1 = ipcMain.invoke('periodicals:get', pid).data;
  assert.equal(ipcMain.invoke('periodicals:update', { id: pid, title: 'Труд', note: 'А', _rev: P1._rev }).ok, true);
  const r2 = ipcMain.invoke('periodicals:update', { id: pid, title: 'Труд', note: 'Б', _rev: P1._rev });
  assert.equal(r2.ok, false);
  assert.match(r2.error, /Изданието е променено/);
});

test('6: номенклатура — стойност, добавена от друг компютър, не изчезва при запис на стария списък', () => {
  const { db, ipcMain } = settingsSetup();
  const before = ipcMain.invoke('av:options').data.department;
  // Друг компютър добавя отдел.
  assert.equal(ipcMain.invoke('av:save', { category: 'department', values: before.concat([{ value: 'Краезнание' }]), before }).ok, true);
  // Този компютър записва своя (стар) списък с още един отдел.
  const r = ipcMain.invoke('av:save', { category: 'department', values: before.concat([{ value: 'Детски' }]), before });
  assert.equal(r.ok, false);
  assert.match(r.error, /променен от друго работно място/);
  assert.ok(db.prepare("SELECT 1 FROM authorised_values WHERE category = 'department' AND value = 'Краезнание'").get());
});

/* ======================== main.js и екранът — свързването ======================== */

test('свързване в main.js: run() спира при по-нова схема; BUSY назовава кой държи базата; IOERR е изречение', () => {
  const m = SRC('main.js');
  assert.match(m, /function run\(fn\) \{\s*\/\*[\s\S]*?\*\/\s*if \(DB_SCHEMA_OUTDATED != null\) \{/);
  assert.match(m, /прави „' \+ o\.op\.text \+ '“ от ' \+ clockOf\(o\.op\.since\)/);
  assert.match(m, /SQLITE_\(IOERR\|CANTOPEN\)/);
  assert.match(m, /NET\.noteIoError\(\);/);
  assert.match(m, /NET\.noteOwnAudit\(info\.lastInsertRowid\);/, 'собствените редове не са „промяна от друг“');
  assert.match(m, /try \{ NET\.start\(\); \}/);
  assert.match(m, /app\.on\('window-all-closed', \(\) => \{\s*NET\.stop\(\);/);
  for (const ch of ['import:run', 'inventorySessions:close', 'reset:wipe', 'exportAll:run', 'authorMark:fillApply']) {
    assert.ok(m.includes("'" + ch + "': '"), ch + ' е сред дългите операции');
  }
  for (const mod of ['author-mark', 'inventory-sessions', 'data-import', 'reset', 'export-all']) {
    assert.ok(m.includes("require('./handlers/" + mod + "')(busyIpcMain, {"), mod + ' минава през busyIpcMain');
  }
  // т. 7: въпрос преди обновяване на общата база при свързани други компютри.
  assert.match(m, /versionAtOpen < CURRENT_SCHEMA_VERSION && !approveSharedSchemaUpgrade\(versionAtOpen\)/);
  assert.match(m, /err\.code === 'UPGRADE_DECLINED'/);
  assert.match(m, /NET\.shareInstaller\(info && info\.downloadedFile\)/);
  // т. 8: автоматичният запис на каталога — само на посочения компютър; ръчните бутони — навсякъде.
  assert.match(m, /if \(!\(opts && \(opts\.manual \|\| opts\.force\)\) && !catalogAutoHere\(\)\) return \{ written: false, skipped: true \};/);
  const c = SRC('handlers/catalog.js');
  assert.match(c, /async function autoPushTick\(opts\) \{\s*const o = opts \|\| \{\};\s*\/\*[^*]*\*\/\s*if \(typeof deps\.catalogAutoHere === 'function' && !deps\.catalogAutoHere\(\)\) return;/);
  assert.equal((c.match(/flushCatalogWrite\(\{ manual: true \}\)/g) || []).length, 3, 'трите ръчни пътя са изрични');
  // Новият модул е в инсталатора.
  assert.ok(require('../package.json').build.files.includes('network-presence.js'));
});

test('свързване в екрана: индикатор, лента, „Изчаква се базата“, предупреждения за свързаните компютри', () => {
  const html = SRC('src/index.html');
  assert.match(html, /<div id="netIndicator" class="netIndicator" hidden><\/div>/);
  assert.match(html, /<div id="netBanner" class="netBanner" hidden><\/div>/);
  assert.match(html, /<div id="netWait" class="netWait" role="status" hidden><\/div>/);
  assert.ok(html.indexOf('views/network.js') < html.indexOf('views/bootstrap.js'), 'network.js е преди bootstrap.js');
  const core = SRC('src/views/core.js');
  assert.match(core, /const wait = typeof window\.netWaitStart === 'function' \? window\.netWaitStart\(\) : null;/);
  const st = SRC('src/views/settings.js');
  for (const what of ['Възстановяването от копие', 'Изтриването на всички данни']) {
    assert.ok(st.includes("if (!await netConfirmOthers('" + what + "')) return;"), what);
  }
  assert.match(SRC('src/views/auto-update.js'), /window\.netConfirmOthers\('Обновяването/);
  assert.match(st, /<input type="hidden" name="_rev" value="\$\{esc\(s\._rev \|\| ''\)\}">/);
  assert.match(st, /<input type="hidden" name="_next_inv_open"/);
  assert.match(SRC('handlers/db-location.js'), /cloudFolderName\(newDir\)/, 'облачна папка при избора на място за базата');
});
