'use strict';
/* v2.4.96 — Н5 „ДНЕВЕН ОТЧЕТ НА КАСАТА“ (идеята — Koha 26.11, cash-up, bugs
 * 33501 и 40445: отчетено срещу преброено, излишък/липса, съгласуване по вид).
 * ==========================================================================
 * През ИСТИНСКИЯ main.js (helpers/main-app) и истинския екран (jsdom, после и
 * Chromium за PDF-а). Проверява се онова, което вижда касиерката:
 *   • всеки ред в сметката носи служителя от лентата горе — и от гишето
 *     (начисление, плащане), и от изнесените функции на заеманията (забава при
 *     връщане, обезщетение за изгубен документ); празна лента — NULL;
 *   • „Справки“ → „Касов отчет за период“: по подразбиране днес, от–до;
 *     плащанията с час на записа, квитанция, читател с карта, сума, служител;
 *     сборът по служител и по вид (частично плащане, аванс, плащане по
 *     няколко задължения); сборът по видове = по служители = общото = сумата
 *     на плащанията в account_lines за периода; видовете — по същото правило
 *     като „Събрани обезщетения“ в статистиката;
 *   • анулираните в периода — отделно, от одитната следа, с причината;
 *   • заварен ред без служител — „неизвестен служител (записано преди v2.4.96…)“;
 *   • разпечатката: „Преброени в касата“, „Разлика“, „Касиер“, „Приел“ — и в
 *     истински PDF подписите не остават сами на лист.
 * Датите са относителни към днес; плащанията не зависят от работните дни.
 */
process.env.TZ = 'Europe/Sofia';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const E = require('./helpers/e2e-app');
const { localDayOff } = require('./helpers/local-day');

