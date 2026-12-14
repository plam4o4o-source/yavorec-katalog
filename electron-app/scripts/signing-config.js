'use strict';
/* ЦИФРОВИЯТ ПОДПИС НА ИЗДАНИЕТО ПРЕЗ AZURE ARTIFACT SIGNING (v2.4.96).
   =====================================================================
   Защо: Smart App Control в Windows 11 спира всеки изпълним файл, за който
   облачната услуга на Microsoft няма мнение и който НЯМА валиден подпис. Всяко
   издание на InvLib дава нови отпечатъци (версията в InvLib.exe, модулът на
   базата се компилира наново), тоест мнение никога няма — и неподписаното
   издание е блокирано. Измерено във v2.4.95: неподписани са 21 изпълними
   файла — инсталаторът, деинсталаторът, InvLib.exe, elevate.exe, пет DLL на
   Chromium, трите .node на better-sqlite3 и осемте приставки на NSIS, които
   инсталаторът разархивира и зарежда. Блокира ли се който и да е от тях,
   програмата не се инсталира или не тръгва.

   Как: electron-builder подписва сам през Azure (Invoke-TrustedSigning), щом
   в конфигурацията има win.azureSignOptions. Тук конфигурацията се сглобява от
   package.json („build“) плюс четирите НЕсекретни настройки на хранилището
   (Settings → Secrets and variables → Actions → Variables):
     ARTIFACT_SIGNING_ENDPOINT   — адресът на региона, напр. https://weu.codesigning.azure.net/
     ARTIFACT_SIGNING_ACCOUNT    — името на акаунта за подпис
     ARTIFACT_SIGNING_PROFILE    — името на профила на сертификата
     ARTIFACT_SIGNING_PUBLISHER  — издателят ТОЧНО както е в сертификата (CN)
   Секретите за вход (AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET)
   чете самият модул на Microsoft от средата — тук не минават.

   Без нито една от четирите — конфигурацията е package.json без промяна, тоест
   изданието излиза както досега (неподписано). С част от тях — грешка: тихо
   неподписано издание при наполовина въведени настройки е точно грешката, която
   иначе се открива чак когато Windows блокира програмата при библиотекаря.

   С подпис се включват още две неща:
     forceCodeSigning — неуспешен подпис спира изданието, вместо да излезе
       наполовина подписано;
     verifyUpdateCodeSignature — инсталираната програма приема обновление само
       ако е подписано от същия издател. Това затваря и точка 2 от проверката на
       защитите (v2.4.92): неподписано обновление от хранилището вече не се
       инсталира само. */
const path = require('path');

const VARS = ['ARTIFACT_SIGNING_ENDPOINT', 'ARTIFACT_SIGNING_ACCOUNT', 'ARTIFACT_SIGNING_PROFILE', 'ARTIFACT_SIGNING_PUBLISHER'];

/** @param {Record<string, string|undefined>} env */
function azureSigning(env) {
  const v = VARS.map(k => String((env && env[k]) || '').trim());
  if (v.every(x => !x)) return null;
  const missing = VARS.filter((k, i) => !v[i]);
  if (missing.length) {
    throw new Error('Подписът през Azure Artifact Signing е настроен наполовина — липсва: ' + missing.join(', ')
      + '. Попълнете всички четири или изтрийте всички (тогава изданието е неподписано).');
  }
  if (!/^https:\/\/[a-z0-9.-]+\.codesigning\.azure\.net\/?$/i.test(v[0])) {
    throw new Error('ARTIFACT_SIGNING_ENDPOINT „' + v[0] + '“ не е адрес на Azure Artifact Signing (https://<регион>.codesigning.azure.net/).');
  }
  return { endpoint: v[0], codeSigningAccountName: v[1], certificateProfileName: v[2], publisherName: v[3] };
}

/* SignPath Foundation — настройките на хранилището (Variables; ключът за API
   е в Secrets: SIGNPATH_API_TOKEN, проверява го release процесът). Слъговете на
   трите конфигурации на артефакти имат стойности по подразбиране — тези от
   .signpath/artifact-configurations/ в хранилището. */
const SIGNPATH_VARS = ['SIGNPATH_ORGANIZATION_ID', 'SIGNPATH_PROJECT_SLUG', 'SIGNPATH_SIGNING_POLICY_SLUG'];

/** @param {Record<string, string|undefined>} env @returns {null | {organizationId:string, projectSlug:string, policySlug:string, pluginsConfig:string, filesConfig:string, installerConfig:string}} */
function signpathSigning(env) {
  const v = SIGNPATH_VARS.map(k => String((env && env[k]) || '').trim());
  if (v.every(x => !x)) return null;
  const missing = SIGNPATH_VARS.filter((k, i) => !v[i]);
  if (missing.length) {
    throw new Error('Подписът през SignPath е настроен наполовина — липсва: ' + missing.join(', ') + '.');
  }
  return {
    organizationId: v[0], projectSlug: v[1], policySlug: v[2],
    pluginsConfig: String(env.SIGNPATH_ARTIFACT_CONFIG_PLUGINS || '').trim() || 'invlib-plugins',
    filesConfig: String(env.SIGNPATH_ARTIFACT_CONFIG_FILES || '').trim() || 'invlib-files',
    installerConfig: String(env.SIGNPATH_ARTIFACT_CONFIG_INSTALLER || '').trim() || 'invlib-installer'
  };
}

/** Кой подпис е настроен: 'azure' | 'signpath' | 'none'. Двата наведнъж — грешка. @param {Record<string, string|undefined>} env */
function signingMode(env) {
  const az = azureSigning(env || {});
  const sp = signpathSigning(env || {});
  if (az && sp) throw new Error('Настроени са и Azure Artifact Signing, и SignPath — оставете само единия.');
  return az ? 'azure' : sp ? 'signpath' : 'none';
}

/* SignPath: подписът е външен, в две обиколки — electron-builder вика
   scripts/sign-hook.js вместо signtool (виж обяснението там). Режимът идва от
   SIGN_HOOK_MODE (collect | apply), който release процесът задава сам. */
const HOOK_MODES = ['collect', 'apply'];

/** Конфигурацията на electron-builder за изданието. @param {Record<string, string|undefined>} env */
function buildConfig(env) {
  const pkg = require(path.join(__dirname, '..', 'package.json'));
  const base = JSON.parse(JSON.stringify(pkg.build));
  const e = env || {};
  const az = azureSigning(e);
  const hook = String(e.SIGN_HOOK_MODE || '').trim();
  if (hook) {
    if (!HOOK_MODES.includes(hook)) throw new Error('SIGN_HOOK_MODE трябва да е „collect“ или „apply“, а е „' + hook + '“.');
    if (az) throw new Error('Подпис през SignPath и през Azure едновременно — изберете единия.');
    return {
      ...base,
      forceCodeSigning: true,
      win: { ...base.win, signtoolOptions: { ...base.win.signtoolOptions, sign: path.join(__dirname, 'sign-hook.js') } }
    };
  }
  if (!az) return base;
  // signtoolOptions (подписът с .pfx файл) и azureSignOptions не вървят заедно.
  const { signtoolOptions: _pfx, ...win } = base.win;
  return {
    ...base,
    forceCodeSigning: true,
    win: { ...win, azureSignOptions: az, verifyUpdateCodeSignature: true }
  };
}

module.exports = { VARS, SIGNPATH_VARS, HOOK_MODES, azureSigning, signpathSigning, signingMode, buildConfig };
