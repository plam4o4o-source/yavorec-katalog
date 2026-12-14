'use strict';
/* v2.4.96 — ПОДГОТОВКА ЗА ЦИФРОВ ПОДПИС НА ВСЕКИ ИЗПЪЛНИМ ФАЙЛ.
   =====================================================================
   Повод: след обновление на Windows 11 Smart App Control спира InvLib
   („Smart App Control blocked an app that may be unsafe“). Измерено във v2.4.95:
   неподписани са 21 изпълними файла — инсталаторът, осемте приставки на NSIS,
   деинсталаторът, InvLib.exe, elevate.exe, пет DLL на Chromium и трите .node на
   better-sqlite3 (два от тях изобщо не са нужни). Smart App Control проверява
   всеки поотделно; решението е подпис на ВСИЧКИ. Тук се пази подготовката:
     • конфигурацията за подпис през Azure Artifact Signing се включва само с
       пълни настройки и без тях е package.json без никаква промяна;
     • DLL файловете на Chromium и модулът на базата влизат в подписа, а тези
       на Microsoft (вече подписани от Microsoft) — не;
     • двата излишни .node не влизат в пакета;
     • приставките на NSIS се подготвят за подпис и electron-builder ги чете
       от подписаните копия;
     • проверката „подписан ли е“ разпознава PE файловете правилно;
     • процесът за издание и пробното сглобяване са свързани с всичко това.
   Самото сглобяване с подпис се проверява на истински Windows в
   .github/workflows/podpis-proba.yml. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const APP = path.join(__dirname, '..');
const ROOT = path.join(APP, '..');
const PKG = require(path.join(APP, 'package.json'));
const { azureSigning, buildConfig, VARS } = require(path.join(APP, 'scripts', 'signing-config.js'));
const { peSignature } = require(path.join(APP, 'scripts', 'verify-signatures.js'));
const { nsisRootOf, listDlls } = require(path.join(APP, 'scripts', 'nsis-signing-prep.js'));
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');

const FULL = {
  ARTIFACT_SIGNING_ENDPOINT: 'https://weu.codesigning.azure.net/',
  ARTIFACT_SIGNING_ACCOUNT: 'invlib-podpis',
  ARTIFACT_SIGNING_PROFILE: 'invlib-public',
  ARTIFACT_SIGNING_PUBLISHER: 'Читалище Проба'
};

test('без настройки за подпис конфигурацията е package.json без нито една промяна', () => {
  assert.deepEqual(buildConfig({}), PKG.build);
  assert.equal(azureSigning({}), null);
  // Празни стойности (липсващ secret/variable в GitHub идва като празен низ) — също „без подпис“.
  assert.deepEqual(buildConfig(Object.fromEntries(VARS.map(k => [k, '  ']))), PKG.build);
});

test('с пълни настройки: подпис през Azure, задължителен, с проверка на обновленията', () => {
  const c = buildConfig(FULL);
  assert.deepEqual(c.win.azureSignOptions, {
    endpoint: FULL.ARTIFACT_SIGNING_ENDPOINT, codeSigningAccountName: FULL.ARTIFACT_SIGNING_ACCOUNT,
    certificateProfileName: FULL.ARTIFACT_SIGNING_PROFILE, publisherName: FULL.ARTIFACT_SIGNING_PUBLISHER
  });
  assert.equal(c.win.signtoolOptions, undefined, 'подписът с .pfx и този през Azure не вървят заедно');
  assert.equal(c.forceCodeSigning, true, 'неуспешен подпис спира изданието');
  assert.equal(c.win.verifyUpdateCodeSignature, true, 'обновление се приема само от същия издател');
  // Всичко останало е същото като в package.json.
  for (const k of Object.keys(PKG.build)) if (k !== 'win') assert.deepEqual(c[k], PKG.build[k], k);
  assert.deepEqual(c.win.signExts, PKG.build.win.signExts);
  assert.equal(c.win.target, PKG.build.win.target);
  assert.deepEqual(buildConfig({}), PKG.build, 'package.json не е пипнат при сглобяването');
});

test('наполовина въведени настройки спират изданието и казват какво липсва', () => {
  const half = { ...FULL, ARTIFACT_SIGNING_PROFILE: '' };
  assert.throws(() => buildConfig(half), /наполовина — липсва: ARTIFACT_SIGNING_PROFILE/);
  assert.throws(() => buildConfig({ ...FULL, ARTIFACT_SIGNING_ENDPOINT: 'https://example.com/' }), /не е адрес на Azure Artifact Signing/);
});

test('scripts/builder-config.js подава точно сглобената конфигурация', () => {
  const src = read(APP, 'scripts', 'builder-config.js');
  assert.match(src, /require\('\.\/signing-config'\)\.buildConfig\(process\.env\)/);
});

test('package.json: подписват се модулът на базата и неподписаните DLL на Chromium, но не и тези на Microsoft', () => {
  const ext = PKG.build.win.signExts;
  assert.ok(ext.includes('.node'), 'модулът на базата (better_sqlite3.node) — Smart App Control го спира пръв');
  // Неподписаните във v2.4.95 (проверено файл по файл).
  for (const dll of ['dxcompiler.dll', 'ffmpeg.dll', 'libEGL.dll', 'libGLESv2.dll', 'vk_swiftshader.dll', 'vulkan-1.dll']) {
    assert.ok(ext.includes(dll), dll);
  }
  // d3dcompiler_47.dll и dxil.dll носят подписа на Microsoft — подписът ни би го заменил.
  assert.ok(!ext.some(e => e === '.dll' || /d3dcompiler|dxil\.dll/.test(e)));
});

test('package.json: двата излишни .node не влизат в пакета', () => {
  const f = PKG.build.files;
  assert.ok(f.includes('!node_modules/better-sqlite3/build/Release/test_extension.node'));
  assert.ok(f.includes('!node_modules/better-sqlite3/bin${/*}'));
  // А истинският модул остава.
  assert.ok(!f.some(x => /^!.*better_sqlite3\.node/.test(x)));
  assert.ok(PKG.build.asarUnpack.includes('node_modules/better-sqlite3/**/*'));
});

