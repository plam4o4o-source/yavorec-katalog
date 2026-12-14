'use strict';
/* ПРИСТАВКИТЕ НА ИНСТАЛАТОРА — ПОДПИСАНИ КОПИЯ (v2.4.96).
   =====================================================================
   Инсталаторът (NSIS) при пускане разархивира в %TEMP% осем свои DLL —
   System, nsDialogs, LangDLL, nsExec (от самия NSIS) и nsis7z, StdUtils, UAC,
   WinShell (от пакета с ресурси на electron-builder) — и ги зарежда. Никой от
   тях не е подписан, а electron-builder подписва само самия инсталатор и
   деинсталатора. При включен Smart App Control подписаният инсталатор пак би
   спрял на първата неподписана приставка (същото е описано от други издатели
   с Inno Setup: подписан инсталатор, блокиран заради вътрешния .tmp файл).

   Затова в release-electron.yml, преди сглобката:
     1) този скрипт взема двата пакета от кеша на electron-builder (тегли ги
        САМИЯТ electron-builder, със своите контролни суми), копира ги в
        подадената папка и казва кои DLL има в тях;
     2) PowerShell стъпката ги подписва с Invoke-TrustedSigning;
     3) ELECTRON_BUILDER_NSIS_DIR и ELECTRON_BUILDER_NSIS_RESOURCES_DIR сочат
        към копията — electron-builder ги чете вместо оригиналите.

   Употреба: node scripts/nsis-signing-prep.js <папка>
   Резултат: <папка>/prep.json — { nsisDir, resourcesDir, dlls: [...] }. Във
   файл, не в stdout: electron-builder, докато тегли пакетите, пише свои редове
   („• downloaded …“) в stdout и те разваляха JSON (първата проба на Windows
   падна точно така). При наличен GITHUB_ENV двете променливи се записват и там. */
const fs = require('fs');
const path = require('path');

/** Коренът на пакета с NSIS по пътя до makensis, както го връща electron-builder. @param {string} makensis */
function nsisRootOf(makensis) {
  const dir = path.dirname(makensis);
  // Старият пакет: <корен>/Bin/makensis.exe, <корен>/linux/makensis, <корен>/mac/makensis.
  // Новият: <корен>/makensis(.cmd).
  return /^(bin|linux|mac)$/i.test(path.basename(dir)) ? path.dirname(dir) : dir;
}

/** Всички DLL под папката (рекурсивно). @param {string} dir @returns {string[]} */
function listDlls(dir) {
  /** @type {string[]} */ const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listDlls(p));
    else if (e.isFile() && /\.dll$/i.test(e.name)) out.push(p);
  }
  return out.sort();
}

/** @param {string} target @param {any} [nsisToolset] */
async function prepare(target, nsisToolset) {
  const win = require('app-builder-lib/out/toolsets/windows');
  const make = await win.getMakeNsisPath(nsisToolset, undefined);
  const pluginsDir = await win.getNsisPluginsPath(nsisToolset, undefined);
  const nsisSrc = nsisRootOf(make.path);
  const resSrc = path.dirname(pluginsDir);   // getNsisPluginsPath връща <корен>/plugins
  const nsisDir = path.join(target, 'nsis');
  const resourcesDir = path.join(target, 'nsis-resources');
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(target, { recursive: true });
  fs.cpSync(nsisSrc, nsisDir, { recursive: true });
  fs.cpSync(resSrc, resourcesDir, { recursive: true });
  // Приставките са само в папките Plugins/plugins — останалото (makensis и пр.)
  // не влиза в инсталатора и не се подписва.
  const dlls = [];
  for (const root of [nsisDir, resourcesDir]) {
    for (const name of fs.readdirSync(root)) {
      if (/^plugins$/i.test(name)) dlls.push(...listDlls(path.join(root, name)));
    }
  }
  return { nsisDir, resourcesDir, dlls };
}

if (require.main === module) {
  const target = process.argv[2];
  if (!target) { console.error('Употреба: node scripts/nsis-signing-prep.js <папка>'); process.exit(2); }
  const pkg = require(path.join(__dirname, '..', 'package.json'));
  const toolset = pkg.build && pkg.build.toolsets ? pkg.build.toolsets.nsis : undefined;
  prepare(path.resolve(target), toolset).then((r) => {
    if (!r.dlls.length) throw new Error('Не са намерени приставки (DLL) в пакетите на NSIS — нещо в electron-builder се е променило.');
    if (process.env.GITHUB_ENV) {
      fs.appendFileSync(process.env.GITHUB_ENV,
        `ELECTRON_BUILDER_NSIS_DIR=${r.nsisDir}\nELECTRON_BUILDER_NSIS_RESOURCES_DIR=${r.resourcesDir}\n`, 'utf8');
    }
    fs.writeFileSync(path.join(path.resolve(target), 'prep.json'), JSON.stringify(r, null, 2), 'utf8');
    console.log(`Приставки за подпис: ${r.dlls.length} → ${path.join(path.resolve(target), 'prep.json')}`);
  }).catch((e) => { console.error(e && e.message ? e.message : e); process.exit(1); });
}

module.exports = { prepare, nsisRootOf, listDlls };
