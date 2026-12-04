'use strict';
/* v2.4.89 — ТОМЪТ И СТРАНИЦИТЕ В ОНЛАЙН КАТАЛОГА.
   =====================================================================
   „Том / част“ и „Страници“ се попълват в картата на книгата, но katalog.json
   не ги носеше: SELECT-ът на товара не теглеше b.volume и b.pages, а
   publicBookFields нямаше ключове за тях. Многотомно издание излизаше на сайта
   като ЕДНО заглавие с всички екземпляри на всички томове заедно — читателят
   не можеше да разбере дали има том 2 на рафта.
     А) истинският main.js: katalog.json носи `vol` и `pg` — само когато са
        попълнени (празен ключ на всеки ред са излишни байтове за посетителя);
     Б) страницата на сайта (site/page-katalog.html) в jsdom: всеки том е
        отделно заглавие със своя наличност, томът стои след заглавието, а
        картата показва „Том / част“ и „Страници“. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startMainApp } = require('./helpers/main-app.js');
const E = require('./helpers/e2e-app.js');

const app = startMainApp();
let db;
test.before(async () => {
  await app.ready();
  db = require('better-sqlite3')(path.join(app.userData, 'library.db'));
});
test.after(() => {
  try { db && db.close(); } catch (e) { /* при спиране няма какво да поправяме */ }
  app.stop();
});

test('А: katalog.json носи том (`vol`) и страници (`pg`) — само попълнените, без интервали', async () => {
  const dir = path.join(app.dir, 'katalog');
  fs.mkdirSync(dir, { recursive: true });
  db.prepare('UPDATE settings SET catalog_folder = ? WHERE id = 1').run(dir);
  const add = (inv, title, volume, pages) => {
    const id = db.prepare("INSERT INTO books (inv_number, title, author, status, volume, pages) VALUES (?, ?, 'Талев, Димитър', 'наличен', ?, ?)")
      .run(inv, title, volume, pages).lastInsertRowid;
    db.prepare('INSERT INTO inventory (book_id, quantity) VALUES (?, 1)').run(id);
  };
  add(41, 'Железният светилник', null, ' 452 ');
  add(42, 'Съчинения', '1', '320');
  add(43, 'Съчинения', ' 2 ', 'XII, 288');
  add(44, 'Без том и страници', '', '   ');
  assert.equal((await app.invoke('catalog:writeNow')).ok, true);
  const text = fs.readFileSync(path.join(dir, 'katalog.json'), 'utf8');
  const byInv = Object.fromEntries(JSON.parse(text).items.map(i => [i.inv, i]));
  assert.equal(byInv[41].pg, '452');
  assert.ok(!('vol' in byInv[41]), 'без том — без ключ');
  assert.equal(byInv[42].vol, '1'); assert.equal(byInv[42].pg, '320');
  assert.equal(byInv[43].vol, '2'); assert.equal(byInv[43].pg, 'XII, 288');
  assert.ok(!('vol' in byInv[44]) && !('pg' in byInv[44]), 'празни и само интервали не излизат');
  // Останалите ключове — непокътнати.
  for (const k of ['inv', 't', 'a', 'av', 'i', 'g']) assert.ok(k in byInv[42], 'ключ ' + k);
});

/* ---------------- Б) страницата ---------------- */
const PAGE = path.join(__dirname, '..', '..', 'site', 'page-katalog.html');
/* v2.4.94: страницата е общ шаблон без адрес на конкретна библиотека — тестът
   я настройва така, както го прави InvLib („Страница за сайта…“). */
