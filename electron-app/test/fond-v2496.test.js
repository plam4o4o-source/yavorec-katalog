'use strict';
/* v2.4.96 — „ФОНД“: четири предложения от прегледа на Koha 26.05/26.11.
 * =====================================================================
 *   Н9  Бележки за качеството в картона на книгата (Koha 26.11, bug 43025):
 *       лента най-отгоре в картона — няма УДК, няма цена (освен изрично
 *       обявена нула при дарение), няма авторски знак, латиница в сигнатурата /
 *       знака, бъдеща или нечетима дата на вписване, без партида. Правилата са
 *       ЕДНА функция в handlers/fund-check.js, ползвана и от „Проверка на
 *       данните“. Отчислените — само датата и партидата.
 *   Н17 Какво отива навън при търсене по ISBN (Koha 26.11, bug 30759): изречение
 *       под „Търси“ — и проверка на САМИТЕ заявки, че то е вярно.
 *   Н12 Сигнатура и отдел в списъка на липсите (Koha 26.05, bugs 38946, 41126):
 *       прозорецът след приключването и протоколът, в реда на рафта; протоколът
 *       се побира на A4 и подписите не остават сами (истински PDF в Chromium).
 *   Н18 „Покажи паролата“ (Koha 26.05, bug 24949): око до всяко поле за парола —
 *       име за екранния четец, не изпраща формата, не губи курсора, скрива се
 *       при затваряне на прозореца, вижда се в четирите стила (Chromium).
 * Датите са относително към „днес“ на теста (или зашити в обработчика), нищо не
 * зависи от деня от седмицата, от празници или от часа.
 */
process.env.TZ = process.env.TZ || 'Europe/Sofia';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { APP_DIR, freshDb, fakeIpcMain, runDep, cleanupTmpDirs } = require('./helpers/audit-fixtures');
const { BOOK_SELECT, normalizeScanCode } = require('./helpers/prod-values');
const E = require('./helpers/e2e-app');

const ok = (res, what) => { assert.equal(res && res.ok, true, what + ': ' + (res && res.error || '')); return res.data; };
const SRC = (f) => fs.readFileSync(path.join(APP_DIR, f), 'utf8');

/* ===================================================================
   Н9 — правилата за един запис (истинските обработчици, прясна база)
   =================================================================== */
const FIXED_TODAY = '2026-08-04';
function setup(prefix) {
  const { db } = freshDb(prefix || 'inv-fond-v2496-');
  const audit = [];
  const deps = {
    getDb: () => db, run: runDep,
    logAudit: (action, detail) => audit.push({ action, detail }),
    today: () => FIXED_TODAY, yearOf: () => '2026',
    BOOK_SELECT, normalizeScanCode,
    ftsQuery: (q) => q, cnSortKey: () => '', diffFields: () => [],
    scheduleCatalogWrite: () => {}, flushCatalogWrite: () => ({ written: true })
  };
  const ipcMain = fakeIpcMain();
  require(path.join(APP_DIR, 'handlers', 'fund-check'))(ipcMain, deps);
  require(path.join(APP_DIR, 'handlers', 'books'))(ipcMain, deps);
  return { db, ipcMain, audit };
}
function acq(db, how, sum) {
  const n = db.prepare('SELECT COUNT(*) n FROM acquisitions').get().n + 1;
  return db.prepare(`INSERT INTO acquisitions (no, year, date, how, total_count, sum) VALUES (?, '2026', '2026-01-10', ?, 1, ?)`)
    .run(n, how, sum).lastInsertRowid;
}
let INV = 0;
function book(db, o) {
  const b = Object.assign({ inv_number: ++INV, title: 'Под игото', author: 'Вазов, Иван', udk: '821.163.2-31',
    author_mark: 'В 14', call_number: null, price: 10, register_date: '2026-02-01', status: 'наличен', acquisition_id: null }, o);
  const id = db.prepare(`INSERT INTO books (inv_number, title, author, udk, author_mark, call_number, price, register_date, status, acquisition_id)
    VALUES (@inv_number, @title, @author, @udk, @author_mark, @call_number, @price, @register_date, @status, @acquisition_id)`).run(b).lastInsertRowid;
  db.prepare('INSERT INTO inventory (book_id, quantity) VALUES (?, 1)').run(id);
  return id;
}
const keysOf = (ipcMain, id) => ok(ipcMain.invoke('fund:recordNotes', id), 'бележки').notes.map(n => n.key);

test.after(cleanupTmpDirs);

