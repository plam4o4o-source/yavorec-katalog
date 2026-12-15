'use strict';
/* РАБОТА В ЛОКАЛНА МРЕЖА — СЛЕДЕНЕ ОТ ГЛАВНИЯ ПРОЦЕС (v2.4.96).
 * =====================================================================
 * Работи САМО когато базата е в папка, различна от локалната по
 * подразбиране (dbIsNetwork) — на самостоятелен компютър нищо от това не
 * тръгва и нищо не се пише.
 *
 *   • Работни места (т. 5): на всеки 20 s файл на този компютър в подпапка до
 *     базата (network-presence.js) — име на компютъра, служител, версия и
 *     текуща дълга операция; оттам се четат и другите.
 *   • Връзка (т. 2): същата проверка казва дали папката е достъпна. Промяната
 *     „свързана → прекъсната → свързана“ стига до екрана ('net:status'). Ако по
 *     време на прекъсването някое действие е гръмнало с входно-изходна грешка,
 *     при връщането се предлага рестарт: връзката към файла може да е останала
 *     невалидна, а рестартът е единственият сигурен начин да се отвори наново.
 *   • Промени от друг компютър (т. 3): на 5 s PRAGMA data_version — тя се сменя
 *     САМО когато друга връзка е записала във файла. Тогава се четат новите
 *     редове на одитната следа, без собствените (noteOwnAudit), и екранът
 *     получава кратко „кой какво“ ('db:externalChange'). Запис без ред в
 *     следата (история на търсенията) не вдига нищо — той не е промяна, която
 *     библиотекарката трябва да види.
 *   • По-нова схема (т. 7): същата проверка гледа и user_version. Ако друг,
 *     вече обновен компютър е обновил базата, докато тази програма работи,
 *     onSchemaNewer спира всяко следващо действие (виж run() в main.js) —
 *     иначе старата програма продължава да пише по стария начин в нова база.
 *   • Дълги операции (т. 9): wrapBusy() вписва „внос на данни от 14:02“ във
 *     файла на компютъра, преди операцията да заключи базата, и го маха след
 *     нея. Другите компютри го показват, докато чакат.
 */
const os = require('os');
const path = require('path');
const fs = require('fs');

