'use strict';
/* РАБОТА В ЛОКАЛНА МРЕЖА — КОИ КОМПЮТРИ СА СВЪРЗАНИ И ЖИВА ЛИ Е ПАПКАТА (v2.4.96).
 * =====================================================================
 * (а) КАКВО ЛИПСВАШЕ. При обща база (папка на мрежов диск) никой компютър не
 *     знаеше за другите: преди възстановяване на копие, обновяване или
 *     „Изтриване на всички данни“ библиотекарката не можеше да види дали
 *     колежката е вътре; прекъснатата мрежа се разбираше по техническа грешка
 *     при първия запис; дълъг внос на другия компютър изглеждаше като
 *     „програмата замръзна“.
 * (б) ЗАЩО ФАЙЛОВЕ, А НЕ ТАБЛИЦА В БАЗАТА. Всеки компютър пише малък JSON файл
 *     в подпапка до базата и го опреснява на минута. В базата това би било
 *     запис на всяка минута от всеки компютър: заключване на целия файл по
 *     мрежата (SQLite заключва файла, не реда), нов „data_version“ (другите
 *     щяха да виждат „има промени“ без промени) и ред в копията. Файлът на
 *     един компютър не пречи на никого и изчезва, когато програмата се затвори.
 * (в) ВСИЧКО Е АСИНХРОННО И С ТАВАН НА ВРЕМЕТО. Недостъпен мрежов дял под
 *     Windows отговаря след десетки секунди; синхронно четене би замразило
 *     цялата програма. Проверката не тръгва повторно, докато предишната не е
 *     свършила (иначе висящите опити заемат нишките на Node една по една).
 * Модулът няма зависимост от Electron — тества се направо (test/mreja-v2496). */
const fs = require('fs');
const path = require('path');
const os = require('os');

const PRESENCE_DIRNAME = 'invlib-rabotni-mesta';
/** Компютър, чийто файл не е опресняван толкова време, вече не се брои за свързан. */
const STALE_MS = 3 * 60 * 1000;

function presenceDir(dbDir) { return path.join(dbDir, PRESENCE_DIRNAME); }

/** Името на файла за ТОЗИ компютър и потребител на Windows — само безопасни знаци. */
function workstationId(host, user) {
  const clean = (s) => String(s || '').normalize('NFKD').replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 60) || 'x';
  return clean(host || os.hostname()) + '__' + clean(user || safeUser());
}
function safeUser() {
  try { return os.userInfo().username; } catch (e) { return process.env.USERNAME || process.env.USER || ''; }
}

/** Обещание с таван на времето: недостъпният дял не бива да държи програмата. */
function withTimeout(promise, ms, what) {
  let t;
  return Promise.race([
    promise.finally(() => clearTimeout(t)),
    new Promise((resolve, reject) => { t = setTimeout(() => reject(new Error((what || 'операцията') + ' не отговори за ' + Math.round(ms / 1000) + ' s')), ms); })
  ]);
}

/** Записва файла на този компютър (настрани и с преименуване — четящият не вижда половин файл). */
async function writeHeartbeat(dbDir, id, info, timeoutMs) {
  const dir = presenceDir(dbDir);
  const file = path.join(dir, id + '.json');
  const tmp = file + '.' + process.pid + '.tmp';
  const body = JSON.stringify(Object.assign({}, info, { id, seen: new Date().toISOString() }));
  await withTimeout((async () => {
    await fs.promises.mkdir(dir, { recursive: true });
    await fs.promises.writeFile(tmp, body, 'utf8');
    await fs.promises.rename(tmp, file);
  })(), timeoutMs || 8000, 'Записът в мрежовата папка');
}

/** Маха файла на този компютър (при затваряне). Синхронно — викa се на изхода. */
function removeHeartbeatSync(dbDir, id) {
  try { fs.unlinkSync(path.join(presenceDir(dbDir), id + '.json')); } catch (e) { /* няма го — няма какво */ }
}

