'use strict';
/* v2.4.96 — МЕСТНАТА ДАТА В НОВИТЕ МЕСТА И 29 ФЕВРУАРИ В КАРТОНА ЗА ПЕЧАТ.
   =====================================================================
   (а) ЗАЩО ОТДЕЛЕН ФАЙЛ. Новите места на v2.4.96, които питат „коя дата е
       днес“ или „в кой ден е станало това“ — „Навършили 14 г.“ (таблото,
       филтърът и картонът, смяната на категорията), картонът за печат
       (подписът на родителя), регистърът на напомнянията (последните N дни) и
       касовият отчет („днес“ по подразбиране, часът на плащането, денят на
       анулирането), — трябва да броят по МЕСТНАТА дата, не по UTC. В България
       двете се различават само между 00:00 и 02:00/03:00 — тоест тестовете,
       пуснати денем (chitateli-, kasa-, napomnyania-v2496), минават и с UTC
       дата. Мутационната проверка на изданието (scratchpad/mut96.py) го показа:
       смяната на today() с UTC деня в тези места оставаше жива.
   (б) КАК. Часовата зона на процеса се избира така, че местната дата СЕГА да е
       различна от UTC датата — при UTC час < 11 зона UTC−12 (местно още е
       вчера), иначе UTC+14 (местно вече е утре); всяка от двете зони се
       различава от UTC поне час преди и след прага. Същият похват като
       test/proverka-v2467.test.js. main.js и екранът (jsdom) са в ЕДИН процес,
       тоест и двата виждат зоната. Във всяка проверка има по един случай „от
       двете страни“ на деня, така че грешката се хваща и когато местното е
       вчера, и когато е утре.
   (в) 29 ФЕВРУАРИ В КАРТОНА ЗА ПЕЧАТ. src/views/logo-org.js има свое копие на
       правилото „навършил 14 г.“ (роденият на 29.02 навършва на 28.02 в
       невисокосна година — ЗЗД, чл. 60, ал. 2). То има значение само в един
       ден в годината, затова „днес“ на ЕКРАНА се заковава: часовникът в jsdom
       (window.Date) се подменя за проверката с 28.02.2026 по обед. */
const EAST = new Date().getUTCHours() >= 11;
process.env.TZ = EAST ? 'Etc/GMT-14' : 'Etc/GMT+12';

const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./helpers/e2e-app');

const T = E.today();                                   // местната дата (helpers/local-day)
const U = new Date().toISOString().slice(0, 10);       // UTC датата — тази, която НЕ бива да се ползва
const CHILD = 'дете до 14 г.';
const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
function minusYears(iso, n) {
  const [y, m, d] = iso.split('-');
  const Y = Number(y) - n;
  if (m === '02' && d === '29' && !leap(Y)) return Y + '-02-28';
  return String(Y).padStart(4, '0') + '-' + m + '-' + d;
}
/* Точно на 14-ия рожден ден (днес) и с рожден ден утре — по МЕСТНАТА дата. */
const BORN_EXACT = minusYears(T, 14);
let BORN_TOMORROW = minusYears(E.addDays(T, 1), 14);
if (BORN_TOMORROW <= BORN_EXACT) BORN_TOMORROW = E.addDays(BORN_EXACT, 1);

let h = null;
const ok = (res, what) => { assert.ok(res && res.ok, (what || '') + ': ' + (res && res.error)); return res.data; };
const inv = (ch, ...a) => h.app.invoke(ch, ...a);
const ids = {};
function mkReader(key, name, category, birth, guarantor) {
  ids[key] = Number(h.db.prepare(`INSERT INTO readers (name, card_no, category, status, birth_date, gdpr_consent,
      gdpr_consent_date, parent_consent, registered_at, guarantor_name, guarantor_relation)
    VALUES (?, ?, ?, 'активен', ?, 1, '2020-05-04', 1, '2020-05-04', ?, 'родител')`)
    .run(name, 'МД-' + key, category, birth, guarantor || null).lastInsertRowid);
  return ids[key];
}

test.before(async () => {
  h = await E.bootApp();
  mkReader('exact', 'Ана Днешна', CHILD, BORN_EXACT, 'Мама Днешна');
  mkReader('tomorrow', 'Боян Утрешен', CHILD, BORN_TOMORROW, 'Мама Утрешна');
  // Прехвърлени в „ученик“ с вписан родител — за подписа в картона за печат.
  mkReader('cardExact', 'Вера Днешна', 'ученик', BORN_EXACT, 'Татко Днешен');
  mkReader('cardTomorrow', 'Галя Утрешна', 'ученик', BORN_TOMORROW, 'Татко Утрешен');
  mkReader('leap', 'Дора Високосна', 'ученик', '2012-02-29', 'Баба Високосна');
  mkReader('cash', 'Емил Касов', 'възрастен', '1980-01-01', null);
});
test.after(() => { if (h) h.stop(); });

test('постановката: местната дата сега е различна от UTC датата', () => {
  assert.notEqual(T, U, 'зоната ' + process.env.TZ + ' трябва да дава друга дата от UTC (местно ' + T + ', UTC ' + U + ')');
});

