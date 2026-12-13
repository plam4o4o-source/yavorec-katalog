'use strict';
/* v2.4.96 — Н2 „Дете, навършило 14 години“ (идеята — Koha 26.05, bug 41814
   PatronAgeRestriction; 26.11, bug 42112 — смяната на категория казва какво
   става с известията).
   =====================================================================
   Твърди онова, което библиотекарката вижда: числото и връзката в „За днес“
   (и в класическото, и в новото табло), филтъра и етикета в „Читатели“,
   бележката и бутона в картона, прозореца „Смени категорията“ с всяко
   последствие, реда в одитната следа, отказа на гишето, адресата на писмото
   по чл. 43.

   ДАТИТЕ. Границата „навършил“ (вкл. 29 февруари — ЗЗД, чл. 60, ал. 2) се
   проверява с ЗАКОВАНИ дати срещу самата функция и SQL условието; истинската
   програма — с дати на раждане спрямо днес (местната дата): точно на 14-ия
   рожден ден (навършил) и с рожден ден утре (не). Нищо не зависи от деня от
   седмицата, от празниците или от часа. */
process.env.TZ = 'Europe/Sofia';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const E = require('./helpers/e2e-app');
const R = require('../handlers/readers');

const CHILD = 'дете до 14 г.';
const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
/** Същата дата n години назад; 29.02 в невисокосна година → 28.02. */
function minusYears(iso, n) {
  const [y, m, d] = iso.split('-');
  const Y = Number(y) - n;
  if (m === '02' && d === '29' && !leap(Y)) return Y + '-02-28';
  return String(Y).padStart(4, '0') + '-' + m + '-' + d;
}

/* ==================================================================
   1. Границата — заковани дати, без истинския календар
   ================================================================== */
test('Н2 — границата „навършил 14 г.“: точно на рождения ден, ден преди, 29 февруари', () => {
  const db = new Database(':memory:');
  db.exec('CREATE TABLE readers (id INTEGER PRIMARY KEY, name TEXT, category TEXT, status TEXT, birth_date TEXT)');
  const ins = db.prepare('INSERT INTO readers (name, category, status, birth_date) VALUES (?, ?, ?, ?)');
  const sqlTurned = (today, birth) => {
    db.prepare('DELETE FROM readers').run();
    ins.run('Дете', CHILD, 'активен', birth);
    return db.prepare(`SELECT COUNT(*) AS n FROM readers r WHERE ${R.TURNED14_SQL}`).get(R.turned14Cutoff(today)).n === 1;
  };
  const cases = [
    // [днес, дата на раждане, навършил ли е]
    ['2026-06-15', '2012-06-15', true],    // точно на 14-ия рожден ден
    ['2026-06-15', '2012-06-16', false],   // рожденият ден е утре
    ['2026-06-15', '2012-06-14', true],
    ['2026-01-01', '2011-12-31', true],    // през годината
    ['2026-01-01', '2012-01-01', true],
    ['2025-12-31', '2012-01-01', false],
    // 29 февруари: в невисокосна година навършва на 28.02 (ЗЗД, чл. 60, ал. 2)
    ['2026-02-27', '2012-02-29', false],
    ['2026-02-28', '2012-02-29', true],
    ['2026-03-01', '2012-02-29', true],
    ['2026-02-28', '2012-03-01', false],
    // високосна година „днес“: роденият на 29.02 навършва на 29.02
    ['2028-02-28', '2014-02-28', true],
    ['2028-02-28', '2014-03-01', false],
    ['2028-02-29', '2014-03-01', false],
    ['2028-02-29', '2014-02-28', true],
    ['2040-02-28', '2026-02-28', true],
    ['2024-02-28', '2010-02-28', true],
    ['2024-02-28', '2010-03-01', false]
  ];
  for (const [t, b, want] of cases) {
    assert.equal(sqlTurned(t, b), want, `SQL: днес ${t}, роден ${b} → ${want ? 'навършил' : 'не'}`);
    assert.equal(R.readerAge14({ name: 'Дете', category: CHILD, status: 'активен', birth_date: b }, t), want ? 'turned' : 'under',
      `огледалото за един ред (етикетът/картонът) казва същото: днес ${t}, роден ${b}`);
  }
  assert.equal(R.turns14On('2012-02-29'), '2026-02-28', '29.02 → 28.02 в невисокосна година');
  assert.equal(R.turns14On('2000-02-29'), '2014-02-28');
  assert.equal(R.turns14On('2014-02-28'), '2028-02-28');
  assert.equal(R.turns14On('2010-06-15'), '2024-06-15');

  // Без годна дата на раждане — не може да се знае; не се брои за навършил.
  for (const b of [null, '', '12.03.2010', '2010', '2013-02-29', '2012-02-30']) {
    db.prepare('DELETE FROM readers').run();
    ins.run('Дете', CHILD, 'активен', b);
    assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM readers r WHERE ${R.TURNED14_SQL}`).get(R.turned14Cutoff('2030-01-01')).n, 0,
      'дата „' + b + '“ не е навършил');
    assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM readers r WHERE ${R.CHILD_NO_BIRTH_SQL}`).get().n, 1,
      'дата „' + b + '“ се брои като „без дата на раждане“');
    assert.equal(R.readerAge14({ name: 'Дете', category: CHILD, status: 'активен', birth_date: b }, '2030-01-01'), 'nobirth');
  }
  // Само детската категория; прекратената регистрация не се брои.
  assert.equal(R.readerAge14({ name: 'Възрастен', category: 'възрастен', status: 'активен', birth_date: '1980-01-01' }, '2026-06-15'), null);
  assert.equal(R.readerAge14({ name: 'Бивш', category: CHILD, status: 'прекратен', birth_date: '2000-01-01' }, '2026-06-15'), null);
  db.close();
});

