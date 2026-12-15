'use strict';
/* Падащото меню „Категория“ в картона на читателя (v2.4.96).
 * Дотук то сменяше категорията при „Запиши“ без нищо от проверките на
 * „Смени категорията“. Сега:
 *   • ОТ „дете до 14 г.“ — само през „Смени категорията“ (readers:update отказва,
 *     екранът връща менюто и предлага прозореца);
 *   • КЪМ „дете до 14 г.“ — само при дата на раждане под 14 г., съгласие на
 *     родител и гарант;
 *   • между другите — свободно, но преди записа се казва разликата в правилата,
 *     а одитната следа я пази.
 * Истинската програма (main.js + екранът) в jsdom — helpers/e2e-app. */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./helpers/e2e-app');

const CHILD = 'дете до 14 г.';
let h = null;
const T = E.today();
const ok = (res, what) => { assert.equal(res.ok, true, what + ': ' + res.error); return res.data; };
const q = (sql, ...a) => h.db.prepare(sql).get(...a);
const minusYears = (iso, n) => (Number(iso.slice(0, 4)) - n) + iso.slice(4).replace('-02-29', '-02-28');
const lastAudit = () => q("SELECT * FROM audit_log WHERE action = 'Редакция на читател' ORDER BY id DESC");

function mkReader(name, o = {}) {
  return Number(h.db.prepare(`INSERT INTO readers (name, card_no, category, status, birth_date, gdpr_consent,
      gdpr_consent_date, parent_consent, parent_consent_date, guarantor_name, guarantor_relation, registered_at)
    VALUES (?, ?, ?, 'активен', ?, 1, '2020-05-04', ?, ?, ?, ?, '2020-05-04')`)
    .run(name, 'КАТ-' + name.slice(0, 6) + '-' + Math.random().toString(36).slice(2, 6), o.category || CHILD,
      o.birth_date === undefined ? null : o.birth_date, o.parent_consent == null ? 1 : o.parent_consent,
      o.parent_consent === 0 ? null : '2020-05-04',
      o.guarantor_name === undefined ? 'Мария Родителска' : o.guarantor_name, 'родител').lastInsertRowid);
}
/** Записът така, както го праща формата: целият картон от readers:get, с отпечатъка. */
async function update(id, patch) {
  const r = ok(await h.api.readers.get(id), 'get');
  return h.api.readers.update(Object.assign({}, r, patch));
}

test.before(async () => {
  h = await E.bootApp();
  h.db.prepare("INSERT INTO circulation_rules (category, loan_days, max_books) VALUES ('ученик', 14, 2)").run();
});
test.after(() => { if (h) h.stop(); });

test('обработчикът: от детската категория — само през „Смени категорията“, и за навършил 14 г.', async () => {
  for (const born of [minusYears(T, 9), minusYears(T, 16)]) {
    const id = mkReader('Дете ' + born, { birth_date: born });
    const r = await update(id, { category: 'възрастен' });
    assert.equal(r.ok, false, 'роден ' + born);
    assert.match(r.error, /не се сменя от падащото меню\. Ползвайте бутона „Смени категорията“/);
    assert.equal(q('SELECT category FROM readers WHERE id = ?', id).category, CHILD, 'нищо не е записано');
    // Другите полета на детето се редактират както досега.
    ok(await update(id, { phone: '0888 123 456' }), 'телефонът на детето');
  }
});

test('обработчикът: към детската категория — дата на раждане под 14 г., съгласие на родител и гарант', async () => {
  const id = mkReader('Възрастен Тестов', { category: 'възрастен', birth_date: null, parent_consent: 0, guarantor_name: null });
  let r = await update(id, { category: CHILD });
  assert.match(r.error, /впишете датата на раждане/);
  r = await update(id, { category: CHILD, birth_date: '1980-01-01' });
  assert.match(r.error, /вече е навършил 14 години/);
  r = await update(id, { category: CHILD, birth_date: minusYears(T, 8) });
  assert.match(r.error, /отбележете съгласието на родител\/настойник/);
  r = await update(id, { category: CHILD, birth_date: minusYears(T, 8), parent_consent: 1, parent_consent_date: T });
  assert.match(r.error, /впишете родител\/настойник \(гарант\)/);
  assert.equal(q('SELECT category FROM readers WHERE id = ?', id).category, 'възрастен');
  ok(await update(id, { category: CHILD, birth_date: minusYears(T, 8), parent_consent: 1, parent_consent_date: T,
    guarantor_name: 'Петър Баща', guarantor_relation: 'баща' }), 'с всичко нужно');
  assert.equal(q('SELECT category FROM readers WHERE id = ?', id).category, CHILD);
  assert.match(lastAudit().detail, /категория „възрастен“ → „дете до 14 г\.“/);
});

