'use strict';
/* Работа в локална мрежа — екранът (v2.4.96, src/views/network.js).
 * Истинската програма в jsdom (helpers/e2e-app); събитията от главния процес
 * ('net:status', 'db:externalChange', 'db:schemaNewer') се подават през
 * абонаментите, които самият екран е направил чрез window.api.net. */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./helpers/e2e-app');

let h = null;
test.before(async () => { h = await E.bootApp(); });
test.after(() => { if (h) h.stop(); });

const emit = (event, data) => {
  const fns = h.stats.listeners[event] || [];
  assert.ok(fns.length, 'екранът не се е абонирал за „' + event + '“');
  fns.forEach(fn => fn(data));
};
const NOW = new Date().toISOString();
const shared = (extra) => Object.assign({ isNetwork: true, state: 'ok', since: NOW, others: [], ioError: false,
  schemaNewer: false, host: 'PC-1', busy: null }, extra);

test('при локална база няма нито индикатор, нито лента', async () => {
  await h.go('dash');
  assert.equal(h.$('#netIndicator').hidden, true);
  assert.equal(h.$('#netBanner').hidden, true);
});

test('5/2: индикаторът казва колко други компютри работят; прекъсната връзка — лента, възстановена — известие', async () => {
  emit('net:status', shared({ others: [{ id: 'a', host: 'PC-2', user: 'Мария', version: '2.4.96', seen: NOW, op: null }] }));
  assert.equal(h.$('#netIndicator').hidden, false);
  assert.match(h.text('#netIndicator'), /Обща база · още 1 компютър/);
  assert.match(h.$('#netIndicator').title, /PC-2 \(Мария\)/);
  emit('net:status', shared({ state: 'down' }));
  assert.match(h.text('#netIndicator'), /Няма връзка с базата/);
  assert.match(h.text('#netBanner'), /Връзката с мрежовата папка с базата е прекъсната/);
  const n = h.toasts.length;
  emit('net:status', shared());
  assert.equal(h.$('#netBanner').hidden, true);
  assert.ok(h.toastsSince(n).some(t => t.type === 'ok' && /възстановена/.test(t.msg)));
  // Действие гръмнало без връзка → след връщането — бутон за рестарт.
  emit('net:status', shared({ ioError: true }));
  assert.match(h.text('#netBanner'), /рестартирайте програмата/);
  assert.ok(h.$('#netBanner button'));
  emit('net:status', shared());
});

test('3: промяна от друг компютър — лента с „кой какво“ и „Обнови екрана“; таблото се опреснява само', async () => {
  await h.go('readers');
  emit('db:externalChange', { count: 2, items: [
    { ts: NOW, user: 'Иван', action: 'Нов читател', detail: 'Петров' },
    { ts: NOW, user: 'Иван', action: 'Нов документ', detail: 'инв. № 513 — Тютюн' }] });
  assert.match(h.text('#netBanner'), /Друг компютър записа промени: „Нов документ“ — инв\. № 513 — Тютюн \(Иван\) и още 1/);
  const calls = h.stats.calls.length;
  await h.clickButton('Обнови екрана', '#netBanner');
  await h.settle();
  assert.equal(h.$('#netBanner').hidden, true);
  assert.ok(h.stats.calls.slice(calls).some(c => /^readers:/.test(c.channel)), 'разделът е зареден наново');
  // На таблото — опреснява се само, без лента.
  await h.go('dash');
  const c2 = h.stats.calls.length;
  emit('db:externalChange', { count: 1, items: [{ ts: NOW, user: 'Иван', action: 'Заемане', detail: '' }] });
  await h.settle();
  assert.equal(h.$('#netBanner').hidden, true);
  assert.ok(h.stats.calls.slice(c2).some(c => /^dashboard:/.test(c.channel)), 'таблото е опреснено');
});

test('9: бавно действие при обща база — „Изчаква се базата данни…“ с това кой прави какво', async () => {
  emit('net:status', shared({ others: [{ id: 'a', host: 'PC-2', user: 'Мария', version: '2.4.96', seen: NOW,
    op: { text: 'внос на данни', since: NOW } }] }));
  let release;
  const slow = new Promise(r => { release = r; });
  const pending = h.window.call(slow);
  await h.sleep(2700);
  assert.equal(h.$('#netWait').hidden, false);
  assert.match(h.text('#netWait'), /Изчаква се базата данни… Компютърът PC-2 \(Мария\) прави „внос на данни“ от \d\d:\d\d/);
  release({ ok: true, data: 1 });
  assert.equal(await pending, 1);
  assert.equal(h.$('#netWait').hidden, true);
  emit('net:status', shared());
});

test('5: преди възстановяване от копие — въпрос, ако други компютри са свързани', async () => {
  emit('net:status', shared({ others: [{ id: 'a', host: 'PC-2', user: 'Мария', version: '2.4.96', seen: NOW, op: null }] }));
  h.hooks.confirmAnswer = false;
  const n = h.hooks.confirms.length;
  const c = h.stats.calls.length;
  await h.window.restoreBackupFromList('/няма/копие.db');
  assert.match(h.hooks.confirms[n], /С общата база в момента работят и други компютри[\s\S]*PC-2 \(Мария\)[\s\S]*Възстановяването от копие засяга и тях/);
  assert.ok(!h.stats.calls.slice(c).some(x => /^backup:restore/.test(x.channel)), 'при „Отказ“ нищо не тръгва');
  h.hooks.confirmAnswer = true;
  emit('net:status', shared());
});

test('7: друг компютър обнови базата — лента, която не се скрива, с бутон към обновлението', async () => {
  emit('db:schemaNewer', { version: 21, installerDir: 'Z:\\InvLib\\invlib-obnovyavane' });
  assert.match(h.text('#netBanner'), /Друг компютър обнови общата база до по-нова версия/);
  assert.ok([...h.$('#netBanner').querySelectorAll('button')].some(b => /Отвори обновлението/.test(b.textContent)));
  // Нито смяна на раздел, нито промяна от друг компютър не я сменят.
  await h.go('books');
  emit('db:externalChange', { count: 1, items: [{ ts: NOW, user: 'Иван', action: 'Нов документ', detail: '' }] });
  assert.match(h.text('#netBanner'), /по-нова версия/);
  assert.equal(h.errors.length, 0, h.errors.map(String).join('\n'));
});