test('Н2 — категориите, към които се сменя, са тези от формата (KATEG), без детската', () => {
  const core = fs.readFileSync(path.join(__dirname, '..', 'src', 'views', 'core.js'), 'utf8');
  const m = /const KATEG = (\[[^\]]+\]);/.exec(core);
  assert.ok(m, 'KATEG в src/views/core.js');
  assert.deepEqual(R.READER_CATEGORIES, JSON.parse(m[1].replace(/'/g, '"')),
    'handlers/readers.js и формата знаят едни и същи категории');
  assert.equal(R.READER_CATEGORIES[0], CHILD);
});

/* ==================================================================
   2. Истинската програма — main.js + екранът
   ================================================================== */
let h = null;
const T = E.today();
const ok = (res, what) => { assert.equal(res.ok, true, what + ': ' + res.error); return res.data; };
const q = (sql, ...a) => h.db.prepare(sql).get(...a);
/* Текстът, както го чете човек: textOf в харнеса слага интервал между съседни
   елементи, тоест „<b>01.09.2021</b>, дадено“ излиза „01.09.2021 , дадено“. */
const norm = (s) => String(s).replace(/\s+([,.;:)])/g, '$1');
const rx = (s) => new RegExp(String(s).replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'));
/* Точно на 14-ия рожден ден. Ако днес е 29.02, такава дата преди 14 г. няма —
   тогава 28.02 (навършил вчера; пак „навършил“). */
const BORN_EXACT = minusYears(T, 14);
/* Рожденият ден е УТРЕ (местната дата). На 28.02 във високосна година утре е
   29.02, а 14 години по-рано такава дата няма — тогава 1 март (вдругиден). */
let BORN_TOMORROW = minusYears(E.addDays(T, 1), 14);
if (BORN_TOMORROW <= BORN_EXACT) BORN_TOMORROW = E.addDays(BORN_EXACT, 1);
/* 29 февруари на високосна година, чийто 14-и рожден ден вече е минал, и на
   такава, чийто още не е — и двете трябва да се познаят като годна дата. */
let LEAP_PAST = Number(T.slice(0, 4)) - 15; while (!leap(LEAP_PAST)) LEAP_PAST--;
let LEAP_FUTURE = Number(T.slice(0, 4)) - 13; while (!leap(LEAP_FUTURE)) LEAP_FUTURE++;

const ids = {};
function mkReader(key, name, o = {}) {
  const id = Number(h.db.prepare(`INSERT INTO readers (name, card_no, category, status, birth_date, gdpr_consent,
      gdpr_consent_date, parent_consent, parent_consent_date, guarantor_name, guarantor_relation, guarantor_phone,
      phone, email, registered_at, online_consent, online_consent_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(name, 'Н2-' + key, o.category || CHILD, o.status || 'активен', o.birth_date === undefined ? null : o.birth_date,
      o.gdpr_consent == null ? 1 : o.gdpr_consent, o.gdpr_consent_date === undefined ? '2020-05-04' : o.gdpr_consent_date,
      o.parent_consent == null ? 1 : o.parent_consent, '2020-05-04',
      o.guarantor_name === undefined ? 'Мария Родителска' : o.guarantor_name, 'родител', '0888 111 222',
      o.phone || '0899 000 ' + String(Object.keys(ids).length).padStart(3, '0'), o.email || null, '2020-05-04',
      o.online_consent || 0, o.online_consent ? '2021-09-01' : null).lastInsertRowid);
  ids[key] = id;
  return id;
}

test.before(async () => {
  h = await E.bootApp();
  // Детските правила за обслужване — различни от общите, за да има какво да се каже.
  h.db.prepare("INSERT INTO circulation_rules (category, loan_days, max_books) VALUES (?, 14, 3)").run(CHILD);
  mkReader('exact', 'Ана Навършила', { birth_date: BORN_EXACT, online_consent: 1 });
  mkReader('tomorrow', 'Боян Утрешен', { birth_date: BORN_TOMORROW });
  mkReader('leapPast', 'Вера Високосна', { birth_date: LEAP_PAST + '-02-29', gdpr_consent: 0, gdpr_consent_date: null, guarantor_name: null });
  mkReader('leapFuture', 'Галя Малка', { birth_date: LEAP_FUTURE + '-02-29' });
  mkReader('nobirth', 'Дани Бездатов', { birth_date: null });
  mkReader('badbirth', 'Ели Старвнос', { birth_date: '12.03.2010' });
  mkReader('adult', 'Жоро Възрастен', { category: 'възрастен', birth_date: '1970-01-01', guarantor_name: null });
  mkReader('gone', 'Зорница Напуснала', { status: 'прекратен', birth_date: '2000-01-01' });
  mkReader('revoke', 'Иван Отказващ', { birth_date: minusYears(T, 16), online_consent: 1 });
});
test.after(() => { if (h) h.stop(); });

test('Н2 — таблото: „Навършили 14 г.“ и „деца без дата на раждане“ — класическото и новото табло', async () => {
  const before = h.db.prepare('SELECT id, category FROM readers ORDER BY id').all();
  const dash = ok(await h.api.dashboard.full(), 'табло');
  // Навършили: точно днес, 29.02 отпреди 15+ г., „Иван“ (16 г.). Не: утрешният, малкият, възрастният, прекратеният.
  assert.equal(dash.today.turned14, 3, 'навършилите 14 г.');
  assert.equal(dash.today.childNoBirth, 2, 'децата без (годна) дата на раждане — отделно, не като навършили');

  // Класическото табло.
  delete h.document.documentElement.dataset.shape;
  await h.go('dash');
  const txt = h.viewText();
  assert.match(txt, /Навършили 14 г\. \(в категория „дете до 14 г\.“\) 3/, 'редът в „За днес“: ' + txt.slice(0, 200));
  assert.match(txt, /2 деца без дата на раждане — не може да се провери 2/);
  // Новото табло — редът в „За днес“ И плочката горе.
  h.document.documentElement.dataset.shape = 'modern';
  await h.window.route(); await h.settle();
  const chip = Array.from(h.document.querySelectorAll('#view .dashHero-chip')).find(a => /Навършили 14 г\./.test(a.textContent));
  assert.ok(chip, 'новото табло показва плочката горе');
  assert.equal(chip.textContent.trim(), 'Навършили 14 г.: 3');
  assert.match(h.viewText(), /Навършили 14 г\. \(в категория „дете до 14 г\.“\) 3/, 'и реда в „За днес“');

  // Връзката води в „Читатели“ с филтъра.
  chip.click();
  await h.waitFor(() => h.view() === 'readers' && h.$('#rAge14Filter'), 'Читатели');
  await h.settle();
  delete h.document.documentElement.dataset.shape;
  assert.equal(h.$('#rAge14Filter').value, 'turned', 'филтърът е включен');
  assert.match(h.viewText(), /Показани са само читателите в категория „дете до 14 г\.“, които по датата на раждане вече са навършили 14 г\. \(3 общо; същото число като на таблото\)/);
  const body = h.text('#rBody');
  for (const n of ['Ана Навършила', 'Вера Високосна', 'Иван Отказващ']) assert.match(body, rx(n));
  for (const n of ['Боян Утрешен', 'Галя Малка', 'Дани Бездатов', 'Жоро Възрастен', 'Зорница Напуснала']) assert.doesNotMatch(body, rx(n));
  assert.match(body, /навършил 14 г\./, 'етикетът на реда');

  // Децата без дата — от таблото, със своя филтър.
  await h.go('dash');
  const noBirthLink = Array.from(h.document.querySelectorAll('#view a')).find(a => /dashOpenAge14\('nobirth'\)/.test(a.getAttribute('onclick') || ''));
  assert.ok(noBirthLink, 'числото „без дата на раждане“ е връзка');
  noBirthLink.click();
  await h.waitFor(() => h.view() === 'readers' && h.$('#rAge14Filter') && h.$('#rAge14Filter').value === 'nobirth', 'филтър без дата');
  await h.settle();
  const nb = h.text('#rBody');
  assert.match(nb, /Дани Бездатов/); assert.match(nb, /Ели Старвнос/);
  assert.doesNotMatch(nb, /Ана Навършила/);
  assert.match(h.viewText(), /Показани са само децата без дата на раждане \(2 общо\)/);

  // Без филтър — бележката над списъка казва и двете числа.
  await h.window.readersAge14Filter(''); await h.settle();
  assert.match(h.viewText(), /3 читатели в категория „дете до 14 г\.“ вече са навършили 14 г\. — категорията не се сменя сама/);
  assert.match(h.viewText(), /2 деца без дата на раждане — не може да се провери/);

  // Списъкът през канала: същите числа като таблото.
  const page = ok(await h.api.readers.list('', null, { offset: 0, limit: 50, age14: 'turned' }), 'readers:list');
  assert.equal(page.total, 3); assert.equal(page.turned14, 3); assert.equal(page.childNoBirth, 2);

  // Нищо не е сменено само.
  assert.deepEqual(h.db.prepare('SELECT id, category FROM readers ORDER BY id').all(), before, 'таблото и списъкът не пипат категорията');
});

test('Н2 — картонът: бележка и „Смени категорията“ само за навършилия; ден преди — не', async () => {
  await h.go('readers');
  await h.window.readerForm(ids.exact); await h.settle();
  assert.match(h.modal(), rx('Навършил(а) 14 г. на ' + E.bgDate(R.turns14On(BORN_EXACT))));
  assert.match(h.modal(), /От 14 години съгласието за обработване на личните данни и за онлайн достъпа се дава от самия читател/);
  assert.ok(h.button('Смени категорията', '#modal'), 'бутонът е в картона');
  h.window.closeModal(); await h.settle();

  await h.window.readerForm(ids.tomorrow); await h.settle();
  assert.doesNotMatch(h.modal(), /Навършил\(а\) 14 г\./, 'рожденият ден е утре — още не е навършил');
  assert.throws(() => h.button('Смени категорията', '#modal'));
  h.window.closeModal(); await h.settle();

  await h.window.readerForm(ids.nobirth); await h.settle();
  assert.match(h.modal(), /без дата на раждане — не може да се провери дали читателят е навършил 14 г\./);
  h.window.closeModal(); await h.settle();

  // Обработчикът е правилото: отказва и утрешния, и без дата, и възрастния.
  const r1 = await h.api.readers.changeCategory({ id: ids.tomorrow, category: 'ученик', confirm: true });
  assert.equal(r1.ok, false);
  assert.match(r1.error, rx('навършва 14 години на ' + E.bgDate(R.turns14On(BORN_TOMORROW))));
  const r2 = await h.api.readers.changeCategory({ id: ids.nobirth, category: 'ученик', confirm: true });
  assert.equal(r2.ok, false); assert.match(r2.error, /няма \(годна\) дата на раждане/);
  const r3 = await h.api.readers.changeCategory({ id: ids.adult, category: 'ученик', confirm: true });
  assert.equal(r3.ok, false); assert.match(r3.error, /не е в категория „дете до 14 г\.“/);
  for (const k of ['tomorrow', 'nobirth', 'adult']) {
    assert.equal(q('SELECT category FROM readers WHERE id = ?', ids[k]).category, k === 'adult' ? 'възрастен' : CHILD, 'непроменен: ' + k);
  }
});

test('Н2 — смяната от картона: изрично решение за онлайн достъпа, гарантът остава, правилата и писмото по чл. 43', async () => {
  // Просрочено заемане — за да се види до кого отива писмото по чл. 43 преди и след.
  const bookId = Number(h.db.prepare("INSERT INTO books (inv_number, title, author, status, register_date) VALUES (9601, 'Пораснала книга', 'Автор, А.', 'наличен', '2025-01-05')").run().lastInsertRowid);
  h.db.prepare('INSERT INTO inventory (book_id, quantity) VALUES (?, 1)').run(bookId);
  h.db.prepare('INSERT INTO loans (reader_id, book_id, date_out, date_due) VALUES (?, ?, ?, ?)')
    .run(ids.exact, bookId, E.addDays(T, -60), E.addDays(T, -30));
  const letterTo = async () => ok(await h.api.loans.overdueByReader(), 'писма').find(x => x.reader_id === ids.exact);
  assert.equal((await letterTo()).notice_to, 'Мария Родителска', 'докато е „дете“ — писмото е до родителя');

  await h.go('readers');
  await h.window.readerForm(ids.exact); await h.settle();
  await h.clickButton('Смени категорията', '#modal');
  await h.waitFor(() => /Навършил 14 години — смяна на категорията/.test(h.modal2()), 'прозорецът');
  const m2 = norm(h.modal2());
  assert.match(m2, /От 14 години съгласието по чл\. 47, ал\. 2 и за обработване на личните данни — както и за онлайн достъпа — се дава от самия читател/);
  assert.match(m2, /Читателят има онлайн достъп по съгласие от 01\.09\.2021, дадено от родителя\. Изберете изрично/);
  assert.match(m2, /Мария Родителска \(родител\), тел\. 0888 111 222 остава в картона като информация/);
  assert.match(m2, /Напомнителните писма по чл\. 43 вече ще се адресират до самия читател/);

  // Правилата за избраната категория — от обработчика.
  h.type('#a14Cat', 'ученик');
  const gMax = q('SELECT max_books FROM settings WHERE id = 1').max_books;   // общото правило (ученик няма свое)
  assert.match(h.text('#a14Rule'), rx('срок за заемане: 14 дни → 30 дни; най-много документа наведнъж: 3 → '
    + (Number(gMax) > 0 ? gMax : 'без ограничение')));

  // Без решение за онлайн достъпа — отказ, нищо не е сменено.
  const nToasts = h.toasts.length;
  await h.clickButton('Смени категорията', '#modal2');
  assert.match(h.toastsSince(nToasts).map(t => t.msg).join(' | '), /Изберете дали онлайн достъпът остава или се отменя/);
  assert.equal(q('SELECT category FROM readers WHERE id = ?', ids.exact).category, CHILD);
  // И обработчикът казва същото, ако екранът бъде заобиколен.
  const raw = await h.api.readers.changeCategory({ id: ids.exact, category: 'ученик', confirm: true });
  assert.equal(raw.ok, false); assert.match(raw.error, /Изберете изрично дали остава или се отменя/);
  // Без изрично потвърждение — отказ.
  const nc = await h.api.readers.changeCategory({ id: ids.exact, category: 'ученик', confirm: false, online: 'keep' });
  assert.equal(nc.ok, false); assert.match(nc.error, /иска изрично потвърждение/);
  // Детската категория не е избор.
  const cc = await h.api.readers.changeCategory({ id: ids.exact, category: CHILD, confirm: true, online: 'keep' });
  assert.equal(cc.ok, false); assert.match(cc.error, /Изберете новата категория/);

  h.$('#modal2 input[name=a14Online][value=keep]').checked = true;
  const nConf = h.hooks.confirms.length;
  await h.clickButton('Смени категорията', '#modal2');
  await h.waitFor(() => /Категорията е сменена/.test(h.modal2()), 'резултатът');
  assert.match(h.hooks.confirms.slice(nConf).join(' '), /Категорията на Ана Навършила ще стане „ученик“\. Онлайн достъпът остава\./,
    'изричното потвърждение назовава всичко');

  const row = q('SELECT category, online_consent, guarantor_name, gdpr_consent, parent_consent FROM readers WHERE id = ?', ids.exact);
  assert.deepEqual({ ...row }, { category: 'ученик', online_consent: 1, guarantor_name: 'Мария Родителска', gdpr_consent: 1, parent_consent: 1 },
    'категорията е сменена; онлайн достъпът и гарантът — по решението');
  const res = norm(h.modal2());
  assert.match(res, /Категорията е сменена: „дете до 14 г\.“ → „ученик“/);
  assert.match(res, /Съгласието по чл\. 47, ал\. 2 остава с досегашната дата \(04\.05\.2020\) — дадено, докато читателят е бил под 14 г\., тоест от родителя/);
  assert.match(res, /Онлайн достъпът остава по решение на библиотекаря; съгласието за него е дадено от родителя на 01\.09\.2021 г\./);
  assert.match(res, /Родителят\/настойникът \(Мария Родителска\) остава в картона като информация/);
  assert.match(res, /Правилата за обслужване се сменят: срок за заемане: 14 дни → 30 дни/);
  assert.match(res, /Вече заетите документи пазят срока си/);
  // Картонът е отворен наново — вече без бележката.
  assert.doesNotMatch(h.modal(), /Навършил\(а\) 14 г\./);

  // Одитната следа: „преди → след“.
  const a = q("SELECT action, detail, diff FROM audit_log WHERE action LIKE 'Смяна на категория%' ORDER BY id DESC LIMIT 1");
  assert.ok(a, 'ред в одитната следа');
  assert.match(a.detail, /Ана Навършила/);
  assert.deepEqual(JSON.parse(a.diff), [{ field: 'category', before: CHILD, after: 'ученик' }]);

  // Съседното място: писмото по чл. 43 вече е до самия читател.
  assert.equal((await letterTo()).notice_to, 'Ана Навършила', 'след смяната — писмото е до самия читател');
  h.window.closeModal2(); h.window.closeModal(); await h.settle();

  const dash = ok(await h.api.dashboard.full(), 'табло');
  assert.equal(dash.today.turned14, 2, 'на таблото остават двамата несменени');
});

test('Н2 — без съгласие по чл. 47: смяната го казва и гишето отказва; „читателят се подписа“ го отбелязва', async () => {
  const r = ok(await h.api.readers.changeCategory({ id: ids.leapPast, category: 'ученик', confirm: true }), 'смяна');
  assert.equal(r.borrowBlocked, true);
  assert.match(r.messages.join(' '), /ВНИМАНИЕ: в картона няма отбелязано съгласие по чл\. 47, ал\. 2 — гишето ще откаже заемане/);
  assert.equal(q('SELECT gdpr_consent FROM readers WHERE id = ?', ids.leapPast).gdpr_consent, 0, 'съгласието НЕ е вдигнато само');
  const bookId = Number(h.db.prepare("INSERT INTO books (inv_number, title, author, status, register_date) VALUES (9602, 'Втора', 'Автор, Б.', 'наличен', '2025-01-05')").run().lastInsertRowid);
  h.db.prepare('INSERT INTO inventory (book_id, quantity) VALUES (?, 1)').run(bookId);
  const co = await h.api.loans.checkout({ reader_id: ids.leapPast, book_id: bookId, date_out: T });
  assert.equal(co.ok, false); assert.match(co.error, /няма отбелязано съгласие по чл\. 47, ал\. 2/);

  // Онлайн достъп — отменен по решение; съгласието — от самия читател, с датата на подписа.
  const signed = E.addDays(T, -1);
  const r2 = ok(await h.api.readers.changeCategory({ id: ids.revoke, category: 'студент', confirm: true, online: 'revoke',
    gdprConsentNow: true, gdprConsentDate: signed, clearGuarantor: true }), 'смяна с отмяна');
  const row = q('SELECT category, online_consent, online_consent_date, gdpr_consent_date, guarantor_name FROM readers WHERE id = ?', ids.revoke);
  assert.deepEqual({ ...row }, { category: 'студент', online_consent: 0, online_consent_date: null, gdpr_consent_date: signed, guarantor_name: null });
  const msg = r2.messages.join(' ');
  assert.match(msg, rx('отбелязано като дадено от самия читател на ' + E.bgDate(signed)));
  assert.match(msg, /Онлайн достъпът е отменен/);
  assert.match(msg, /Родителят\/настойникът \(Мария Родителска\) е махнат от картона/);
  const a = q("SELECT diff FROM audit_log WHERE action LIKE 'Смяна на категория%' ORDER BY id DESC LIMIT 1");
  const fields = JSON.parse(a.diff).map(d => d.field);
  for (const f of ['category', 'gdpr_consent_date', 'online_consent', 'online_consent_date', 'guarantor_name']) {
    assert.ok(fields.includes(f), 'в следата е и ' + f + ': ' + fields.join(', '));
  }
  // Бъдеща дата на подписа — отказ, както в картона.
  h.db.prepare('UPDATE readers SET category = ? WHERE id = ?').run(CHILD, ids.revoke);
  const fut = await h.api.readers.changeCategory({ id: ids.revoke, category: 'студент', confirm: true,
    gdprConsentNow: true, gdprConsentDate: E.addDays(T, 3) });
  assert.equal(fut.ok, false); assert.match(fut.error, /е в бъдещето/);
  assert.equal(h.errors.length, 0, 'без грешки в екрана: ' + h.errors.map(e => e.message).join('; '));
});
