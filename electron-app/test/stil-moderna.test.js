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

/** Тялото на @media screen{…}, което започва със зададения откъс. */
function screenBlock(head) {
  const css = noComments(CSS);
  const start = css.indexOf('@media screen{\n  ' + head);
  assert.ok(start > 0, 'блокът „' + head + '“ стои в @media screen');
  let depth = 0, i = css.indexOf('{', start);
  for (; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) break;
  }
  return css.slice(start, i + 1);
}
const selectorsOf = (body) => [...body.replace(/^@media screen\{/, '}').matchAll(/(?:^|\})\s*([^{}@]+)\{/g)].map(m => m[1].trim()).filter(Boolean);
/** Правилата на модерната форма (общи за „Модерна светла“ и „Тъмна“). */
const shapeRules = () => screenBlock(':where(html[data-shape="modern"] body > :not(#printPreview)){');
/** Променливите от цветовия блок на тема N. */
function themeVars(id) {
  const css = noComments(CSS);
  const i = css.indexOf(`html[data-theme="${id}"]{`);
  assert.ok(i > 0, 'тема ' + id + ' има цветов блок');
  const block = css.slice(i, css.indexOf('\n}', i));
  return Object.fromEntries([...block.matchAll(/--(\w+):\s*(#[0-9A-Fa-f]{6})/g)].map(m => [m[1], m[2]]));
}

test('модерната форма: всяко правило е само за екрана и под :where(...) — без добавена тежест', () => {
  const sels = selectorsOf(shapeRules());
  assert.ok(sels.length > 25, 'правилата са намерени: ' + sels.length);
  for (const sel of sels) assert.match(sel, /^:where\(html\[data-shape="modern"\]/, 'правилото не е под :where(...): ' + sel);
  // Формата не носи зашити цветове — те са в темите, иначе тъмната тема би наследила светли.
  assert.doesNotMatch(shapeRules().replace(/rgba\(0,0,0,0\)/g, ''), /#[0-9A-Fa-f]{3,6}\b/, 'формата е без зашит цвят');
  // Извън екрана тема 8 има само цветовия си блок.
  const css = noComments(CSS);
  const outside = css.replace(/@media screen\{[\s\S]*?\n\}/g, '');
  assert.deepEqual([...outside.matchAll(/html\[data-theme="8"\][^{]*\{/g)].map(m => m[0]), ['html[data-theme="8"]{']);
});

test('модерната форма: прегледът преди печат и документите не я следват', () => {
  const body = shapeRules();
  // Всичко, което пипа елементи в съдържанието, е ограничено до body > :not(#printPreview);
  // по-широкият обхват е позволен само за частите на прозореца, които никога не се печатат.
  for (const sel of selectorsOf(body)) {
    const ok = sel.startsWith(':where(html[data-shape="modern"] body > :not(#printPreview))') ||
      /^:where\(html\[data-shape="modern"\]\) (#rail|#nav a|#topbar|#topbar h1|#topbar h1::after|#view)$/.test(sel) ||
      sel === ':where(html[data-shape="modern"]) :is(.pdoc,.rcard)';
    assert.ok(ok, 'правилото може да стигне до прегледа преди печат: ' + sel);
  }
  // Серифният шрифт на официалните документи и картите се връща изрично.
  assert.match(body, /:is\(\.pdoc,\.rcard\)\{--serif:Georgia/);
  // А печатът си остава на бял лист и не знае за новите стилове.
  const css = noComments(CSS);
  const print = css.slice(css.indexOf('@media print{'));
  assert.match(print.slice(0, 900), /body\{background:#fff\}/);
  assert.doesNotMatch(print.slice(0, print.indexOf('\n}\n') + 2), /data-theme="[89]"|data-shape/, 'печатът не знае за новите стилове');
});

test('и в двете нови теми белият текст върху градиента на основния бутон се чете в четирите края (WCAG AA)', () => {
  assert.match(shapeRules(), /\.btn\.pri\{[^}]*linear-gradient\(135deg,var\(--priA\),var\(--priB\)\)/);
  assert.match(shapeRules(), /\.btn\.pri:hover\{background:linear-gradient\(135deg,var\(--priHA\),var\(--priHB\)\)\}/);
  for (const id of ['8', '9']) {
    const v = themeVars(id);
    for (const k of ['priA', 'priB', 'priHA', 'priHB']) {
      assert.ok(v[k], `тема ${id} няма --${k}`);
      const r = contrast('#FFFFFF', v[k]);
      assert.ok(r >= 4.5, `тема ${id}: #fff върху --${k} ${v[k]} = ${r.toFixed(2)}:1 (нужно 4,5:1)`);
    }
  }
});

test('THEMES: Модерна светла е отделен стил, класическите гами са седем и остават същите', () => {
  const block = CORE.match(/const THEMES = \[([\s\S]*?)\];/)[1];
  const rows = block.split('\n').filter(l => /id:\s*'\d'/.test(l));
  assert.equal(rows.filter(l => !/style:/.test(l)).length, 7, 'седем класически гами');
  assert.ok(/style:\s*'dark'/.test(rows.find(l => /id:\s*'9'/.test(l)) || ''), 'тема 9 е стилът „dark“');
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
  assert.deepEqual(sw, ['1', '2', '3', '4', '5', '6', '7'], 'новите стилове не са кръгчета между гамите');
  assert.equal(d.documentElement.dataset.shape, undefined, 'класическият стил е без модерната форма');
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
  assert.equal(d.documentElement.dataset.shape, 'modern', 'заедно с модерната форма');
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

/* ------------------------------ Тъмна (тема 9) ------------------------------ */
test('тема 9: тъмна хартия, светло мастило — всеки текстов цвят се чете върху всяка хартия и в полетата (WCAG AA)', () => {
  assert.match(noComments(CSS), /html\[data-theme="9"\]\{\s*color-scheme:dark;/, 'родните контроли (календар, списъци, лентите) също са тъмни');
  const v = themeVars('9');
  assert.ok(relLum(v.ink) > relLum(v.paper), 'мастилото е по-светло от хартията');
  for (const bg of ['paper', 'paper2', 'paper3', 'inputBg']) {
    for (const fg of ['ink', 'ink2', 'ink3', 'brassD', 'brassL', 'red', 'green', 'amber']) {
      const r = contrast(v[fg], v[bg]);
      assert.ok(r >= 4.5, `--${fg} ${v[fg]} върху --${bg} ${v[bg]} = ${r.toFixed(2)}:1`);
    }
  }
  for (const [fg, bg] of [['red', 'redL'], ['green', 'greenL'], ['amber', 'amberL']]) {
    assert.ok(contrast(v[fg], v[bg]) >= 4.5, `--${fg} върху --${bg} (значките и бележките)`);
  }
  assert.ok(contrast('#FFFFFF', v.dangerBg) >= 4.5, 'бял текст върху бутона за изтриване');
});

test('тема 9: всяко място с бял текст върху --red/--brassD и всяко поле със зашит бял фон е поправено', () => {
  const css = noComments(CSS);
  const base = css.slice(css.indexOf('*{box-sizing'), css.indexOf('@media print{'));
  const dark = screenBlock(':where(html[data-theme="9"]) body{');
  // (а) бял текст върху фон, който в тъмната тема е светъл
  for (const m of base.matchAll(/(?<=^|\})()\s*([^{}@]+)\{([^{}]*)\}/g)) {
    const sel = m[2].trim(), body = m[3];
    if (/color:#fff\b/i.test(body) && /background:var\(--(red|brassD)\)/.test(body)) {
      assert.ok(dark.includes(`:where(html[data-theme="9"]) ${sel}{`) || dark.includes(`:where(html[data-theme="9"] body > :not(#printPreview)) ${sel}{`),
        'в тъмната тема липсва поправка за ' + sel);
    }
  }
  // (б) полета за писане със зашито #fff
  const fields = [];
  for (const m of base.matchAll(/(?<=^|\})()\s*([^{}@]+)\{([^{}]*)\}/g)) {
    if (/background:#fff\b/i.test(m[3]) && /\b(input|select|textarea|\.scan|\.udkSearch|\.remText|\.dnvCell)/.test(m[2])) fields.push(...m[2].split(',').map(x => x.trim()));
  }
  assert.ok(fields.length >= 6, 'полетата със зашит бял фон са намерени: ' + fields.join(' | '));
  const fixed = (dark.match(/:is\(([^)]*(?:\([^)]*\))?[^)]*)\)\{\s*background:var\(--inputBg\)/) || [])[1] || '';
  for (const f of fields) {
    const norm = f.replace(/^\.scan$/, 'input.scan');
    assert.ok(fixed.includes(norm), 'полето остава бяло петно в тъмната тема: ' + f);
  }
  // (в) заглавия с цвета на тъмната лента
  for (const m of base.matchAll(/(?<=^|\})()\s*([^{}@]+)\{([^{}]*)\}/g)) {
    const sel = m[2].trim();
    if (/(^|;|\s)color:var\(--spine2?\)/.test(m[3]) && !/background:var\(--brassL\)/.test(m[3]) && !/^::selection$|\.rcard|\.lbl/.test(sel)) {
      assert.ok(dark.includes(`:where(html[data-theme="9"]) ${sel}{color:var(--ink)}`) || /#topbar h1/.test(sel), 'заглавието изчезва в тъмната тема: ' + sel);
    }
  }
});

test('тема 9: печатът, прегледът преди печат и мострите остават бели — без добавена тежест', () => {
  const css = noComments(CSS);
  const m = css.match(/:where\(html\[data-theme="9"\] :is\(([^)]*)\)\)\{([^}]*)\}/);
  assert.ok(m, 'правилото за белите листове');
  for (const s of ['#printArea', '#ppSheet', '.cardPreview', '.lbl', '.rcard', '.pdoc', '.paperSheet']) assert.ok(m[1].includes(s), 'липсва ' + s);
  assert.match(m[2], /color-scheme:light/);
  const v = Object.fromEntries([...m[2].matchAll(/--(\w+):\s*(#[0-9A-Fa-f]{6})/g)].map(x => [x[1], x[2]]));
  assert.equal(v.paper.toUpperCase(), '#FFFFFF');
  for (const fg of ['ink', 'ink2', 'ink3', 'brassD', 'red', 'green', 'amber', 'spine']) {
    assert.ok(contrast(v[fg], v.paper) >= 4.5, `върху белия лист --${fg} ${v[fg]} = ${contrast(v[fg], v.paper).toFixed(2)}:1`);
  }
  // Мострите в „Баркод етикети“ носят класа, за да попаднат под правилото.
  const lbl = fs.readFileSync(path.join(__dirname, '..', 'src', 'views', 'barcode-labels.js'), 'utf8');
  assert.equal((lbl.match(/class="paperSheet" style="[^"]*background:#fff/g) || []).length, 3);
});

test('„Външен вид“: „Тъмна“ се избира от картата си, носи модерната форма и се връща към класическата гама', async () => {
  const { dom, state } = await openSetup('5');
  const w = dom.window, d = w.document;
  assert.ok(card(d, 'dark'), 'картата „Тъмна“ е на екрана');
  await w.chooseStyle('dark');
  await settle();
  assert.equal(state.theme, '9');
  assert.equal(d.documentElement.dataset.theme, '9');
  assert.equal(d.documentElement.dataset.shape, 'modern');
  assert.ok(card(d, 'dark').classList.contains('on'));
  assert.ok(!card(d, 'modern').classList.contains('on') && !card(d, 'classic').classList.contains('on'));
  await w.chooseStyle('modern');
  await settle();
  assert.equal(state.theme, '8');
  assert.equal(d.documentElement.dataset.shape, 'modern');
  await w.chooseStyle('classic');
  await settle();
  assert.equal(d.documentElement.dataset.shape, undefined, 'класическият стил маха модерната форма');
  w.close();
});

/* ------------------- Етап 3: „Системна“ и „На този компютър“ ------------------- */
test('„Системна“: следва режима на Windows, сменя се на живо и без отговор от системата е „Модерна светла“', async () => {
  const { dom, state } = await openSetup('2');
  const w = dom.window, d = w.document;
  assert.ok(card(d, 'system'), 'картата „Системна“ е на екрана');
  /** Подменен prefers-color-scheme: тъмен/светъл по желание, със слушател. */
  let dark = true; const listeners = [];
  w.matchMedia = (q) => ({ get matches() { return /dark/.test(q) ? dark : false; }, media: q,
    addEventListener: (ev, fn) => { if (/dark/.test(q)) listeners.push(fn); }, removeEventListener() {} });
  await w.chooseStyle('system');
  await settle();
  assert.equal(state.theme, 'system', 'в базата отива изборът, не конкретната тема — всеки компютър решава сам');
  assert.equal(d.documentElement.dataset.theme, '9', 'Windows е в тъмен режим → „Тъмна“');
  assert.equal(d.documentElement.dataset.shape, 'modern');
  assert.ok(card(d, 'system').classList.contains('on'));
  assert.ok(!card(d, 'dark').classList.contains('on'), 'отметката е на „Системна“, не на темата, която тя е избрала');
  dark = false; listeners.forEach(fn => fn());
  assert.equal(d.documentElement.dataset.theme, '8', 'Windows минава на светъл → „Модерна светла“, без рестарт');
  w.close();

  const r2 = await openSetup('system');   // прозорец без matchMedia (като jsdom по подразбиране)
  assert.equal(r2.dom.window.document.documentElement.dataset.theme, '8', 'без системен отговор — „Модерна светла“');
  r2.dom.window.close();
});

test('„На този компютър“: размер на интерфейса, текст и анимации — веднага, на място, само за този компютър', async () => {
  const { dom } = await openSetup('8');
  const w = dom.window, d = w.document, root = d.documentElement;
  const seg = (k) => [...d.querySelectorAll(`.uiPrefSeg[data-pref="${k}"] button`)];
  assert.deepEqual(seg('density').map(b => b.textContent), ['Компактен', 'Стандартен', 'Просторен']);
  assert.deepEqual(seg('text').map(b => b.textContent), ['Нормален', 'Едър', 'Много едър']);
  assert.deepEqual(seg('motion').map(b => b.textContent), ['Включени', 'Изключени']);
  for (const k of ['density', 'text', 'motion']) assert.equal(seg(k).filter(b => b.classList.contains('on')).length, 1);
  assert.equal(root.dataset.density, undefined, 'по подразбиране — стандартен, без атрибут');
  d.querySelector('#view [name="place"]').value = 'незаписано';
  const updatesBefore = (dom.calls['settings.update'] || []).length + (dom.calls['settings.updateTheme'] || []).length;

  w.setUiPref('density', 'compact');
  w.setUiPref('text', 'xlarge');
  w.setUiPref('motion', 'off');
  assert.equal(root.dataset.density, 'compact');
  assert.equal(root.dataset.text, 'xlarge');
  assert.equal(root.dataset.motion, 'off');
  assert.equal(w.motionOff(), true, 'смяната на раздел също спира движението си');
  assert.equal(seg('density').find(b => b.classList.contains('on')).dataset.val, 'compact');
  assert.equal(seg('text').find(b => b.classList.contains('on')).getAttribute('aria-pressed'), 'true');
  assert.equal(d.querySelector('#view [name="place"]').value, 'незаписано', 'формата не се пречертава');
  assert.equal((dom.calls['settings.update'] || []).length + (dom.calls['settings.updateTheme'] || []).length, updatesBefore,
    'нищо не отива в общата база');

  w.setUiPref('density', 'гигантски');     // непозната стойност — пренебрегва се
  w.setUiPref('нещо', 'x');
  assert.equal(root.dataset.density, 'compact');
  w.setUiPref('density', 'normal'); w.setUiPref('text', 'normal'); w.setUiPref('motion', 'on');
  assert.equal(root.dataset.density, undefined);
  assert.equal(root.dataset.text, undefined);
  assert.equal(root.dataset.motion, undefined);
  w.close();
});

test('етап 3 в стила: размерът и текстът са само за екрана и без прегледа преди печат; анимациите спират без да чакат', () => {
  const css = noComments(CSS);
  for (const head of [':where(html[data-density="compact"]) #view{', ':where(html[data-text] body > :not(#printPreview)){']) {
    const body = screenBlock(head);
    for (const sel of selectorsOf(body)) {
      assert.match(sel, /^:where\(html\[data-(density|text)/, 'без :where(...): ' + sel);
      assert.ok(/body > :not\(#printPreview\)\)/.test(sel) || /\) (#view|#nav a)$/.test(sel), 'може да стигне до прегледа преди печат: ' + sel);
    }
  }
  // Печатът не знае за тях.
  const print = css.slice(css.indexOf('@media print{'));
  assert.doesNotMatch(print.slice(0, print.indexOf('\n}\n') + 2), /data-(density|text|motion)/);
  assert.match(css, /:root\[data-text="large"\]\{--tx:1\.1\}/);
  assert.match(css, /:root\[data-text="xlarge"\]\{--tx:1\.2\}/);
  // Анимациите: свършват веднага (не „none“ — нищо не остава невидимо в началото си).
  const m = css.match(/:root\[data-motion="off"\] \*, [^{]*\{([^}]*)\}/);
  assert.ok(m, 'правилото за изключени анимации');
  assert.match(m[1], /animation-duration:1ms !important/);
  assert.match(m[1], /transition-duration:0s !important/);
  assert.doesNotMatch(m[1], /animation:none/);
  assert.match(css, /:root\[data-motion="off"\] \.viewLoading\{animation-delay:\.15s !important\}/, '„Зарежда се…“ пак не мига');
  // Анимацията при смяна на раздел (в JS) слуша същия ключ.
  const boot = fs.readFileSync(path.join(__dirname, '..', 'src', 'views', 'bootstrap.js'), 'utf8');
  assert.match(boot, /window\.motionOff\(\)/);
});

/* ------------------------- Етап 4: новото табло ------------------------- */
const DASH = {
  fundCount: 3, fundValue: 12, activeReaders: 2, loansOpen: 1, overdueCount: 2,
  overdueRows: [{ reader_name: 'Читател А', title: 'Книга Б', inv_number: 1, date_due: '2026-01-01', daysLate: 5 }],
  overdueBuckets: { d7: 1, d30: 1, more: 0 }, loansWeeks: [0, 1, 2, 3, 1, 0, 2, 1, 0, 1, 2, 1], year: '2026',
  acquiredYear: 3, deaccessionedYear: 0, loansYear: 5, readersYear: 2,
  inventoryTarget: 1, inventoryScannedYear: 0, inventoryPct: 10,
  upcoming: [], upcomingCount: 0, upcomingByDay: [], holdsReady: 1, holdsWaiting: 0,
  today: { isTodayOpen: true, dueReminders: 0, reregDue: 0, longOverdue: 0, suspendedNow: 0, dnevnikFilled: 1 }
};
const STATS = {
  year: '2026', fundCount: 3, returnedOnTime: 3, returnedLate: 1,
  topLoans: [{ title: 'Под игото', author: 'Вазов, Иван', n: 4 }, { title: '<b>Инжекция</b>', author: '', n: 2 }],
  fundByDepartment: [['за възрастни', 2], ['за деца', 1]]
};
async function openDash(theme, statsOk) {
  const dom = buildDom({
    'settings.get': { org: 'НЧ Тест', lib_name: 'Библиотека', place: 'с. Т', theme },
    'dashboard.full': DASH,
    'stats.report': statsOk === false ? null : STATS
  });
  await settle();
  if (statsOk === false) {
    // Неуспешна справка: отговорът е { ok:false } — редът трябва да остане празен, без известие за грешка.
    dom.window.api.stats.report = () => Promise.resolve({ ok: false, error: 'проба' });
  }
  dom.window.location.hash = '#dash';
  await dom.window.route();
  await settle(); await settle();
  return dom;
}

test('таблото в класическия стил е същото: без новата лента и без „Годината в цифри“', async () => {
  const dom = await openDash('3');
  const d = dom.window.document;
  assert.ok(d.querySelector('#view .kpis'), 'таблото е изчертано');
  assert.equal(d.querySelector('.dashHero'), null);
  assert.equal(d.querySelector('#dashYear'), null);
  assert.equal((dom.calls['stats.report'] || []).length, 0, 'класическото табло не пита за годишната справка');
  dom.window.close();
});

test('новото табло (модерен стил): поздрав, дата, състояние на деня и бързи връзки — от истинските данни', async () => {
  const dom = await openDash('8');
  const d = dom.window.document;
  const hero = d.querySelector('#view .dashHero');
  assert.ok(hero, 'лентата е най-отгоре');
  assert.equal(d.querySelector('#view').firstElementChild, hero);
  assert.match(hero.querySelector('.dashHero-hi').textContent, /^(Добро утро|Добър ден|Добър вечер)!$/);
  assert.match(hero.textContent, /Библиотека · с\. Т/);
  assert.match(hero.textContent, /работен ден/);
  assert.match(hero.querySelector('a[href="#over"]').textContent, /2 просрочени заемания/);
  assert.match(hero.querySelector('a[href="#circ"]').textContent, /1 заделена книга чака/);
  assert.ok(d.querySelector('#dashScan'), 'бързото търсене остава');
  dom.window.close();
});

test('„Годината в цифри“: най-четени, връщане в срок и фондът по отдели — от stats:report, с екранирани заглавия', async () => {
  const dom = await openDash('9');
  const d = dom.window.document;
  const y = d.querySelector('#dashYear');
  assert.ok(y, 'редът е на таблото');
  // По една заявка на изчертаване на таблото (в теста то се чертае при зареждане и при route()).
  const renders = (dom.calls['dashboard.full'] || []).length;
  assert.deepEqual(dom.calls['stats.report'], Array(renders).fill('2026'), 'по една заявка за годината на таблото');
  const cards = [...y.querySelectorAll('.card')];
  assert.equal(cards.length, 3);
  assert.match(cards[0].textContent, /Най-четени през 2026/);
  assert.equal(cards[0].querySelectorAll('.rankRow').length, 2);
  assert.equal(cards[0].querySelector('b'), null, 'заглавието от базата не става HTML');
  assert.match(cards[0].textContent, /<b>Инжекция<\/b>/);
  assert.match(cards[1].querySelector('svg').getAttribute('aria-label'), /^75%/, '3 от 4 върнати навреме');
  assert.equal(cards[2].querySelectorAll('.chartRow').length, 2);
  assert.match(cards[2].textContent, /за възрастни\s*2 · 67%/);
  dom.window.close();
});

test('„Годината в цифри“: неуспешна справка не чупи таблото и не вдига тревога', async () => {
  const dom = await openDash('8', false);
  const d = dom.window.document;
  assert.ok(d.querySelector('#view .kpis'));
  assert.equal(d.querySelector('#dashYear').children.length, 0);
  assert.equal(d.querySelectorAll('#toasts > *').length, 0);
  dom.window.close();
});

/* ---------------------- Етап 5: „Книги“ → „Плочки“ ---------------------- */
const BOOKS = [
  { id: 1, inv_number: 1, title: 'Под игото', author: 'Вазов, Иван', udk: '821.163.2-31', call_number: '', year: '1980', status: 'наличен', available: 1, quantity: 1, department: 'за възрастни' },
  { id: 2, inv_number: 2, title: 'История на Габрово', author: '', udk: '94(497.2)', call_number: '', year: '1996', status: 'наличен', available: 0, quantity: 1, department: 'краеведски' },
  { id: 3, inv_number: 3, title: 'Без класификация', author: '', udk: '', call_number: 'Ч-9', year: '', status: 'отчислен', available: 0, quantity: 1, department: '' }
];
async function openBooks(theme) {
  const dom = buildDom({ 'settings.get': { theme }, 'books.list': BOOKS, 'categories.list': [], 'searchHistory.suggest': [] });
  await settle();
  dom.window.location.hash = '#books';
  await dom.window.route();
  await settle();
  return dom;
}

test('„Плочки“: в класическия стил няма превключвател и таблицата е таблица', async () => {
  const dom = await openBooks('5');
  const d = dom.window.document;
  assert.equal(d.querySelectorAll('#bBody tr[data-id]').length, 3);
  assert.equal(d.querySelector('.bkViewSeg'), null);
  assert.equal(d.querySelector('table.bkTiles'), null);
  dom.window.close();
});

test('„Плочки“: същите редове на същата таблица — изборът, отметките и менюто остават; класът по УДК е на реда', async () => {
  const dom = await openBooks('8');
  const w = dom.window, d = w.document;
  const seg = [...d.querySelectorAll('.bkViewSeg button')];
  assert.deepEqual(seg.map(b => b.textContent), ['Таблица', 'Плочки']);
  assert.ok(seg[0].classList.contains('on'), 'по подразбиране — таблица, както досега');
  assert.equal(d.querySelector('table.bkTiles'), null);
  assert.deepEqual([...d.querySelectorAll('#bBody tr[data-id]')].map(r => r.dataset.cls), ['8', '9', ''],
    '821… → 8, 94(497.2) → 9, без УДК → празно');

  d.querySelector('.bkChk[data-id="2"]').click();
  const before = d.querySelector('#bBody').innerHTML;
  w.setBooksView('tiles');
  assert.ok(d.querySelector('table.bkTable').classList.contains('bkTiles'), 'плочките са клас върху същата таблица');
  assert.equal(d.querySelector('#bBody').innerHTML, before, 'редовете не се пречертават');
  assert.ok(d.querySelector('.bkChk[data-id="2"]').checked, 'изборът остава');
  assert.match(d.querySelector('#bulkCount').textContent, /1 избран/);
  assert.ok(seg[1].classList.contains('on') && seg[1].getAttribute('aria-pressed') === 'true');

  // Изборът се помни: след ново изчертаване на раздела плочките остават.
  await w.route(); await settle();
  assert.ok(d.querySelector('table.bkTable.bkTiles'), 'след пречертаване — пак плочки');
  w.setBooksView('table');
  assert.equal(d.querySelector('table.bkTiles'), null);
  w.close();
});

test('„Плочки“ в стила: класовете на УДК имат цвят и име, белият текст върху всеки цвят се чете (WCAG AA)', () => {
  const css = noComments(CSS);
  for (const k of ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']) {
    const m = css.match(new RegExp(`table\\.ledger\\.bkTiles > tbody > tr\\[data-cls="${k}"\\]\\{--bk:(#[0-9A-Fa-f]{6}); --bkn:'([^']+)'\\}`));
    assert.ok(m, 'клас ' + k + ' няма цвят и име');
    assert.ok(contrast('#FFFFFF', m[1]) >= 4.5, `клас ${k}: #fff върху ${m[1]} = ${contrast('#FFFFFF', m[1]).toFixed(2)}:1`);
    assert.ok(m[2].startsWith(k + ' · '));
  }
  // Без зашити корици или картинки отвън.
  const tiles = css.slice(css.indexOf('.bkViewSeg{'));
  assert.doesNotMatch(tiles.slice(0, tiles.indexOf('data-cls="9"')), /url\(/, 'плочките не зареждат картинки');
});