test('Н9: правилата за един запис — всяко правило и всяко изключение', () => {
  const { db, ipcMain } = setup();
  const buy = acq(db, 'закупуване', 50), gift0 = acq(db, 'дарение', 0), giftNull = acq(db, 'дарение', null);

  assert.deepEqual(keysOf(ipcMain, book(db, { acquisition_id: buy })), [], 'изрядният запис — без нито една бележка');
  /* Авторският знак е ПРАЗЕН — иначе „без УДК не се иска знак“ не се проверява
     (затегнато при мутационната проверка на v2.4.96, scratchpad/mut96.py Н9-3:
     със знак „В 14“ условието „при автор И УДК“ можеше да изгуби УДК-то). */
  assert.deepEqual(keysOf(ipcMain, book(db, { udk: '', author_mark: '', price: 0 })), ['udk', 'price', 'nobatch'],
    'без УДК, без знак, с цена 0 и без партида; без УДК не се иска и авторски знак');
  assert.deepEqual(keysOf(ipcMain, book(db, { author_mark: '', price: 0, acquisition_id: gift0 })), ['mark'],
    'дарение с ИЗРИЧНО обявена стойност 0 — цената 0 не е пропуск; знакът липсва при автор и УДК');
  assert.deepEqual(keysOf(ipcMain, book(db, { author: '', author_mark: '', acquisition_id: buy })), [],
    'без автор не се иска авторски знак');
  const gn = ok(ipcMain.invoke('fund:recordNotes', book(db, { price: 0, acquisition_id: giftNull })), 'дарение без обявена стойност');
  assert.deepEqual(gn.notes.map(n => n.key), ['price'], 'дарение с НЕобявена стойност (NULL) — цената се иска');
  assert.match(gn.notes[0].todo, /чл\. 3, ал\. 2/, 'и се казва, че комисията оценява');
  assert.deepEqual(keysOf(ipcMain, book(db, { price: null, acquisition_id: buy })), ['price'], 'празна цена = няма цена');

  // Латиницата: смесено поле или запис на кирилица — да; книга на латиница — не.
  const lat = ok(ipcMain.invoke('fund:recordNotes', book(db, { author_mark: 'B 14', call_number: '821.163.2 Bа 14', acquisition_id: buy })), 'латиница');
  assert.deepEqual(lat.notes.map(n => n.key), ['latin_cn', 'latin_mark']);
  assert.match(lat.notes[1].text, /Буква на латиница в авторския знак „B 14“: B\./);
  assert.match(lat.notes[1].todo, /на кирилица/);
  assert.deepEqual(keysOf(ipcMain, book(db, { author: 'Twain, Mark', title: 'Tom Sawyer', udk: '820-31', author_mark: 'T 93', acquisition_id: buy })), [],
    'английска книга със знак „T 93“ не е грешка');
  assert.deepEqual(keysOf(ipcMain, book(db, { author: 'Twain, Mark', author_mark: 'Т 93', call_number: '820 Тw', acquisition_id: buy })), ['latin_cn'],
    'смесено поле („Тw“ — кирилско Т и латинско w) е грешка и при чужд автор');

  // Датата на вписване — спрямо „днес“ на обработчика (тук зашито: 04.08.2026).
  const fut = ok(ipcMain.invoke('fund:recordNotes', book(db, { register_date: '2026-08-05', acquisition_id: buy })), 'бъдеща');
  assert.deepEqual(fut.notes.map(n => [n.key, n.level]), [['future', 'важно']]);
  assert.match(fut.notes[0].text, /05\.08\.2026/);
  assert.deepEqual(keysOf(ipcMain, book(db, { register_date: FIXED_TODAY, acquisition_id: buy })), [], 'днешната дата не е бъдеща');
  assert.deepEqual(keysOf(ipcMain, book(db, { register_date: 'НЕВАЛИДНА-99-99', acquisition_id: buy })), ['baddate'],
    'нечетима дата — „baddate“, не и „в бъдещето“ (кирилицата сортира след цифрите)');

  // Отчисленият — само онова, което още засяга КДБФ.
  const d = ok(ipcMain.invoke('fund:recordNotes', book(db, { status: 'отчислен', udk: '', price: 0, author_mark: 'B', register_date: '2027-01-01' })), 'отчислен');
  assert.equal(d.deaccessioned, true);
  assert.deepEqual(d.notes.map(n => n.key), ['future', 'nobatch'], 'без УДК/цена/латиница — те са снимани в акта');

  const none = ok(ipcMain.invoke('fund:recordNotes', 999999), 'непознат');
  assert.deepEqual([none.found, none.notes], [false, []]);
});