const APP_DIR = path.join(__dirname, '..');
const T = E.today();
const D1 = localDayOff(3);      // три дни назад (плащанията не гледат календара)
const D_OLD = localDayOff(400); // за PDF-ите — отделен, далечен ден
const rx = (s) => new RegExp(String(s).replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'));
const cents = (v) => Math.round(Number(v) * 100);

let h = null;
const ok = (r, what) => { assert.ok(r && r.ok, what + ': ' + (r && r.error)); return r.data; };
const inv = async (ch, ...a) => h.app.invoke(ch, ...a);
const q = (sql, ...a) => h.db.prepare(sql).get(...a);
const all = (sql, ...a) => h.db.prepare(sql).all(...a);

/* Сценарият на гишето — общ за всички тестове по-долу. */
const S = {};
test.before(async () => {
  h = await E.bootApp();
  h.db.prepare(`UPDATE settings SET org = 'Народно читалище „Проба – 1922“', lib_name = 'Библиотека',
    place = 'с. Проба', director_role = 'Председател' WHERE id = 1`).run();
  const insR = h.db.prepare("INSERT INTO readers (name, card_no, status, gdpr_consent, registered_at) VALUES (?, ?, 'активен', 1, '2025-01-01')");
  S.A = Number(insR.run('Анна Касова', 'К-001').lastInsertRowid);
  S.B = Number(insR.run('Борис Касов', 'К-002').lastInsertRowid);
  S.C = Number(insR.run('Цветан Заварен', 'К-003').lastInsertRowid);
  const insB = h.db.prepare("INSERT INTO books (inv_number, title, author, register_date, status, price) VALUES (?, ?, 'Вазов, Иван', '2020-01-01', 'наличен', 12)");
  const b1 = Number(insB.run(9001, 'Под игото').lastInsertRowid);
  const b2 = Number(insB.run(9002, 'Чичовци').lastInsertRowid);
  for (const b of [b1, b2]) h.db.prepare('INSERT INTO inventory (book_id, quantity) VALUES (?, 1)').run(b);

  // --- Мария, три дни назад: годишна такса 10 € и ЧАСТИЧНО плащане 4 €.
  ok(await inv('app:setUser', 'Мария Иванова'), 'служител');
  S.feeA = ok(await inv('account:charge', { reader_id: S.A, type: 'годишна такса', amount: 10, date: D1 }), 'такса');
  S.payA1 = ok(await inv('account:pay', { reader_id: S.A, amount: 4, date: D1 }), 'частично плащане');

  // --- Петър, днес: обезщетение 2,50 € и плащане 9 €, което покрива остатъка
  //     от таксата (6), обезщетението (2,50) и оставя 0,50 € аванс.
  ok(await inv('app:setUser', 'Петър Петров'), 'служител');
  S.dmgA = ok(await inv('account:charge', { reader_id: S.A, type: 'обезщетение', amount: 2.5, date: T, note: 'скъсана корица' }), 'обезщетение');
  S.payA2 = ok(await inv('account:pay', { reader_id: S.A, amount: 9, date: T }), 'плащане по няколко задължения');

  // --- Петър връща просрочена книга (забава — chargeOverdueFine) и отбелязва
  //     друга за изгубена (обезщетение — chargeLost): изнесените функции.
  const l1 = ok(await inv('loans:checkout', { reader_id: S.B, book_id: b1, date_out: localDayOff(60), date_due: localDayOff(40) }), 'заемане 1');
  const l2 = ok(await inv('loans:checkout', { reader_id: S.B, book_id: b2, date_out: T, date_due: E.addDays(T, 20) }), 'заемане 2');
  const loanId = (x) => (x && typeof x === 'object' ? (x.id || x.loan_id || x.lastInsertRowid) : x);
  ok(await inv('loans:return', { id: loanId(l1), date_in: T }), 'връщане със забава');
  ok(await inv('loans:markLost', { id: loanId(l2), resolution: 'обезщетение', amount: 12, date: T }), 'изгубена');
  S.fineB = q("SELECT amount FROM account_lines WHERE reader_id = ? AND type = 'забава'", S.B);
  S.lostB = q("SELECT amount FROM account_lines WHERE reader_id = ? AND type = 'обезщетение за изгубен документ'", S.B);
  assert.ok(S.fineB && S.fineB.amount > 0, 'постановка: забавата е начислена в сметката');
  assert.ok(S.lostB && cents(S.lostB.amount) === 1200, 'постановка: обезщетението за изгубен документ е начислено');

  // --- Мария, днес: Борис плаща всичко (забава + изгубен документ).
  ok(await inv('app:setUser', 'Мария Иванова'), 'служител');
  const balB = ok(await inv('account:get', S.B), 'сметка Б').balance;
  S.payB = ok(await inv('account:pay', { reader_id: S.B, amount: balB, date: T }), 'плащане Б');

  // --- Заварени редове (отпреди v2.4.96) — без служител.
  h.db.prepare("INSERT INTO account_lines (reader_id, date, kind, type, amount) VALUES (?, ?, 'начисление', 'друго', 1)").run(S.C, D1);
  S.legacyPay = Number(h.db.prepare("INSERT INTO account_lines (reader_id, date, kind, type, amount) VALUES (?, ?, 'плащане', 'плащане', -1)").run(S.C, T).lastInsertRowid);

  // --- Петър приема 3 € и ги анулира с причина.
  ok(await inv('app:setUser', 'Петър Петров'), 'служител');
  S.annul = ok(await inv('account:pay', { reader_id: S.C, amount: 3, date: T }), 'плащане за анулиране');
  ok(await inv('account:deleteLine', { id: S.annul, reason: 'двойно плащане — парите са върнати' }), 'анулиране');
  // Изтрито плащане отпреди v2.4.71 — следата е без причина и без номер.
  h.db.prepare("INSERT INTO audit_log (user, action, detail) VALUES ('Петър Петров', 'Изтрит ред от сметката', ?)")
    .run('Стар Запис — ' + T + ', плащане 0.70 €');

  // --- Празна лента: плащане без служител (0,40 € аванс).
  ok(await inv('app:setUser', ''), 'празна лента');
  S.payNoUser = ok(await inv('account:pay', { reader_id: S.C, amount: 0.4, date: T }), 'плащане без служител');
  ok(await inv('app:setUser', 'Петър Петров'), 'служител');
});
test.after(() => { if (h) h.stop(); });

/* ---------------- 1. Служителят на реда ---------------- */
test('Н5: всеки ред в сметката носи служителя — гишето, забавата при връщане, изгубеният документ; празна лента — NULL', () => {
  const emp = (id) => q('SELECT employee FROM account_lines WHERE id = ?', id).employee;
  assert.equal(emp(S.feeA), 'Мария Иванова', 'начисление от гишето');
  assert.equal(emp(S.payA1), 'Мария Иванова', 'плащане от гишето');
  assert.equal(emp(S.payA2), 'Петър Петров', 'смяната на служителя в лентата важи веднага (getter, не стойност)');
  assert.equal(q("SELECT employee FROM account_lines WHERE reader_id = ? AND type = 'забава'", S.B).employee, 'Петър Петров',
    'забавата при връщане (chargeOverdueFine — изнесена функция)');
  assert.equal(q("SELECT employee FROM account_lines WHERE reader_id = ? AND type = 'обезщетение за изгубен документ'", S.B).employee,
    'Петър Петров', 'обезщетението за изгубен документ (chargeLost — изнесена функция)');
  assert.equal(emp(S.payB), 'Мария Иванова');
  assert.equal(emp(S.payNoUser), null, 'празна лента — NULL, не празен низ');
  assert.equal(emp(S.legacyPay), null, 'заварен ред — без измислен служител');
  // Анулираното плащане носи в следата и кой го е приел.
  const tr = q("SELECT detail FROM audit_log WHERE action = 'Изтрит ред от сметката' AND detail LIKE ? ORDER BY id DESC", '%квитанция № ' + S.annul + ';%');
  assert.match(tr.detail, rx('анулирана квитанция № ' + S.annul + '; причина: двойно плащане — парите са върнати; прието от: Петър Петров'));
});

/* ---------------- 2. Справката: днес ---------------- */
test('Н5: касовият отчет за днес — плащанията, по служител, по вид, анулираните; сборовете се събират до стотинка', async () => {
  const r = ok(await inv('reports:run', { id: 'cash_report' }), 'отчет за днес');
  assert.equal(r.from, T); assert.equal(r.to, T);
  // Сборът = сумата на плащанията в account_lines за деня (анулираното е изтрито и не влиза).
  const db = q("SELECT COALESCE(SUM(-amount), 0) AS v, COUNT(*) AS n FROM account_lines WHERE kind = 'плащане' AND date = ?", T);
  assert.equal(cents(r.total), cents(db.v), 'общото = плащанията в сметката за деня');
  assert.equal(r.count, db.n);
  const sum = (xs) => xs.reduce((s, x) => s + cents(x.sum), 0);
  assert.equal(sum(r.byType), cents(r.total), 'по видове = общото');
  assert.equal(sum(r.byEmployee), cents(r.total), 'по служители = общото');

  const fine = cents(S.fineB.amount);
  const byType = Object.fromEntries(r.byType.map(t => [t.type, cents(t.sum)]));
  assert.deepEqual(byType, {
    'забава': fine,
    'обезщетение за изгубен документ': 1200,
    'обезщетение': 250,
    'годишна такса': 600,  // остатъкът от таксата — 4 € са платени преди три дни
    'друго': 100,          // заварената бележка, покрита от заварено плащане
    'аванс': 50 + 40       // надплатеното от Анна и плащането при празна лента
  });
  const byEmp = Object.fromEntries(r.byEmployee.map(e => [e.label, [e.count, cents(e.sum)]]));
  assert.deepEqual(byEmp, {
    'Мария Иванова': [1, fine + 1200],
    'Петър Петров': [1, 900],
    'неизвестен служител (записано преди v2.4.96 или без избран служител)': [2, 140]
  });
  assert.equal(r.unknownCount, 2);
  // Редът на плащането: квитанция, читател с карта, служител, за какво.
  const p2 = r.payments.find(p => p.id === S.payA2);
  assert.equal(p2.reader, 'Анна Касова'); assert.equal(p2.card_no, 'К-001');
  assert.equal(p2.employee, 'Петър Петров'); assert.equal(cents(p2.amount), 900);
  assert.deepEqual(p2.types, ['обезщетение', 'годишна такса', 'аванс']);
  assert.match(String(p2.time), /^\d{2}:\d{2}$/, 'часът на записа');
  // Часът е МЕСТНИЯТ: created_at е в UTC, отчетът го превръща.
  const created = q('SELECT created_at FROM account_lines WHERE id = ?', S.payA2).created_at;
  const local = new Date(created.replace(' ', 'T') + 'Z');
  assert.equal(p2.time, String(local.getHours()).padStart(2, '0') + ':' + String(local.getMinutes()).padStart(2, '0'));
  // Анулираните — отделно, с причината и кой ги е приел.
  const an = r.annulled.find(a => a.receipt === S.annul);
  assert.ok(an, 'анулираното плащане е в отчета: ' + JSON.stringify(r.annulled));
  assert.equal(an.reason, 'двойно плащане — парите са върнати');
  assert.equal(an.acceptedBy, 'Петър Петров');
  assert.equal(an.annulledBy, 'Петър Петров');
  assert.equal(cents(an.amount), 300); assert.equal(an.reader, 'Цветан Заварен');
  const old = r.annulled.find(a => a.reader === 'Стар Запис');
  assert.ok(old && old.receipt === null && old.reason === null, 'изтрито преди v2.4.71 — без причина, но не изчезва');
  assert.equal(cents(r.annulledTotal), 370);
  assert.ok(!r.payments.some(p => p.id === S.annul), 'анулираното не е сред приетите');
});

/* ---------------- 3. Период; едно правило със статистиката ---------------- */
test('Н5: отчет за период — частичното плащане от преди три дни; невалиден/обърнат период се отказва', async () => {
  const d1 = ok(await inv('reports:run', { id: 'cash_report', from: D1, to: D1 }), 'отчет за D1');
  assert.equal(cents(d1.total), 400);
  assert.deepEqual(d1.byType.filter(t => cents(t.sum)).map(t => [t.type, cents(t.sum)]), [['годишна такса', 400]],
    'частичното плащане отива изцяло за таксата');
  assert.deepEqual(d1.byEmployee.map(e => [e.label, cents(e.sum)]), [['Мария Иванова', 400]]);
  assert.deepEqual(d1.annulled, [], 'анулираното днес не е в отчета за D1');

  const per = ok(await inv('reports:run', { id: 'cash_report', from: D1, to: T }), 'отчет за периода');
  const db = q("SELECT COALESCE(SUM(-amount), 0) AS v FROM account_lines WHERE kind = 'плащане' AND date BETWEEN ? AND ?", D1, T);
  assert.equal(cents(per.total), cents(db.v), 'периодът = плащанията в сметката за периода');
  const today = ok(await inv('reports:run', { id: 'cash_report', from: T, to: T }), 'днес');
  assert.equal(cents(per.total), cents(today.total) + 400);
  const sum = (xs) => xs.reduce((s, x) => s + cents(x.sum), 0);
  assert.equal(sum(per.byType), cents(per.total));
  assert.equal(sum(per.byEmployee), cents(per.total));
  assert.equal(cents(per.byType.find(t => t.type === 'годишна такса').sum), 1000, 'таксата — 4 + 6 €');

  const bad = await inv('reports:run', { id: 'cash_report', from: T, to: D1 });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /Началната дата .* е след крайната/);
  const bad2 = await inv('reports:run', { id: 'cash_report', from: '2026-13-01', to: T });
  assert.equal(bad2.ok, false);
  assert.match(bad2.error, /невалидна/);
});

