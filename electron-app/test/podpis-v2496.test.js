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

/* ------------------------- SignPath: две обиколки ------------------------- */
const { signingMode, signpathSigning } = require(path.join(APP, 'scripts', 'signing-config.js'));
const signHook = require(path.join(APP, 'scripts', 'sign-hook.js'));
const stage = require(path.join(APP, 'scripts', 'signpath-stage.js'));
const SP = { SIGNPATH_ORGANIZATION_ID: 'org-1', SIGNPATH_PROJECT_SLUG: 'invlib', SIGNPATH_SIGNING_POLICY_SLUG: 'release-signing' };

test('режимът на подписа: без нищо — none; SignPath — signpath; двата наведнъж или наполовина — грешка', () => {
  assert.equal(signingMode({}), 'none');
  assert.equal(signingMode(FULL), 'azure');
  assert.equal(signingMode(SP), 'signpath');
  assert.deepEqual(signpathSigning(SP), { organizationId: 'org-1', projectSlug: 'invlib', policySlug: 'release-signing',
    pluginsConfig: 'invlib-plugins', filesConfig: 'invlib-files', installerConfig: 'invlib-installer' });
  assert.throws(() => signingMode({ ...SP, ...FULL }), /и Azure Artifact Signing, и SignPath/);
  assert.throws(() => signingMode({ ...SP, SIGNPATH_PROJECT_SLUG: '' }), /SignPath е настроен наполовина — липсва: SIGNPATH_PROJECT_SLUG/);
});

test('конфигурацията в режим SignPath: функцията за подпис е sign-hook.js, подписът е задължителен', () => {
  const c = buildConfig({ SIGN_HOOK_MODE: 'collect' });
  assert.equal(c.win.signtoolOptions.sign, path.join(APP, 'scripts', 'sign-hook.js'));
  assert.equal(c.forceCodeSigning, true);
  assert.deepEqual(c.win.signExts, PKG.build.win.signExts);
  assert.throws(() => buildConfig({ SIGN_HOOK_MODE: 'друго' }), /collect.*apply/);
  assert.throws(() => buildConfig({ SIGN_HOOK_MODE: 'apply', ...FULL }), /едновременно/);
});

test('sign-hook: първото сглобяване събира копия, второто подменя САМО при същите байтове', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sphook-'));
  const old = { mode: process.env.SIGN_HOOK_MODE, dir: process.env.SIGN_HOOK_DIR };
  try {
    process.env.SIGN_HOOK_DIR = path.join(d, 'stage');
    const exe = path.join(d, 'InvLib.exe'); fs.writeFileSync(exe, fakePe());
    const inst = path.join(d, 'InvLib-Setup-9.9.9.exe'); fs.writeFileSync(inst, fakePe({ pe32plus: false }));
    process.env.SIGN_HOOK_MODE = 'collect';
    await signHook({ path: exe });
    await signHook({ path: inst });                       // инсталаторът не се събира в първата обиколка
    // Деинсталаторът носи името на инсталатора с наставка — събира се (първата
    // проба на пътя на SignPath на Windows го пропусна и излезе неподписан).
    const unin = path.join(d, 'InvLib-Setup-9.9.9.__uninstaller.exe'); fs.writeFileSync(unin, fakePe().fill(3, 950));
    await signHook({ path: unin });
    assert.equal(signHook.isInstaller(inst), true);
    assert.equal(signHook.isInstaller(unin), false);
    const collected = fs.readdirSync(path.join(d, 'stage', 'unsigned')).filter(n => !n.includes('uninstaller'));
    assert.ok(fs.readdirSync(path.join(d, 'stage', 'unsigned')).some(n => n.endsWith('__InvLib-Setup-9.9.9.__uninstaller.exe')));
    assert.deepEqual(collected, [signHook.stageName(exe)]);
    assert.match(collected[0], /^[0-9a-f]{16}__InvLib\.exe$/);
    assert.equal(peSignature(fs.readFileSync(exe)), 'unsigned', 'събирането не пипа файла');

    // „SignPath“ връща подписано копие под същото име.
    fs.mkdirSync(path.join(d, 'stage', 'signed'));
    fs.writeFileSync(path.join(d, 'stage', 'signed', collected[0]), fakePe({ signed: true }));
    process.env.SIGN_HOOK_MODE = 'apply';
    await signHook({ path: exe });
    assert.equal(peSignature(fs.readFileSync(exe)), 'signed', 'файлът е подменен с подписаното копие');
    await signHook({ path: inst });                       // инсталаторът отива за обиколка 2
    assert.ok(fs.existsSync(path.join(d, 'stage', 'installer', 'InvLib-Setup-9.9.9.exe')));

    // Друг файл (други байтове) без подписано копие спира сглобяването.
    const other = path.join(d, 'elevate.exe'); fs.writeFileSync(other, fakePe({ pe32plus: false, signed: false }).fill(7, 900));
    await assert.rejects(() => signHook({ path: other }), /второто сглобяване не е дало същите байтове/);
  } finally {
    if (old.mode === undefined) delete process.env.SIGN_HOOK_MODE; else process.env.SIGN_HOOK_MODE = old.mode;
    if (old.dir === undefined) delete process.env.SIGN_HOOK_DIR; else process.env.SIGN_HOOK_DIR = old.dir;
    fs.rmSync(d, { recursive: true, force: true });
  }
});

