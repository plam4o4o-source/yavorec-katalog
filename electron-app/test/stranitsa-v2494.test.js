'use strict';
/* v2.4.94 — СТРАНИЦАТА НА КАТАЛОГА Е ОБЩ ШАБЛОН.
   =====================================================================
   site/page-katalog.html носеше вградени името, адреса и хранилището на една
   библиотека, плюс три демонстрационни записа. Всяка друга библиотека трябваше
   да ги търси и сменя в кода. Сега:
     • в страницата няма данни на конкретна библиотека;
     • адресът се сглобява от блока katCfg (потребител/хранилище/клон в GitHub);
     • името и мястото идват от katalog.json (org/library, place);
     • InvLib извежда готовата страница („Онлайн каталог“ → „Страница за сайта…“). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { buildKatalogPage, pageConfig, templatePath } = require('../katalog-page');
const E = require('./helpers/e2e-app');

const PAGE = path.join(__dirname, '..', '..', 'site', 'page-katalog.html');
const TEMPLATE = fs.readFileSync(PAGE, 'utf8');

test('в шаблона няма данни на конкретна библиотека и няма вграден каталог', () => {
  /* Кирилицата — с изрични главни/малки: /i в JS не е проблем, но тук нарочно се
     изброяват и формите, които се срещаха („Яворец и Габровско“ на плочката). */
  for (const re of [/[Яя]ворец/, /yavorec/i, /plam4o4o/i, /chyavorec/i, /Левски/, /1922/, /Габров/, /читалище/i]) {
    assert.doesNotMatch(TEMPLATE, re, 'шаблонът съдържа ' + re);
  }
  assert.doesNotMatch(TEMPLATE, /var STATIC\s*=|STATIC_GEN/, 'вграденият демо каталог е махнат');
  assert.doesNotMatch(TEMPLATE, /raw\.githubusercontent\.com\/[A-Za-z0-9-]+\//, 'нито един вграден адрес на хранилище');
  assert.match(TEMPLATE, /<script type="application\/json" id="katCfg">\{"ghUser":"","ghRepo":"","ghBranch":"main"\}<\/script>/);
  assert.match(TEMPLATE, /<title>Електронен каталог<\/title>/);
});

test('InvLib попълва шаблона: настройката и заглавието; името се екранира, „<“ не затваря скрипта', () => {
  const html = buildKatalogPage(TEMPLATE, { gh_user: 'biblioteka-x', gh_repo: 'katalog.data', gh_branch: 'main', org: 'НЧ „Светлина“ & <b>' });
  assert.match(html, /id="katCfg">\{"ghUser":"biblioteka-x","ghRepo":"katalog\.data","ghBranch":"main"\}<\/script>/);
  assert.match(html, /<title>Електронен каталог – НЧ „Светлина“ &amp; &lt;b&gt;<\/title>/);
  assert.equal(html.length - TEMPLATE.length < 200, true, 'останалото е непокътнато');
  // Без org — lib_name; без нито едно — заглавието остава общо.
  assert.match(buildKatalogPage(TEMPLATE, { gh_user: 'a', gh_repo: 'b', lib_name: 'Библиотека Х' }), /<title>Електронен каталог – Библиотека Х<\/title>/);
  assert.match(buildKatalogPage(TEMPLATE, { gh_user: 'a', gh_repo: 'b' }), /<title>Електронен каталог<\/title>/);
  assert.equal(pageConfig({ gh_user: 'a', gh_repo: 'b', gh_branch: '' }).ghBranch, 'main');
});

test('InvLib отказва страница без хранилище или с име, което би излязло от адреса', () => {
  assert.throws(() => buildKatalogPage(TEMPLATE, { gh_user: '', gh_repo: 'katalog' }), /Попълнете „Потребител в GitHub“ и „Хранилище“/);
  assert.throws(() => buildKatalogPage(TEMPLATE, { gh_user: 'a', gh_repo: '' }), /Попълнете/);
  assert.throws(() => pageConfig({ gh_user: 'a/b', gh_repo: 'c' }), /не е валидно име/);
  assert.throws(() => pageConfig({ gh_user: 'a', gh_repo: '..' }), /не е валидно име/);
  assert.throws(() => pageConfig({ gh_user: 'a', gh_repo: 'c"><script>' }), /не е валидно име/);
  assert.throws(() => pageConfig({ gh_user: 'a', gh_repo: 'c', gh_branch: '../x' }), /не е валидно име/);
  assert.throws(() => buildKatalogPage('<html></html>', { gh_user: 'a', gh_repo: 'b' }), /няма блок с настройки/);
});