/* Добавено при мутационната проверка на v2.4.96 (scratchpad/mut96.py, Н5-10 и
   Н5-12): сценарият горе няма нито аванс, който по-късно покрива начисление, нито
   суми, които в REAL не са цели стотинки — затова правилото „надплатеното покрива
   следващото начисление“ и сметката в цели стотинки можеха да се развалят, без
   нищо да падне. Отделни, далечни дни и отделни читатели: числата по-горе не се
   пипат. */
test('Н5: авансът покрива по-късно начисление; суми като 1,10 + 1,20 = 2,30 се събират точно, без „аванс“ от закръгляне', async () => {
  const insR = h.db.prepare("INSERT INTO readers (name, card_no, status, gdpr_consent, registered_at) VALUES (?, ?, 'активен', 1, '2025-01-01')");
  const { chargeCoverage } = require('../handlers/account');

  // (1) Аванс: 5 € платени в ден X, годишната такса 5 € е начислена на другия ден.
  const adv = Number(insR.run('Ани Авансова', 'К-101').lastInsertRowid);
  const X = localDayOff(200);
  const pay = ok(await inv('account:pay', { reader_id: adv, amount: 5, date: X }), 'аванс');
  const fee = ok(await inv('account:charge', { reader_id: adv, type: 'годишна такса', amount: 5, date: localDayOff(199) }), 'такса на другия ден');
  const rx1 = ok(await inv('reports:run', { id: 'cash_report', from: X, to: X }), 'отчет за деня на аванса');
  assert.deepEqual(rx1.payments.find(p => p.id === pay).types, ['годишна такса'],
    'парите са „за“ таксата, щом тя се появи — не остават „аванс“');
  assert.equal(cents(rx1.byType.find(t => t.type === 'годишна такса').sum), 500);
  assert.equal(rx1.byType.find(t => t.type === 'аванс').sum, 0);
  assert.deepEqual(chargeCoverage(h.db, fee), { charged: 5, covered: 5, outstanding: 0 }, 'и покритието на таксата го казва');

  // (2) Цели стотинки: 2,30 € задължение, платено с 1,10 + 1,20 (в REAL: 229,99… срещу 110,00…01 + 120).
  const fl = Number(insR.run('Боря Стотинкова', 'К-102').lastInsertRowid);
  const Y = localDayOff(210);
  ok(await inv('account:charge', { reader_id: fl, type: 'друго', amount: 2.3, date: Y }), 'задължение 2,30');
  const p1 = ok(await inv('account:pay', { reader_id: fl, amount: 1.1, date: Y }), 'плащане 1,10');
  const p2 = ok(await inv('account:pay', { reader_id: fl, amount: 1.2, date: Y }), 'плащане 1,20');
  const ry = ok(await inv('reports:run', { id: 'cash_report', from: Y, to: Y }), 'отчет за деня');
  assert.equal(ry.total, 2.3, 'общото — точно 2,30, не 2,3000000000000003');
  for (const id of [p1, p2]) assert.deepEqual(ry.payments.find(p => p.id === id).types, ['друго'], 'плащането покрива точно задължението — без „аванс“ от закръгляне');
  assert.equal(ry.byType.find(t => t.type === 'аванс').sum, 0, 'аванс няма');
  assert.equal(ry.byType.find(t => t.type === 'друго').sum, 2.3);
  assert.equal(ry.byEmployee.reduce((s, e) => s + e.sum, 0), 2.3);
});

