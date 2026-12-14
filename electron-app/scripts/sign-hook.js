'use strict';
/* ПОДПИС ПРЕЗ SIGNPATH — ВЪНШЕН ПОДПИС НА ДВЕ СГЛОБЯВАНИЯ (v2.4.96).
   =====================================================================
   SignPath Foundation подписва САМО през своето действие в GitHub Actions, с
   артефакт от самото сглобяване (така проверява, че файловете са сглобени от
   кода в хранилището), и всяка заявка се одобрява ръчно. Тоест подписът не
   може да стане ВЪТРЕ в electron-builder, когато той поиска — а той иска
   подпис за файлове, които сам създава по пътя: InvLib.exe (след като впише
   версията и иконата), деинсталатора (генерира го насред сглобяването на
   инсталатора), elevate.exe и накрая самия инсталатор.

   Затова electron-builder получава тази функция вместо подписване
   (win.signtoolOptions.sign — виж scripts/signing-config.js) и тя работи в
   два режима, според SIGN_HOOK_MODE:

     collect — първото сглобяване: всеки файл, за който electron-builder иска
               подпис, се КОПИРА в <SIGN_HOOK_DIR>/unsigned под име
               <първите 16 знака от SHA-256>__<име>. Самият файл не се пипа.
               Тази папка отива в SignPath (заявка 2) и се връща подписана в
               <SIGN_HOOK_DIR>/signed със същите имена.
     apply   — второто сглобяване, със същия код: за всеки файл се смята SHA-256
               и, ако има подписано копие за ТОЧНО тези байтове, файлът се
               подменя с него. Готовият инсталатор няма как да е подписан
               предварително (съдържа вече подписаните файлове) — копира се в
               <SIGN_HOOK_DIR>/installer за заявка 3. Всеки друг файл без
               подписано копие спира сглобяването: значи второто сглобяване не
               е дало същите байтове като първото и изданието не бива да излезе
               наполовина подписано.

   Подменя се само по съвпадение на отпечатъка — подписан файл, който не
   отговаря на неподписания, никога не влиза в изданието. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const INSTALLER_RE = /^InvLib-Setup-.+\.exe$/i;
/* Деинсталаторът се генерира под ИМЕТО НА ИНСТАЛАТОРА с наставка
   („InvLib-Setup-2.4.95.__uninstaller.exe“, NsisTarget в electron-builder).
   Първата проба на пътя на SignPath на Windows го взе за инсталатора: не беше
   събран в обиколка 1 и излезе неподписан вътре в подписания инсталатор. */
/** @param {string} file */
function isInstaller(file) {
  const name = path.basename(file);
  return INSTALLER_RE.test(name) && !/__uninstaller\.exe$/i.test(name);
}

/** @param {string} file */
function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
/** Името на файла в папките за SignPath. @param {string} file */
function stageName(file) {
  return sha256(file).slice(0, 16) + '__' + path.basename(file).replace(/[^A-Za-z0-9._-]/g, '_');
}
function stageDirs() {
  const root = process.env.SIGN_HOOK_DIR;
  if (!root) throw new Error('SIGN_HOOK_DIR не е зададена — не се знае къде са файловете за SignPath.');
  return {
    unsigned: path.join(root, 'unsigned'),
    signed: path.join(root, 'signed'),
    installer: path.join(root, 'installer')
  };
}

/** Функцията, която electron-builder вика за всеки файл. @param {{path: string}} cfg */
async function signHook(cfg) {
  const file = cfg.path;
  const mode = process.env.SIGN_HOOK_MODE;
  const d = stageDirs();
  const installer = isInstaller(file);
  if (mode === 'collect') {
    if (installer) return;   // в първото сглобяване инсталаторът още е с неподписани части
    fs.mkdirSync(d.unsigned, { recursive: true });
    fs.copyFileSync(file, path.join(d.unsigned, stageName(file)));
    return;
  }
  if (mode === 'apply') {
    const signed = path.join(d.signed, stageName(file));
    if (fs.existsSync(signed)) { fs.copyFileSync(signed, file); return; }
    if (installer) {
      fs.mkdirSync(d.installer, { recursive: true });
      fs.copyFileSync(file, path.join(d.installer, path.basename(file)));
      return;
    }
    throw new Error(`Няма подписано копие за „${path.basename(file)}“ (${stageName(file)}): второто сглобяване `
      + 'не е дало същите байтове като първото. Изданието не излиза наполовина подписано.');
  }
  throw new Error('SIGN_HOOK_MODE трябва да е „collect“ или „apply“, а е „' + mode + '“.');
}

module.exports = signHook;
module.exports.stageName = stageName;
module.exports.sha256 = sha256;
module.exports.isInstaller = isInstaller;