test('signpath-stage: приставките отиват и се връщат; finalize подменя инсталатора и смята latest.yml наново', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'spstage-'));
  try {
    const dll = path.join(d, 'nsis', 'Plugins', 'x86-unicode', 'System.dll');
    fs.mkdirSync(path.dirname(dll), { recursive: true }); fs.writeFileSync(dll, fakePe({ pe32plus: false }));
    const prep = path.join(d, 'prep.json');
    fs.writeFileSync(prep, JSON.stringify({ nsisDir: path.join(d, 'nsis'), resourcesDir: '', dlls: [dll] }));
    const st = path.join(d, 'stage');
    assert.equal(stage.pluginsCollect(prep, st), 1);
    const name = signHook.stageName(dll);
    assert.ok(fs.existsSync(path.join(st, 'plugins', name)), 'приставките — в отделна заявка');
    assert.throws(() => stage.pluginsApply(prep, st), /не върна подписани приставки: System\.dll/);
    fs.mkdirSync(path.join(st, 'plugins-signed'));
    fs.writeFileSync(path.join(st, 'plugins-signed', name), fakePe({ pe32plus: false }));
    assert.throws(() => stage.pluginsApply(prep, st), /не е подписана/);
    fs.writeFileSync(path.join(st, 'plugins-signed', name), fakePe({ pe32plus: false, signed: true }));
    assert.equal(stage.pluginsApply(prep, st), 1);
    assert.equal(peSignature(fs.readFileSync(dll)), 'signed');

    // finalize: dist с неподписан инсталатор + latest.yml за него.
    const dist = path.join(d, 'dist'); fs.mkdirSync(dist);
    const exe = 'InvLib-Setup-9.9.9.exe';
    fs.writeFileSync(path.join(dist, exe), fakePe());
    fs.writeFileSync(path.join(dist, 'latest.yml'),
      `version: 9.9.9\nfiles:\n  - url: ${exe}\n    sha512: STARO\n    size: 1\npath: ${exe}\nsha512: STARO\nreleaseDate: '2026-12-14T00:00:00.000Z'\n`);
    const signedDir = path.join(d, 'installer-signed'); fs.mkdirSync(signedDir);
    fs.writeFileSync(path.join(signedDir, exe), fakePe());
    await assert.rejects(() => stage.finalize(dist, signedDir), /не е подписан/);
    const signedBytes = fakePe({ signed: true });
    fs.writeFileSync(path.join(signedDir, exe), signedBytes);
    const r = await stage.finalize(dist, signedDir);
    const want = require('crypto').createHash('sha512').update(signedBytes).digest('base64');
    assert.equal(r.sha512, want);
    const yml = require('js-yaml').load(fs.readFileSync(path.join(dist, 'latest.yml'), 'utf8'));
    assert.equal(yml.files[0].sha512, want, 'автоматичното обновяване ще провери ПОДПИСАНИЯ файл');
    assert.equal(yml.files[0].size, signedBytes.length);
    assert.equal(yml.sha512, want);
    assert.equal(yml.version, '9.9.9');
    assert.ok(fs.existsSync(path.join(dist, exe + '.blockmap')), '.blockmap е сметнат наново');
    assert.deepEqual(fs.readFileSync(path.join(dist, exe)), signedBytes);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('release-electron.yml: пътят на SignPath — три заявки, две сглобявания, качване на подписаните файлове', () => {
  const y = read(ROOT, '.github', 'workflows', 'release-electron.yml');
  assert.match(y, /signingMode\(process\.env\)/);
  assert.equal((y.match(/uses: signpath\/github-action-submit-signing-request@v3/g) || []).length, 3);
  assert.equal((y.match(/uses: actions\/upload-artifact@v7/g) || []).length, 3);
  assert.match(y, /github-artifact-id: \$\{\{ steps\.sp-plugins\.outputs\.artifact-id \}\}/);
  assert.match(y, /'invlib-plugins'/);
  // Приставките се подписват ПРЕДИ първото сглобяване — деинсталаторът ги вгражда.
  assert.ok(y.indexOf('заявка 1 от 3') < y.indexOf("SignPath: първо сглобяване"));
  assert.ok(y.indexOf('plugins-apply') > y.indexOf('заявка 1 от 3') && y.indexOf('plugins-apply') < y.indexOf("SIGN_HOOK_MODE = 'collect'"));
  assert.match(y, /github-artifact-id: \$\{\{ steps\.sp-files\.outputs\.artifact-id \}\}/);
  assert.match(y, /github-artifact-id: \$\{\{ steps\.sp-installer\.outputs\.artifact-id \}\}/);
  assert.match(y, /'invlib-files'/);
  assert.match(y, /'invlib-installer'/);
  assert.match(y, /SIGN_HOOK_MODE = 'collect'/);
  assert.match(y, /SIGN_HOOK_MODE = 'apply'/);
  assert.match(y, /signpath-stage\.js finalize dist/);
  assert.match(y, /Free code signing provided by \[SignPath\.io\]/);
  // Обикновеното сглобяване и публикуване — само когато не е SignPath.
  const b = y.indexOf('- name: Build and publish release');
  assert.match(y.slice(b, b + 200), /if: env\.SIGN_MODE != 'signpath'/);
  assert.match(y, /if \(\$env:SIGN_MODE -in 'azure', 'signpath'\) \{ \$p\.Require = \$true \}/);
  // Стъпките на SignPath — преди проверката на подписа.
  assert.ok(y.indexOf("SignPath: подписаният инсталатор в изданието") < y.indexOf('- name: Проверява подписа на всеки'));
});

test('конфигурациите на артефакти за SignPath са в хранилището и покриват всеки вид файл', () => {
  const files = read(ROOT, '.signpath', 'artifact-configurations', 'invlib-files.xml');
  const inst = read(ROOT, '.signpath', 'artifact-configurations', 'invlib-installer.xml');
  const plug = read(ROOT, '.signpath', 'artifact-configurations', 'invlib-plugins.xml');
  for (const x of [plug, files, inst]) assert.match(x, /<artifact-configuration xmlns="http:\/\/signpath\.io\/artifact-configuration\/v1">\s*<zip-file>/);
  assert.match(plug, /<include path="\*\.dll" min-matches="8"/);
  for (const ext of ['exe', 'dll', 'node']) assert.match(files, new RegExp(`<include path="\\*\\.${ext}"`), ext);
  assert.match(files, /<for-each>\s*<authenticode-sign \/>\s*<\/for-each>/);
  assert.match(inst, /<pe-file path="InvLib-Setup-\*\.exe">\s*<authenticode-sign \/>/);
});

/* От v2.5.0 подписва Certum. Текстът „Free code signing provided by SignPath“ би
   бил неверен — остава само в пътя на SignPath в release-electron.yml. */
test('Code signing policy: издателят, ролите и поверителността — и връзка от началната страница', () => {
  const pol = read(ROOT, 'CODE_SIGNING_POLICY.md');
  const { CERTUM } = require(path.join(APP, 'scripts', 'certum-stage.js'));
  for (const v of [CERTUM.publisher, CERTUM.thumbprint, CERTUM.validTo]) assert.ok(pol.includes(v), v);
  assert.doesNotMatch(pol, /SignPath/);
  assert.match(pol, /Committers and reviewers/);
  assert.match(pol, /Approvers/);
  assert.match(pol, /## Privacy policy/);
  assert.match(pol, /invlib\.com/);
  assert.match(pol, /"installReporting": false/);
  assert.match(pol, /up to and including v2\.4\.97 are \*\*unsigned\*\*/, 'старите издания не се представят като подписани');
  const readme = read(ROOT, 'README.md');
  assert.match(readme, /## Code signing policy/);
  assert.match(readme, /CODE_SIGNING_POLICY\.md/);
});

test('пробата на Windows минава и пътя на SignPath (със самоиздаден сертификат вместо SignPath)', () => {
  const y = read(ROOT, '.github', 'workflows', 'podpis-proba.yml');
  assert.match(y, /signpath-simulacia:/);
  assert.ok(y.indexOf('Заявка 1 — приставките') < y.indexOf('Първо сглобяване (събира'), 'приставките — преди първото сглобяване');
  assert.match(y, /SIGN_HOOK_MODE = 'collect'/);
  assert.match(y, /SIGN_HOOK_MODE = 'apply'/);
  assert.match(y, /signpath-stage\.js finalize dist/);
  assert.match(y, /latest\.yml не съвпада с инсталатора/);
  assert.equal((y.match(/verify-release-signatures\.ps1 -Dist dist -Require/g) || []).length, 2);
  for (const f of ['sign-hook.js', 'signpath-stage.js']) assert.ok(y.includes(f), f);
});