test('Н5: видовете са по СЪЩОТО правило като „Събрани обезщетения“ в статистиката', async () => {
  const y = T.slice(0, 4);
  const st = ok(await inv('stats:report', y), 'статистика');
  const r = ok(await inv('reports:run', { id: 'cash_report', from: y + '-01-01', to: y + '-12-31' }), 'отчет за годината');
  const t = (k) => cents((r.byType.find(x => x.type === k) || { sum: 0 }).sum);
  assert.equal(t('забава'), cents(st.fines.late.collected), 'забавата');
  assert.equal(t('обезщетение за изгубен документ') + t('обезщетение'), cents(st.fines.loss.collected), 'обезщетенията');
  // И с покритието на едно начисление (chargeCoverage — актът по чл. 30, т. 5).
  const { chargeCoverage } = require('../handlers/account');
  assert.deepEqual(chargeCoverage(h.db, S.feeA), { charged: 10, covered: 10, outstanding: 0 });
});

test('Н5: шестте годишни справки остават годишни; касовият отчет е за период', async () => {
  const list = ok(await inv('reports:list'), 'каталог');
  assert.equal(list.filter(c => c.needsYear && !c.needsPeriod).length, 6);
  const fees = ok(await inv('reports:run', { id: 'fees_income', year: T.slice(0, 4) }), 'приходи');
  assert.equal(fees.id, 'fees_income');
});

