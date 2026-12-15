'use strict';
/* Предложеният инвентарен номер, зает междувременно от друго работно място (v2.4.96).
 * Два компютъра към една база отварят „Нов документ“ с един и същ предложен №.
 * Дотук вторият запис се отказваше („Затворете и отворете формата отново“).
 * Сега, щом формата каже inv_auto === true (номерът е непипнатото предложение на
 * програмата), books:create взима следващия свободен и казва това; ръчно въведен
 * номер остава с отказа. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { APP_DIR, freshDb, fakeIpcMain, runDep, cleanupTmpDirs } = require('./helpers/audit-fixtures');
const { BOOK_SELECT, normalizeScanCode } = require('./helpers/prod-values');

test.after(cleanupTmpDirs);

function setup() {
  const { db } = freshDb('inv-nomer-v2496-');
  const audit = [];
  const deps = {
    getDb: () => db, run: runDep,
    logAudit: (action, detail, diff) => audit.push({ action, detail, diff }),
    today: () => '2026-08-04', yearOf: () => '2026',
    BOOK_SELECT, normalizeScanCode,
    ftsQuery: (q) => q, cnSortKey: () => '', diffFields: () => [],
    scheduleCatalogWrite: () => {}, flushCatalogWrite: () => ({ written: true })
  };
  const ipcMain = fakeIpcMain();
  for (const m of ['books', 'suggestions', 'deaccession-acts']) require(path.join(APP_DIR, 'handlers', m))(ipcMain, deps);
  return { db, ipcMain, audit };
}
const NEW = (o) => Object.assign({ title: 'Нова книга', register_date: '2026-02-01' }, o);
const next = (db) => db.prepare('SELECT next_inv_number FROM settings WHERE id = 1').get().next_inv_number;
const invOf = (db, title) => db.prepare('SELECT inv_number FROM books WHERE title = ?').get(title).inv_number;

test('предложеният номер, зает междувременно → следващият свободен, без дупка, със следа и съобщение', () => {
  const { db, ipcMain, audit } = setup();
  db.prepare('UPDATE settings SET next_inv_number = 512 WHERE id = 1').run();
  // Работно място А записва първо с предложения № 512.
  assert.equal(ipcMain.invoke('books:create', NEW({ inv_number: 512, title: 'От А', inv_auto: true })).ok, true);
  // Работно място Б е отворило формата със същия № 512.
  const res = ipcMain.invoke('books:create', NEW({ inv_number: 512, title: 'От Б', inv_auto: true }));
  assert.equal(res.ok, true, res.error);
  assert.equal(invOf(db, 'От Б'), 513);
  assert.deepEqual({ from: res.invReassigned.from, to: res.invReassigned.to }, { from: 512, to: 513 });
  assert.match(res.invReassigned.message, /Инв\. № 512 междувременно беше зает от друго работно място \(„От А“\)\. Книгата е вписана под следващия свободен номер — инв\. № 513\. Ако вече сте написали 512 върху книгата, поправете го на 513\./);
  assert.equal(res.invGap, null, 'не се пробива дупка в поредицата');
  assert.equal(next(db), 514);
  const last = audit.filter(a => a.action === 'Нов документ').pop();
  assert.match(last.detail, /^инв\. № 513 — От Б \(предложеният инв\. № 512 беше зает междувременно от „От А“/);
});

test('прескачат се всички заети номери след брояча (напр. въведени на ръка от друго място)', () => {
  const { db, ipcMain } = setup();
  db.prepare('UPDATE settings SET next_inv_number = 10 WHERE id = 1').run();
  for (const n of [10, 11, 12]) assert.equal(ipcMain.invoke('books:create', NEW({ inv_number: n, title: 'Зает ' + n })).ok, true);
  db.prepare('UPDATE settings SET next_inv_number = 11 WHERE id = 1').run(); // изостанал брояч
  const res = ipcMain.invoke('books:create', NEW({ inv_number: 10, title: 'Късна', inv_auto: true }));
  assert.equal(res.ok, true, res.error);
  assert.equal(invOf(db, 'Късна'), 13, 'никога върху зает номер');
  assert.equal(next(db), 14);
});

test('ръчно въведен зает номер — пак отказ; inv_auto се приема само като истинско true', () => {
  const { db, ipcMain } = setup();
  assert.equal(ipcMain.invoke('books:create', NEW({ inv_number: 7, title: 'Първата' })).ok, true);
  for (const flag of [undefined, false, 'true', 1]) {
    const res = ipcMain.invoke('books:create', NEW({ inv_number: 7, title: 'Втората', inv_auto: flag }));
    assert.equal(res.ok, false, 'inv_auto=' + JSON.stringify(flag) + ' не бива да сменя номера');
    assert.match(res.error, /Инв\. № 7 вече е зает от „Първата“/);
  }
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM books WHERE title = 'Втората'").get().n, 0);
});

test('свободен предложен номер — нищо не се сменя и няма съобщение', () => {
  const { db, ipcMain } = setup();
  const res = ipcMain.invoke('books:create', NEW({ inv_number: 1, title: 'Спокойна', inv_auto: true }));
  assert.equal(res.ok, true);
  assert.equal(res.invReassigned, null);
  assert.equal(invOf(db, 'Спокойна'), 1);
});

test('формата отбелязва предложения номер и праща inv_auto само ако полето не е пипнато', () => {
  const src = fs.readFileSync(path.join(APP_DIR, 'src', 'views', 'books.js'), 'utf8');
  assert.match(src, /const invSuggested = !id && \(prefill \? prefill\._invAuto === true : nextInv !== ''\);/);
  assert.match(src, /\$\('#bookF'\)\.dataset\.invAuto = String\(v\.inv_number\)/);
  assert.match(src, /if \(!id && bf && bf\.dataset\.invAuto && String\(d\.inv_number\) === bf\.dataset\.invAuto\) d\.inv_auto = true;/);
  assert.match(src, /_carry: true, _invAuto: true/, '„Запиши и нов“ носи предложен номер');
  assert.match(src, /v\._invAuto = true;/, '„+ Още екземпляр“ носи предложен номер');
  // Съобщението е прозорец, който не изчезва сам — номерът може да е написан върху книгата.
  assert.match(src, /if \(res\.invReassigned\) \{\s*await askConfirm\('Инвентарният номер е сменен\\n\\n' \+ res\.invReassigned\.message/);
});
