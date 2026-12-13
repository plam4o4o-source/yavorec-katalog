'use strict';
/* v2.4.96 — ОСНОВИТЕ: миграция 20.
   ==========================================================================
   Заварена база от v2.4.95 (схема 19) — със СТАРИЯ тригер на
   notice_log.channel (без „приложение“) и без колоните notice_log.body,
   notice_log.employee и account_lines.employee — се отваря от истинския main.js
   в отделен процес (main.js се зарежда веднъж на процес). Проверява се:
   * Н7: след миграцията напомняне по канал „приложение“ се приема, а непознат
     канал пак се отказва (тригерът е пресъздаден, не премахнат);
   * Н5/Н7: новите колони идват и в заварена база — schema.sql не добавя колони
     към съществуваща таблица;
   * заварените редове не се пипат (без служител и без текст — нищо не се
     измисля). */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { spawnSync } = require('child_process');

const APP_DIR = path.join(__dirname, '..');

function openOld() {
  const script = `
    const fs = require('fs'), path = require('path'), Database = require('better-sqlite3');
    const { startMainApp } = require(${JSON.stringify(path.join(__dirname, 'helpers', 'main-app'))});
    const app = startMainApp({ seedDb(p) {
      const db = new Database(p);
      db.exec(fs.readFileSync(path.join(${JSON.stringify(APP_DIR)}, 'db', 'schema.sql'), 'utf8'));
      /* Връщаме базата към вида на схема 19: стария тригер на канала и без
         новите колони. Тригерите от v2.4.95 се пресъздават с набора отпреди. */
      const { ENUM_COLUMNS, applyEnumTriggers } = require(${JSON.stringify(path.join(APP_DIR, 'db', 'enum-triggers'))});
      const nl = ENUM_COLUMNS.find(c => c.table === 'notice_log' && c.col === 'channel');
      const saved = nl.values; nl.values = ['имейл', 'печат', 'копиране', 'SMS'];
      applyEnumTriggers(db);
      nl.values = saved;
      db.exec('ALTER TABLE notice_log DROP COLUMN body');
      db.exec('ALTER TABLE notice_log DROP COLUMN employee');
      db.exec('ALTER TABLE account_lines DROP COLUMN employee');
      const r = db.prepare("INSERT INTO readers (name, status, gdpr_consent, registered_at) VALUES ('Заварен', 'активен', 1, '2025-01-01')").run().lastInsertRowid;
      db.prepare("INSERT INTO notice_log (reader_id, level, channel, loans_count) VALUES (?, 1, 'печат', 1)").run(r);
      db.prepare("INSERT INTO account_lines (reader_id, date, kind, type, amount) VALUES (?, '2025-03-01', 'плащане', 'плащане', -2)").run(r);
      let oldRefused = false;
      try { db.prepare("INSERT INTO notice_log (reader_id, level, channel) VALUES (?, 1, 'приложение')").run(r); }
      catch (e) { oldRefused = true; }
      fs.writeFileSync(p + '.old-refused', String(oldRefused));
      db.pragma('user_version = 19');
      db.close();
    } });
    app.ready().then(() => {
      const dbPath = path.join(app.userData, 'library.db');
      const db = new Database(dbPath);
      const out = { v: db.pragma('user_version', { simple: true }) };
      out.oldRefused = fs.readFileSync(dbPath + '.old-refused', 'utf8') === 'true';
      out.cols = Object.fromEntries(['notice_log', 'account_lines'].map(t =>
        [t, db.prepare('PRAGMA table_info(' + t + ')').all().map(c => c.name)]));
      const r = db.prepare("SELECT id FROM readers WHERE name = 'Заварен'").get().id;
      try { db.prepare("INSERT INTO notice_log (reader_id, level, channel) VALUES (?, 1, 'приложение')").run(r); out.app = 'ok'; }
      catch (e) { out.app = e.message; }
      try { db.prepare("INSERT INTO notice_log (reader_id, level, channel) VALUES (?, 1, 'гълъб')").run(r); out.bad = 'ok'; }
      catch (e) { out.bad = 'refused'; }
      out.oldNotice = db.prepare("SELECT body, employee FROM notice_log WHERE channel = 'печат'").get();
      out.oldLine = db.prepare("SELECT employee FROM account_lines").get();
      db.close(); app.stop();
      process.stdout.write('\\n' + JSON.stringify(out) + '\\n');
      process.exit(0);
    }).catch((e) => { console.error(e && e.stack || e); process.exit(1); });`;
  const r = spawnSync(process.execPath, ['-e', script], { cwd: APP_DIR, encoding: 'utf8', timeout: 120000 });
  assert.equal(r.status, 0, 'заварената база не се отвори: ' + r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}

test('миграция 20 — канал „приложение“ за напомнянията, текстът на писмото и служителят', () => {
  const out = openOld();
  assert.ok(out.v >= 20, 'миграция 20 е минала (user_version ' + out.v + ')');
  assert.equal(out.oldRefused, true, 'постановката е вярна: старият тригер отказва „приложение“');
  assert.equal(out.app, 'ok', 'след миграцията напомняне в приложението се записва');
  assert.equal(out.bad, 'refused', 'тригерът е пресъздаден, не махнат: непознат канал пак се отказва');
  for (const c of ['body', 'employee']) assert.ok(out.cols.notice_log.includes(c), 'notice_log.' + c);
  assert.ok(out.cols.account_lines.includes('employee'), 'account_lines.employee');
  assert.deepEqual(out.oldNotice, { body: null, employee: null }, 'заварено напомняне — без измислен текст и служител');
  assert.deepEqual(out.oldLine, { employee: null }, 'заварено плащане — без измислен служител');
});
