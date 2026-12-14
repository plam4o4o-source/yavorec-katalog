'use strict';
/* ПОДПИС ПРЕЗ SIGNPATH — ПОМОЩНИТЕ СТЪПКИ ОКОЛО ДВЕТЕ ОБИКОЛКИ (v2.4.96).
   Виж scripts/sign-hook.js за общата идея. Тук са трите стъпки, които не минават
   през electron-builder:

     plugins-collect <prep.json> <stage>
         приставките на NSIS (виж scripts/nsis-signing-prep.js) отиват в
         <stage>/plugins — за ОТДЕЛНА заявка към SignPath, ПРЕДИ първото
         сглобяване. Причината: деинсталаторът вгражда приставките. Ако те се
         подпишат заедно с останалото, деинсталаторът от първото сглобяване (с
         неподписани приставки) и този от второто (с подписани) се различават и
         подписаното му копие не пасва — точно това показа пробата на Windows;
     plugins-apply <prep.json> <stage>
         подписаните приставки от <stage>/plugins-signed се връщат в копията,
         от които electron-builder ги чете — и при двете сглобявания;
     finalize <dist> <signed-installer-dir>
         подписаният инсталатор (обиколка 2) заменя неподписания в dist, а
         .blockmap и latest.yml се смятат наново: автоматичното обновяване
         проверява SHA-512 и размера на инсталатора, а подписът ги променя.
         Без това всяка инсталирана програма би отказала обновлението. */
const fs = require('fs');
const path = require('path');
const { stageName, isInstaller } = require('./sign-hook');
const { peSignature } = require('./verify-signatures');

/** @param {string} prepJson */
function readPrep(prepJson) {
  const prep = JSON.parse(fs.readFileSync(prepJson, 'utf8'));
  if (!Array.isArray(prep.dlls) || !prep.dlls.length) throw new Error('В ' + prepJson + ' няма приставки.');
  return prep;
}

/** @param {string} prepJson @param {string} stage */
function pluginsCollect(prepJson, stage) {
  const dir = path.join(stage, 'plugins');
  fs.mkdirSync(dir, { recursive: true });
  const prep = readPrep(prepJson);
  for (const dll of prep.dlls) fs.copyFileSync(dll, path.join(dir, stageName(dll)));
  return prep.dlls.length;
}

/** @param {string} prepJson @param {string} stage */
function pluginsApply(prepJson, stage) {
  const prep = readPrep(prepJson);
  const missing = [];
  for (const dll of prep.dlls) {
    const signed = path.join(stage, 'plugins-signed', stageName(dll));
    if (!fs.existsSync(signed)) { missing.push(path.basename(dll)); continue; }
    if (peSignature(fs.readFileSync(signed)) !== 'signed') throw new Error('Върнатата приставка не е подписана: ' + signed);
    fs.copyFileSync(signed, dll);
  }
  if (missing.length) throw new Error('SignPath не върна подписани приставки: ' + missing.join(', '));
  return prep.dlls.length;
}

/** @param {string} dist @param {string} signedDir */
async function finalize(dist, signedDir) {
  const yaml = require('js-yaml');
  const { buildBlockMap } = require('app-builder-lib/out/targets/blockmap/blockmap');
  const exe = fs.readdirSync(dist).find(f => isInstaller(f));
  if (!exe) throw new Error('Няма инсталатор в ' + dist);
  const signed = path.join(signedDir, exe);
  if (!fs.existsSync(signed)) throw new Error('SignPath не върна ' + exe);
  if (peSignature(fs.readFileSync(signed)) !== 'signed') throw new Error('Върнатият инсталатор не е подписан.');
  const target = path.join(dist, exe);
  fs.copyFileSync(signed, target);
  const info = await buildBlockMap(target, 'gzip', target + '.blockmap');
  const latest = path.join(dist, 'latest.yml');
  const doc = /** @type {any} */ (yaml.load(fs.readFileSync(latest, 'utf8')));
  const entry = (doc.files || []).find((/** @type {any} */ f) => f.url === exe);
  if (!entry) throw new Error('latest.yml не описва ' + exe);
  entry.sha512 = info.sha512;
  entry.size = info.size;
  if (doc.path === exe) doc.sha512 = info.sha512;
  fs.writeFileSync(latest, yaml.dump(doc, { lineWidth: -1 }), 'utf8');
  return { exe, sha512: info.sha512, size: info.size };
}

if (require.main === module) {
  const [cmd, a, b] = process.argv.slice(2);
  const run = async () => {
    if (cmd === 'plugins-collect') console.log('Приставки към SignPath: ' + pluginsCollect(a, b));
    else if (cmd === 'plugins-apply') console.log('Подписани приставки на място: ' + pluginsApply(a, b));
    else if (cmd === 'finalize') { const r = await finalize(a, b); console.log(`${r.exe}: подписан; latest.yml и .blockmap — наново (${r.size} байта).`); }
    else { console.error('Употреба: plugins-collect|plugins-apply <prep.json> <stage> | finalize <dist> <signed-dir>'); process.exit(2); }
  };
  run().catch((e) => { console.error(e && e.message ? e.message : e); process.exit(1); });
}

module.exports = { pluginsCollect, pluginsApply, finalize };