/* ---------------- 4. Екранът ---------------- */
async function openCash() {
  await h.go('reports');
  h.type('#repSel', 'cash_report');
  await h.settle();
  await h.waitFor(() => h.window.eval('window._REPORT') && h.window.eval('window._REPORT.id') === 'cash_report', 'касовия отчет');
}
test('Н5 (екран): „Справки“ → „Касов отчет за период“ — по подразбиране днес, от–до, всички части', async () => {
  await openCash();
  assert.equal(h.$('#repPeriod [name=from]').value, T, 'по подразбиране — днес');
  assert.equal(h.$('#repPeriod [name=to]').value, T);
  assert.equal(h.$('#view select[aria-label="Година"]'), null, 'касовият отчет няма избор на година');
  const v = h.text('#repBody');
  assert.match(v, rx('Приети за ' + E.bgDate(T) + ' г.'));
  for (const s of ['По служител', 'Мария Иванова', 'Петър Петров', 'неизвестен служител (записано преди v2.4.96',
    'По вид — за какво са платени парите', 'забава (просрочие)', 'обезщетение за изгубен документ',
    'аванс (надплатено', 'Анна Касова (карта К-001)', 'двойно плащане — парите са върнати',
    '(без причина — изтрито преди v2.4.71)', 'Анулирани квитанции']) {
    assert.match(v, rx(s), 'на екрана: ' + s);
  }
  assert.match(v, rx(E.mny(9)), 'сумата на плащането');
  // Период: от D1 до днес.
  h.type('#repPeriod [name=from]', D1);
  await h.settle();
  await h.waitFor(() => h.window.eval('window._REPORT && window._REPORT.from') === D1, 'отчета за периода');
  assert.match(h.text('#repBody'), rx('Приети от ' + E.bgDate(D1) + ' до ' + E.bgDate(T) + ' г.'));
  // Обърнат период — екранът казва още преди заявката.
  h.type('#repPeriod [name=to]', localDayOff(5));
  await h.settle();
  assert.match(h.text('#repBody'), /Началната дата .* е след крайната .* Отчетът не е изготвен/);
  await h.clickButton('Днес', '#repPeriod');
  await h.waitFor(() => h.window.eval('window._REPORT && window._REPORT.from') === T, 'връщане към днес');
  // Годишна справка — пак с година, без дати.
  h.type('#repSel', 'fees_income');
  await h.settle();
  assert.ok(h.$('#view select[aria-label="Година"]'), 'годишната справка има година');
  assert.equal(h.$('#repPeriod'), null, 'и няма период');
  h.type('#repSel', 'cash_report');
  await h.settle();
});