test('Н9: „Проверка на данните“ ползва СЪЩАТА функция — находка „records“ и „nobatch“', () => {
  const { db, ipcMain } = setup('inv-fond-v2496-chk-');
  const buy = acq(db, 'закупуване', 50);
  book(db, { inv_number: 1, acquisition_id: buy });
  book(db, { inv_number: 2, udk: '' });                     // без УДК и без партида
  book(db, { inv_number: 3, author_mark: 'B 1', acquisition_id: buy });
  book(db, { inv_number: 4, status: 'отчислен', udk: '', acquisition_id: buy });   // отчислен — без бележки

  const quiet = ok(ipcMain.invoke('fund:check', 2026), 'таблото');
  assert.equal(quiet.findings.some(f => f.key === 'records'), false, 'таблото не плаща обхождането — и без това показва само тежките');
  const nb = quiet.findings.find(f => f.key === 'nobatch');
  assert.match(nb.title, /^1 документ е вписан без партида/, 'nobatch брои по същото правило');

  const r = ok(ipcMain.invoke('fund:checkLogged', 2026), 'проверка на данните');
  const rec = r.findings.find(f => f.key === 'records');
  assert.ok(rec, 'находката за качеството: ' + JSON.stringify(r.findings.map(f => f.key)));
  assert.equal(rec.level, 'бележка', 'не вдига тревога на таблото');
  assert.equal(rec.title, '2 записа имат бележки за качеството на описанието');
  assert.match(rec.why, /без УДК — 1 \(инв\. № 2\)/);
  assert.match(rec.why, /с латиница в авторския знак — 1 \(инв\. № 3\)/);
  assert.match(rec.why, /без партида — 1 \(инв\. № 2\)/);
  assert.match(rec.todo, /в картона отгоре/);
  assert.equal(r.ok, quiet.ok, 'бележката за качеството не променя изхода на проверката (той зависи само от числата)');

  // Един източник: fund-check няма свое SQL копие на „без партида“.
  const src = SRC('handlers/fund-check.js').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(src, /acquisition_id IS NULL/, 'условието „без партида“ живее само в recordQualityNotes');
  assert.match(src, /recordQualityNotes\(r, today\)\.some\(n => n\.key === 'nobatch'\)/);
});

/* ===================================================================
   Н17 — какво точно отива навън (истинският handlers/isbn-lookup.js)
   =================================================================== */
test('Н17: към Google Books, Open Library и SRU отива само ISBN — проверено по самите заявки', async () => {
  const { db } = freshDb('inv-fond-v2496-isbn-');
  db.prepare(`UPDATE settings SET lib_name = 'НЧ „Тайно име“', org = 'Читалище Тест', sru_endpoint = 'https://sru.example.org/cat?x=1' WHERE id = 1`).run();
  const sent = [];
  const net = {
    fetch: async (url, opts) => {
      sent.push({ url: String(url), headers: Object.assign({}, opts && opts.headers), body: opts && opts.body, method: opts && opts.method });
      return { ok: true, status: 200, headers: { get: () => null }, body: null,
        text: async () => (/googleapis/.test(url) ? JSON.stringify({ items: [{ volumeInfo: { title: 'Проба' } }] })
          : /openlibrary/.test(url) ? '{}' : '<numberOfRecords>0</numberOfRecords>') };
    }
  };
  const ipcMain = fakeIpcMain();
  require(path.join(APP_DIR, 'handlers', 'isbn-lookup'))(ipcMain, { net, getDb: () => db });
  ok(await ipcMain.invoke('isbn:lookup', '978-954-09-1234-5'), 'търсене');
  await ipcMain.invoke('sru:lookup', '978-954-09-1234-5');
  assert.equal(sent.length, 3, 'три заявки — Google Books, Open Library, SRU');
  for (const s of sent) {
    assert.ok(!s.body && !s.method, 'без тяло и без POST: ' + s.url);
    assert.deepEqual(Object.keys(s.headers), ['User-Agent'], 'единственото заглавие е общият User-Agent');
    assert.equal(s.headers['User-Agent'], 'Inventar-Library-System', 'без името на библиотеката');
    assert.doesNotMatch(decodeURIComponent(s.url), /Тайно|Читалище|Тест/, 'нищо от настройките');
    // Каквото остава от адреса, след като се махне ISBN и постоянните части — нищо.
    const rest = decodeURIComponent(s.url).replace(/9789540912345/g, '')
      .replace('https://www.googleapis.com/books/v1/volumes?q=isbn:', '')
      .replace('https://openlibrary.org/api/books?bibkeys=ISBN:&format=json&jscmd=data', '')
      .replace('https://sru.example.org/cat?x=1&version=1.1&operation=searchRetrieve&recordSchema=marcxml&maximumRecords=1&query=bath.isbn=', '');
    assert.equal(rest, '', 'адресът не носи нищо освен ISBN: ' + s.url);
  }
});

/* ===================================================================
   Истинският екран (jsdom с истинския main.js)
   =================================================================== */
let h = null;
test.before(async () => { h = await E.bootApp(); });
test.after(() => { if (h) h.stop(); });

async function openBook(id) {
  await h.window.bookForm(id);
  await h.settle();
}

