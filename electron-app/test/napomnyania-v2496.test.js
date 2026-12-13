'use strict';
/* v2.4.96 — Н7 „Регистър на напомнянията — и съобщение в приложението“
   (идеята — Koha 26.11 „Notices management“, bug 33260).
   ====================================================================
   Целият път през ИСТИНСКИЯ main.js (test/helpers/e2e-app.js: истинските
   обработчици, истинската схема и миграции) и ИСТИНСКИЯ екран в jsdom:
     • печатът на напомнителните писма вписва в notice_log ТЕКСТА, както е на
       листа, и служителя;
     • „Регистър на напомнянията“ ги показва, „Преглед“ дава записания текст,
       „Отпечатай отново“ печата ЗАПИСАНИЯ текст (не сглобен наново) като копие и
       не вписва ново напомняне;
     • заварен ред без текст — казва го и предлага ново писмо като отделно
       действие;
     • „Изпрати и в приложението“ — само при активиран онлайн достъп и само за
       читател със съгласие + ПИН; ред „приложение“ + съобщение в
       reader_messages; отказ с причина иначе; съкращаване над 2 000 знака;
     • „Забрави“ (ОРЗД), анонимизирането и „Пълен износ“ при заключена защита
       покриват текста.
   Датите са относителни към днес (просрочие от 20 дни) и нищо не зависи от
   деня от седмицата: тестовете не твърдят суми, а текст и редове в базата.

   АКТИВИРАНЕТО НА ОНЛАЙН ДОСТЪПА ПРЕЗ ИСТИНСКИЯ main.js. Кодът за активация е
   подписан с ключа на разработчика, а main.js не подава тестов ключ (както
   test/handlers-online-access.test.js прави с activationPublicKey). Затова тук,
   ПРЕДИ зареждането на main.js, verifyActivation в online-access.js се обвива
   така, че да проверява с ключа на теста — handlers/online-access.js го взима
   от същия модул при require(). Всичко останало (вратата, съгласието, ПИН-ът,
   таваните) е истинското. Мрежата е изключена: fetch хвърля. */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');

globalThis.fetch = async () => { throw new Error('мрежата е изключена в тестовете'); };
const oa = require('../online-access');
const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
const realVerify = oa.verifyActivation;
oa.verifyActivation = (token, lib, opts) => realVerify(token, lib, Object.assign({ publicKey }, opts || {}));
function makeToken(payload) {
  const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return p + '.' + crypto.sign(null, Buffer.from(p), privateKey).toString('base64url');
}
const TOKEN = makeToken({ lib: 'proba', name: 'Библиотека Проба', exp: '2099-12-31', iat: 1 });

const E = require('./helpers/e2e-app');
const T = E.today();
const DUE = E.addDays(T, -20);
const OUT = E.addDays(T, -50);
const EMPLOYEE = 'Мария Библиотекарка';
const PIN_HASH = 'scrypt$16384$8$1$AAAA$BBBB';

let h;
const ids = {};
test.before(async () => {
  h = await E.bootApp();
  const db = h.db;
  db.prepare("UPDATE settings SET lib_name = 'Библиотека Проба', org = 'НЧ „Проба – 1900“', place = 'с. Проба', librarian = 'Мария Библиотекарка' WHERE id = 1").run();
  const insB = db.prepare("INSERT INTO books (inv_number, title, author, status) VALUES (?, ?, ?, 'наличен')");
  const insR = db.prepare(`INSERT INTO readers (name, card_no, category, status, gdpr_consent, registered_at)
    VALUES (?, ?, 'възрастен', 'активен', 1, ?)`);
  const insL = db.prepare('INSERT INTO loans (reader_id, book_id, date_out, date_due) VALUES (?, ?, ?, ?)');
  ids.a = Number(insR.run('Иван Напомнянов', 'Н7-001', OUT).lastInsertRowid);
  ids.b = Number(insR.run('Петя Безприложна', 'Н7-002', OUT).lastInsertRowid);
  ids.bookA = Number(insB.run(7001, 'Тютюн', 'Димитър Димов').lastInsertRowid);
  ids.bookB = Number(insB.run(7002, 'Под игото', 'Иван Вазов').lastInsertRowid);
  // Бройката в инвентара — иначе тригерът не дава заемане („няма свободен екземпляр“).
  const insI = db.prepare('INSERT INTO inventory (book_id, quantity) VALUES (?, 1)');
  insI.run(ids.bookA); insI.run(ids.bookB);
  insL.run(ids.a, ids.bookA, OUT, DUE);
  insL.run(ids.b, ids.bookB, OUT, DUE);
  const u = await h.app.invoke('app:setUser', EMPLOYEE);
  assert.ok(u.ok, JSON.stringify(u));
});
test.after(() => { if (h) h.stop(); });

