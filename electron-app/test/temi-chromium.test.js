'use strict';
/* Нова визуална система (етапи 1–2): „Модерна светла“ (тема 8) и „Тъмна“
   (тема 9) — В ИСТИНСКИ CHROMIUM, с истинския main.js и примерни данни.
   ====================================================================
   jsdom не изчислява стилове, затова контрастът и печатът се мерят тук:
     • ВСИЧКИТЕ 24 екрана и 15 прозореца + известията: всеки видим текст се
       мери спрямо истинския си фон (с наслагването на полупрозрачните
       подложки и прозрачността на родителите) — WCAG AA, 4,5:1 за обикновен
       текст и 3:1 за едър. Така се хващат местата, които основният стил пише
       с цвят, мислен за светла хартия (при първото пускане на тъмната тема:
       заглавията на разделите в „Настройки“ — 1,03:1; номерата в класацията;
       мострата на етикет);
     • в тъмната тема печатът (#printArea при @media print), листът в прегледа
       преди печат и мострите на етикети остават бели с тъмно мастило;
     • полетата за писане са тъмни (основният стил им слага зашито #fff);
     • класическият стил не носи модерната форма, а новите — я носят.
   Пропуска се, ако на машината няма Chromium. */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path'), fs = require('fs');
const { startMainApp } = require('./helpers/main-app');
const E = require('./helpers/e2e-app');
const Database = require('better-sqlite3');

const APP = path.join(__dirname, '..');
function findChromium() {
  const cands = [process.env.PECHAT_PLAYWRIGHT, 'playwright', '/opt/node22/lib/node_modules/playwright'];
  let pw = null;
  for (const p of cands.filter(Boolean)) { try { pw = require(p); break; } catch (e) { /* следващият път */ } }
  const exe = [process.env.PECHAT_CHROMIUM, '/opt/pw-browsers/chromium'].filter(Boolean).find(p => fs.existsSync(p));
  return pw && exe ? { pw, exe } : null;
}
const CH = findChromium();
const SKIP = !CH ? 'няма playwright/Chromium на машината (PECHAT_CHROMIUM)' : false;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

/* Мери всеки видим текст под rootSel; връща провалите като четими редове.
   Градиентът не се мери (няма един цвят) — освен на body, където под него
   стои --paper. Мострите на етикети/карти и SVG графиките имат свой фон. */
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

const MODALS = ['bookForm()', 'bookForm(1)', 'readerForm()', 'readerForm(1)', 'accountModal(1)', 'acqForm()', 'actForm()',
  'chronicleForm()', 'analyticForm()', 'periodicalForm()', 'mzsForm()', 'chooseEmployeeModal()', 'bookCopyForm(1)',
  "dnevnikDayForm(new Date().toISOString().slice(0, 10))", "askConfirm('Проба на потвърждение', {})",
  'readerForm(11)', 'readerAge14Dialog(11)', // v2.4.96 (Н2): картонът на навършило 14 г. дете и „Смени категорията“
  'openReminders()', 'openNoticeLog()', // v2.4.96 (Н7): „Напомняния“ (с бутона за регистъра) и „Регистър на напомнянията“
  "toast('Проба: записано', 'ok')", "toast('Проба: внимание', 'warn')", "toast('Проба: грешка', 'err')"];