test('Н9 на екрана: лентата в картона, „Към полето“, обновяване при запис; нова книга — без лента', async () => {
  const T = E.today();
  const create = (o) => h.api.books.create(Object.assign({ inv_number: '', title: 'Тютюн', author: 'Димитрова, Блага',
    register_date: T, price: '12,50', status: 'наличен', department: 'за възрастни' }, o));
  const inv = ok(await h.api.settings.get(), 'настройки').next_inv_number;
  const id = ok(await create({ inv_number: inv, udk: '', author_mark: 'Д 52' }), 'вписване');

  await openBook(id);
  const bar = h.$('#bookQuality');
  assert.ok(bar, 'лентата е най-отгоре в картона');
  assert.equal(h.$('#modal .body').firstElementChild, bar, 'и е първото в прозореца');
  assert.equal(bar.tagName, 'SECTION', 'бележка в прозореца, не отделен прозорец');
  const t = h.text(bar);
  assert.match(t, /Бележки за качеството на записа \(2\)/);
  assert.match(t, /Няма УДК\. Впишете УДК \(бутонът „Избери…“ до полето\)/, 'всеки ред казва и какво да се направи');
  assert.match(t, /Без партида в КДБФ\. Изберете партидата/);
  assert.doesNotMatch(t, /Няма цена/, '12,50 е цена');
  // „Към полето“ слага курсора в УДК — без нов прозорец.
  h.button('Към полето', '#bookQuality').click();
  assert.equal(h.document.activeElement && h.document.activeElement.getAttribute('name'), 'udk');
  assert.ok(h.modalOpen(), 'картонът остава отворен');

  // Попълва се УДК и се записва → казва се какво е поправено и какво остава.
  const n0 = h.toasts.length;
  h.type('#bookF [name=udk]', '821.163.2-1');
  await h.clickButton('Запиши', '#modal footer');
  await h.waitFor(() => h.toastsSince(n0).some(x => /поправено: УДК/.test(x.msg)), 'съобщение за поправеното');
  const msg = h.toastsSince(n0).find(x => /поправено: УДК/.test(x.msg));
  assert.equal(msg.type, 'warn');
  assert.match(msg.msg, /Остава: без партида в КДБФ\./);

  await openBook(id);
  assert.doesNotMatch(h.text('#bookQuality'), /Няма УДК/, 'при следващото отваряне лентата е обновена');
  assert.match(h.text('#bookQuality'), /\(1\)/);
  h.window.closeModal(); await h.settle();

  // Нова книга — без лента (още няма какво да се провери).
  await h.window.bookForm(); await h.settle();
  assert.equal(h.$('#bookQuality'), null);
  h.window.closeModal(); await h.settle();
});

test('Н17 на екрана: под „Търси“ стои какво отива навън', async () => {
  await h.window.bookForm(); await h.settle();
  const p = h.$('#isbnPrivacy');
  assert.ok(p, 'изречението е в картона');
  assert.equal(p.previousElementSibling && p.previousElementSibling.id, 'isbnHint', 'точно под реда с „Търси“');
  assert.equal(h.text(p), 'Навън отива само ISBN: към Google Books и Open Library при „Търси“ и към SRU сървъра от '
    + '„Настройки“ (по подразбиране Library of Congress) при „SRU…“ — без данни за читатели и без името на библиотеката.');
  h.window.closeModal(); await h.settle();
});