function configured(html, cfg) {
  return html.replace(/(<script type="application\/json" id="katCfg">)[\s\S]*?(<\/script>)/,
    (m, a, b) => a + JSON.stringify(Object.assign({ ghUser: 'biblioteka', ghRepo: 'katalog', ghBranch: 'main' }, cfg || {})) + b);
}
const GH = 'https://raw.githubusercontent.com/biblioteka/katalog/main/katalog.json';
async function openPage(cat) {
  const { JSDOM } = require('jsdom');
  const dom = new JSDOM(configured(fs.readFileSync(PAGE, 'utf8')), {
    runScripts: 'dangerously', url: 'https://localhost/', pretendToBeVisual: true,
    beforeParse(w) {
      Object.defineProperty(w, 'localStorage', { value: { getItem: () => null, setItem: () => {}, removeItem: () => {} }, configurable: true });
      w.fetch = (url) => url.startsWith(GH)
        ? Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(JSON.parse(JSON.stringify(cat))) })
        : Promise.reject(new Error('няма резервен път в този тест'));
      w.scrollTo = () => {};
      w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {} });
    }
  });
  const d = dom.window.document;
  const t0 = Date.now();
  while (!/Каталогът е актуален/.test((d.getElementById('katFt') || {}).innerHTML || '')) {
    if (Date.now() - t0 > 20000) throw new Error('страницата не се зареди');
    await E.sleep(20);
  }
  return dom;
}
const it = (o) => Object.assign({ a: 'Вазов, Иван', s: '', c: 'София', p: 'Български писател', y: '1955', v: 'книга', l: 'български',
  u: '821.163.2', g: '', o: 'за възрастни', k: '', n: '', cv: '', av: 1, d: '2020-01-01' }, o);
const CAT = {
  generated: '2026-11-29',
  items: [
    it({ inv: 1, t: 'Събрани съчинения', vol: '1', pg: '412', av: 0 }),
    it({ inv: 2, t: 'Събрани съчинения', vol: '1', pg: '412', av: 1 }),
    it({ inv: 3, t: 'Събрани съчинения', vol: '2', pg: '380', av: 0 }),
    it({ inv: 4, t: 'Събрани съчинения', vol: 'ч. 3', pg: 'XII, 288', av: 1 }),
    it({ inv: 5, t: 'Под игото', pg: '512' }),
    it({ inv: 6, t: 'Чичовци' })
  ]
};

test('Б: всеки том е отделно заглавие със своя наличност; томът е след заглавието; картата казва том и страници', async () => {
  const dom = await openPage(CAT);
  const d = dom.window.document;
  d.getElementById('katAllBtn').click();
  await E.sleep(30);
  const rows = Array.from(d.querySelectorAll('#katR .kat-row'));
  const byT = Object.fromEntries(rows.map(r => [r.querySelector('.kat-row-t').textContent, r]));
  for (const t of ['Събрани съчинения, т. 1', 'Събрани съчинения, т. 2', 'Събрани съчинения, ч. 3', 'Под игото', 'Чичовци']) {
    assert.ok(byT[t], 'липсва ред „' + t + '“ — има: ' + Object.keys(byT).join(' | '));
  }
  assert.equal(rows.length, 5, 'том 1 (два екземпляра) е ЕДНО заглавие; трите тома — три');
  assert.match(byT['Събрани съчинения, т. 1'].textContent, /2 екземпляра/);
  assert.match(byT['Събрани съчинения, т. 1'].textContent, /1 наличен/);

  const card = (t) => { byT[t].click(); return d.getElementById('katDr'); };
  const kv = (dr) => Object.fromEntries(Array.from(dr.querySelectorAll('.kat-kv dt')).map(dt => [dt.textContent, dt.nextElementSibling.textContent]));
  let dr = card('Събрани съчинения, т. 2');
  assert.equal(dr.querySelector('h2').textContent, 'Събрани съчинения, т. 2');
  assert.equal(kv(dr)['Том / част'], 'т. 2');
  assert.equal(kv(dr)['Страници'], '380 с.');
  assert.match(dr.textContent, /заета/, 'том 2 е зает — наличността не е смесена с том 1');
  dr = card('Събрани съчинения, ч. 3');
  assert.equal(kv(dr)['Том / част'], 'ч. 3', 'изписаното различно от число остава както е');
  assert.equal(kv(dr)['Страници'], 'XII, 288');
  dr = card('Под игото');
  assert.ok(!('Том / част' in kv(dr)), 'без том — без ред');
  assert.equal(kv(dr)['Страници'], '512 с.');
  dr = card('Чичовци');
  assert.ok(!('Страници' in kv(dr)) && !('Том / част' in kv(dr)), 'стар katalog.json без ключовете — без празни редове');
  dom.window.close();
});
