'use strict';
/* ПОДПИС С КЛЮЧА НА CERTUM — СТРАНАТА НА GITHUB.
   =====================================================================
   Ключът на сертификата (Certum, Open Source Code Signing in the Cloud) стои в
   облака SimplySign и се отключва с код от телефона, през SimplySign Desktop на
   компютъра на автора. GitHub не може да влезе там сам, затова:
     • GitHub сглобява изданието и на три кръга дава неподписаните файлове като
       артефакти на самото изпълнение (приставките на NSIS, файловете на
       програмата, инсталатора — същите три, както при SignPath, виж
       scripts/sign-hook.js);
     • scripts/podpishi.ps1 на компютъра на автора ги тегли, подписва и връща
       като podpis-<кръг>.zip във временна ЧЕРНОВА на издание;
     • тук върнатото се чака и се проверява, преди да влезе в сглобяването.

   Проверката: върнатият файл трябва да е СЪЩИЯТ, който GitHub е дал, плюс
   подпис. Сравнява се отпечатъкът на съдържанието без трите места, които
   подписът променя (контролната сума, указателят към подписа и самият подпис) —
   както го смята и Authenticode. Подменен или повреден по пътя файл спира
   изданието. Кой е подписал проверява scripts/certum-krag.ps1.

   Употреба:
     node scripts/certum-stage.js wait <release-id> <asset> <изходен файл> [секунди]
     node scripts/certum-stage.js check <неподписани> <върнати> <подписани>
     node scripts/certum-stage.js thumbprint */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { peSignature } = require('./verify-signatures');

/* Публични данни (стоят във всеки подписан файл). При подновяване на
   сертификата отпечатъкът се сменя тук и в scripts/podpishi.ps1. */
const CERTUM = {
  thumbprint: 'F38C93F6DFC01273A695D38B0F4FA25EA7584C3A',
  publisher: 'Open Source Developer Plamen Hristov',
  validTo: '2027-12-26'
};

/** SHA-256 на PE файла без подписа, допълнен до 8 байта (signtool допълва с нули). @param {Buffer} d */
function contentDigest(d) {
  if (peSignature(d) === null) throw new Error('не е изпълним файл (PE)');
  const opt = d.readUInt32LE(0x3c) + 24;
  const checksum = opt + 64;
  const sec = opt + (d.readUInt16LE(opt) === 0x20b ? 112 : 96) + 4 * 8;
  const off = d.readUInt32LE(sec), size = d.readUInt32LE(sec + 4);
  const end = off && size ? off : d.length;
  if (end < sec + 8 || (off && size && off + size !== d.length)) throw new Error('подписът не е в края на файла');
  const h = crypto.createHash('sha256');
  h.update(d.subarray(0, checksum));
  h.update(d.subarray(checksum + 4, sec));
  h.update(d.subarray(sec + 8, end));
  if (end % 8) h.update(Buffer.alloc(8 - (end % 8)));
  return h.digest('hex');
}

/** Приема само пълен и верен комплект. @param {string} unsignedDir @param {string} returnedDir @param {string} signedDir */
function check(unsignedDir, returnedDir, signedDir) {
  const names = fs.readdirSync(unsignedDir).sort();
  if (!names.length) throw new Error('Няма файлове за подпис в ' + unsignedDir);
  const extra = fs.readdirSync(returnedDir).filter(n => !names.includes(n));
  if (extra.length) throw new Error('Върнати са непоискани файлове: ' + extra.join(', '));
  for (const n of names) {
    const back = path.join(returnedDir, n);
    if (!fs.existsSync(back)) throw new Error('Не е върнат файлът ' + n);
    const signed = fs.readFileSync(back);
    if (peSignature(signed) !== 'signed') throw new Error('Върнатият файл не е подписан: ' + n);
    if (contentDigest(signed) !== contentDigest(fs.readFileSync(path.join(unsignedDir, n)))) {
      throw new Error('Върнатият файл не е този, който GitHub е сглобил: ' + n);
    }
  }
  fs.mkdirSync(signedDir, { recursive: true });
  for (const n of names) fs.copyFileSync(path.join(returnedDir, n), path.join(signedDir, n));
  return names.length;
}

/** Чака файла в черновата и го тегли. @param {{releaseId:string, asset:string, out:string, seconds?:number, pollMs?:number, repo:string, token:string, fetchFn?:typeof fetch}} o */
async function waitForAsset(o) {
  const get = o.fetchFn || fetch;
  const headers = { Authorization: 'Bearer ' + o.token, 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'invlib-release' };
  const base = 'https://api.github.com/repos/' + o.repo + '/releases';
  const until = Date.now() + (o.seconds || 3600) * 1000;
  let last = '';
  for (;;) {
    try {
      const r = await get(`${base}/${o.releaseId}/assets?per_page=100`, { headers: { ...headers, Accept: 'application/vnd.github+json' } });
      if (r.ok) {
        const list = /** @type {any[]} */ (await r.json());
        // „uploaded“ — качването е приключило; дотогава файлът е непълен.
        const a = list.find(x => x.name === o.asset && x.state === 'uploaded');
        if (a) {
          const f = await get(`${base}/assets/${a.id}`, { headers: { ...headers, Accept: 'application/octet-stream' } });
          if (f.ok) {
            const body = Buffer.from(await f.arrayBuffer());
            if (body.length === a.size) { fs.writeFileSync(o.out, body); return body.length; }
            last = 'непълно изтегляне';
          } else last = 'HTTP ' + f.status;
        } else last = '';
      } else {
        last = 'HTTP ' + r.status;
        if (r.status === 404) throw Object.assign(new Error('Временната чернова за подписа е изтрита.'), { fatal: true });
      }
    } catch (e) {
      const err = /** @type {any} */ (e);
      if (err && err.fatal) throw err;
      last = String((err && err.message) || err);
    }
    if (Date.now() >= until) {
      throw new Error(`Подписаните файлове (${o.asset}) не пристигнаха навреме${last ? ' — ' + last : ''}. `
        + 'Влезте в SimplySign Desktop, пуснете „InvLib podpis“ и стартирайте ново издание.');
    }
    await new Promise(res => setTimeout(res, o.pollMs || 10000));
  }
}

if (require.main === module) {
  const [cmd, a, b, c, d] = process.argv.slice(2);
  const run = async () => {
    if (cmd === 'thumbprint') process.stdout.write(CERTUM.thumbprint);
    else if (cmd === 'check') console.log('Върнати и проверени файлове: ' + check(a, b, c));
    else if (cmd === 'wait') {
      const repo = process.env.GITHUB_REPOSITORY || '', token = process.env.GH_TOKEN || '';
      if (!repo || !token) throw new Error('Липсва GITHUB_REPOSITORY или GH_TOKEN.');
      const n = await waitForAsset({ releaseId: a, asset: b, out: c, seconds: Number(d) || 3600, repo, token });
      console.log(`${b}: получен (${n} байта)`);
    } else { console.error('Употреба: wait <release-id> <asset> <файл> [сек] | check <неподписани> <върнати> <подписани> | thumbprint'); process.exit(2); }
  };
  run().catch((e) => { console.error('::error::' + (e && e.message ? e.message : e)); process.exit(1); });
}

module.exports = { CERTUM, contentDigest, check, waitForAsset };
