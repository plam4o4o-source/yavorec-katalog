'use strict';
/* v2.4.92 — ЗАЩИТИТЕ НА ПРОГРАМАТА, ПРОВЕРЕНИ В ИСТИНСКИ ELECTRON.
   =====================================================================
   Програмата беше пусната в истински Electron 43 (виртуален екран) с истинския
   main.js и от екранния слой беше опитано онова, което би опитал чужд код,
   попаднал там. Намерено и поправено:
     З1  ЧЕТЕНЕ НА ПРОИЗВОЛЕН ЛОКАЛЕН ФАЙЛ. Страницата е file://, а за file://
         CSP 'self' значи всеки локален файл: fetch('file:///…'), XMLHttpRequest
         и <iframe> четяха произволен файл от компютъра. Сега connect-src,
         frame-src, child-src, worker-src и media-src са 'none' — програмата не
         ползва нито едно от тях (всичко минава през window.api).
     З2  РАЗРЕШЕНИЯТА. Electron по подразбиране одобрява всяко искане (камера,
         микрофон, местоположение, известия, USB…). Сега се отказва всичко освен
         копирането в клипборда (бутоните „Копирай“).
     З3  ПЯСЪЧНИКЪТ е изричен (sandbox: true) и за двата прозореца.
     З4  АВАРИЙНИЯТ ПРОЗОРЕЦ за възстановяване нямаше CSP и забрани за навигация;
         сега всеки прозорец е без навигация, без <webview>, без нови прозорци.
     З5  Electron 43.2.0 → 43.9.x (известни уязвимости в 43.0–43.8) и js-yaml.
   Останалото беше потвърдено като работещо: няма Node в екранния слой, eval е
   отказан, нищо не излиза към интернет (fetch, изображение, WebSocket, скрипт,
   iframe), window.open и навигацията са отказани.
   Тези проверки тук са статични и през двойника на electron — истинският Electron
   не може да се пусне в CI за Linux без двоичния модул на базата. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startMainApp } = require('./helpers/main-app.js');

const APP = path.join(__dirname, '..');
const read = (...p) => fs.readFileSync(path.join(APP, ...p), 'utf8');
const MAIN = read('main.js');

const app = startMainApp();
test.before(async () => { await app.ready(); });
test.after(() => app.stop());

const cspOf = (html) => {
  const m = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html);
  assert.ok(m, 'страницата няма Content-Security-Policy');
  return Object.fromEntries(m[1].split(';').map(d => d.trim()).filter(Boolean).map(d => { const [k, ...v] = d.split(/\s+/); return [k, v.join(' ')]; }));
};

test('З1 — главната страница: без fetch/XHR, без рамки, без работници; нищо отвън; без eval', () => {
  const csp = cspOf(read('src', 'index.html'));
  for (const d of ['connect-src', 'frame-src', 'child-src', 'worker-src', 'media-src', 'object-src', 'base-uri', 'form-action']) {
    assert.equal(csp[d], "'none'", d + " трябва да е 'none'");
  }
  assert.equal(csp['default-src'], "'self'");
  assert.equal(csp['img-src'], "'self' data:");
  assert.equal(csp['script-src'], "'self' 'unsafe-inline'", "без 'unsafe-eval' и без външни източници");
  for (const v of Object.values(csp)) assert.doesNotMatch(v, /https?:|\*|unsafe-eval/, 'нито един външен източник');
});

test('З1 — екранният слой наистина не ползва онова, което CSP забранява', () => {
  const dir = path.join(APP, 'src', 'views');
  const src = fs.readdirSync(dir).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')
    + read('src', 'index.html');
  const code = src.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  for (const re of [/\bfetch\s*\(/, /XMLHttpRequest/, /<iframe/i, /createElement\(\s*['"]iframe/, /new\s+Worker\b/, /new\s+WebSocket\b/, /EventSource\b/, /sendBeacon/, /<(audio|video)\b/i]) {
    assert.doesNotMatch(code, re, 'екранният слой ползва ' + re + ' — CSP ще го спре; минете през window.api');
  }
});

test('З4 — аварийната страница за възстановяване има CSP: нищо отвън, само вграденото', () => {
  const m = /function emergencyRestoreHtml\(reason\) \{[\s\S]*?\n\}\n/.exec(MAIN);
  assert.ok(m, 'emergencyRestoreHtml липсва');
  const csp = cspOf(m[0]);
  assert.equal(csp['default-src'], "'none'");
  assert.equal(csp['script-src'], "'unsafe-inline'");
  assert.equal(csp['base-uri'], "'none'");
});

test('З3 — всеки прозорец: изолация на контекста, без Node, в пясъчник; без webSecurity:false и подобни', () => {
  const prefs = [...MAIN.matchAll(/webPreferences:\s*\{([\s\S]*?)\}/g)].map(m => m[1].replace(/\/\*[\s\S]*?\*\//g, ''));
  assert.equal(prefs.length, 2, 'главният и аварийният прозорец');
  for (const p of prefs) {
    assert.match(p, /contextIsolation:\s*true/);
    assert.match(p, /nodeIntegration:\s*false/);
    assert.match(p, /sandbox:\s*true/);
    assert.match(p, /preload:\s*path\.join\(__dirname, 'preload\.js'\)/);
  }
  const code = MAIN.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  for (const bad of [/webSecurity:\s*false/, /allowRunningInsecureContent:\s*true/, /nodeIntegration:\s*true/, /contextIsolation:\s*false/, /sandbox:\s*false/,
    /webviewTag:\s*true/, /enableRemoteModule/, /nodeIntegrationInWorker:\s*true/, /experimentalFeatures:\s*true/, /openDevTools\(/, /\.loadURL\(/, /loadExtension\(/]) {
    assert.doesNotMatch(code, bad, 'опасна настройка: ' + bad);
  }
  // Главният прозорец наистина е създаден с тези настройки.
  const w = app.windows[0];
  assert.ok(w, 'главният прозорец не е създаден');
  assert.equal(w.opts.webPreferences.sandbox, true);
  assert.equal(w.opts.webPreferences.contextIsolation, true);
  assert.equal(w.opts.webPreferences.nodeIntegration, false);
});

test('З2 — разрешенията: всичко се отказва освен копирането в клипборда', () => {
  const s = app.sessionCalls;
  assert.equal(typeof s.request, 'function', 'setPermissionRequestHandler не е закачен');
  assert.equal(typeof s.check, 'function', 'setPermissionCheckHandler не е закачен');
  const ask = (p) => { let r = null; s.request({}, p, (ok) => { r = ok; }, {}); return r; };
  for (const p of ['media', 'geolocation', 'notifications', 'midi', 'midiSysex', 'pointerLock', 'fullscreen', 'openExternal', 'clipboard-read',
    'display-capture', 'hid', 'serial', 'usb', 'bluetooth', 'idle-detection', 'window-management', 'fileSystem', 'storage-access', 'unknown']) {
    assert.equal(ask(p), false, 'искане „' + p + '“ трябва да се откаже');
    assert.equal(s.check({}, p, 'file:///', {}), false, 'проверка „' + p + '“ трябва да се откаже');
  }
  assert.equal(ask('clipboard-sanitized-write'), true, 'бутоните „Копирай“ ползват navigator.clipboard.writeText');
  assert.equal(s.check({}, 'clipboard-sanitized-write', 'file:///', {}), true);
  assert.equal(s.device({}), false, 'USB/HID/сериен порт — отказани');
});

test('З4 — всеки нов прозорец: без навигация, без <webview>, без нови прозорци', () => {
  const fns = app.appEvents.get('web-contents-created') || [];
  assert.equal(fns.length, 1, 'app.on("web-contents-created") липсва');
  const on = {}; let opener = null;
  fns[0]({}, { on: (ev, fn) => { on[ev] = fn; }, setWindowOpenHandler: (fn) => { opener = fn; } });
  for (const ev of ['will-navigate', 'will-attach-webview']) {
    let prevented = false;
    assert.equal(typeof on[ev], 'function', ev + ' не се следи');
    on[ev]({ preventDefault: () => { prevented = true; } });
    assert.ok(prevented, ev + ' не е спряно');
  }
  assert.deepEqual(opener({ url: 'https://example.com/?d=secret' }), { action: 'deny' });
});

test('главният прозорец: към браузъра излиза само точният адрес на сайта', () => {
  const open = app.windowOpenHandler;
  assert.equal(typeof open, 'function');
  const before = app.shellCalls.length;
  for (const url of ['https://example.com/', 'https://invlib.com.evil.example/', 'https://invlib.com/?d=secret', 'http://invlib.com/', 'file:///etc/passwd', 'javascript:alert(1)', '']) {
    assert.deepEqual(open({ url }), { action: 'deny' });
  }
  assert.equal(app.shellCalls.length, before, 'нито един от тези адреси не стига до shell.openExternal');
  assert.deepEqual(open({ url: 'https://invlib.com/' }), { action: 'deny' });
  assert.deepEqual(app.shellCalls.slice(before), ['https://invlib.com/'], 'само сайтът на програмата — и то в браузъра, не в прозорец');
});

test('З5 — Electron е на версия без известните уязвимости на 43.0–43.8; програмата няма уязвими зависимости', () => {
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  const ver = (name) => lock.packages['node_modules/' + name].version.split('.').map(Number);
  const [maj, min] = ver('electron');
  assert.ok(maj > 43 || (maj === 43 && min >= 9), 'Electron ' + ver('electron').join('.') + ' — нужна е 43.9 или по-нова');
  assert.match(pkg.devDependencies.electron, /^\^(43\.(9|\d{2,})|4[4-9]|[5-9]\d)\./, 'package.json не бива да допуска по-стара от 43.9');
  const [ym, yn, yp] = ver('js-yaml');
  assert.ok(ym > 4 || (ym === 4 && (yn > 3 || (yn === 3 && yp >= 2))), 'js-yaml ' + ver('js-yaml').join('.') + ' — нужна е 4.3.2 или по-нова (GHSA-2883-xcg3-v3hh)');
});

test('preload.js: към екранния слой не изтича ipcRenderer, а само именувани канали', () => {
  const pre = read('preload.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.match(pre, /contextBridge\.exposeInMainWorld\(\s*'api'/);
  assert.equal((pre.match(/exposeInMainWorld\(/g) || []).length, 1, 'само един обект е изложен');
  assert.doesNotMatch(pre, /exposeInMainWorld\([^)]*ipcRenderer\s*[,)]/, 'самият ipcRenderer не се излага');
  assert.doesNotMatch(pre, /require\((?!'electron'\))/, 'preload ползва само electron — иначе пясъчникът го спира');
  // Няма „универсален“ канал, който приема името на канала от екранния слой.
  assert.doesNotMatch(pre, /\(\s*channel\s*,[^)]*\)\s*=>\s*ipcRenderer\.(invoke|send)\(\s*channel/, 'канал, избран от екранния слой');
});