/** Свързаните ДРУГИ компютри: файл, опресняван в последните STALE_MS. */
async function readOthers(dbDir, selfId, now, timeoutMs) {
  const dir = presenceDir(dbDir);
  const t = now == null ? Date.now() : now;
  return withTimeout((async () => {
    let names = [];
    try { names = await fs.promises.readdir(dir); } catch (e) { return []; }
    const out = [];
    for (const n of names) {
      if (!n.endsWith('.json') || n === selfId + '.json') continue;
      try {
        const o = JSON.parse(await fs.promises.readFile(path.join(dir, n), 'utf8'));
        const seen = Date.parse(o.seen);
        if (!Number.isFinite(seen) || t - seen > STALE_MS) continue;
        out.push(publicEntry(o));
      } catch (e) { /* полузаписан или чужд файл — прескача се */ }
    }
    return out.sort((a, b) => String(a.host).localeCompare(String(b.host)));
  })(), timeoutMs || 8000, 'Четенето от мрежовата папка');
}
/** Синхронният вариант — само за места, където програмата и без това чака (стартиране, грешка). */
function readOthersSync(dbDir, selfId, now) {
  const dir = presenceDir(dbDir);
  const t = now == null ? Date.now() : now;
  let names = [];
  try { names = fs.readdirSync(dir); } catch (e) { return []; }
  const out = [];
  for (const n of names) {
    if (!n.endsWith('.json') || n === selfId + '.json') continue;
    try {
      const o = JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8'));
      const seen = Date.parse(o.seen);
      if (!Number.isFinite(seen) || t - seen > STALE_MS) continue;
      out.push(publicEntry(o));
    } catch (e) { /* прескача се */ }
  }
  return out.sort((a, b) => String(a.host).localeCompare(String(b.host)));
}
/** Само полетата, които екранът показва — нищо друго от чужд файл не продължава нататък. */
function publicEntry(o) {
  const s = (v, n) => (v == null ? '' : String(v).slice(0, n || 120));
  const op = o.op && typeof o.op === 'object' && o.op.text ? { text: s(o.op.text, 160), since: s(o.op.since, 40) } : null;
  return { id: s(o.id), host: s(o.host, 80), user: s(o.user, 80), version: s(o.version, 20), seen: s(o.seen, 40), op };
}

/** Описание на ДРУГИТЕ за изречение: „PC-2 (Мария, v2.4.95)“. */
function describeOthers(list) {
  return (list || []).map(o => o.host + (o.user || o.version
    ? ' (' + [o.user, o.version ? 'v' + o.version : ''].filter(Boolean).join(', ') + ')' : '')).join(', ');
}

/** Жива ли е папката с базата. 'ok' | 'down'. */
async function probeFolder(dbFile, timeoutMs) {
  try {
    await withTimeout(fs.promises.stat(dbFile), timeoutMs || 6000, 'Мрежовата папка');
    return 'ok';
  } catch (e) {
    return 'down';
  }
}

/* ---------------- Облачни папки ----------------
   OneDrive, Google Drive, Dropbox и подобните НЕ са споделена папка: всеки
   компютър работи със СВОЕ копие на файла, а услугата го качва и сваля после.
   Две работни места пишат в два различни файла, а синхронизацията после или
   избира единия (и другата работа изчезва), или оставя „library-конфликт.db“.
   Заключването на SQLite не минава през облака изобщо. */
/** @type {Array<[RegExp, string]>} */
const CLOUD_PATTERNS = [
  [/onedrive/i, 'OneDrive'], [/google ?drive|googledrive|my drive|моят диск/i, 'Google Drive'],
  [/dropbox/i, 'Dropbox'], [/icloud ?drive|iclouddrive/i, 'iCloud Drive'], [/\bpcloud\b/i, 'pCloud'],
  [/\bmega\b|megasync/i, 'MEGA'], [/nextcloud/i, 'Nextcloud'], [/owncloud/i, 'ownCloud'],
  [/yandex\.?disk|яндекс/i, 'Яндекс Диск'], [/\bbox\b(?: sync)?[\\/]/i, 'Box']
];
/** Името на облачната услуга, ако папката изглежда като нейна; иначе null. */
function cloudFolderName(folder, env) {
  const p = String(folder || '');
  const e = env || process.env;
  for (const k of ['OneDrive', 'OneDriveCommercial', 'OneDriveConsumer']) {
    const root = e[k];
    if (root && p.toLowerCase().startsWith(String(root).toLowerCase())) return 'OneDrive';
  }
  for (const [re, name] of CLOUD_PATTERNS) if (re.test(p)) return name;
  return null;
}