test('обработчикът: между другите категории — свободно; разликата в правилата е в следата и в прегледа', async () => {
  const id = mkReader('Студент Тестов', { category: 'възрастен', birth_date: '1999-03-03', guarantor_name: null });
  const pv = ok(await h.api.readers.categoryPreview({ id, category: 'ученик' }), 'преглед');
  assert.equal(pv.before, 'възрастен');
  assert.equal(pv.after, 'ученик');
  assert.ok(pv.changes.some(c => /срок за заемане: 30 дни → 14 дни/.test(c)), JSON.stringify(pv.changes));
  assert.equal(pv.max, 2);
  ok(await update(id, { category: 'ученик' }), 'смяна');
  assert.match(lastAudit().detail, /категория „възрастен“ → „ученик“ \(правила: .*срок за заемане: 30 дни → 14 дни/);
  ok(await update(id, { phone: '0888 000 111' }), 'без смяна');
  assert.doesNotMatch(lastAudit().detail, /категория/, 'без смяна — без ред за категорията');
});

test('екранът: менюто в картона на дете се връща и предлага „Смени категорията“', async () => {
  const id = mkReader('Ани Навършила', { birth_date: minusYears(T, 15) });
  await h.window.readerForm(id); await h.settle();
  const sel = h.$('#readerF [name=category]');
  h.hooks.confirmAnswer = true;
  const n = h.hooks.confirms.length;
  sel.value = 'възрастен';
  sel.dispatchEvent(new h.window.Event('change', { bubbles: true }));
  await h.settle();
  assert.equal(sel.value, CHILD, 'менюто се връща на детската категория');
  assert.match(h.hooks.confirms[n], /Категорията на дете се сменя с „Смени категорията“/);
  await h.waitFor(() => /Смяна на категорията|навършил/i.test(h.modal2()), 'прозорецът „Смени категорията“');
  h.window.closeModal2(); h.window.closeModal(); await h.settle();
  // Дете под 14 г. — без прозорец, с обяснение.
  const small = mkReader('Боби Малък', { birth_date: minusYears(T, 7) });
  await h.window.readerForm(small); await h.settle();
  const t0 = h.toasts.length;
  const s2 = h.$('#readerF [name=category]');
  s2.value = 'ученик';
  s2.dispatchEvent(new h.window.Event('change', { bubbles: true }));
  await h.settle();
  assert.equal(s2.value, CHILD);
  assert.ok(h.toastsSince(t0).some(x => x.type === 'warn' && /се сменя с бутона „Смени категорията“/.test(x.msg)));
  h.window.closeModal(); await h.settle();
});

test('екранът: смяна между другите категории пита с разликата в правилата; „Отказ“ не записва', async () => {
  const id = mkReader('Цвети Пенсионерка', { category: 'възрастен', birth_date: '1955-05-05', guarantor_name: null });
  await h.window.readerForm(id); await h.settle();
  const sel = h.$('#readerF [name=category]');
  sel.value = 'ученик';
  sel.dispatchEvent(new h.window.Event('change', { bubbles: true }));
  h.hooks.confirmAnswer = false;
  const n = h.hooks.confirms.length;
  const c0 = h.stats.calls.length;
  await h.clickButton('Запиши', '#modal footer'); await h.settle();
  const asked = h.hooks.confirms.slice(n).join('\n');
  assert.match(asked, /Смяна на категорията: „възрастен“ → „ученик“[\s\S]*срок за заемане: 30 дни → 14 дни/);
  assert.ok(!h.stats.calls.slice(c0).some(c => c.channel === 'readers:update'), 'при „Отказ“ нищо не се записва');
  assert.equal(h.modalOpen(), true, 'картонът остава отворен');
  h.hooks.confirmAnswer = true;
  await h.clickButton('Запиши', '#modal footer'); await h.settle();
  assert.equal(q('SELECT category FROM readers WHERE id = ?', id).category, 'ученик');
  assert.equal(h.errors.length, 0, h.errors.map(String).join('\n'));
});