test('Н18 на екрана: окото до всяко поле за парола — име, без изпращане, курсорът остава, скрива се при затваряне', async () => {
  const w = h.window;
  // Всички прозорци, които питат за парола (Настройки) — всяко поле има око.
  const forms = [['pdpSetupForm()', 2], ['pdpChangePasswordForm()', 3], ['backupNowForm()', 2],
    ["askBackupPassword('C:/копие.db.enc', true)", 1]];
  for (const [fn, n] of forms) {
    w.eval(fn); await h.settle();
    const pw = h.document.querySelectorAll('#modal input[type=password]');
    const eyes = h.document.querySelectorAll('#modal .pwEye');
    assert.equal(pw.length, n, fn); assert.equal(eyes.length, n, fn + ': по едно око на поле');
    eyes.forEach((b, i) => {
      assert.equal(b.tagName, 'BUTTON');
      assert.equal(b.getAttribute('type'), 'button', 'не изпраща формата');
      assert.equal(b.getAttribute('aria-label'), 'Покажи паролата');
      assert.equal(b.getAttribute('aria-controls'), pw[i].id, 'сочи полето си');
      assert.notEqual(b.getAttribute('tabindex'), '-1', 'стига се с Tab');
    });
    w.closeModal(); await h.settle();
  }
  // askText с type: 'password' — и „подобните“ прозорци получават окото.
  const asked = w.askText('Парола', { type: 'password' });
  await h.settle();
  assert.ok(h.$('#modal .pwEye'), 'askText({ type: "password" })');
  h.$('#modal [data-ask="cancel"]').click(); assert.equal(await asked, null); await h.settle();

  // Поведението на самото копче.
  w.pdpSetupForm(); await h.settle();
  const inp = h.$('#pdpSetupF input[name=password]');
  const eye = inp.parentElement.querySelector('.pwEye');
  inp.value = 'вярна-парола-2026';
  inp.focus(); inp.setSelectionRange(5, 5);
  const md = new w.MouseEvent('mousedown', { bubbles: true, cancelable: true });
  eye.dispatchEvent(md);
  assert.equal(md.defaultPrevented, true, 'натискането с мишката не взима фокуса от полето');
  eye.click();
  assert.equal(inp.type, 'text', 'паролата се вижда');
  assert.equal(eye.getAttribute('aria-label'), 'Скрий паролата', 'името казва следващото действие');
  assert.equal(h.document.activeElement, inp, 'курсорът е в полето');
  assert.deepEqual([inp.selectionStart, inp.selectionEnd], [5, 5], 'и на същото място');
  assert.equal(inp.value, 'вярна-парола-2026');
  // Изпращане на формата не пипа окото (и не се праща нищо — onsubmit="return false").
  h.$('#pdpSetupF').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(inp.type, 'text');
  // С клавиатура: фокус върху копчето и „натискане“ (Enter/интервал на <button> = click).
  eye.focus(); assert.equal(h.document.activeElement, eye);
  eye.click();
  assert.equal(inp.type, 'password'); assert.equal(eye.getAttribute('aria-label'), 'Покажи паролата');
  eye.click(); assert.equal(inp.type, 'text');
  // Затваряне на прозореца → обратно скрито, още докато прозорецът избледнява.
  w.closeModal();
  await h.sleep(5);
  assert.ok(h.$('#veil').classList.contains('closing'), 'прозорецът още избледнява');
  assert.equal(inp.type, 'password', 'паролата е скрита веднага при затварянето');
  assert.equal(eye.getAttribute('aria-label'), 'Покажи паролата');
  await h.settle();
  w.pdpSetupForm(); await h.settle();
  assert.ok([...h.document.querySelectorAll('#modal input[name^=password]')].every(x => x.type === 'password'), 'отваря се винаги с точки');
  w.closeModal(); await h.settle();

  // Шестте полета в „Настройки“ минават през fld() — и ключът за моста.
  const html = w.fld('Ключ за качване', 'online_upload_key', { type: 'password' });
  assert.match(html, /class="pwEye"/);
  assert.equal((SRC('src/views/settings.js').match(/type: 'password'/g) || []).length, 10,
    'всички полета за парола в „Настройки“ са през fld() (6 + отключване + 3 при копията)');
});

/* ===================================================================
   Н12 — липсите със сигнатура и отдел, в реда на рафта
   =================================================================== */