test('шаблонът се намира: при разработка — site/, в пакета — resources/', () => {
  assert.equal(templatePath({ isPackaged: false }), PAGE);
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  assert.deepEqual(pkg.build.extraResources, [{ from: '../site/page-katalog.html', to: 'page-katalog.html' }]);
  assert.ok(pkg.build.files.includes('katalog-page.js'), 'модулът влиза в пакета');
});

/* ---------------- страницата в браузър (jsdom) ---------------- */
async function openPage(html, fetchImpl) {
  const { JSDOM } = require('jsdom');
  const urls = [];
  const dom = new JSDOM(html, {
    runScripts: 'dangerously', url: 'https://localhost/', pretendToBeVisual: true,
    beforeParse(w) {
      Object.defineProperty(w, 'localStorage', { value: { getItem: () => null, setItem: () => {}, removeItem: () => {} }, configurable: true });
      w.fetch = (u) => { urls.push(u); return fetchImpl(u); };
      w.scrollTo = () => {};
      w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {} });
    }
  });
  const d = dom.window.document;
  const t0 = Date.now();
  while (d.getElementById('katFt').getAttribute('data-done') !== '1') {
    if (Date.now() - t0 > 60000) throw new Error('страницата не завърши');
    await E.sleep(20);
  }
  return { dom, d, urls };
}

test('ненастроена страница: казва какво да се попълни и не тегли нищо', async () => {
  const { dom, d, urls } = await openPage(TEMPLATE, () => Promise.reject(new Error('не бива')));
  assert.deepEqual(urls, [], 'без настройка — нито една заявка');
  assert.match(d.getElementById('katFt').textContent, /Страницата на каталога още не е настроена/);
  assert.match(d.getElementById('katFt').textContent, /Страница за сайта…/);
  assert.equal(d.getElementById('katLib').textContent, '');
  dom.window.close();
});

test('настроена страница: тегли от своето хранилище; името и мястото идват от katalog.json', async () => {
  const html = buildKatalogPage(TEMPLATE, { gh_user: 'biblioteka-x', gh_repo: 'katalog-data', gh_branch: 'main' });
  const cat = { generated: '2026-12-04', org: 'НЧ „Светлина – 1900“', library: 'Библиотека', place: 'с. Примерно',
    items: [{ inv: 1, t: 'Под игото', a: 'Вазов, Иван', av: 1, v: 'книга', l: 'български', o: 'за възрастни', u: '8', d: '2020-01-01' }] };
  const { dom, d, urls } = await openPage(html, (u) => u === 'https://raw.githubusercontent.com/biblioteka-x/katalog-data/katalog/katalog.json'
    ? Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(cat) })
    : Promise.reject(new Error('друг адрес: ' + u)));
  assert.deepEqual(urls, ['https://raw.githubusercontent.com/biblioteka-x/katalog-data/katalog/katalog.json']);
  assert.equal(d.getElementById('katLib').textContent, 'НЧ „Светлина – 1900“ · с. Примерно');
  assert.equal(d.title, 'Електронен каталог – НЧ „Светлина – 1900“');
  const ft = d.getElementById('katFt').textContent;
  assert.match(ft, /НЧ „Светлина – 1900“ · с\. Примерно/);
  assert.match(ft, /Каталогът е актуален към 04\.12\.2026 · 1 записа/);
  const ld = JSON.parse(d.getElementById('katLd').textContent);
  assert.equal(ld.name, 'Електронен каталог – НЧ „Светлина – 1900“');
  dom.window.close();
});

test('името от katalog.json не влиза като HTML; без нито един отговор — съобщение, без демо записи', async () => {
  const html = buildKatalogPage(TEMPLATE, { gh_user: 'a', gh_repo: 'b' });
  let r = await openPage(html, () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({
    generated: '2026-12-04', org: '<img src=x onerror="window.__x=1">', place: '<b>м</b>', items: [] }) }));
  assert.equal(r.d.querySelectorAll('img[src="x"], #katFt b').length, 0);
  assert.equal(r.dom.window.__x, undefined);
  assert.match(r.d.getElementById('katLib').textContent, /<img src=x/);
  r.dom.window.close();
  r = await openPage(html, () => Promise.reject(new Error('няма мрежа')));
  const ft = r.d.getElementById('katFt').textContent;
  assert.match(ft, /Няма връзка към живите данни в момента — опитайте отново след малко/);
  assert.doesNotMatch(ft, /актуален към/);
  assert.doesNotMatch(r.d.body.textContent, /Вазова|Светът е тайна|На острова на блаженните/, 'старият демо каталог го няма');
  r.dom.window.close();
});
