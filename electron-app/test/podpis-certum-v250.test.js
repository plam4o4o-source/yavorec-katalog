'use strict';
/* v2.5.0 — ПОДПИС С КЛЮЧА НА CERTUM ОТ КОМПЮТЪРА НА АВТОРА.
   Пази: върнатият подписан файл се приема само ако е сглобеният плюс подпис;
   изданието излиза накрая и само от main; скриптът за компютъра е годен за
   Windows PowerShell 5.1 и подписва само наш процес. Целият път на истински
   Windows — .github/workflows/podpis-certum-proba.yml. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const APP = path.join(__dirname, '..');
const WF = path.join(APP, '..', '.github', 'workflows');
const { CERTUM, contentDigest, rebuild, check, waitForAsset } = require(path.join(APP, 'scripts', 'certum-stage.js'));
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');

/** PE32+ с дадена дължина. */
function pe(len = 1021, fill = 0) {
  const b = Buffer.alloc(len, fill);
  b.write('MZ', 0, 'latin1'); b.writeUInt32LE(0x80, 0x3c); b.write('PE\0\0', 0x80, 'latin1');
  const opt = 0x80 + 24;
  b.writeUInt16LE(0x20b, opt); b.writeUInt32LE(0, opt + 64); b.fill(0, opt + 144, opt + 152);
  return b;
}
/** Каквото прави signtool: допълва до 8, нова контролна сума, указател и подпис в края. */
function sign(b) {
  const pad = Buffer.concat([b, Buffer.alloc((8 - (b.length % 8)) % 8)]);
  const cert = Buffer.alloc(64, 9); cert.writeUInt32LE(64, 0); cert.writeUInt16LE(0x200, 4); cert.writeUInt16LE(2, 6);
  const out = Buffer.concat([pad, cert]); const opt = 0x80 + 24;
  out.writeUInt32LE(0x1234, opt + 64); out.writeUInt32LE(pad.length, opt + 144); out.writeUInt32LE(64, opt + 148);
  return out;
}
function dirs() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'certum-'));
  const u = path.join(d, 'u'), r = path.join(d, 'r'), s = path.join(d, 's');
  fs.mkdirSync(u); fs.mkdirSync(r);
  return { d, u, r, s, done: () => fs.rmSync(d, { recursive: true, force: true }) };
}

test('отпечатъкът на съдържанието не зависи от подписа, но хваща всяка друга промяна', () => {
  const b = pe();
  assert.equal(contentDigest(sign(b)), contentDigest(b));
  const x = sign(b); x[700] ^= 1;
  assert.notEqual(contentDigest(x), contentDigest(b));
  const tail = Buffer.concat([sign(b), Buffer.from('опашка')]);
  assert.throws(() => contentDigest(tail), /не е в края/, 'добавеното след подписа не минава');
  assert.throws(() => contentDigest(Buffer.from('текст')), /PE/);
});

test('върнатите файлове: приема се само пълен, подписан и същият комплект', () => {
  const t = dirs();
  try {
    fs.writeFileSync(path.join(t.u, 'a.dll'), pe()); fs.writeFileSync(path.join(t.u, 'b.exe'), pe(2048, 5));
    fs.writeFileSync(path.join(t.r, 'a.dll'), sign(pe()));
    assert.throws(() => check(t.u, t.r, t.s), /Не е върнат файлът b\.exe/);
    fs.writeFileSync(path.join(t.r, 'b.exe'), pe(2048, 5));
    assert.throws(() => check(t.u, t.r, t.s), /не е подписан: b\.exe/);
    fs.writeFileSync(path.join(t.r, 'b.exe'), sign(pe(2048, 6)));
    assert.throws(() => check(t.u, t.r, t.s), /не е този, който GitHub е сглобил: b\.exe/);
    assert.ok(!fs.existsSync(t.s), 'при грешка нищо не влиза в сглобяването');
    fs.writeFileSync(path.join(t.r, 'b.exe'), sign(pe(2048, 5)));
    fs.writeFileSync(path.join(t.r, 'c.exe'), sign(pe()));
    assert.throws(() => check(t.u, t.r, t.s), /непоискани файлове: c\.exe/);
    fs.rmSync(path.join(t.r, 'c.exe'));
    assert.equal(check(t.u, t.r, t.s), 2);
    assert.deepEqual(fs.readdirSync(t.s).sort(), ['a.dll', 'b.exe']);
  } finally { t.done(); }
});