const noticeRows = (where, ...p) => h.db.prepare('SELECT * FROM notice_log ' + (where || '') + ' ORDER BY id').all(...p);
const squeeze = (s) => String(s || '').replace(/\s+/g, '');
async function closeAll() {
  try { h.window.ppClose(); } catch (e) { /* няма отворен преглед */ }
  try { h.window.closeModal2(); } catch (e) { /* няма */ }
  try { h.window.closeModal(); } catch (e) { /* няма */ }
  await h.sleep(250);
}

test('печатът на напомнителните писма вписва ТЕКСТА, както е на листа, и служителя', async () => {
  h.db.prepare('DELETE FROM notice_log').run();
  await h.window.printOverdueNotices();
  await h.settle();
  const sheet = h.printed();
  assert.match(sheet, /НАПОМНИТЕЛНО ПИСМО/);
  assert.equal(noticeRows().length, 0, 'преди потвърдения печат — нищо в регистъра');
  h.window.ppPrint();
  await h.waitFor(() => noticeRows().length === 2, 'две вписвания след печата');
  await h.settle();
  const rows = noticeRows();
  for (const r of rows) {
    assert.equal(r.channel, 'печат');
    assert.equal(r.employee, EMPLOYEE, 'служителят идва от текущия потребител в main.js');
    assert.ok(r.body && r.body.length > 100, 'текстът на писмото е записан');
    assert.match(r.body, /НАПОМНИТЕЛНО ПИСМО/);
    assert.match(r.body, new RegExp('Дата: ' + E.bgDate(T).replace(/\./g, '\\.') + ' г\\.'));
    assert.match(r.body, /Съгласно чл\. 43, ал\. 1 от Наредба № 3/);
    /* „Точно както е отпечатан“: всеки ред на записания текст (без редовете на
       таблицата, където клетките са разделени с „ | “) стои на листа. */
    for (const line of r.body.split('\n').filter(l => l.trim() && !l.includes(' | '))) {
      assert.ok(squeeze(sheet).includes(squeeze(line)), 'редът „' + line + '“ не е от отпечатания лист');
    }
  }
  const byReader = Object.fromEntries(rows.map(r => [r.reader_id, r.body]));
  assert.match(byReader[ids.a], /Иван Напомнянов|Уважаеми\/а читателю/);
  assert.match(byReader[ids.a], /7001 \| Тютюн/, 'таблицата с документите — с инв. № и заглавие');
  assert.doesNotMatch(byReader[ids.a], /Под игото/, 'писмото до А не носи документите на Б');
  assert.match(byReader[ids.b], /7002 \| Под игото/);
});

test('„Регистър на напомнянията“: колоните, „Преглед“ дава записания текст', async () => {
  await closeAll();
  await h.go('over');
  await h.clickButton('Регистър на напомнянията', '#view');
  await h.settle();
  const txt = h.modal();
  assert.match(txt, /Регистър на напомнянията/);
  for (const head of ['Дата и час', 'Читател', 'Степен', 'Канал', 'Документи', 'Служител']) {
    assert.match(txt, new RegExp(head), 'колона ' + head);
  }
  assert.match(txt, /Иван Напомнянов/);
  assert.match(txt, /Петя Безприложна/);
  assert.match(txt, new RegExp(EMPLOYEE));
  assert.match(txt, /печат/);
  assert.match(txt, new RegExp(E.bgDate(T).replace(/\./g, '\\.')), 'днешната дата, в местно време');
  assert.match(txt, /2 напомняния от .* насам/, 'броячът казва периода (последните 30 дни)');
  assert.equal(h.$('#nlDays').value, '30', 'по подразбиране — последните 30 дни');
  // Филтър по читател.
  h.type('#nlReader', 'напомнянов');
  await h.sleep(400); await h.settle();
  assert.match(h.modal(), /Иван Напомнянов/);
  assert.doesNotMatch(h.modal(), /Петя Безприложна/);
  // Филтър по канал без съвпадение.
  h.type('#nlReader', '');
  h.$('#nlChannel').value = 'SMS'; h.fire(h.$('#nlChannel'), 'change');
  await h.sleep(400); await h.settle();
  assert.match(h.modal(), /Няма вписани напомняния/);
  h.$('#nlChannel').value = ''; h.fire(h.$('#nlChannel'), 'change');
  await h.sleep(400); await h.settle();
  const row = noticeRows('WHERE reader_id = ?', ids.a)[0];
  await h.window.noticeLogView(row.id); await h.settle();
  assert.equal(h.$('#nlText').value, row.body, '„Преглед“ показва точно записания текст');
  assert.ok(h.$('#nlText').readOnly, 'само за четене');
  await closeAll();
});