let SESSION = null;
test('Н12 на екрана: прозорецът след приключване и протоколът — сигнатура, отдел, редът на рафта; числата същите', async () => {
  const T = E.today();
  const inv0 = ok(await h.api.settings.get(), 'настройки').next_inv_number;
  const mk = async (i, o) => ok(await h.api.books.create(Object.assign({ inv_number: inv0 + i, title: 'Книга ' + i, author: 'Автор, ' + i,
    register_date: T, price: '2', status: 'наличен' }, o)), 'книга ' + i);
  const ids = {
    scan: await mk(0, { department: 'за деца', udk: '821', author_mark: 'А 1' }),
    a84: await mk(1, { department: 'за възрастни', udk: '821.163.2-31', author_mark: 'В 84' }),
    own: await mk(2, { department: 'за деца', call_number: '087.5 П 3', udk: '087.5', author_mark: 'Х 1' }),
    a9: await mk(3, { department: 'за възрастни', udk: '821.163.2-31', author_mark: 'В 9' }),
    none: await mk(4, { department: 'за възрастни' }),
    kid: await mk(5, { department: 'за деца', udk: '087.5', author_mark: 'Б 2' })
  };
  // Всичко останало във фонда от предишните тестове се сканира — липсват само петте.
  const sid = ok(await h.api.inventorySessions.start({ date: T, committee1: 'Иванова, Мария', committee2: 'Петров, Петър', committee3: null }), 'проверка');
  SESSION = sid;
  const others = h.db.prepare(`SELECT inv_number FROM books WHERE status != 'отчислен' AND id NOT IN (?, ?, ?, ?, ?)`)
    .all(ids.a84, ids.own, ids.a9, ids.none, ids.kid);
  for (const r of others) ok(await h.api.inventorySessions.scan({ sessionId: sid, code: String(r.inv_number) }), 'сканиране');

  await h.window.resumeInvent(sid); await h.settle();
  await h.window.closeInvent(); await h.settle();
  h.$('[name=ivMode][value=full]').checked = true;
  await h.clickButton('Приключи и състави протокол', '#modal footer');
  await h.waitFor(() => h.$('#ivMissT'), 'списъкът на липсите в прозореца');
  const rows = [...h.document.querySelectorAll('#ivMissT tbody tr')].map(tr => [...tr.cells].map(c => h.text(c)));
  assert.deepEqual(h.text('#ivMissT thead'), 'Отдел Сигнатура Инв. № Автор и заглавие');
  assert.deepEqual(rows.map(r => [r[0], r[1], r[2]]), [
    ['за възрастни', '821.163.2-31 В 9', String(inv0 + 3)],    // „В 9“ преди „В 84“ — числата като числа
    ['за възрастни', '821.163.2-31 В 84', String(inv0 + 1)],
    ['за възрастни', '—', String(inv0 + 4)],                    // без сигнатура — най-отзад в отдела
    ['за деца', '087.5 Б 2', String(inv0 + 5)],
    ['за деца', '087.5 П 3', String(inv0 + 2)]                  // попълнената сигнатура печели (effectiveCallNumber)
  ]);
  assert.match(h.modal(), /Липсващите — в реда на рафта/);
  h.window.closeModal(); await h.settle();

  // Протоколът: същите редове, същият ред; бройката и стойността — непроменени.
  await h.window.printInventProtocol(sid); await h.settle();
  const sheet = h.$('#ppSheet');
  const th = [...sheet.querySelectorAll('table thead th')].map(x => h.text(x));
  assert.deepEqual(th, ['№', 'Инв. №', 'Сигнатура', 'Отдел', 'Автор и заглавие', 'Стойност, € / лв.']);
  const prow = [...sheet.querySelectorAll('table tbody tr')].map(tr => [...tr.cells].map(c => h.text(c)));
  assert.deepEqual(prow.slice(0, 5).map(r => [r[0], r[1], r[2], r[3]]), [
    ['1', String(inv0 + 3), '821.163.2-31 В 9', 'за възрастни'], ['2', String(inv0 + 1), '821.163.2-31 В 84', 'за възрастни'],
    ['3', String(inv0 + 4), '—', 'за възрастни'], ['4', String(inv0 + 5), '087.5 Б 2', 'за деца'], ['5', String(inv0 + 2), '087.5 П 3', 'за деца']]);
  assert.equal(prow[5][0], 'ОБЩО 5 документа', 'редът ОБЩО обхваща всички колони');
  const total = [...sheet.querySelectorAll('table tbody tr')].find(tr => /ОБЩО/.test(tr.textContent));
  assert.equal(total.cells[0].getAttribute('colspan'), '5', 'ОБЩО е под всички колони без стойността (дотук 3)');
  assert.equal(prow[5][1], E.mny(10), '5 × 2 € — стойността не се променя');
  assert.match(h.printed(), /Липсващи: 5/);
  h.window.ppClose(); await h.settle();
  // Снимката в базата — непокътната (същите пет реда, бройка и цена).
  assert.deepEqual(h.db.prepare('SELECT COUNT(*) n, SUM(price * quantity) v FROM inventory_session_missing WHERE session_id = ?').get(sid), { n: 5, v: 10 });
});

/* ===================================================================
   Истински Chromium: протоколът на A4 (PDF) и окото в четирите стила
   =================================================================== */
function findChromium() {
  let pw = null;
  for (const p of [process.env.PECHAT_PLAYWRIGHT, 'playwright'].filter(Boolean)) {
    try { pw = require(p); break; } catch (e) { /* следващият възможен път */ }
  }
  const exe = [process.env.PECHAT_CHROMIUM, '/opt/pw-browsers/chromium'].filter(Boolean).find(p => fs.existsSync(p));
  return pw && exe ? { pw, exe } : null;
}
const CH = findChromium();
let hasPdftotext = false;
try { execFileSync('pdftotext', ['-v'], { stdio: 'ignore' }); hasPdftotext = true; } catch (e) { hasPdftotext = false; }
const SKIP = !CH ? 'няма playwright/Chromium на машината (PECHAT_CHROMIUM / PECHAT_PLAYWRIGHT)' : (!hasPdftotext ? 'няма pdftotext (poppler)' : false);
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'fond-v2496-'));
test.after(() => { try { fs.rmSync(OUT, { recursive: true, force: true }); } catch (e) { /* временната папка */ } });