/** Каквото връща podpishi.ps1: контролна сума, указател, подпис. */
function sigOf(s) {
  const opt = 0x80 + 24, at = s.readUInt32LE(opt + 144);
  return Buffer.concat([s.subarray(opt + 64, opt + 68), s.subarray(opt + 144, opt + 152), s.subarray(at)]);
}
test('връща се само подписът: подписаният файл се сглобява от нашето копие, байт по байт', () => {
  for (const len of [1021, 1024]) assert.deepEqual(rebuild(pe(len, 5), sigOf(sign(pe(len, 5)))), sign(pe(len, 5)));
  assert.deepEqual(rebuild(sign(pe()), sigOf(sign(pe()))), sign(pe()), 'заварен подпис се заменя, не се трупа');
  assert.throws(() => rebuild(pe(4096), sigOf(sign(pe(2048)))), /за друг файл/);
  const cut = sigOf(sign(pe())); assert.throws(() => rebuild(pe(), cut.subarray(0, cut.length - 3)), /за друг файл/);
  const t = dirs();
  try {
    fs.writeFileSync(path.join(t.u, 'a.dll'), pe());
    fs.writeFileSync(path.join(t.r, 'a.dll.podpis'), sigOf(sign(pe())));
    assert.equal(check(t.u, t.r, t.s), 1);
    assert.deepEqual(fs.readdirSync(t.s), ['a.dll']);
    assert.deepEqual(fs.readFileSync(path.join(t.s, 'a.dll')), sign(pe()));
    fs.writeFileSync(path.join(t.r, 'b.dll.podpis'), sigOf(sign(pe())));
    assert.throws(() => check(t.u, t.r, t.s), /непоискани файлове: b\.dll\.podpis/);
  } finally { t.done(); }
});

test('неподписано издание не се пуска по погрешка: спира преди създаването на изданието', () => {
  const y = read(WF, 'release-electron.yml');
  const guard = y.indexOf('- name: Неподписано издание не се пуска по погрешка');
  assert.ok(guard > 0 && guard < y.indexOf('- name: Подготвя release-а предварително'));
  assert.match(y, /nepodpisano:[\s\S]*?default: false/);
  assert.match(y, /\$mode -eq 'none' -and -not \$env:CERT_B64 -and \$env:ALLOW_UNSIGNED -ne 'true'/);
  const pkg = require(path.join(APP, 'package.json'));
  assert.equal(pkg.build.win.signtoolOptions.publisherName, CERTUM.publisher, 'издателят е точно както е в сертификата');
});

test('чакането: непълно качен файл и временна грешка се изчакват, изтрита чернова и изтекъл срок спират', async () => {
  const t = dirs();
  const out = path.join(t.d, 'x.zip');
  const json = (v) => ({ ok: true, status: 200, json: async () => v });
  const base = { releaseId: '7', asset: 'podpis-1.zip', out, repo: 'a/b', token: 't', pollMs: 1 };
  try {
    const body = Buffer.from('архив');
    const steps = [
      () => { throw new Error('мрежа'); },
      () => ({ ok: false, status: 502 }),
      () => json([{ id: 1, name: 'podpis-1.zip', state: 'starter', size: 0 }]),
      () => json([{ id: 1, name: 'podpis-1.zip', state: 'uploaded', size: body.length }]),
      () => ({ ok: true, status: 200, arrayBuffer: async () => new Uint8Array(body).buffer })
    ];
    const fetchFn = /** @type {any} */ (async () => { const s = steps.shift(); assert.ok(s); return s(); });
    assert.equal(await waitForAsset({ ...base, seconds: 30, fetchFn }), body.length);
    assert.deepEqual(fs.readFileSync(out), body);
    await assert.rejects(waitForAsset({ ...base, seconds: 30, fetchFn: /** @type {any} */ (async () => ({ ok: false, status: 404 })) }), /чернова .*изтрита/);
    await assert.rejects(waitForAsset({ ...base, seconds: 0.01, fetchFn: /** @type {any} */ (async () => json([])) }), /не пристигнаха навреме.*SimplySign/);
  } finally { t.done(); }
});