test('„Отпечатай отново“ печата ЗАПИСАНИЯ текст като копие и НЕ вписва ново напомняне', async () => {
  await closeAll();
  const row = noticeRows('WHERE reader_id = ?', ids.a)[0];
  /* Писмото не бива да се сглобява наново: сменяме заглавието на документа —
     ново писмо би казало „Тютюн (ново издание)“, копието — „Тютюн“. */
  h.db.prepare("UPDATE books SET title = 'Тютюн (ново издание)' WHERE id = ?").run(ids.bookA);
  const before = noticeRows().length;
  const auditBefore = h.db.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'Копие на напомняне'").get().n;
  await h.window.printNoticeCopy(row.id); await h.settle();
  const sheet = h.printed();
  assert.match(sheet, /КОПИЕ на напомняне от/);
  assert.match(sheet, /копието не е ново напомняне/);
  assert.match(sheet, /7001 \| Тютюн/);
  assert.doesNotMatch(sheet, /ново издание/, 'печата се записаният текст, не днешните данни');
  assert.ok(squeeze(sheet).includes(squeeze(row.body)), 'целият записан текст е на листа');
  h.window.ppPrint();
  await h.waitFor(() => h.db.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'Копие на напомняне'").get().n === auditBefore + 1,
    'ред „Копие на напомняне“ в одитната следа');
  await h.settle();
  assert.equal(noticeRows().length, before, 'копието НЕ е ново напомняне в регистъра (таблото и стълбицата не се мърдат)');
  const a = h.db.prepare("SELECT user, detail FROM audit_log WHERE action = 'Копие на напомняне' ORDER BY id DESC").get();
  assert.equal(a.user, EMPLOYEE);
  assert.match(a.detail, new RegExp('напомняне № ' + row.id));
  assert.doesNotMatch(a.detail, /Напомнянов/, 'следата не носи името на читателя');
  h.db.prepare("UPDATE books SET title = 'Тютюн' WHERE id = ?").run(ids.bookA);
  await closeAll();
});

test('заварен ред без текст: „не е пазен“ и ново писмо с днешните данни като отделно действие', async () => {
  await closeAll();
  const old = Number(h.db.prepare(`INSERT INTO notice_log (ts, reader_id, level, channel, loans_count)
    VALUES (datetime('now', '-3 days'), ?, 1, 'печат', 1)`).run(ids.a).lastInsertRowid);
  await h.window.openNoticeLog(); await h.settle();
  assert.match(h.modal(), /текстът не е пазен/);
  const tr = [...h.document.querySelectorAll('#nlBody tr')].find(t => t.innerHTML.includes('noticeLogView(' + old + ')'));
  assert.ok(tr, 'завареният ред е в списъка');
  assert.ok(!tr.textContent.includes('Отпечатай отново'), 'без текст няма какво да се отпечата отново');
  assert.match(tr.textContent, /не е записан/, 'служителят на заварения ред не е известен');
  await h.window.noticeLogView(old); await h.settle();
  const m2 = h.modal2();
  assert.match(m2, /не е пазен/);
  assert.match(m2, /преди v2\.4\.96/);
  const before = noticeRows().length;
  await h.clickButton('Сглоби ново писмо с днешните данни', '#modal2');
  await h.settle();
  const sheet = h.printed();
  assert.match(sheet, /НАПОМНИТЕЛНО ПИСМО/);
  assert.match(sheet, /Тютюн/);
  assert.doesNotMatch(sheet, /Под игото/, 'новото писмо е само до този читател');
  h.window.ppPrint();
  await h.waitFor(() => noticeRows().length === before + 1, 'новото писмо се вписва като НОВО напомняне');
  await h.settle();
  const fresh = noticeRows('WHERE id > ?', old);
  const last = fresh[fresh.length - 1];
  assert.equal(last.reader_id, ids.a);
  assert.equal(last.channel, 'печат');
  assert.equal(last.employee, EMPLOYEE);
  assert.match(last.body, /НАПОМНИТЕЛНО ПИСМО/);
  await closeAll();
});

