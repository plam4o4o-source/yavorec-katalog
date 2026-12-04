'use strict';
/* СТРАНИЦАТА НА ОНЛАЙН КАТАЛОГА ЗА САЙТА НА БИБЛИОТЕКАТА (v2.4.94).
   =====================================================================
   site/page-katalog.html е общ шаблон — в него няма име, адрес или данни на
   конкретна библиотека. Единственото, което страницата трябва да знае, е къде в
   GitHub програмата публикува katalog.json; то стои в блока katCfg в началото ѝ.
   Тук програмата попълва този блок (и заглавието на страницата) от своите
   настройки, за да може библиотекарят да постави готовата страница в редактора
   на сайта, без да пипа код. Името на библиотеката страницата взима от самия
   katalog.json (org/library, place), тоест то не се вгражда тук.

   Шаблонът: в пакетираната програма — resources/page-katalog.html
   (extraResources в package.json); при разработка — ../site/page-katalog.html. */
const fs = require('fs');
const path = require('path');

const CFG_RE = /(<script type="application\/json" id="katCfg">)([\s\S]*?)(<\/script>)/;
const TITLE_RE = /<title>[^<]*<\/title>/;

function templatePath(app, resourcesPath) {
  const packaged = path.join(resourcesPath || process.resourcesPath || '', 'page-katalog.html');
  if (app && app.isPackaged && fs.existsSync(packaged)) return packaged;
  return path.join(__dirname, '..', 'site', 'page-katalog.html');
}

const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Валидира настройките така, както ги валидира и самата страница. */
function pageConfig(s) {
  const user = String((s && s.gh_user) || '').trim();
  const repo = String((s && s.gh_repo) || '').trim();
  const branch = String((s && s.gh_branch) || 'main').trim() || 'main';
  if (!user || !repo) {
    throw new Error('Попълнете „Потребител в GitHub“ и „Хранилище“ в „Хранилище в GitHub“ по-горе — страницата чете каталога оттам.');
  }
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(user)) throw new Error('Потребителят в GitHub „' + user + '“ не е валидно име (букви, цифри, тире).');
  if (!/^[A-Za-z0-9._-]{1,100}$/.test(repo) || /^\.+$/.test(repo)) throw new Error('Хранилището „' + repo + '“ не е валидно име (букви, цифри, точка, тире, долна черта).');
  if (!/^[A-Za-z0-9._/-]{1,100}$/.test(branch) || branch.includes('..')) throw new Error('Клонът „' + branch + '“ не е валидно име.');
  return { ghUser: user, ghRepo: repo, ghBranch: branch };
}

/** Попълва шаблона. `s` — редът от settings (gh_user, gh_repo, gh_branch, org, lib_name). */
function buildKatalogPage(template, s) {
  if (!CFG_RE.test(template)) throw new Error('Шаблонът на страницата няма блок с настройки (katCfg) — не е от тази версия на InvLib.');
  const cfg = pageConfig(s);
  // JSON вътре в <script>: „<“ се пише като <, за да не затвори скрипта.
  const json = JSON.stringify(cfg).replace(/</g, '\\u003c');
  let out = template.replace(CFG_RE, (m, a, b, c) => a + json + c);
  const name = String((s && (s.org || s.lib_name)) || '').trim();
  if (name) out = out.replace(TITLE_RE, () => '<title>Електронен каталог – ' + escHtml(name) + '</title>');
  return out;
}

module.exports = { buildKatalogPage, pageConfig, templatePath, CFG_RE };