/* ---------------- „Провери мрежовата папка“ ----------------
   Три неща, които решават дали общата база ще работи надеждно:
     1) облачна папка ли е (виж по-горе) — тогава НЕ;
     2) колко бързо се пише и чете (1 МБ) — бавната мрежа удължава всяко
        заключване, а с него и чакането на другите компютри;
     3) работи ли заключването на файл в папката: втора връзка към пробна база
        трябва да получи „заето“, докато първата държи заключването за запис.
   Пробните файлове се трият винаги, включително при грешка. */
async function checkFolder(folder, opts) {
  const o = opts || {};
  const Database = o.Database || require('better-sqlite3');
  const now = o.now || (() => Date.now());
  /** @type {{ folder: string, cloud: string | null, writeMs: number, readMs: number, lockOk: boolean | null, problems: string[], notes: string[] }} */
  const res = { folder, cloud: cloudFolderName(folder, o.env), writeMs: /** @type {any} */ (null), readMs: /** @type {any} */ (null),
    lockOk: null, problems: [], notes: [] };
  if (res.cloud) {
    res.problems.push('Папката изглежда като папка на ' + res.cloud + '. Облачните папки НЕ са споделена папка: '
      + 'всеки компютър работи със свое копие, а синхронизацията после може да загуби работата на единия. '
      + 'Ползвайте споделена папка в локалната мрежа (напр. \\\\КОМПЮТЪР\\InvLib).');
  }
  const tag = 'invlib-proverka-' + process.pid + '-' + Math.random().toString(36).slice(2, 8);
  const big = path.join(folder, tag + '.bin');
  const dbf = path.join(folder, tag + '.db');
  try {
    const data = Buffer.alloc(1024 * 1024, 7);
    let t0 = now();
    await withTimeout(fs.promises.writeFile(big, data), 30000, 'Записът на 1 МБ');
    res.writeMs = Math.max(0, now() - t0);
    t0 = now();
    const back = await withTimeout(fs.promises.readFile(big), 30000, 'Четенето на 1 МБ');
    res.readMs = Math.max(0, now() - t0);
    if (back.length !== data.length) res.problems.push('Прочетеното от папката не съвпада със записаното — папката е ненадеждна.');
    if (res.writeMs > 3000 || res.readMs > 3000) {
      res.problems.push('Папката е много бавна (1 МБ: запис ' + res.writeMs + ' ms, четене ' + res.readMs + ' ms). '
        + 'Другите компютри ще чакат дълго при всеки запис. Проверете мрежата — кабел вместо Wi-Fi.');
    } else if (res.writeMs > 800 || res.readMs > 800) {
      res.notes.push('Папката е бавничка (1 МБ: запис ' + res.writeMs + ' ms, четене ' + res.readMs + ' ms) — ще работи, '
        + 'но по кабел би била по-бърза.');
    }
  } catch (e) {
    res.problems.push('В папката не може да се пише или чете: ' + e.message + '.');
  } finally {
    try { await fs.promises.unlink(big); } catch (e) { /* няма го */ }
  }
  let a = null, b = null;
  try {
    a = new Database(dbf);
    a.pragma('journal_mode = DELETE');
    a.exec('CREATE TABLE IF NOT EXISTS t (x)');
    b = new Database(dbf);
    b.pragma('busy_timeout = 0');
    a.exec('BEGIN IMMEDIATE');
    a.exec('INSERT INTO t VALUES (1)');
    let blocked = false;
    try { b.exec('BEGIN IMMEDIATE'); b.exec('ROLLBACK'); } catch (e) { blocked = /busy|locked/i.test(String(e.code) + ' ' + e.message); }
    a.exec('COMMIT');
    res.lockOk = blocked;
    if (!blocked) {
      res.problems.push('Заключването на файл в тази папка НЕ работи: два записа могат да станат едновременно и да '
        + 'повредят базата. Не ползвайте тази папка за обща база.');
    }
  } catch (e) {
    res.problems.push('Пробната база в папката не можа да се създаде: ' + e.message + '.');
  } finally {
    for (const c of [b, a]) { if (c) { try { c.close(); } catch (e) { /* затворена */ } } }
    for (const f of [dbf, dbf + '-journal']) { try { await fs.promises.unlink(f); } catch (e) { /* няма го */ } }
  }
  return res;
}

module.exports = {
  PRESENCE_DIRNAME, STALE_MS, presenceDir, workstationId, withTimeout,
  writeHeartbeat, removeHeartbeatSync, readOthers, readOthersSync, publicEntry, describeOthers,
  probeFolder, cloudFolderName, checkFolder
};
