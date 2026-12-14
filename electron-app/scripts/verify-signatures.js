'use strict';
/* ПРОВЕРКА: ВСЕКИ ИЗПЪЛНИМ ФАЙЛ В ИЗДАНИЕТО НОСИ ПОДПИС (v2.4.96).
   =====================================================================
   Smart App Control спира поотделно всеки .exe, .dll и .node, който Windows
   зарежда — инсталаторът, приставките, които той разархивира, деинсталаторът,
   самата програма и модулът на базата. Подписан инсталатор с една неподписана
   приставка е блокиран също толкова, колкото неподписаният. Затова изданието се
   проверява файл по файл, а не по инсталатора.

   Тук се проверява НАЛИЧИЕТО на подпис (Authenticode, PKCS#7 в таблицата за
   сигурност на PE файла) — без Windows, на всяка машина. Валидността му
   (доверен издател, ненарушен файл) проверява PowerShell стъпката в
   release-electron.yml с Get-AuthenticodeSignature.

   Употреба: node scripts/verify-signatures.js <папка> [<папка>…]
   Изход 0 — всичко е подписано; 1 — има неподписани (изброени). */
const fs = require('fs');
const path = require('path');

const PE_EXT = /\.(exe|dll|node)$/i;

/** 'signed' | 'unsigned' | null (не е PE). @param {Buffer} d */
function peSignature(d) {
  if (d.length < 0x40 || d.readUInt16LE(0) !== 0x5a4d) return null;          // 'MZ'
  const pe = d.readUInt32LE(0x3c);
  if (pe + 24 > d.length || d.readUInt32LE(pe) !== 0x00004550) return null;  // 'PE\0\0'
  const opt = pe + 24;
  const magic = d.readUInt16LE(opt);
  const dirs = opt + (magic === 0x20b ? 112 : 96);                           // PE32+ / PE32
  const secOff = dirs + 4 * 8;                                               // IMAGE_DIRECTORY_ENTRY_SECURITY
  if (secOff + 8 > d.length) return 'unsigned';
  const off = d.readUInt32LE(secOff), size = d.readUInt32LE(secOff + 4);
  if (!size || off + 8 > d.length) return 'unsigned';
  // WIN_CERTIFICATE: dwLength, wRevision 0x0200, wCertificateType 0x0002 (PKCS_SIGNED_DATA)
  const rev = d.readUInt16LE(off + 4), type = d.readUInt16LE(off + 6);
  return rev === 0x0200 && type === 0x0002 ? 'signed' : 'unsigned';
}

/** @param {string} root @returns {Array<{file:string, state:string}>} */
function scan(root) {
  /** @type {Array<{file:string, state:string}>} */ const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile() && PE_EXT.test(e.name)) {
        const st = peSignature(fs.readFileSync(p));
        if (st) out.push({ file: path.relative(root, p), state: st });
      }
    }
  };
  walk(root);
  return out.sort((a, b) => a.file.localeCompare(b.file));
}

if (require.main === module) {
  const roots = process.argv.slice(2);
  if (!roots.length) { console.error('Употреба: node scripts/verify-signatures.js <папка> [<папка>…]'); process.exit(2); }
  let total = 0; const bad = [];
  for (const r of roots) {
    for (const x of scan(r)) {
      total++;
      console.log((x.state === 'signed' ? 'подписан   ' : 'НЕПОДПИСАН ') + path.join(path.basename(r), x.file));
      if (x.state !== 'signed') bad.push(x.file);
    }
  }
  console.log(`\nИзпълними файлове: ${total}; неподписани: ${bad.length}.`);
  if (!total) { console.error('Не е намерен нито един изпълним файл — грешна папка?'); process.exit(1); }
  process.exit(bad.length ? 1 : 0);
}

module.exports = { peSignature, scan };