test('Н5 (печат): „Преброени в касата“, „Разлика“, „Касиер“, „Приел“ — с периода в заглавието', async () => {
  await openCash();
  h.window.printReportDoc();
  await h.settle();
  const p = h.printed();
  assert.match(p, rx('Касов отчет за период за ' + E.bgDate(T) + ' г.'));
  for (const s of ['Преброени в касата:', 'Разлика:', 'Касиер:', 'Приел:', 'Приети по документи:', 'Петър Петров',
    'двойно плащане — парите са върнати', 'неизвестен служител']) assert.match(p, rx(s), 'на листа: ' + s);
  assert.doesNotMatch(p, /Библиотекар:|Председател:/, 'касовият отчет не се подписва като годишна справка');
  assert.equal(h.window.eval('PRINT_DOC_NAME'), 'Касов отчет за период — ' + E.bgDate(T));
  if (h.window.ppClose) h.window.ppClose();
});

test('Н5 (сметка): редът казва кой е приел парите; квитанцията — името под подписа; „Плащане…“ казва на чие име', async () => {
  await h.go('readers');
  await h.window.accountModal(S.A); await h.settle();
  const row = Array.from(h.document.querySelectorAll('#modal table.ledger tbody tr'))
    .find(tr => tr.querySelector(`button[onclick="printReceiptLine(${S.payA2})"]`));
  assert.match(h.text(row), /приел: Петър Петров/);
  h.window.printReceiptLine(S.payA2); await h.settle();
  assert.match(h.printed(), rx('Библиотекар: ………………… /Петър Петров/'));
  if (h.window.ppClose) h.window.ppClose();
  h.window.payAccount(S.A);
  await h.waitFor(() => /Петър Петров/.test(h.text('#payWho')), 'реда „кой приема“');
  assert.match(h.text('#payWho'), /Плащането се записва като прието от Петър Петров/);
  h.window.closeModal2(); await h.settle();
  ok(await inv('app:setUser', ''), 'празна лента');
  h.window.payAccount(S.A);
  await h.waitFor(() => /Не е избран служител/.test(h.text('#payWho')), 'предупреждението');
  assert.match(h.text('#payWho'), /неизвестен служител/);
  h.window.closeModal2(); await h.settle();
  ok(await inv('app:setUser', 'Петър Петров'), 'служител');
  h.window.closeModal(); await h.settle();
});

