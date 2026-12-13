'use strict';
/* v2.4.96 — СГЛОБЯВАНЕТО МЕЖДУ ПРЕДЛОЖЕНИЯТА.
   =====================================================================
   Четирите области (Н2 читатели, Н5 каса, Н7 напомняния, Н9/Н12/Н17/Н18 фонд)
   бяха направени поотделно. Където една промяна изискваше ред в чужд файл, той е
   вързан тук и се проверява през истинския main.js и истинския екран:
     • картонът за печат иска подписа на родителя само за категорията
       „дете до 14 г.“ — не за читател, прехвърлен след 14 г., чийто родител е
       останал вписан като информация (Н2 → src/views/logo-org.js);
     • „Изтрий“ в картона отнася и регистъра на напомнянията с текста им
       (Н7 → handlers/readers.js) — тестът е в napomnyania-v2496;
     • правилата за обслужване при смяната на категорията идват от
       handlers/circ-rules.js (Н2 → main.js; копието в handlers/readers.js дава
       същото число, тоест връзката е проверена с числото, не с различие).
   Всеки тест е проверен с връщане на връзката назад: без нея пада. */
process.env.TZ = 'Europe/Sofia';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./helpers/e2e-app');

let h = null;
const T = E.today();
test.before(async () => { h = await E.bootApp(); });
test.after(() => { if (h) h.stop(); });
const ok = (res, what) => { assert.ok(res && res.ok, (what || '') + ': ' + (res && res.error)); return res.data; };

function mkReader(name, card, category, guarantor) {
  return Number(h.db.prepare(`INSERT INTO readers (name, card_no, category, status, gdpr_consent, gdpr_consent_date,
      parent_consent, registered_at, guarantor_name, guarantor_relation, birth_date)
    VALUES (?, ?, ?, 'активен', 1, ?, 1, ?, ?, 'родител', ?)`)
    .run(name, card, category, T, T, guarantor, E.addDays(T, -15 * 366)).lastInsertRowid);
}

test('Н2 → картонът: подпис на родителя само за „дете до 14 г.“, не за прехвърлен читател с вписан родител', async () => {
  const child = mkReader('Малко Дете', 'SG96-1', 'дете до 14 г.', 'Мама Детева');
  const grown = mkReader('Порасна Детев', 'SG96-2', 'ученик', 'Татко Детев');
  await h.go('readers');
  await h.window.printReaderCard(child);
  await h.settle(50);
  const c = h.printed();
  assert.match(c, /Подпис на родителя\/настойника/);
  assert.match(c, /За читател под 14 години картонът се подписва от родителя/);
  h.window.ppClose();
  await h.window.printReaderCard(grown);
  await h.settle(50);
  const g = h.printed();
  assert.match(g, /Подпис на читателя/, 'навършилият 14 г. се подписва сам');
  assert.doesNotMatch(g, /Подпис на родителя/);
  assert.doesNotMatch(g, /За читател под 14 години/);
  h.window.ppClose();
  /* Друга категория, но по датата на раждане още няма 14 г. (напр. своя
     категория „дете“ в библиотеката) — подписва родителят, както преди. */
  const young = mkReader('Още Малък', 'SG96-4', 'ученик', 'Баба Малка');
  h.db.prepare('UPDATE readers SET birth_date = ? WHERE id = ?').run(E.addDays(T, -10 * 366), young);
  await h.window.printReaderCard(young);
  await h.settle(50);
  assert.match(h.printed(), /Подпис на родителя\/настойника/, 'под 14 г. по датата на раждане — родителят');
  h.window.ppClose();
  /* Без вписан родител/настойник картонът се подписва от читателя — както преди
     v2.4.96, и когато датата на раждане не е вписана (най-честото при
     възрастните). Добавено при мутационната проверка (scratchpad/mut96.py
     Сгл-11): условието „има гарант“ можеше да изпадне, без нищо да падне. */
  const adult = Number(h.db.prepare(`INSERT INTO readers (name, card_no, category, status, gdpr_consent, gdpr_consent_date,
      registered_at, birth_date) VALUES ('Възрастен Безгарантов', 'SG96-5', 'възрастен', 'активен', 1, ?, ?, NULL)`)
    .run(T, T).lastInsertRowid);
  await h.window.printReaderCard(adult);
  await h.settle(50);
  assert.match(h.printed(), /Подпис на читателя/, 'без гарант — подписва читателят');
  assert.doesNotMatch(h.printed(), /Подпис на родителя|За читател под 14 години/);
  h.window.ppClose();
});

test('Н2 → правилата при смяна на категорията са тези от „Правила за заемане“', async () => {
  ok(await h.api.circRules.save({ category: 'ученик', loan_days: '9', max_books: '2', suspend_per_day: '0' }), 'правило');
  const id = mkReader('Правило Детев', 'SG96-3', 'дете до 14 г.', 'Родител Детев');
  const info = ok(await h.api.readers.ageCheck(id), 'ageCheck');
  const opt = info.options.find(o => o.category === 'ученик');
  assert.ok(opt, 'категорията „ученик“ се предлага');
  assert.equal(Number(opt.rule.loan_days), 9);
  assert.equal(Number(opt.rule.max_books), 2);
});