/* ---- проверката „подписан ли е“ върху изкуствени PE файлове ---- */
function fakePe({ pe32plus = true, signed = false, badHeader = false } = {}) {
  const b = Buffer.alloc(1024);
  b.write('MZ', 0, 'latin1');
  const pe = 0x80;
  b.writeUInt32LE(pe, 0x3c);
  b.write('PE\0\0', pe, 'latin1');
  const opt = pe + 24;
  b.writeUInt16LE(pe32plus ? 0x20b : 0x10b, opt);
  const sec = opt + (pe32plus ? 112 : 96) + 4 * 8;
  if (signed) {
    b.writeUInt32LE(0x200, sec); b.writeUInt32LE(0x40, sec + 4);
    b.writeUInt32LE(0x40, 0x200); b.writeUInt16LE(badHeader ? 0x100 : 0x200, 0x204); b.writeUInt16LE(2, 0x206);
  }
  return b;
}
test('проверката на подписа: PE32+ и PE32, подписан и неподписан, не-PE', () => {
  assert.equal(peSignature(fakePe()), 'unsigned');
  assert.equal(peSignature(fakePe({ signed: true })), 'signed');
  assert.equal(peSignature(fakePe({ pe32plus: false })), 'unsigned');
  assert.equal(peSignature(fakePe({ pe32plus: false, signed: true })), 'signed');
  assert.equal(peSignature(fakePe({ signed: true, badHeader: true })), 'unsigned', 'таблицата за сигурност не е Authenticode');
  assert.equal(peSignature(Buffer.from('\x7fELF')), null);
  assert.equal(peSignature(Buffer.from('MZ')), null);
});

