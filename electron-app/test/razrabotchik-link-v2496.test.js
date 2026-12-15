/* Връзка към сайта на разработчика (v2.4.96, по искане на автора).
   Знакът на разработчика в лентата и в „Настройки“ → „Помощ и обратна връзка“
   води към https://phdigital.eu/. Връзката работи САМО ако адресът е ТОЧНО в
   ALLOWED_EXTERNAL_URLS в main.js — иначе setWindowOpenHandler тихо отказва
   (същата жалба като v2.4.57 за invlib.com). Тук се проверяват и трите места
   заедно, и реалният handler през startMainApp. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const APP_DIR = path.join(__dirname, '..');
const SRC = (f) => fs.readFileSync(path.join(APP_DIR, f), 'utf8');
const URL_DEV = 'https://phdigital.eu/';

test('phdigital.eu е в изричния списък на main.js, наред с invlib.com', () => {
  const m = SRC('main.js').match(/const ALLOWED_EXTERNAL_URLS = new Set\(\[([^\]]*)\]\)/);
  assert.ok(m);
  const urls = [...m[1].matchAll(/'([^']*)'/g)].map(x => x[1]);
  assert.deepEqual(urls.sort(), ['https://invlib.com/', URL_DEV].sort());
});

test('„Настройки“ показва сайта на разработчика и знакът води натам; адресът съвпада със списъка', () => {
  const s = SRC('src/views/settings.js');
  const c = s.match(/const DEV_AUTHOR_URL = '([^']+)';/);
  assert.ok(c, 'DEV_AUTHOR_URL е константа');
  assert.equal(c[1], URL_DEV, 'точно същият адрес като в main.js — иначе линкът не отваря нищо');
  assert.match(s, /Сайт на разработчика:\s*<a href="\$\{esc\(DEV_AUTHOR_URL\)\}" target="_blank" rel="noopener">/);
  assert.match(s, /<div class="devCredit"><a href="\$\{esc\(DEV_AUTHOR_URL\)\}" target="_blank" rel="noopener"/);
});

test('знакът в лентата е връзка към същия адрес (target=_blank, rel=noopener)', () => {
  const h = SRC('src/index.html');
  const a = h.match(/<a class="devLogoLink" href="([^"]+)" target="_blank" rel="noopener"[^>]*><img class="devLogo"/);
  assert.ok(a, 'знакът е обвит във връзка');
  assert.equal(a[1], URL_DEV);
});

test('реалният setWindowOpenHandler праща phdigital.eu към браузъра, а близки адреси — не', async () => {
  const { startMainApp } = require('./helpers/main-app');
  const app = startMainApp();
  test.after(() => app.stop());
  await app.ready();
  const handler = app.windowOpenHandler;
  const before = app.shellCalls.length;
  assert.deepEqual(handler({ url: URL_DEV }), { action: 'deny' }, 'никога нов прозорец на приложението');
  assert.deepEqual(app.shellCalls.slice(before), [URL_DEV]);
  for (const bad of ['http://phdigital.eu/', 'https://phdigital.eu.evil.example/', 'https://phdigital.eu/?d=x', 'https://evil.phdigital.eu/']) {
    const b = app.shellCalls.length;
    assert.deepEqual(handler({ url: bad }), { action: 'deny' });
    assert.deepEqual(app.shellCalls.slice(b), [], bad + ' не бива да стига до браузъра');
  }
});