test('без активиран онлайн достъп: няма „Изпрати и в приложението“, каналът отказва', async () => {
  await closeAll();
  h.db.prepare('UPDATE readers SET online_consent = 1, online_consent_date = ?, online_pin_hash = ? WHERE id = ?').run(OUT, PIN_HASH, ids.a);
  await h.window.openReminders(); await h.settle();
  assert.match(h.modal(), /Иван Напомнянов/);
  assert.doesNotMatch(h.modal(), /Изпрати и в приложението/, 'без код за активация бутонът го няма');
  const res = await h.app.invoke('notices:sendApp', { reader_id: ids.a, level: 1, loans_count: 1, body: 'Проба' });
  assert.equal(res.ok, false);
  assert.match(res.error, /не е активиран/);
  assert.equal(noticeRows("WHERE channel = 'приложение'").length, 0);
  assert.equal(h.db.prepare('SELECT COUNT(*) AS n FROM reader_messages').get().n, 0);
  await closeAll();
});

test('„Изпрати и в приложението“: съобщение в reader_messages и ред „приложение“ в регистъра', async () => {
  await closeAll();
  const act = await h.app.invoke('online:activate', { token: TOKEN });
  assert.ok(act.ok, JSON.stringify(act));
  await h.window.openReminders(); await h.settle();
  const cards = [...h.document.querySelectorAll('#modal .remCard')];
  const cardA = cards.find(c => c.textContent.includes('Иван Напомнянов'));
  const cardB = cards.find(c => c.textContent.includes('Петя Безприложна'));
  assert.ok(cardA && cardB);
  assert.match(cardA.textContent, /Изпрати и в приложението/, 'читател със съгласие и ПИН');
  assert.doesNotMatch(cardB.textContent, /Изпрати и в приложението/, 'читател без онлайн достъп — без бутон');
  const ta = cardA.querySelector('textarea.remText');
  ta.value = ta.value + '\nПоправка от библиотекарката.';
  const sent = ta.value.trim();
  const btn = [...cardA.querySelectorAll('button')].find(b => /Изпрати и в приложението/.test(b.textContent));
  /* Изпращането към моста се насрочва веднага (сглобяването: main.js подава
     scheduleOnlineSync на handlers/notices.js), иначе съобщението би чакало
     редовното изпращане на половин час. Добавено при мутационната проверка на
     v2.4.96 (scratchpad/mut96.py, Сгл-5): без тази връзка нищо не падаше. */
  const st0 = await h.app.invoke('online:status');
  assert.equal(st0.ok && st0.data.pending, false, 'постановката: преди изпращането нищо не чака');
  await h.click(btn);
  const st1 = await h.app.invoke('online:status');
  assert.equal(st1.ok && st1.data.pending, true, 'изпращането към моста е насрочено веднага');
  const m = h.db.prepare('SELECT * FROM reader_messages WHERE reader_id = ?').get(ids.a);
  assert.ok(m, 'съобщението е записано');
  assert.equal(m.title, 'Напомняне за просрочени документи');
  assert.equal(m.body, sent, 'същият текст, с поправката');
  const n = noticeRows("WHERE channel = 'приложение'");
  assert.equal(n.length, 1);
  assert.equal(n[0].reader_id, ids.a);
  assert.equal(n[0].body, sent);
  assert.equal(n[0].employee, EMPLOYEE);
  assert.match(h.lastToast().msg, /Изпратено в приложението/);
  const a = h.db.prepare("SELECT detail FROM audit_log WHERE action = 'Съобщение до читател' ORDER BY id DESC").get();
  assert.match(a.detail, /Иван Напомнянов \(карта Н7-001\): съобщение № \d+ „Напомняне за просрочени документи“/);
  // Регистърът показва реда с канал „приложение“.
  await h.window.openNoticeLog(); await h.settle();
  assert.match(h.modal(), /приложение/);
  await closeAll();
});