test('podpishi.ps1: BOM за PowerShell 5.1, същият сертификат, подписва само нашия процес от main', () => {
  const raw = fs.readFileSync(path.join(APP, 'scripts', 'podpishi.ps1'));
  assert.deepEqual([...raw.subarray(0, 3)], [0xef, 0xbb, 0xbf], 'без BOM PowerShell 5.1 чете кирилицата грешно');
  const ps = raw.toString('utf8');
  assert.match(CERTUM.thumbprint, /^[0-9A-F]{40}$/);
  assert.ok(ps.includes(`$Thumb = '${CERTUM.thumbprint}'`), 'отпечатъкът е един и същ на двете места');
  assert.match(ps, /\$run\.head_branch -ne 'main' -or \$run\.event -ne 'workflow_dispatch'/);
  assert.match(ps, /'\/tr', \$TimeServer, '\/td', 'SHA256'/, 'времеви печат по RFC 3161');
  assert.match(ps, /\$SdkSha256 = '[0-9a-f]{64}'/);
  assert.match(ps, /Напишете ДА/, 'подписва се само след потвърждение');
});

test('PowerShell: български кавички не стоят в низ с двойни кавички', () => {
  const src = {
    'podpishi.ps1': read(APP, 'scripts', 'podpishi.ps1'), 'certum-krag.ps1': read(APP, 'scripts', 'certum-krag.ps1'),
    'podpisano-izdanie.yml': read(WF, 'podpisano-izdanie.yml'), 'podpis-certum-proba.yml': read(WF, 'podpis-certum-proba.yml')
  };
  for (const [name, s] of Object.entries(src)) {
    for (const l of s.replace(/<#[\s\S]*?#>/g, '').split('\n').filter(l => !/^\s*#/.test(l))) {
      for (const m of l.matchAll(/"[^"\n]*"/g)) assert.doesNotMatch(m[0], /[„“”]/, `${name}: ${l.trim().slice(0, 100)}`);
    }
  }
});

test('podpisano-izdanie.yml: публикува се накрая, само от main и никога при проба', () => {
  const y = read(WF, 'podpisano-izdanie.yml');
  const at = (s) => { const i = y.indexOf(s); assert.ok(i > 0, s); return i; };
  assert.match(y, /PUBLISH: \$\{\{ github\.event_name == 'workflow_dispatch' && inputs\.publikuvai && !inputs\.proba \}\}/);
  assert.match(y, /publikuvai:[\s\S]*?default: false/);
  assert.match(y, /GITHUB_REF -ne 'refs\/heads\/main'/);
  const order = ['- name: Кръг 1 — чака', '- name: Първо сглобяване', '- name: Кръг 2 — чака', '- name: Второ сглобяване',
    '- name: Кръг 3 — чака', '- name: Всеки изпълним файл трябва', '- name: latest.yml описва', '- name: Публикува изданието', '- name: Изтрива временната'];
  for (let i = 1; i < order.length; i++) assert.ok(at(order[i - 1]) < at(order[i]), order[i]);
  assert.match(y, /verify-release-signatures\.ps1 [^\n]*-Thumbprint \$env:PODPIS_THUMB -Require/);
  assert.match(y, /if: always\(\) && env\.PODPIS_RELEASE_ID/);
  assert.doesNotMatch(y, /runs-on:.*self-hosted/);
  assert.match(read(WF, 'virustotal.yml'), /"Подписано издание \(Certum\)"/, 'подписаното издание също се сканира');
});

test('пробата минава през истинския скрипт под Windows PowerShell 5.1 и при всяка промяна по подписа', () => {
  const y = read(WF, 'podpis-certum-proba.yml');
  assert.match(y, /uses: \.\/\.github\/workflows\/podpisano-izdanie\.yml/);
  assert.match(y, /powershell\.exe [^\n]*podpishi\.ps1 -Nastroyka -Proba/);
  assert.match(y, /powershell\.exe [^\n]*podpishi\.ps1" -RunId/);
  for (const f of ['certum-stage.js', 'certum-krag.ps1', 'podpishi.ps1', 'podpisano-izdanie.yml']) assert.ok(y.includes(f), f);
});