async function chromiumApp() {
  const browser = await CH.pw.chromium.launch({ executablePath: CH.exe, args: ['--no-sandbox', '--allow-file-access-from-files', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 1366, height: 800 } });
  await page.exposeBinding('__ipc', async (_src, channel, args) => {
    let res;
    try { res = await h.app.invoke(channel, ...(args || [])); } catch (e) { res = { ok: false, error: String(e && e.message || e) }; }
    return res === undefined ? null : JSON.parse(JSON.stringify(res, (k, v) => (v && v.type === 'Buffer' ? null : v)));
  });
  let target = 'doc';
  const pdfs = [];
  await page.exposeBinding('__savePdf', async () => {
    const file = path.join(OUT, target + '.pdf');
    await page.pdf({ path: file, printBackground: true, preferCSSPageSize: true });
    pdfs.push(file);
    return { ok: true, data: { path: file } };
  });
  await page.addInitScript((tbl) => {
    const api = {};
    for (const [ns, methods] of Object.entries(tbl)) {
      const o = {};
      for (const [name, spec] of Object.entries(methods)) {
        if (spec.channel) o[name] = (...args) => window.__ipc(spec.channel, args);
        else if (spec.kind === 'listener') o[name] = () => {};
        else o[name] = (f) => (f && f.path) || '';
      }
      api[ns] = o;
    }
    api.print.savePdf = (o) => window.__savePdf(o);
    window.api = api;
  }, E.preloadTable());
  page.on('dialog', d => d.accept().catch(() => {}));
  await page.goto('file://' + path.join(APP_DIR, 'src', 'index.html'));
  await page.waitForFunction(() => typeof printInventProtocol === 'function' && typeof SETTINGS_CACHE !== 'undefined' && SETTINGS_CACHE);
  return { browser, page, pdfs, setTarget: (t) => { target = t; } };
}
function pdfWords(file) {
  const xml = execFileSync('pdftotext', ['-bbox', file, '-'], { encoding: 'utf8' });
  return xml.split('<page ').slice(1).map(pg => {
    const W = Number((/width="([\d.]+)"/.exec(pg) || [])[1]);
    const words = [...pg.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g)]
      .map(m => ({ x0: +m[1], y0: +m[2], x1: +m[3], y1: +m[4], t: m[5] }));
    return { W, words };
  });
}
const SIG = /^(Комисия: 1\.|[23]\. |УТВЪРДИЛ)/;

test('Chromium Н12: протоколът с дълги сигнатури — на ширината на A4, подписите не са сами, числата са същите', { skip: SKIP, timeout: 300000 }, async () => {
  const { browser, page, pdfs, setTarget } = await chromiumApp();
  try {
    const db = h.db;
    db.prepare(`UPDATE settings SET org = 'Народно читалище „Проба – 1922“', lib_name = 'Библиотека', director_role = 'Председател' WHERE id = 1`).run();
    const CN = ['821.163.2-31(497.2)(092) Х 12', '94(497.2)"1878/1944" Б 1', '087.5 П 3', '', '821.111(73)-31 К 41'];
    const DEP = ['краеведски', 'за възрастни', 'за деца', 'справочен', ''];
    const Y = String(new Date().getFullYear());
    const ins = db.prepare(`INSERT INTO books (inv_number, title, author, udk, call_number, author_mark, department, price, register_date, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'липсващ')`);
    const base = 900000;
    const ids = [];
    for (let i = 0; i < 60; i++) {
      ids.push(ins.run(base + i, 'Разкази за животните и хората от Пирин планина, т. ' + (i % 4 + 1), 'Радичков, Йордан',
        '821.163.2-32', CN[i % CN.length] || null, i % CN.length === 3 ? 'Р 15' : null, DEP[i % DEP.length] || null,
        (i % 7) + 0.45, Y + '-01-02').lastInsertRowid);
    }
    const bad = [];
    for (const n of [24, 38, 52, 60]) {
      const sid = db.prepare(`INSERT INTO inventory_sessions (date, scope, committee1, committee2, committee3, pool_size, closed, mode,
        no, year, order_no, pool_final, on_loan, at_binder, scanned_final, free_access_pct)
        VALUES (?, 'целият фонд', 'Иванова, Мария', 'Петров, Петър', 'Георгиева, Елена', 4000, 1, 'full', ?, ?, 'РД-7', 4000, 0, 0, ?, 100)`)
        .run(Y + '-02-01', 900 + n, Y, 4000 - n).lastInsertRowid;
      const insM = db.prepare('INSERT INTO inventory_session_missing (session_id, book_id, inv_number, title, author, price, quantity) VALUES (?, ?, ?, ?, ?, ?, 1)');
      for (let i = 0; i < n; i++) insM.run(sid, ids[i], base + i, 'Разкази за животните и хората от Пирин планина, т. ' + (i % 4 + 1), 'Радичков, Йордан', (i % 7) + 0.45);
      const value = db.prepare('SELECT SUM(price) v FROM inventory_session_missing WHERE session_id = ?').get(sid).v;
      setTarget('protokol-' + n);
      const before = pdfs.length;
      await page.evaluate((id) => printInventProtocol(id), Number(sid));
      await page.waitForFunction(() => document.getElementById('printPreview').classList.contains('on'), null, { timeout: 60000 });
      const docName = await page.evaluate(() => String(PRINT_DOC_NAME || '').slice(0, 110));
      await page.evaluate(() => ppSavePdf());
      await page.waitForFunction(() => !document.getElementById('printPreview').classList.contains('on'), null, { timeout: 120000 });
      assert.equal(pdfs.length, before + 1, 'PDF не е записан');
      const pages = pdfWords(pdfs[pdfs.length - 1]);
      // Ширината: A4 портрет, и нито една дума не излиза в полето (12 мм ≈ 34 pt) или извън листа.
      for (const [i, p] of pages.entries()) {
        assert.ok(Math.abs(p.W - 595.28) < 1, n + ' липси: листът е A4 портрет (' + p.W + ' pt)');
        const right = Math.max(...p.words.map(w => w.x1));
        if (right > p.W - 30) bad.push(`${n} липси, лист ${i + 1}: текст до ${right.toFixed(1)} pt при ширина ${p.W} — излиза в полето`);
      }
      // Подписите: никой лист не започва с подпис; листът с подписите носи и реда ОБЩО.
      const lines = execFileSync('pdftotext', ['-layout', pdfs[pdfs.length - 1], '-'], { encoding: 'utf8' }).split('\f')
        .filter(p => p.trim()).map(p => p.split('\n').map(l => l.trim()).filter(l => l && !/^стр\. \d+ от \d+$/.test(l) && l !== docName));
      lines.forEach((ls, i) => { if (i > 0 && SIG.test(ls[0])) bad.push(`${n} липси: лист ${i + 1} започва с подпис „${ls[0]}“`); });
      const sigPage = lines.findIndex(ls => ls.some(l => /^Комисия: 1\./.test(l)));
      if (sigPage < 0 || !lines[sigPage].some(l => /^ОБЩО /.test(l))) bad.push(`${n} липси: подписите (лист ${sigPage + 1}) са без реда ОБЩО`);
      if (!lines[sigPage] || !lines[sigPage].some(l => /УТВЪРДИЛ/.test(l))) bad.push(`${n} липси: „УТВЪРДИЛ“ не е на листа на комисията`);
      // Числата: колоните са там, а бройката и стойността са тези от снимката.
      const all = lines.flat().join('\n');
      assert.match(all, /Сигнатура/); assert.match(all, /Отдел/);
      assert.match(all, new RegExp('Липсващи: ' + n + '\\b'));
      assert.match(all, new RegExp('ОБЩО ' + n + ' документа\\s+' + value.toFixed(2).replace('.', '\\.') + ' €'));
      assert.match(all, /821\.163\.2-31\(497\.2\)\(092\)/, 'дългата сигнатура е отпечатана');
    }
    assert.deepEqual(bad, []);
  } finally { await browser.close(); }
});