test('Chromium: новите теми — контраст навсякъде, бял печат в тъмната тема, тъмни полета', { skip: SKIP, timeout: 300000 }, async () => {
  const app = startMainApp(); await app.ready();
  const db = new Database(path.join(app.userData, 'library.db'));
  const T = E.today();
  db.prepare("UPDATE settings SET lib_name='Библиотека', org='НЧ „Просвета – 1900“', place='с. Примерно' WHERE id=1").run();
  const ins = db.prepare("INSERT INTO books (inv_number,title,author,year,udk,price,register_date,status,status_date,department,language) VALUES (?,?,?,?,?,?,?,?,?,?,?)");
  const insI = db.prepare('INSERT INTO inventory (book_id, quantity) VALUES (?, 1)');
  const insR = db.prepare("INSERT INTO readers (name, card_no, category, status, gdpr_consent, registered_at, phone) VALUES (?,?,?,?,1,?,?)");
  const insL = db.prepare('INSERT INTO loans (reader_id, book_id, date_out, date_due, date_in) VALUES (?,?,?,?,?)');
  db.transaction(() => {
    for (let i = 1; i <= 60; i++) {
      insI.run(ins.run(i, 'Заглавие ' + i, 'Автор ' + (i % 9), String(1980 + i % 40), i % 4 ? '821.163.2-31' : '821.111-93', 5 + i % 7,
        E.addDays(T, -(i * 5)), 'наличен', T, i % 4 ? 'за възрастни' : 'за деца', 'български').lastInsertRowid);
    }
    for (let i = 1; i <= 10; i++) insR.run('Читател Пробен ' + i, 'Ч-' + String(i).padStart(4, '0'), i % 3 ? 'възрастен' : 'дете', 'активен', E.addDays(T, -i * 30), '0888 10000' + i);
    /* v2.4.96 (Н2): дете, навършило 14 г. (№ 11 — с онлайн достъп и гарант, за
       прозореца „Смени категорията“), и дете без дата на раждане (№ 12) — за
       реда/плочката на таблото, бележката и етикетите в „Читатели“. */
    db.prepare(`INSERT INTO readers (name, card_no, category, status, gdpr_consent, registered_at, phone, birth_date,
        guarantor_name, guarantor_relation, guarantor_phone, online_consent, online_consent_date)
      VALUES ('Дете Пораснало', 'Ч-0011', 'дете до 14 г.', 'активен', 1, ?, '0888 100011', ?, 'Родител Пробен', 'родител', '0888 200011', 1, ?)`)
      .run(E.addDays(T, -400), String(Number(T.slice(0, 4)) - 15) + '-01-15', E.addDays(T, -300));
    insR.run('Дете Бездатово', 'Ч-0012', 'дете до 14 г.', 'активен', E.addDays(T, -60), '0888 100012');
    for (let i = 1; i <= 40; i++) { const out = E.addDays(T, -(i * 4)); insL.run(1 + i % 10, 1 + (i * 7) % 55, out, E.addDays(out, 30), i % 5 ? E.addDays(out, 9) : null); }
    /* Днес е почивен ден — бележката „·затв.“ върху маркирания днешен ред в
       Дневника се мери ВИНАГИ, не само когато тестът се падне на празник
       (така беше открита: CI на 24 декември, 1,02:1 в тема 8). */
    db.prepare('INSERT OR IGNORE INTO calendar_closed (date, reason) VALUES (?, ?)').run(T, 'проба');
  })();
  db.close();

  let inflight = 0;
  const browser = await CH.pw.chromium.launch({ executablePath: CH.exe, args: ['--no-sandbox', '--allow-file-access-from-files'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 } });
    await ctx.exposeBinding('__ipc', async (src, ch, args) => {
      inflight++;
      try { const r = await app.invoke(ch, ...(args || [])); return r === undefined ? null : JSON.parse(JSON.stringify(r)); }
      finally { inflight--; }
    });
    await ctx.addInitScript((tbl) => {
      const api = {};
      for (const [ns, ms] of Object.entries(tbl)) {
        api[ns] = {};
        for (const [m, spec] of Object.entries(ms)) {
          if (spec.channel) api[ns][m] = (...a) => window.__ipc(spec.channel, a);
          else if (spec.kind === 'listener') api[ns][m] = () => {};
          else api[ns][m] = (f) => (f && f.path) || '';
        }
      }
      window.api = api;
    }, E.preloadTable());
    const pg = await ctx.newPage();
    const errs = [];
    pg.on('pageerror', e => errs.push(e.message));
    await pg.goto('file://' + path.join(APP, 'src', 'index.html'));
    await pg.waitForFunction(() => typeof VIEW !== 'undefined' && document.querySelector('#view').children.length > 0, null, { timeout: 30000 });
    /* Тихо = няма заявки към main.js И няма текуща анимация: плочките влизат с
       избледняване, а по време на него текстът е полупрозрачен и мерен би
       изглеждал блед (първото пускане отчете 2,43:1 за плочка в средата на анимацията). */
    const quiet = async () => {
      let q = 0; while (q < 4) { await sleep(40); q = inflight ? 0 : q + 1; }
      await pg.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running'), null, { timeout: 5000 }).catch(() => {});
      await sleep(60);
    };
    const routes = await pg.evaluate(() => Object.keys(TITLES));
    assert.ok(routes.length >= 24, 'всички екрани: ' + routes.length);

    // Класическият стил — без модерната форма.
    await pg.evaluate(() => setTheme('7')); await quiet();
    assert.equal(await pg.evaluate(() => document.documentElement.dataset.shape || ''), '');

    for (const id of ['8', '9']) {
      await pg.evaluate((t) => setTheme(t), id); await quiet();
      assert.deepEqual(await pg.evaluate(() => [document.documentElement.dataset.theme, document.documentElement.dataset.shape]), [id, 'modern']);
      const fails = []; let measured = 0;
      for (const v of routes) {
        await pg.evaluate((x) => { location.hash = '#' + x; }, v);
        await pg.waitForFunction((x) => VIEW === x && !document.querySelector('#view .viewLoading'), v, { timeout: 20000 });
        await quiet();
        const r = await pg.evaluate(AUDIT, '#app');
        measured += r.n;
        for (const b of r.bad) fails.push(`тема ${id}, „${v}“: ${b}`);
      }
      for (const m of MODALS) {
        await pg.evaluate((x) => { (0, eval)(x); }, m);
        await quiet();
        for (const root of ['#veil', '#veil2', '#veilC', '#toasts', '#toastsTop']) {
          const r = await pg.evaluate(AUDIT, root);
          measured += r.n;
          for (const b of r.bad) fails.push(`тема ${id}, ${m}: ${b}`);
        }
        await pg.evaluate(() => {
          try { closeModal(); } catch (e) { /* няма отворен */ }
          try { closeModal2(); } catch (e) { /* няма отворен втори слой (v2.4.96: „Смени категорията“ е в него) */ }
          document.querySelectorAll('#modalC button').forEach(b => /Отказ|Не/.test(b.textContent) && b.click());
          document.querySelectorAll('#toasts > *, #toastsTop > *').forEach(t => t.remove());
        });
        await quiet();
      }
      assert.ok(measured > 3000, `тема ${id}: измерени са ${measured} текста — проверката наистина е минала по екраните`);
      assert.deepEqual(fails, [], `тема ${id}: текст под прага на WCAG AA`);
    }

    // Тъмната тема: полетата са тъмни, листовете — бели.
    await pg.evaluate(() => setTheme('9')); await quiet();
    await pg.evaluate(() => { location.hash = '#labels'; });
    await pg.waitForFunction(() => VIEW === 'labels'); await quiet();
    const look = await pg.evaluate(() => {
      const css = (sel, p) => { const e = document.querySelector(sel); return e ? getComputedStyle(e)[p] : null; };
      return {
        body: getComputedStyle(document.body).backgroundColor,
        input: css('#view .field input, #view .toolbar input, #view input.scan', 'backgroundColor'),
        sample: css('#view .paperSheet', 'color')
      };
    });
    assert.equal(look.body, 'rgb(14, 19, 34)', 'тъмна хартия');
    assert.notEqual(look.input, 'rgb(255, 255, 255)', 'полето за писане не е бяло петно');
    assert.equal(look.sample, 'rgb(27, 24, 19)', 'мострата на етикет е с тъмно мастило върху бяло');

    await pg.evaluate(() => printReaderCard(1)); await quiet();
    const sheet = await pg.evaluate(() => {
      const s = document.querySelector('#ppSheet');
      const h = s && s.querySelector('h1,h2,b,td');
      return s && { bg: getComputedStyle(s).backgroundColor, ink: getComputedStyle(s).color, text: h ? getComputedStyle(h).color : null };
    });
    assert.ok(sheet, 'прегледът преди печат е отворен');
    assert.equal(sheet.bg, 'rgb(255, 255, 255)', 'листът в прегледа е бял');
    assert.equal(sheet.ink, 'rgb(27, 24, 19)', 'и мастилото е тъмно');
    assert.notEqual(sheet.text, 'rgb(233, 236, 248)', 'текстът в документа не е светлото мастило на тъмната тема');

    // Самият печат: #printArea при @media print.
    await pg.evaluate(() => { const a = document.querySelector('#printArea'); a.innerHTML = '<div class="pdoc"><h2>Проба</h2><table><tr><th>А</th><td>Б</td></tr></table></div>'; });
    await pg.emulateMedia({ media: 'print' });
    const pr = await pg.evaluate(() => {
      const a = document.querySelector('#printArea');
      const cs = getComputedStyle(a);
      return { ink: cs.color, paper: cs.getPropertyValue('--paper').trim(), h2: getComputedStyle(a.querySelector('h2')).color, td: getComputedStyle(a.querySelector('td')).color,
        body: getComputedStyle(document.body).backgroundColor };
    });
    await pg.emulateMedia({ media: 'screen' });
    assert.equal(pr.ink, 'rgb(27, 24, 19)', 'печатът е с тъмно мастило');
    assert.equal(pr.paper.toUpperCase(), '#FFFFFF', 'и върху бяла хартия');
    assert.equal(pr.body, 'rgb(255, 255, 255)');
    for (const c of [pr.h2, pr.td]) assert.notEqual(c, 'rgb(233, 236, 248)', 'никой текст в документа не е светъл');

    // Етап 5: „Книги“ → „Плочки“ — истинска решетка от карти, с четим текст и в двете теми.
    for (const id of ['8', '9']) {
      await pg.evaluate((t) => setTheme(t), id); await quiet();
      await pg.evaluate(() => { location.hash = '#books'; });
      await pg.waitForFunction(() => VIEW === 'books' && document.querySelector('#bBody tr[data-id]')); await quiet();
      await pg.evaluate(() => setBooksView('tiles')); await quiet();
      const lay = await pg.evaluate(() => {
        const rows = [...document.querySelectorAll('#bBody tr[data-id]')].slice(0, 6).map(r => r.getBoundingClientRect());
        const first = document.querySelector('#bBody tr[data-id]');
        return { tops: rows.map(r => Math.round(r.top)), w: rows[0].width,
          tableW: document.querySelector('table.bkTable').getBoundingClientRect().width,
          band: getComputedStyle(first, '::before').content, cls: first.dataset.cls,
          thead: getComputedStyle(document.querySelector('table.bkTable th:nth-child(2)')).display };
      });
      assert.ok(lay.tops[0] === lay.tops[1], `тема ${id}: първите плочки са в един ред (${lay.tops.join(', ')})`);
      assert.ok(lay.w < lay.tableW / 2, `тема ${id}: плочката е част от ширината (${Math.round(lay.w)} от ${Math.round(lay.tableW)})`);
      assert.equal(lay.band, '"8 · Език. Литература"', 'ивицата носи името на класа по УДК');
      assert.equal(lay.thead, 'none', 'заглавният ред на колоните е скрит — остава само „Избери всички“');
      const r = await pg.evaluate(AUDIT, '#app');
      assert.deepEqual(r.bad, [], `тема ${id}, „Плочки“: текст под прага`);
      await pg.evaluate(() => setBooksView('table'));
    }

    // Етап 3: „Системна“ следва prefers-color-scheme — и при смяна на живо.
    await pg.emulateMedia({ colorScheme: 'dark' });
    await pg.evaluate(() => setTheme('system')); await quiet();
    assert.deepEqual(await pg.evaluate(() => [document.documentElement.dataset.theme, document.documentElement.dataset.shape]), ['9', 'modern']);
    await pg.emulateMedia({ colorScheme: 'light' }); await quiet();
    assert.equal(await pg.evaluate(() => document.documentElement.dataset.theme), '8', 'Windows светъл → „Модерна светла“, без рестарт');

    // Етап 3: размер на интерфейса и на текста — истинските изчислени стойности.
    await pg.evaluate(() => { location.hash = '#books'; });
    await pg.waitForFunction(() => VIEW === 'books' && document.querySelector('#bBody tr')); await quiet();
    const metric = () => pg.evaluate(() => {
      const td = document.querySelector('#bBody tr td:nth-child(3)'), cs = getComputedStyle(td);
      return { pad: cs.paddingTop, font: getComputedStyle(td.closest('table')).fontSize };
    });
    const base = await metric();
    await pg.evaluate(() => setUiPref('density', 'compact'));
    const compact = await metric();
    await pg.evaluate(() => setUiPref('density', 'comfy'));
    const comfy = await metric();
    assert.ok(parseFloat(compact.pad) < parseFloat(base.pad) && parseFloat(base.pad) < parseFloat(comfy.pad),
      `редовете: компактен ${compact.pad} < стандартен ${base.pad} < просторен ${comfy.pad}`);
    await pg.evaluate(() => setUiPref('text', 'xlarge'));
    const big = await metric();
    assert.equal(parseFloat(big.font), Math.round(parseFloat(base.font) * 1.2 * 100) / 100, 'текстът в таблицата е 1,2 пъти');
    await pg.evaluate(() => { setUiPref('density', 'normal'); setUiPref('text', 'normal'); });
    assert.deepEqual(await metric(), base, 'връщането на „Стандартен/Нормален“ възстановява точно');

    // Етап 3: изключени анимации — смяната на раздел и известието не се движат, но известието пак си отива.
    await pg.evaluate(() => setUiPref('motion', 'off'));
    await pg.evaluate(() => { location.hash = '#readers'; });
    await pg.waitForFunction(() => VIEW === 'readers' && document.querySelector('#rBody tr'));
    const running = await pg.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' &&
      (a.effect && a.effect.getTiming ? Number(a.effect.getTiming().duration) > 5 : true)).length);
    assert.equal(running, 0, 'нито една видима анимация при изключени анимации');
    await pg.evaluate(() => toast('Проба', 'ok'));
    await pg.waitForFunction(() => !document.querySelector('#toasts > *'), null, { timeout: 15000 });
    await pg.evaluate(() => setUiPref('motion', 'on'));

    assert.deepEqual(errs, [], 'грешки в страницата');
  } finally {
    await browser.close();
    app.stop();
  }
});