test('приставките на NSIS: коренът на пакета и списъкът с DLL', () => {
  assert.equal(nsisRootOf(path.join('C:', 'n', 'Bin', 'makensis.exe')), path.join('C:', 'n'));
  assert.equal(nsisRootOf(path.join('/c', 'nsis', 'linux', 'makensis')), path.join('/c', 'nsis'));
  assert.equal(nsisRootOf(path.join('/c', 'nsis-new', 'makensis.cmd')), path.join('/c', 'nsis-new'));
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'nsis-'));
  try {
    fs.mkdirSync(path.join(d, 'x86-unicode'), { recursive: true });
    fs.writeFileSync(path.join(d, 'x86-unicode', 'System.dll'), '');
    fs.writeFileSync(path.join(d, 'x86-unicode', 'readme.txt'), '');
    fs.writeFileSync(path.join(d, 'UAC.DLL'), '');
    assert.deepEqual(listDlls(d).map(p => path.relative(d, p)), ['UAC.DLL', path.join('x86-unicode', 'System.dll')]);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('release-electron.yml: сглобява през builder-config.js и проверява подписа файл по файл', () => {
  const y = read(ROOT, '.github', 'workflows', 'release-electron.yml');
  assert.match(y, /npm run build -- --config scripts\/builder-config\.js --publish always/);
  assert.doesNotMatch(y, /SIGN_ARG/);
  // Настройките стигат до сглобяването (electron-builder чете AZURE_* сам).
  const build = y.slice(y.indexOf('- name: Build and publish release'), y.indexOf('- name: Проверява подписа на всеки'));
  for (const k of [...VARS, 'AZURE_TENANT_ID', 'AZURE_CLIENT_ID', 'AZURE_CLIENT_SECRET']) assert.match(build, new RegExp(k + ':'), k);
  // Приставките — само при подпис, преди сглобяването.
  const plug = y.indexOf('- name: Подписва приставките на инсталатора');
  assert.ok(plug > 0 && plug < y.indexOf('- name: Build and publish release'));
  assert.match(y.slice(plug, plug + 200), /if: env\.SIGN_MODE == 'azure'/);
  assert.match(y, /node scripts\/nsis-signing-prep\.js/);
  // Проверката — след сглобяването, задължителна при подпис.
  assert.match(y, /if \(\$env:SIGN_MODE -eq 'azure'\) \{ \$p\.Require = \$true \}/);
  assert.match(y, /\.\/scripts\/verify-release-signatures\.ps1 @p/);
});

test('проверката на изданието знае задължителните части и излишните модули', () => {
  const ps = read(APP, 'scripts', 'verify-release-signatures.ps1');
  for (const must of ['installer\\$R0\\Uninstall InvLib.exe', 'app\\InvLib.exe', 'app\\resources\\elevate.exe', 'better_sqlite3.node']) {
    assert.ok(ps.includes(must), must);
  }
  assert.match(ps, /test_extension\\\.node/);
  assert.match(ps, /'\.exe', '\.dll', '\.node'/);
  // $PLUGINSDIR и $R0 са имена на папки, не променливи на PowerShell — само в единични кавички.
  assert.doesNotMatch(ps, /"[^"\n]*\$PLUGINSDIR/);
  assert.doesNotMatch(ps, /"[^"\n]*\$R0/);
});

test('пробното сглобяване на Windows подписва всичко и изисква всичко подписано', () => {
  const y = read(ROOT, '.github', 'workflows', 'podpis-proba.yml');
  assert.match(y, /runs-on: windows-latest/);
  assert.match(y, /New-SelfSignedCertificate -Type CodeSigningCert/);
  assert.match(y, /node scripts\/nsis-signing-prep\.js/);
  // В кавички: PowerShell иначе разделя -c.forceCodeSigning=true на „-c“ и „.forceCodeSigning=true“
  // (втората проба на Windows падна точно така — electron-builder търсеше файл с това име).
  assert.match(y, /--config scripts\/builder-config\.js --publish never '-c\.forceCodeSigning=true'/);
  assert.match(y, /verify-release-signatures\.ps1 -Dist dist -Require/);
  for (const f of ['signing-config.js', 'builder-config.js', 'nsis-signing-prep.js', 'verify-signatures.js',
    'verify-release-signatures.ps1', 'release-electron.yml', 'podpis-proba.yml', 'electron-app/package.json']) {
    assert.ok(y.includes(f), 'пробата се пуска и при промяна на ' + f);
  }
});

test('PowerShell: българските кавички „ “ не стоят в низ с двойни кавички', () => {
  /* PowerShell приема „ “ ” за двойни кавички: "издател „$pub“" се прекъсва още
     на „ и скриптът не тръгва (първата проба на Windows падна точно така, с
     ParserError). Текст с български кавички — само в единични кавички и с -f. */
  const sources = [
    ['scripts/verify-release-signatures.ps1', read(APP, 'scripts', 'verify-release-signatures.ps1')],
    ['release-electron.yml', read(ROOT, '.github', 'workflows', 'release-electron.yml')],
    ['podpis-proba.yml', read(ROOT, '.github', 'workflows', 'podpis-proba.yml')]
  ];
  for (const [name, src] of sources) {
    const code = src.replace(/<#[\s\S]*?#>/g, '').split('\n')
      .filter(l => !/^\s*#/.test(l) && !/^\s*(- )?name:/.test(l));
    for (const l of code) {
      for (const m of l.matchAll(/"[^"\n]*"/g)) {
        assert.doesNotMatch(m[0], /[„“”]/, `${name}: ${l.trim().slice(0, 100)}`);
      }
    }
  }
});