/** @param {any} ipcMain @param {any} deps */
module.exports = function registerNetworkHandlers(ipcMain, deps) {
  const { app, getDb, getMainWindow, run, resolveDbDir, dbIsNetwork } = deps;
  const P = deps.presence || require('../network-presence');
  const getCurrentUser = deps.getCurrentUser || (() => '');
  const TICK_MS = deps.tickMs || 20000;
  const POLL_MS = deps.pollMs || 5000;
  const SELF = { id: P.workstationId(deps.hostname, deps.osUser), host: deps.hostname || os.hostname() };

  /** @type {{ isNetwork: boolean, state: 'local'|'ok'|'down', since: string|null, others: any[], ioError: boolean, schemaNewer: boolean, host: string }} */
  const S = { isNetwork: false, state: 'local', since: null, others: [], ioError: false, schemaNewer: false, host: SELF.host };
  /** @type {{ text: string, since: string } | null} */
  let busyOp = null;
  /** @type {any[]} */
  let timers = [];
  /** Текущата проверка — втора не тръгва, докато тя не свърши (висящ мрежов дял). @type {Promise<void> | null} */
  let ticking = null;
  let lastDataVersion = null;
  let lastAuditId = 0;
  /** Редовете в следата, записани от ТОЗИ компютър — те не са „промяна от друг“. */
  const ownAuditIds = new Set();
  let lastSentJson = '';

  const version = () => { try { return app.getVersion(); } catch (e) { return ''; } };
  function heartbeatInfo() {
    return { host: SELF.host, user: getCurrentUser() || '', version: version(), op: busyOp };
  }
  function send(channel, data) {
    try {
      const win = getMainWindow();
      if (win && !win.isDestroyed() && win.webContents) win.webContents.send(channel, data);
    } catch (e) { /* прозорецът още не е готов — ще прочете състоянието сам */ }
  }
  function publicState() {
    return { isNetwork: S.isNetwork, state: S.state, since: S.since, others: S.others.slice(),
      ioError: S.ioError, schemaNewer: S.schemaNewer, host: S.host, busy: busyOp };
  }
  function pushState() {
    const json = JSON.stringify(publicState());
    if (json === lastSentJson) return;
    lastSentJson = json;
    send('net:status', publicState());
  }

  /** Една проверка: жива ли е папката, записва своя файл, чете чуждите. Вървяща — връща нея. */
  function tick() {
    if (!S.isNetwork) return Promise.resolve();
    if (ticking) return ticking;
    ticking = tickOnce().finally(() => { ticking = null; });
    return ticking;
  }
  async function tickOnce() {
    {
      const dir = resolveDbDir();
      const state = await P.probeFolder(path.join(dir, 'library.db'), 6000);
      if (state !== S.state) {
        const wasDown = S.state === 'down';
        S.state = state;
        S.since = new Date().toISOString();
        if (deps.logToFile) deps.logToFile(state === 'down' ? 'warn' : 'info',
          state === 'down' ? 'Мрежовата папка с базата не отговаря: ' + dir : 'Мрежовата папка с базата отново отговаря.');
        if (wasDown && state === 'ok' && !S.ioError) lastDataVersion = null; // свежо начало на сравнението
      }
      if (state === 'ok') {
        try { await P.writeHeartbeat(dir, SELF.id, heartbeatInfo(), 6000); } catch (e) { /* следващия път */ }
        try { S.others = await P.readOthers(dir, SELF.id, Date.now(), 6000); } catch (e) { /* остава старият списък */ }
      }
      pushState();
    }
  }

  /** Сменена ли е базата от друга връзка — виж бележката горе.
      БЕЗ ЧАКАНЕ: при обща база връзката чака до 20 s, ако друг компютър държи
      базата (busy_timeout). Проверката на 5 s не бива да замразява програмата
      по време на чужд внос — затова за нея чакането е 0 и „заето“ просто
      пропуска кръга; следващият ще види промяната. */
  function pollChanges() {
    if (!S.isNetwork || S.state !== 'ok' || S.schemaNewer) return;
    const db = getDb();
    if (!db) return;
    let saved = null;
    try { saved = db.pragma('busy_timeout', { simple: true }); db.pragma('busy_timeout = 0'); }
    catch (e) { return; }
    try { pollChangesNow(db); }
    finally { try { db.pragma('busy_timeout = ' + (Number(saved) || 0)); } catch (e) { /* връзката е затворена */ } }
  }
  function pollChangesNow(db) {
    let v;
    try { v = db.pragma('data_version', { simple: true }); }
    catch (e) { return; } // заключена или недостъпна — проверката на връзката ще го каже
    if (lastDataVersion === null) { lastDataVersion = v; return; }
    if (v === lastDataVersion) return;
    lastDataVersion = v;
    try {
      const uv = db.pragma('user_version', { simple: true });
      if (Number.isFinite(uv) && uv > deps.schemaVersion) {
        S.schemaNewer = true;
        if (typeof deps.onSchemaNewer === 'function') deps.onSchemaNewer(uv);
        send('db:schemaNewer', { version: uv, installerDir: installerDirIfAny() });
        pushState();
        return;
      }
    } catch (e) { /* продължава с одитната следа */ }
    let rows = [];
    try {
      rows = db.prepare('SELECT id, ts, user, action, detail FROM audit_log WHERE id > ? ORDER BY id LIMIT 50').all(lastAuditId);
    } catch (e) { return; }
    if (!rows.length) return;
    lastAuditId = rows[rows.length - 1].id;
    const foreign = rows.filter(r => !ownAuditIds.has(r.id));
    for (const r of rows) ownAuditIds.delete(r.id);
    if (!foreign.length) return;
    send('db:externalChange', {
      count: foreign.length,
      items: foreign.slice(-5).map(r => ({ ts: r.ts, user: r.user || '', action: r.action || '',
        detail: String(r.detail || '').slice(0, 140) }))
    });
  }

  function start() {
    let net = false;
    try { net = !!dbIsNetwork(); } catch (e) { net = false; }
    S.isNetwork = net;
    if (!net) { S.state = 'local'; return publicState(); }
    S.state = 'ok';
    S.since = new Date().toISOString();
    try {
      const db = getDb();
      const r = db.prepare('SELECT MAX(id) AS m FROM audit_log').get();
      lastAuditId = (r && r.m) || 0;
      lastDataVersion = db.pragma('data_version', { simple: true });
    } catch (e) { /* ще се хване при първото поредно четене */ }
    tick();
    const a = setInterval(tick, TICK_MS);
    const b = setInterval(pollChanges, POLL_MS);
    for (const t of [a, b]) if (t && typeof t.unref === 'function') t.unref();
    timers = [a, b];
    return publicState();
  }
  function stop() {
    for (const t of timers) clearInterval(t);
    timers = [];
    if (S.isNetwork) { try { P.removeHeartbeatSync(resolveDbDir(), SELF.id); } catch (e) { /* нищо */ } }
  }
  function noteOwnAudit(id) {
    if (!S.isNetwork || id == null) return;
    ownAuditIds.add(Number(id));
    if (ownAuditIds.size > 2000) ownAuditIds.delete(ownAuditIds.values().next().value);
  }
  /** Входно-изходна грешка при действие — помни се до връщането на връзката. */
  function noteIoError() {
    if (!S.isNetwork) return;
    S.ioError = true;
    // Не се чака следващия интервал: проверката тръгва веднага.
    tick();
    pushState();
  }

  /* ---------------- Дълги операции (т. 9) ---------------- */
  function writeBusySync() {
    if (!S.isNetwork) return;
    try {
      const dir = P.presenceDir(resolveDbDir());
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, SELF.id + '.json');
      fs.writeFileSync(file, JSON.stringify(Object.assign(heartbeatInfo(), { id: SELF.id, seen: new Date().toISOString() })), 'utf8');
    } catch (e) { /* бележката е удобство — операцията тръгва и без нея */ }
  }
  /** @template {(...a: any[]) => any} F @param {string} text @param {F} fn @returns {F} */
  function wrapBusy(text, fn) {
    return /** @type {any} */ ((...args) => {
      busyOp = { text, since: new Date().toISOString() };
      writeBusySync();
      const done = () => { busyOp = null; if (S.isNetwork) tick(); };
      try {
        const r = fn(...args);
        if (r && typeof r.then === 'function') return r.finally(done);
        done();
        return r;
      } catch (e) {
        done();
        throw e;
      }
    });
  }
  /** ipcMain, който обвива само изброените канали с бележката за заетост. */
  function busyIpc(map) {
    const proxy = Object.create(ipcMain);
    proxy.handle = (channel, fn) => ipcMain.handle(channel, map[channel] ? wrapBusy(map[channel], fn) : fn);
    return proxy;
  }

  /** Другите компютри, прочетени СЕГА (синхронно) — само за изречения при грешка и при стартиране. */
  function othersSync() {
    try { return P.readOthersSync(resolveDbDir(), SELF.id, Date.now()); } catch (e) { return []; }
  }

  /* ---------------- Обновлението в общата папка (т. 7) ---------------- */
  const UPDATE_DIRNAME = 'invlib-obnovyavane';
  function installerDirIfAny() {
    try {
      const dir = path.join(resolveDbDir(), UPDATE_DIRNAME);
      return fs.existsSync(dir) && fs.readdirSync(dir).some(f => /\.exe$/i.test(f)) ? dir : null;
    } catch (e) { return null; }
  }
  /** Копира изтегления инсталатор в общата папка — другите компютри го пускат оттам, без интернет. */
  async function shareInstaller(file) {
    if (!S.isNetwork || !file) return null;
    try {
      const dir = path.join(resolveDbDir(), UPDATE_DIRNAME);
      await fs.promises.mkdir(dir, { recursive: true });
      const dest = path.join(dir, path.basename(file));
      const tmp = dest + '.' + process.pid + '.tmp';
      await fs.promises.copyFile(file, tmp);
      await fs.promises.rename(tmp, dest);
      for (const f of await fs.promises.readdir(dir)) {
        if (f !== path.basename(dest) && /\.(exe|tmp)$/i.test(f)) { try { await fs.promises.unlink(path.join(dir, f)); } catch (e) { /* зает */ } }
      }
      return dest;
    } catch (e) {
      if (deps.logToFile) deps.logToFile('warn', 'Инсталаторът не се копира в общата папка: ' + e.message);
      return null;
    }
  }

  ipcMain.handle('net:status', /** @returns {IpcReply<'net:status'>} */ () => run(() => publicState()));
  ipcMain.handle('net:checkFolder', /** @returns {IpcAsyncReply<'net:checkFolder'>} */ async () => {
    try {
      const dir = resolveDbDir();
      const res = await P.checkFolder(dir, {});
      const others = S.isNetwork ? S.others.slice() : [];
      const mine = version();
      const older = others.filter(o => o.version && o.version !== mine);
      return { ok: true, data: Object.assign(res, { isNetwork: S.isNetwork, others, host: SELF.host,
        versionMismatch: older.map(o => o.host + ' — v' + o.version) }) };
    } catch (e) {
      return { ok: false, error: 'Проверката не можа да се направи: ' + e.message };
    }
  });
  ipcMain.handle('net:openInstallerDir', /** @returns {IpcReply<'net:openInstallerDir'>} */ () => run(() => {
    const dir = installerDirIfAny();
    if (!dir) throw new Error('В общата папка няма изтеглено обновление.');
    if (deps.shell) deps.shell.openPath(dir);
    return dir;
  }));
  /* Кой компютър публикува онлайн каталога автоматично (т. 8) — виж catalogAutoHere в main.js. */
  ipcMain.handle('net:setPublisher', /** @param {unknown} e @param {IpcArg<'net:setPublisher'>} arg @returns {IpcReply<'net:setPublisher'>} */ (e, arg) => run(() => {
    const here = !!(arg && arg.here === true);
    const db = getDb();
    const before = (db.prepare('SELECT catalog_publisher FROM settings WHERE id = 1').get() || {}).catalog_publisher || '';
    db.prepare('UPDATE settings SET catalog_publisher = ? WHERE id = 1').run(here ? SELF.host : null);
    if (typeof deps.logAudit === 'function') {
      deps.logAudit('Онлайн каталог', here
        ? 'автоматичното публикуване на каталога — само от компютъра ' + SELF.host + (before && before !== SELF.host ? ' (дотук: ' + before + ')' : '')
        : 'автоматичното публикуване на каталога — от всеки компютър' + (before ? ' (дотук само от ' + before + ')' : ''));
    }
    return here ? SELF.host : null;
  }));
  ipcMain.handle('net:relaunch', /** @returns {IpcReply<'net:relaunch'>} */ () => run(() => {
    if (typeof deps.relaunch === 'function') deps.relaunch();
    return true;
  }));

  return { start, stop, tick, pollChanges, noteOwnAudit, noteIoError, wrapBusy, busyIpc, othersSync,
    publicState, shareInstaller, installerDirIfAny, selfHost: () => SELF.host, selfId: () => SELF.id,
    isNetwork: () => S.isNetwork, currentState: () => S.state };
};