test('читател без онлайн достъп: каналът отказва с причина и не пише нищо', async () => {
  const before = noticeRows().length;
  const res = await h.app.invoke('notices:sendApp', { reader_id: ids.b, level: 2, loans_count: 1, body: 'Напомняне' });
  assert.equal(res.ok, false);
  assert.match(res.error, /няма онлайн достъп \(съгласие и ПИН\)/);
  assert.equal(noticeRows().length, before, 'нито ред в регистъра');
  assert.equal(h.db.prepare('SELECT COUNT(*) AS n FROM reader_messages WHERE reader_id = ?').get(ids.b).n, 0);
  // „приложение“ не минава и през общия notices:log — без съобщение би било невярно.
  const viaLog = await h.app.invoke('notices:log', { reader_id: ids.a, level: 1, channel: 'приложение', loans_count: 1, body: 'х' });
  assert.equal(viaLog.ok, false);
  assert.match(viaLog.error, /Изпрати и в приложението/);
});

test('писмо над 2 000 знака: списъкът се съкращава, сумата и подписът остават, и това се казва', async () => {
  const head = 'Уважаем(а) Иван Напомнянов,\n\nСпоред регистъра при Вас има 60 просрочени документа:\n\n';
  const list = Array.from({ length: 60 }, (_, i) => '• Автор ' + i + '. Дълго заглавие на документ номер ' + i + ' (инв. № ' + (9000 + i) + '), срок 01.01.2026').join('\n');
  const tail = '\n\nНачислено обезщетение към днешна дата: 3.00 €.\n\nС уважение,\nМария Библиотекарка\nБиблиотека Проба';
  const body = head + list + tail;
  assert.ok(body.length > 2000);
  const res = await h.app.invoke('notices:sendApp', { reader_id: ids.a, level: 3, loans_count: 60, body });
  assert.ok(res.ok, JSON.stringify(res));
  assert.equal(res.data.shortened, true);
  assert.equal(res.data.original_length, body.length);
  assert.ok(res.data.dropped > 0);
  const m = h.db.prepare('SELECT body FROM reader_messages WHERE id = ?').get(res.data.message_id);
  assert.ok(m.body.length <= 2000, 'в тавана на моста');
  assert.match(m.body, new RegExp('• … и още ' + res.data.dropped + ' документа'));
  assert.match(m.body, /Начислено обезщетение към днешна дата: 3\.00 €/, 'сумата остава');
  assert.match(m.body, /С уважение,\nМария Библиотекарка/, 'подписът остава');
  const n = h.db.prepare('SELECT body, level FROM notice_log WHERE id = ?').get(res.data.notice_id);
  assert.equal(n.body, m.body, 'в регистъра — точно изпратеното');
  assert.equal(n.level, 3);
});

test('„Забрави“ (ОРЗД) трие напомнянията на читателя и името му от текста на чужди напомняния', async () => {
  const db = h.db;
  const c = Number(db.prepare(`INSERT INTO readers (name, card_no, category, status, gdpr_consent, registered_at)
    VALUES ('Здравка Заличена', 'Н7-003', 'възрастен', 'активен', 1, ?)`).run(OUT).lastInsertRowid);
  const own = await h.app.invoke('notices:log', { reader_id: c, level: 1, channel: 'имейл', loans_count: 1,
    body: 'Уважаем(а) Здравка Заличена,\nпри Вас има 1 просрочен документ.' });
  assert.ok(own.ok);
  // Писмо до дете, адресирано до родител, който сам е читател (C).
  const child = Number(db.prepare(`INSERT INTO notice_log (reader_id, level, channel, loans_count, body, employee)
    VALUES (?, 1, 'печат', 1, 'Уважаем(а) Здравка Заличена (родител на Ани Детска),\nТютюн', ?)`).run(ids.b, EMPLOYEE).lastInsertRowid);
  const res = await h.app.invoke('gdpr:forgetReader', { id: c });
  assert.ok(res.ok, JSON.stringify(res));
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM notice_log WHERE reader_id = ?').get(c).n, 0, 'собствените напомняния отпадат');
  const left = db.prepare('SELECT body FROM notice_log WHERE id = ?').get(child).body;
  assert.doesNotMatch(left, /Здравка Заличена/, 'името не остава в чуждо напомняне');
  assert.match(left, /\[анонимизиран читател\] \(родител на Ани Детска\)/, 'останалото от текста е непокътнато');
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM notice_log WHERE body LIKE '%Здравка Заличена%'").get().n, 0);
});