/* ---------------- 5. Истински PDF: подписите не остават сами ---------------- */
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
const SKIP = !CH ? 'няма playwright/Chromium на машината (PECHAT_CHROMIUM)' : (!hasPdftotext ? 'няма pdftotext (poppler)' : false);

/* Контрастът на новата справка във всички стилове. Екранът „Справки“ се мери
   от temi-chromium.test.js само с първата справка (годишния отчет) — касовият
   отчет там не се отваря, затова се мери тук: класическа (7), модерна светла
   (8), тъмна (9); „Системна“ е една от последните две. AUDIT е дословно копие
   от temi-chromium.test.js (мери всеки видим текст спрямо истинския му фон,
   WCAG AA) — копие, а не require, защото там не е изнесена. */
function AUDIT(rootSel) {
  const root = document.querySelector(rootSel);
  if (!root) return { n: 0, bad: [] };
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const blend = (t, b) => ({ r: t.r * t.a + b.r * (1 - t.a), g: t.g * t.a + b.g * (1 - t.a), b: t.b * t.a + b.b * (1 - t.a), a: 1 });
  function bgOf(el) {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (e !== document.body && cs.backgroundImage && cs.backgroundImage !== 'none' && !/url\(/.test(cs.backgroundImage)) return null;
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; }
    }
    let acc = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) acc = blend(layers[i], acc);
    return acc;
  }
  const bad = []; let n = 0;
  const seen = new Set();
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let t = w.nextNode(); t; t = w.nextNode()) {
    if (!t.textContent.trim()) continue;
    const el = t.parentElement; if (!el || seen.has(el)) continue; seen.add(el);
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    if (el.closest('.lbl,.rcard,.cardPreview,.paperSheet,#ppSheet,svg')) continue;
    let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity;
    const fg = parse(cs.color), bg = bgOf(el); if (!fg || !bg) continue;
    n++;
    const f = blend({ ...fg, a: fg.a * op }, bg);
    const L1 = lum(f), L2 = lum(bg), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(cs.fontSize), big = size >= 24 || (size >= 18.66 && +cs.fontWeight >= 700);
    if (ratio < (big ? 3 : 4.5)) {
      bad.push(ratio.toFixed(2) + ':1 ' + el.tagName.toLowerCase() + [...el.classList].map(c => '.' + c).join('') +
        ' «' + t.textContent.trim().slice(0, 40) + '» ' + cs.color + ' върху rgb(' + [bg.r, bg.g, bg.b].map(Math.round).join(',') + ')');
    }
  }
  return { n, bad };
}