test('Н2 по местната дата: таблото, филтърът, картонът и смяната на категорията', async () => {
  const dash = ok(await h.api.dashboard.full(), 'табло');
  assert.equal(dash.today.turned14, 1, 'таблото: навършил е само роденият точно днес (местно ' + T + ')');

  const page = ok(await h.api.readers.list('', null, { offset: 0, limit: 50, age14: 'turned' }), 'readers:list');
  assert.deepEqual(page.rows.map(r => r.id), [ids.exact], 'филтърът „навършили 14 г.“ — по местната дата');
  assert.equal(page.turned14, 1);

  assert.equal(ok(await h.api.readers.get(ids.exact), 'картон').age14, 'turned', 'картонът: днес е 14-ият рожден ден');
  assert.equal(ok(await h.api.readers.get(ids.tomorrow), 'картон').age14, 'under', 'картонът: рожденият ден е утре');

  // Обработчикът: утрешният се отказва, днешният се сменя.
  const no = await h.api.readers.changeCategory({ id: ids.tomorrow, category: 'ученик', confirm: true });
  assert.equal(no.ok, false, 'рожденият ден е утре по местната дата — смяната се отказва');
  ok(await h.api.readers.changeCategory({ id: ids.exact, category: 'ученик', confirm: true }), 'смяна в 14-ия рожден ден');
});

test('картонът за печат: подписът на родителя по местната дата', async () => {
  await h.go('readers');
  await h.window.printReaderCard(ids.cardExact); await h.settle(50);
  assert.match(h.printed(), /Подпис на читателя/, 'навършил 14 г. днес (местно) — подписва сам');
  assert.doesNotMatch(h.printed(), /Подпис на родителя/);
  h.window.ppClose();
  await h.window.printReaderCard(ids.cardTomorrow); await h.settle(50);
  assert.match(h.printed(), /Подпис на родителя\/настойника/, 'навършва утре (местно) — подписва родителят');
  h.window.ppClose();
});

test('картонът за печат: роденият на 29.02 навършва на 28.02 в невисокосна година', async () => {
  /* „Днес“ на екрана — 28.02.2026, по обед (местно): 14-ият рожден ден на
     родената на 29.02.2012 (ЗЗД, чл. 60, ал. 2). Подменя се само часовникът на
     jsdom; main.js и тестът си остават с истинския. */
  const w = h.window;
  const RealDate = w.Date;
  const fixed = new RealDate(2026, 1, 28, 12, 0, 0).getTime();
  class FixedDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(fixed); }
    static now() { return fixed; }
  }
  try {
    w.Date = FixedDate;
    assert.equal(w.eval('today()'), '2026-02-28', 'постановката: екранът вижда 28.02.2026');
    await w.printReaderCard(ids.leap); await h.settle(50);
    assert.match(h.printed(), /Подпис на читателя/, 'родената на 29.02.2012 е навършила 14 г. на 28.02.2026');
    assert.doesNotMatch(h.printed(), /Подпис на родителя/);
    w.ppClose();
  } finally {
    w.Date = RealDate;
  }
});

test('регистърът на напомнянията: „последните N дни“ по местния ден на записа', async () => {
  const ins = h.db.prepare("INSERT INTO notice_log (ts, reader_id, level, channel, loans_count, body) VALUES (datetime('now', ?), ?, 1, 'печат', 1, 'Писмо')");
  const now = Number(ins.run('+0 seconds', ids.tomorrow).lastInsertRowid);
  const dayAgo = Number(ins.run('-1 day', ids.tomorrow).lastInsertRowid);
  const res = ok(await inv('notices:list', { days: 1, reader: 'МД-tomorrow' }), 'регистър');
  assert.equal(res.from, T, 'периодът започва от местния ден');
  assert.deepEqual(res.rows.map(r => r.id), [now], 'днес (местно) — само днешното; вчерашното не е в „последния 1 ден“');
  assert.equal(res.rows[0].day, T, 'денят на записа — местният');
  const two = ok(await inv('notices:list', { days: 2, reader: 'МД-tomorrow' }), 'регистър за 2 дни');
  assert.deepEqual(two.rows.map(r => r.id).sort((a, b) => a - b), [now, dayAgo], 'за последните 2 дни — и двете');
});

test('касовият отчет: „днес“, часът на плащането и денят на анулирането — местните', async () => {
  ok(await inv('app:setUser', 'Касиерка Местна'), 'служител');
  const pay = ok(await inv('account:pay', { reader_id: ids.cash, amount: 1, date: T }), 'плащане');
  const annul = ok(await inv('account:pay', { reader_id: ids.cash, amount: 2, date: T }), 'плащане за анулиране');
  ok(await inv('account:deleteLine', { id: annul, reason: 'грешна сума' }), 'анулиране');

  const r = ok(await inv('reports:run', { id: 'cash_report' }), 'отчет за днес');
  assert.equal(r.from, T, '„днес“ по подразбиране — местният ден');
  const p = r.payments.find(x => x.id === pay);
  assert.ok(p, 'днешното плащане е в отчета за днес');
  const created = h.db.prepare('SELECT created_at FROM account_lines WHERE id = ?').get(pay).created_at;
  const local = new Date(created.replace(' ', 'T') + 'Z');
  assert.equal(p.time, String(local.getHours()).padStart(2, '0') + ':' + String(local.getMinutes()).padStart(2, '0'),
    'часът на записа — местният');
  assert.ok(r.annulled.some(a => a.receipt === annul), 'анулираното днес (местно) е в отчета за днес');

  /* Отчетът за UTC деня (вчера или утре по местно време) НЕ съдържа днешното
     анулиране: парите са излезли от касата днес по местния календар. */
  const other = ok(await inv('reports:run', { id: 'cash_report', from: U, to: U }), 'отчет за UTC деня');
  assert.deepEqual(other.annulled.map(a => a.receipt), [], 'анулирането е в местния си ден, не в UTC деня');
  assert.equal(other.count, 0);
  assert.equal(h.errors.length, 0, 'без грешки в екрана: ' + h.errors.map(e => e.message).join('; '));
});