test('анонимизирането трие старите напомняния (с текста) и тези на вече изтрит читател', async () => {
  const db = h.db;
  db.prepare('UPDATE settings SET anonymize_years = 1 WHERE id = 1').run();
  const oldYear = String(Number(T.slice(0, 4)) - 3);
  const old = Number(db.prepare(`INSERT INTO notice_log (ts, reader_id, level, channel, loans_count, body)
    VALUES (?, ?, 1, 'печат', 1, 'Уважаем(а) Иван Напомнянов — старо писмо')`).run(oldYear + '-03-01 10:00:00', ids.a).lastInsertRowid);
  // Сирак: читателят е изтрит с „Изтрий“, а редът (с текста) е останал.
  const orphan = Number(db.prepare(`INSERT INTO notice_log (reader_id, level, channel, loans_count, body)
    VALUES (987654, 1, 'имейл', 1, 'Уважаем(а) Изтрит Читател')`).run().lastInsertRowid);
  const cand = await h.app.invoke('gdpr:candidates');
  assert.ok(cand.ok && cand.data.otherCount >= 2, 'броячът ги вижда: ' + JSON.stringify(cand));
  const res = await h.app.invoke('gdpr:anonymize');
  assert.ok(res.ok, JSON.stringify(res));
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM notice_log WHERE id IN (?, ?)').get(old, orphan).n, 0);
  assert.ok(noticeRows('WHERE reader_id = ?', ids.a).length > 0, 'текущите напомняния (живо просрочие) остават');
  db.prepare('UPDATE settings SET anonymize_years = 0 WHERE id = 1').run();
});

/* Сглобяването (v2.4.96): readers:delete трие и notice_log в същата транзакция
   като reader_messages — текстът на писмото носи името на изтрития читател. */
test('„Изтрий“ в картона отнася и регистъра на напомнянията (текстът с името)', async () => {
    const db = h.db;
    const d = Number(db.prepare(`INSERT INTO readers (name, card_no, category, status, gdpr_consent, registered_at)
      VALUES ('Делчо Изтрит', 'Н7-004', 'възрастен', 'активен', 1, ?)`).run(OUT).lastInsertRowid);
    await h.app.invoke('notices:log', { reader_id: d, level: 1, channel: 'SMS', loans_count: 1, body: 'Делчо Изтрит: върнете книгата.' });
    const res = await h.app.invoke('readers:delete', d);
    assert.ok(res.ok, JSON.stringify(res));
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM notice_log WHERE reader_id = ?').get(d).n, 0);
  });

function unzip(file) {
  const buf = fs.readFileSync(file);
  const files = new Map();
  let off = 0;
  while (off + 4 <= buf.length && buf.readUInt32LE(off) === 0x04034b50) {
    const method = buf.readUInt16LE(off + 8);
    const compSize = buf.readUInt32LE(off + 18);
    const nameLen = buf.readUInt16LE(off + 26);
    const extraLen = buf.readUInt16LE(off + 28);
    const name = buf.subarray(off + 30, off + 30 + nameLen).toString('utf8');
    const start = off + 30 + nameLen + extraLen;
    const body = buf.subarray(start, start + compSize);
    files.set(name, (method === 8 ? zlib.inflateRawSync(body) : Buffer.from(body)).toString('utf8'));
    off = start + compSize;
  }
  return files;
}

test('„Пълен износ“ при заключена защита скрива текста на напомнянията', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'inv-n7-export-'));
  try {
    const zip = path.join(dir, 'iznos.zip');
    h.dialogs.savePath = zip;
    assert.ok(noticeRows("WHERE body LIKE '%Напомнянов%'").length > 0, 'има текст с името на читателя');
    // Отключена (незададена) защита — текстът излиза.
    let r = await h.app.invoke('exportAll:run');
    assert.ok(r.ok, JSON.stringify(r));
    assert.match(unzip(zip).get('napomnyania.csv'), /Напомнянов/);
    // Зададена и заключена — „(скрито)“, а редът (дата, канал, служител) остава.
    assert.ok((await h.app.invoke('pdp:setup', 'Много-дълга-парола-2026')).ok);
    assert.ok((await h.app.invoke('pdp:lock')).ok);
    r = await h.app.invoke('exportAll:run');
    assert.ok(r.ok, JSON.stringify(r));
    const files = unzip(zip);
    const csv = files.get('napomnyania.csv');
    assert.doesNotMatch(csv, /Напомнянов/);
    assert.match(csv, /\(скрито\)/);
    assert.match(csv, new RegExp(EMPLOYEE), 'служителят не е личен данни на читател и остава');
    assert.match(files.get('PROCHETI-ME.txt'), /napomnyania\.csv → body/);
  } finally {
    h.dialogs.savePath = null;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