test('Н5 (Chromium): контрастът на касовия отчет в трите стила; PDF при 10–90 плащания — подписите и „Преброени/Разлика“ не остават сами', { skip: SKIP, timeout: 600000 }, async () => {
  const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'kasa-v2496-'));
  const browser = await CH.pw.chromium.launch({ executablePath: CH.exe, args: ['--no-sandbox', '--allow-file-access-from-files', '--disable-dev-shm-usage'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    await page.exposeBinding('__ipc', async (_src, channel, args) => {
      let res;
      try { res = await h.app.invoke(channel, ...(args || [])); } catch (e) { res = { ok: false, error: String(e && e.message || e) }; }
      return res === undefined ? null : JSON.parse(JSON.stringify(res));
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
    await page.waitForFunction(() => typeof printReportDoc === 'function' && typeof SETTINGS_CACHE !== 'undefined' && SETTINGS_CACHE);

    // Контрастът на касовия отчет (днешния — с неизвестен служител и анулирани) в трите стила.
    const fails = []; let measured = 0;
    for (const id of ['7', '8', '9']) {
      await page.evaluate(async (t) => {
        await setTheme(t);
        location.hash = '#reports';
      }, id);
      await page.waitForFunction(() => VIEW === 'reports' && document.querySelector('#repSel'), null, { timeout: 20000 });
      await page.evaluate(async () => { REPORT_ID = 'cash_report'; REPORT_FROM = ''; REPORT_TO = ''; await renderReports(); });
      await page.waitForFunction(() => window._REPORT && window._REPORT.id === 'cash_report', null, { timeout: 20000 });
      await page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running'), null, { timeout: 5000 }).catch(() => {});
      const res = await page.evaluate(AUDIT, '#view');
      measured += res.n;
      for (const b of res.bad) fails.push('тема ' + id + ': ' + b);
    }
    assert.ok(measured > 150, 'измерени са ' + measured + ' текста — касовият отчет наистина е на екрана');
    assert.deepEqual(fails, [], 'касовият отчет — текст под прага на WCAG AA');
    await page.evaluate(() => setTheme('7'));

    // Отделен, далечен ден с N плащания от двама служители.
    const r = h.db.prepare("INSERT INTO readers (name, card_no, status, gdpr_consent, registered_at) VALUES ('Читател За Печат', 'П-1', 'активен', 1, '2020-01-01')").run().lastInsertRowid;
    const ins = h.db.prepare("INSERT INTO account_lines (reader_id, date, kind, type, amount, employee) VALUES (?, ?, 'плащане', 'плащане', ?, ?)");
    const SIG = /^(Касиер:|Приел:|Преброени в касата|Разлика:)/;
    const bad = [];
    let have = 0;
    for (const n of [10, 20, 26, 30, 34, 38, 42, 46, 50, 54, 58, 62, 70, 80, 90]) {
      while (have < n) { ins.run(r, D_OLD, -(1 + (have % 7) * 0.35), have % 3 ? 'Мария Иванова' : 'Петър Петров'); have++; }
      target = 'kasa-' + n;
      const before = pdfs.length;
      await page.evaluate(async (d) => {
        REPORT_ID = 'cash_report'; REPORT_FROM = d; REPORT_TO = d;
        await renderReports();
        printReportDoc();
      }, D_OLD);
      await page.waitForFunction(() => document.getElementById('printPreview').classList.contains('on'), null, { timeout: 60000 });
      const docName = await page.evaluate(() => String(PRINT_DOC_NAME || '').slice(0, 110));
      await page.evaluate(() => ppSavePdf());
      await page.waitForFunction(() => !document.getElementById('printPreview').classList.contains('on'), null, { timeout: 120000 });
      assert.equal(pdfs.length, before + 1, 'PDF не е записан при ' + n);
      const txt = execFileSync('pdftotext', ['-layout', pdfs[pdfs.length - 1], '-'], { encoding: 'utf8' });
      const pages = txt.split('\f').filter(p => p.trim()).map(p => p.split('\n').map(l => l.trim())
        .filter(l => l && !/^стр\. \d+ от \d+$/.test(l) && l !== docName));
      assert.ok(pages.some(lines => lines.some(l => /Касиер:/.test(l))), n + ': подписите са в PDF-а');
      pages.forEach((lines, i) => {
        if (i > 0 && lines.length && SIG.test(lines[0])) bad.push(`${n} плащания: лист ${i + 1} от ${pages.length} започва с „${lines[0].slice(0, 50)}“`);
      });
      const at = (re) => pages.findIndex(lines => lines.some(l => re.test(l)));
      const sigPage = at(/Касиер:/);
      if (at(/Преброени в касата/) !== sigPage || at(/Разлика:/) !== sigPage) bad.push(`${n}: „Преброени“/„Разлика“ не са на листа с подписите`);
      // Подписът заверява нещо на същия лист: сборът по вид (поне последният му ред).
      if (!pages[sigPage].some(l => /^(Общо|аванс \(надплатено)/.test(l))) bad.push(`${n}: на листа с подписите няма нито ред от сбора по вид`);
      if (n === 90 && pages.length < 2) bad.push('90 плащания на един лист — проверката не проверява пренасяне');
    }
    assert.deepEqual(bad, []);
  } finally {
    await browser.close();
    try { fs.rmSync(OUT, { recursive: true, force: true }); } catch (e) { /* временната папка — нищо не зависи от нея */ }
  }
});
