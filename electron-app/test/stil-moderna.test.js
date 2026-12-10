'use strict';
/* Нова визуална система, етап 1: стил „Модерна светла“ (тема 8) и картите за
 * избор на стил в „Настройки → Външен вид“.
 *
 * Какво пази този файл:
 *  - формата на новия стил не стига до печата и до прегледа преди печат —
 *    официалните документи излизат точно както досега;
 *  - правилата за форма не стават по-силни от основните (иначе биха смачкали
 *    тесните регистри като инвентарната книга);
 *  - белият текст върху градиента на основния бутон се чете в двата му края;
 *  - съществуващите инсталации остават на класическия стил, а картата
 *    „Класическа“ връща гама, не стил по подразбиране за всички;
 *  - превключването е на място, без да пречертава формата.
 * Цветовите прагове на самата тема 8 се проверяват заедно с другите теми в
 * fixes-theme-contrast.test.js, docs-v2454.test.js и audit-v2444.test.js. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const CSS = fs.readFileSync(path.join(__dirname, '..', 'src', 'style.css'), 'utf8');
const CORE = fs.readFileSync(path.join(__dirname, '..', 'src', 'views', 'core.js'), 'utf8');
const noComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');

function relLum(hex) {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const lin = c => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
const contrast = (a, b) => { const x = relLum(a), y = relLum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

/** Правилата за форма на тема 8 — всичко извън цветовия ѝ блок. */
function shapeRules() {
  const css = noComments(CSS);
  const start = css.indexOf('@media screen{\n  :where(html[data-theme="8"]');
  assert.ok(start > 0, 'правилата за форма на тема 8 стоят в @media screen');
  let depth = 0, i = css.indexOf('{', start);
  for (; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) break;
  }
  return { start, body: css.slice(start, i + 1), all: css };
}