test('Chromium Н18: окото се вижда в четирите стила — контраст ≥ 3:1 спрямо полето (WCAG 1.4.11)', { skip: CH ? false : 'няма Chromium', timeout: 180000 }, async () => {
  const { browser, page } = await chromiumApp();
  try {
    const measure = () => page.evaluate(() => {
      const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
      const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
      const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a > 0.99) return c; } return { r: 255, g: 255, b: 255 }; };
      const out = [];
      document.querySelectorAll('#modal .pwEye').forEach(b => {
        const inp = document.getElementById(b.getAttribute('aria-controls'));
        const ib = inp.getBoundingClientRect(), bb = b.getBoundingClientRect();
        const fg = parse(getComputedStyle(b.querySelector('svg')).stroke), bg = bgOf(inp);
        const [l1, l2] = [lum(fg), lum(bg)].sort((x, y) => y - x);
        out.push({ ratio: (l1 + 0.05) / (l2 + 0.05), inside: bb.left >= ib.left && bb.right <= ib.right + 0.5 && bb.top >= ib.top - 0.5 && bb.bottom <= ib.bottom + 0.5,
          w: bb.width, theme: document.documentElement.dataset.theme });
      });
      return out;
    });
    const fails = [];
    const styles = [['Класическа', '1', null], ['Модерна светла', '8', null], ['Тъмна', '9', null],
      ['Системна (светъл Windows)', 'system', 'light'], ['Системна (тъмен Windows)', 'system', 'dark']];
    for (const [name, theme, scheme] of styles) {
      if (scheme) await page.emulateMedia({ colorScheme: scheme });
      await page.evaluate((t) => setTheme(t), theme);
      await page.evaluate(() => pdpSetupForm());
      await page.waitForFunction(() => document.querySelectorAll('#modal .pwEye').length === 2);
      await page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running'), null, { timeout: 5000 }).catch(() => {});
      for (const r of await measure()) {
        if (!(r.ratio >= 3)) fails.push(`${name}: контраст ${r.ratio.toFixed(2)}:1`);
        if (!r.inside || r.w < 24) fails.push(`${name}: окото не е в полето или е твърде малко (${r.w}px)`);
      }
      // Показано състояние — също.
      await page.evaluate(() => document.querySelector('#modal .pwEye').click());
      for (const r of (await measure()).slice(0, 1)) if (!(r.ratio >= 3)) fails.push(`${name}, показана парола: контраст ${r.ratio.toFixed(2)}:1`);
      await page.evaluate(() => closeModal());
      await page.waitForFunction(() => !document.getElementById('veil').classList.contains('on'));
    }
    assert.deepEqual(fails, []);
  } finally { await browser.close(); }
});