test('тема 8: всяко правило за форма е само за екрана и под :where(...) — без добавена тежест', () => {
  const { body, all } = shapeRules();
  const selectors = [...body.matchAll(/(?:^|\})\s*([^{}@]+)\{/g)].map(m => m[1].trim()).filter(Boolean);
  assert.ok(selectors.length > 15, 'правилата са намерени: ' + selectors.length);
  for (const sel of selectors) {
    assert.match(sel, /^:where\(html\[data-theme="8"\]/, 'правилото не е под :where(...): ' + sel);
  }
  // Извън @media screen тема 8 има само цветовия си блок.
  const outside = all.replace(body, '');
  const stray = [...outside.matchAll(/html\[data-theme="8"\][^{]*\{/g)].map(m => m[0]);
  assert.deepEqual(stray, ['html[data-theme="8"]{'], 'извън екрана тема 8 носи само цветовете си');
});

test('тема 8: прегледът преди печат и документите не следват новата форма', () => {
  const { body } = shapeRules();
  // Всичко, което пипа елементи в съдържанието, е ограничено до body > :not(#printPreview);
  // по-широкият обхват е позволен само за частите на прозореца, които никога не се печатат.
  const selectors = [...body.matchAll(/(?:^|\})\s*([^{}@]+)\{/g)].map(m => m[1].trim()).filter(Boolean);
  for (const sel of selectors) {
    const ok = sel.startsWith(':where(html[data-theme="8"] body > :not(#printPreview))') ||
      /^:where\(html\[data-theme="8"\]\) (#rail|#nav a|#topbar|#topbar h1|#topbar h1::after|#view)$/.test(sel) ||
      sel === ':where(html[data-theme="8"]) :is(.pdoc,.rcard)';
    assert.ok(ok, 'правилото може да стигне до прегледа преди печат: ' + sel);
  }
  // Серифният шрифт на официалните документи и картите се връща изрично.
  assert.match(body, /:is\(\.pdoc,\.rcard\)\{--serif:Georgia/);
  // А печатът си остава на бял лист.
  const print = noComments(CSS).slice(noComments(CSS).indexOf('@media print{'));
  assert.match(print.slice(0, 900), /body\{background:#fff\}/);
  assert.doesNotMatch(print.slice(0, print.indexOf('\n}\n') + 2), /data-theme="8"/, 'печатът не знае за тема 8');
});

test('тема 8: белият текст върху градиента на основния бутон се чете в двата края (WCAG AA)', () => {
  const { body } = shapeRules();
  const grads = [...body.matchAll(/\.btn\.pri(?::hover)?\{[^}]*linear-gradient\(135deg,(#[0-9A-Fa-f]{6}),(#[0-9A-Fa-f]{6})\)/g)];
  assert.equal(grads.length, 2, 'бутонът и посочването му');
  for (const [, a, b] of grads) {
    for (const c of [a, b]) {
      const r = contrast('#FFFFFF', c);
      assert.ok(r >= 4.5, `#fff върху ${c} = ${r.toFixed(2)}:1 (нужно 4,5:1)`);
    }
  }
});

test('THEMES: Модерна светла е отделен стил, класическите гами са седем и остават същите', () => {
  const block = CORE.match(/const THEMES = \[([\s\S]*?)\];/)[1];
  const rows = block.split('\n').filter(l => /id:\s*'\d'/.test(l));
  assert.equal(rows.filter(l => !/style:/.test(l)).length, 7, 'седем класически гами');
  const modern = rows.find(l => /id:\s*'8'/.test(l));
  assert.ok(modern && /style:\s*'modern'/.test(modern), 'тема 8 е стилът „modern“');
  assert.match(CORE, /const UI_STYLES = \[/);
  assert.match(CORE, /id: 'classic'/);
  assert.match(CORE, /id: 'modern', name: 'Модерна светла', theme: '8'/);
});

/* --------------------------- на екрана (jsdom) --------------------------- */
const { cleanupTmpDirs, buildDom, settle } = require('./helpers/audit-fixtures');
test.after(cleanupTmpDirs);

function setupDom(theme) {
  const state = { theme };
  const dom = buildDom({
    'settings.get': () => ({ org: 'НЧ Тест', lib_name: 'Библиотека', place: 'с. Т', loan_days: 30, max_books: 5,
      next_inv_number: 12, theme: state.theme, free_access_pct: 60 }),
    'settings.updateTheme': (args) => { state.theme = String(args[0]); return null; },
    'dbLocation.get': { folder: 'C:\\x', isDefault: true }, 'backup.list': [], 'employees.list': [],
    'categories.list': [], 'limits.usage': { books: 0, readers: 0, loans: 0, limitBooks: 0, limitReaders: 0 },
    'pdp.status': { configured: false, unlocked: false }, 'calendar.get': { workDays: [1, 2, 3, 4, 5], closed: [] },
    'circRules.list': [], 'gdpr.candidates': { years: 0, count: 0 }, 'backup.autoStatus': null,
    'av.categories': {}, 'av.options': {}, 'settings.noticeDefaults': { placeholders: [] }, 'app.getUser': ''
  });
  return { dom, state };
}
async function openSetup(theme) {
  const r = setupDom(theme);
  await settle();
  r.dom.window.location.hash = '#setup';
  await r.dom.window.route();
  await settle();
  return r;
}
const card = (d, id) => d.querySelector(`.styleCard[data-style="${id}"]`);

test('„Външен вид“: съществуваща инсталация (гама 3) е на класическия стил; кръгчетата са само седемте гами', async () => {
  const { dom } = await openSetup('3');
  const d = dom.window.document;
  assert.equal(d.documentElement.dataset.theme, '3');
  assert.ok(card(d, 'classic').classList.contains('on'), 'активна е „Класическа“');
  assert.ok(!card(d, 'modern').classList.contains('on'));
  assert.match(card(d, 'classic').querySelector('.styleBtn').textContent, /Избрана/);
  assert.ok(card(d, 'classic').querySelector('.styleBtn').disabled);
  const sw = [...d.querySelectorAll('.themeSw[data-theme-id]')].map(b => b.dataset.themeId);
  assert.deepEqual(sw, ['1', '2', '3', '4', '5', '6', '7'], 'Модерна светла не е кръгче между гамите');
  assert.match(card(d, 'classic').querySelector('.stylePrev').getAttribute('style'), /--pv-spine:#0E1F14/, 'копието е в гамата на библиотеката');
  dom.window.close();
});

test('„Външен вид“: картата „Модерна светла“ сменя стила веднага и на място, без да пречертава формата', async () => {
  const { dom, state } = await openSetup('3');
  const w = dom.window, d = w.document;
  d.querySelector('#view [name="place"]').value = 'гр. Незаписано';
  await w.chooseStyle('modern');
  await settle();
  assert.equal(state.theme, '8', 'в базата отива тема 8');
  assert.equal(d.documentElement.dataset.theme, '8', 'прилага се веднага');
  assert.equal(d.querySelector('#view [name="place"]').value, 'гр. Незаписано', 'написаното остава');
  assert.ok(card(d, 'modern').classList.contains('on'));
  assert.ok(!card(d, 'classic').classList.contains('on'));
  assert.match(card(d, 'classic').querySelector('.styleBtn').textContent, /^Избери$/);
  assert.equal([...d.querySelectorAll('.themeSw')].filter(b => /✓/.test(b.textContent)).length, 0,
    'при модерния стил нито една класическа гама не е отбелязана');
  // Повторно щракване на вече избрания стил не пише нищо в базата.
  const before = (dom.calls['settings.updateTheme'] || []).length;
  await w.chooseStyle('modern');
  await settle();
  assert.equal((dom.calls['settings.updateTheme'] || []).length, before);
  w.close();
});

test('„Външен вид“: „Класическа“ връща гамата, която е била избрана преди пробата', async () => {
  const { dom, state } = await openSetup('7');
  const w = dom.window, d = w.document;
  await w.setTheme('4');           // библиотеката си избира „Бордо“
  await settle();
  await w.chooseStyle('modern');   // пробва новия стил
  await settle();
  assert.equal(state.theme, '8');
  await w.chooseStyle('classic');  // и се връща
  await settle();
  let ls = null;
  try { ls = w.localStorage.getItem('invlib.classicTheme'); } catch (e) { ls = null; }
  // Където хранилището на браузъра е достъпно, се връща „Бордо“; без него — гамата по подразбиране.
  assert.equal(state.theme, ls ? '4' : '7');
  assert.ok(card(d, 'classic').classList.contains('on'));
  assert.match(d.querySelector(`.themeSw[data-theme-id="${state.theme}"]`).textContent, /✓/);
  w.close();
});

test('„Външен вид“: изборът на класическа гама при модерен стил връща и класическия стил', async () => {
  const { dom, state } = await openSetup('8');
  const w = dom.window, d = w.document;
  assert.ok(card(d, 'modern').classList.contains('on'));
  await w.setTheme('2');
  await settle();
  assert.equal(state.theme, '2');
  assert.ok(card(d, 'classic').classList.contains('on'));
  assert.match(card(d, 'classic').querySelector('.stylePrev').style.getPropertyValue('--pv-spine'), /#0F1B2E/i,
    'копието на картата следва новата гама');
  w.close();
});
