// Онлайн каталог (публикуване през GitHub) + експорт в библиотечни формати —
// извадени от main.js в отделен модул (Фаза 4, стъпка 32). Изнасят се само
// библиографски данни и наличност — никога читатели, цени или служебни
// бележки. Свързаната папка е работно копие (git clone) на GitHub
// хранилището, от което сайтът чете каталога чрез raw.githubusercontent.com.
//
// scheduleCatalogWrite/flushCatalogWrite/buildCatalogPayload НЕ са тук —
// умишлено остават hoisted в main.js (виж коментара там), защото по-рано
// извадени модули (deaccession-acts.js, loans.js) вече ги ползват по пряка
// референция в обекта, подаден на техния require(), който се изпълнява
// ПРЕДИ мястото на този require() — преместването им тук би било същият
// TDZ капан като при logEvent.
//
// startAutoPushTimer/stopAutoPushTimer се връщат обратно към main.js,
// защото app.whenReady()/window-all-closed ги викат — но само вътре в
// отложени callback-и, не веднага при зареждане, така че редът тук е
// без значение (за разлика от scheduleCatalogWrite по-горе).
const { localDate } = require('../local-date');
/* Сигнатурата по ЕДНОТО правило (v2.4.71, кръг 45, М7) — виж дългия коментар
   при полето 995 в marcRecord по-долу. Изнесената функция от handlers/books.js е
   същата, която ползват етикетът, „Книги“, инвентарната книга и katalog.json. */
const { effectiveCallNumber } = require('./books');

/** @param {any} ipcMain @param {HandlerDeps} deps */
module.exports = function registerCatalogHandlers(ipcMain, deps) {
  /* BOOK_SELECT вече НЕ се взима тук (v2.4.64): и трите износа минават през
     EXPORT_SELECT по-долу — лека изброена проекция с агрегат вместо `b.*` с
     корелирана подзаявка на ред. Вж. дългия коментар при EXPORT_SELECT. */
  const {
    getDb, run, logAudit, dialog, getMainWindow, fs, path, execFile,
    csvCell, flushCatalogWrite, buildCatalogPayload, catalogJsonText, app
  } = deps;
  /* Последният опит за запис на katalog.json (v2.4.69, К3) — виж
     CATALOG_LAST_WRITE в main.js. Изрична зависимост, ако е подадена; иначе
     през самата flushCatalogWrite, която main.js снабдява с `.lastWrite()`.
     Старите тестови обвръзки без нито едното получават null — „няма какво да
     се каже“, а не грешка. */
  const catalogWriteState = typeof deps.getCatalogWriteState === 'function'
    ? deps.getCatalogWriteState
    : (flushCatalogWrite && typeof flushCatalogWrite.lastWrite === 'function'
      ? flushCatalogWrite.lastWrite : () => null);

  /* ПУБЛИКУВАНЕ В ОТДЕЛЕН КЛОН „katalog“ (v2.4.85).
     =====================================================================
     (а) КАКВО СТАВАШЕ. Всяко заемане и връщане сменя наличността (`av`) в
         katalog.json, а таймерът на 5 минути правеше `git add/commit/push` в
         `main` при всяка такава промяна — 41 автоматични commit-а за няколко
         дни, всеки от които пускаше и пълната проверка в CI (~8 минути на две
         машини). Хранилището растеше с по един многомегабайтов файл на commit,
         а историята на кода се губеше между редовете „Автоматично обновяване“.
     (б) ЗАЩО Е ГРЕШНО. Каталогът е ГЕНЕРИРАН файл: историята му не носи нищо
         (базата е източникът), а всеки commit в `main` струва място завинаги,
         минути на CI и шум в историята, която разработчикът и одитът четат.
     (в) ЗАЩО ТОЧНО ТАКА. Каталогът отива в клон `katalog`, който държи САМО
         katalog.json и е ЕДИН-ЕДИНСТВЕН commit без родител, подменян всеки
         път (push --force) — хранилището не расте, колкото и да се публикува.
         Commit-ът се сглобява с „водопроводните“ команди на git (hash-object
         → mktree → commit-tree), които НЕ пипат работното копие: нито index,
         нито изтегления клон — тоест нищо, което ръчна работа в папката или
         прекъснат git може да обърка. `main` продължава да получава
         katalog.json (за по-старите версии на сайта и приложението и за всеки
         друг, който чете оттам), но най-много веднъж на ден — при първото
         успешно публикуване за деня — и само ако съдържанието е различно;
         commit-ът носи `[skip ci]`. Ако GitHub откаже клона (права, защитени
         клонове), програмата се връща към стария път само през `main`, казва го
         веднъж в одитната следа и опитва клона наново на следващия ден.
     Състоянието (последно качен blob/commit, датата на дневното обновяване на
     `main`, резервният режим) се пази в .git/invlib-katalog.json — в самото
     работно копие, извън всичко, което git публикува. */
  const PUBLISH_BRANCH = 'katalog';
  const PUBLISH_REF = 'refs/heads/' + PUBLISH_BRANCH;
  const STATE_FILE = 'invlib-katalog.json';
  /* Ритъмът (v2.4.85). Промените по ФОНДА (нова, редактирана, отчислена книга)
     излизат при следващия цикъл на таймера (до 5 минути), а само наличността
     (заемане/връщане на гишето) — най-много веднъж на 30 минути: „налична“ в
     онлайн каталога никога не е обещание за запазване (виж „ДВЕ СКОРОСТИ“ в
     main.js), а всяко качване е няколко мегабайта по мрежата на читалището. */
  const AUTO_PUSH_INTERVAL_MS = 5 * 60 * 1000;
  const CIRC_PUBLISH_MS = 30 * 60 * 1000;
  const STARTUP_PUBLISH_MS = 45 * 1000;
  /* Таймерът тиктака на 5 минути, а сравнението с „30 минути“ / „следващ опит“
     иначе би пропускало цял цикъл заради милисекунди закъснение. */
  const TICK_SLACK_MS = 30 * 1000;
  // Заключване (*.lock), оставено от убит git, се маха чак когато е на поне толкова.
  const STALE_LOCK_MS = 2 * 60 * 1000;
  /* ИЗМЕНЕНИЯТА ОТ ГИШЕТО ДО ПУБЛИКУВАНЕТО (v2.4.85). main.js казва какви
     промени са влезли във файла и още не са публикувани — { fund, circ } (виж
     CATALOG_PUBLISH_DIRT там). Старите тестови обвръзки без тази зависимост
     получават „фонд“ — неизвестната промяна се публикува веднага, а не се бави,
     точно както при scheduleCatalogWrite() без вид. */
  const catalogChanges = deps.catalogChanges && typeof deps.catalogChanges.take === 'function'
    ? deps.catalogChanges
    : { peek: () => ({ fund: true, circ: false }), take: () => ({ fund: true, circ: false }), restore: () => {} };

  /* ФОНОВИЯТ GIT НИКОГА НЕ ОТВАРЯ ПРОЗОРЦИ (v2.4.85). Без тези две променливи
     изтекъл токен караше git (и Git Credential Manager) да поиска потребител и
     парола — от процес без конзола, на всеки 5 минути, докато библиотекарката
     работи на гишето. GIT_TERMINAL_PROMPT=0 спира въпроса в конзолата,
     GCM_INTERACTIVE=never — прозореца за вход; вместо тях git връща грешка, а
     програмата я превежда (виж AUTH_RE по-долу). */
  function gitEnv() {
    return Object.assign({}, process.env, { GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' });
  }
  /** @type {Set<any>} */
  const RUNNING_GIT = new Set();
  let QUIT_ABANDONED = false;
  /** @param {string} folder @param {string[]} args @param {string} [input] - подава се на stdin (git mktree)
      @returns {Promise<{ ok: boolean, code: any, stdout: string, stderr: string }>} */
  function gitRun(folder, args, input) {
    return new Promise((resolve) => {
      /* След изтеклия таван при затваряне (publishOnQuit) не тръгва нов git —
         прекъснатото публикуване просто довършва веригата си с грешки. */
      if (QUIT_ABANDONED) {
        resolve({ ok: false, code: 'ABANDONED', stdout: '', stderr: 'прекъснато при затваряне на програмата' });
        return;
      }
      /** @type {any} */
      let child = null;
      child = execFile('git', args, { cwd: folder, windowsHide: true, timeout: 30000, env: gitEnv() }, (error, stdout, stderr) => {
        if (child) RUNNING_GIT.delete(child);
        resolve({ ok: !error, code: error ? error.code : 0, stdout: (stdout || '').toString().trim(), stderr: (stderr || '').toString().trim() });
      });
      if (child && typeof child === 'object') {
        RUNNING_GIT.add(child);
        if (child.stdin) {
          // Процес, който вече е приключил, връща EPIPE на stdin — не бива да събаря програмата.
          child.stdin.on('error', () => {});
          child.stdin.end(input != null ? input : undefined);
        }
      }
    });
  }
  /* ОТКАЗАН ДОСТЪП — С ИМЕ (v2.4.85). Изтекъл или отнет токен до момента
     излизаше като суровото „fatal: Authentication failed for …“ или „could not
     read Username … terminal prompts disabled“ — английски текст, който не
     казва на библиотекарката какво да направи. */
  const AUTH_RE = /Authentication failed|could not read (Username|Password)|terminal prompts disabled|Invalid username or (password|token)|Permission to \S+ denied|Permission denied \(publickey|\b403\b/i;
  const AUTH_MESSAGE = 'GitHub отказа достъпа до хранилището — обновете достъпа до GitHub на този компютър: отворете '
    + 'папката на хранилището в Git Bash (или в командния ред) и изпълнете веднъж „git push“ — ще бъдете помолени да '
    + 'влезете в GitHub отново (най-често токенът е изтекъл или е отнет). Автоматичното публикуване нарочно не отваря '
    + 'прозорци за вход.';
  // Отказ на самия клон (права, защитени клонове, правила на хранилището) — не мрежа и не изтекъл достъп.
  const REJECT_RE = /\[remote rejected\]|\[rejected\]|hook declined|protected branch|GH0\d\d|not allowed|refusing/i;
  /** @param {string} prefix @param {{ stdout: string, stderr: string }} r @param {string} fallback */
  function gitError(prefix, r, fallback) {
    const raw = (r.stderr || r.stdout || '').trim();
    if (AUTH_RE.test(raw)) return AUTH_MESSAGE + ' (' + raw.split('\n').filter(Boolean).slice(-1)[0] + ')';
    return prefix + ': ' + (raw || fallback);
  }
  function isGitRepo(folder) {
    return folder && fs.existsSync(path.join(folder, '.git'));
  }
  /* Истинската папка на git. Обикновено е `.git`, но при работно дърво (git
     worktree) и подмодул `.git` е ФАЙЛ с ред „gitdir: …“. */
  /** @param {string} folder @returns {string | null} */
  function gitDirOf(folder) {
    const p = path.join(folder, '.git');
    try {
      const st = fs.statSync(p);
      if (st.isDirectory()) return p;
      const m = /^gitdir:\s*(.+?)\s*$/m.exec(fs.readFileSync(p, 'utf8'));
      if (m) return path.resolve(folder, m[1]);
    } catch (e) { /* няма .git — проверява се другаде */ }
    return null;
  }
  /** @param {string} folder */
  function readPubState(folder) {
    try {
      const gd = gitDirOf(folder);
      if (!gd) return {};
      const st = JSON.parse(fs.readFileSync(path.join(gd, STATE_FILE), 'utf8'));
      return st && typeof st === 'object' ? st : {};
    } catch (e) { return {}; }
  }
  /** @param {string} folder @param {any} st */
  function writePubState(folder, st) {
    try {
      const gd = gitDirOf(folder);
      if (!gd) return;
      const f = path.join(gd, STATE_FILE);
      fs.writeFileSync(f + '.tmp', JSON.stringify(st, null, 1), 'utf8');
      fs.renameSync(f + '.tmp', f);
    } catch (e) {
      // Без паметта следващото публикуване просто качва пак — не е повод да се спре.
      console.error('Онлайн каталог — състоянието на публикуването не се записа:', e.message);
    }
  }
  /* Ред в одитната следа, който НЕ бива да спре публикуването — при затваряне
     базата може вече да е затворена. */
  function safeAudit(detail) {
    try { logAudit('Онлайн каталог', detail); }
    catch (err) { console.error('Онлайн каталог — редът в следата не се записа:', err.message); }
  }
  /* ВЪЗСТАНОВЯВАНЕ СЛЕД ПРЕКЪСНАТ GIT (v2.4.85).
     (а) КАКВО СТАВАШЕ. git, убит насред работа (таймаутът от 30 s, спрян ток,
         затваряне на програмата), оставя .git/index.lock или започнат rebase.
         Rebase-ът се прекратяваше само когато САМ върне грешка; при убит процес
         не се прекратяваше нищо — и ВСЯКО следващо публикуване падаше на
         „index.lock: File exists“ или „rebase in progress“. Завинаги.
     (б) ЗАЩО Е ГРЕШНО. Сайтът замръзва без край, а единственият изход е ръчна
         работа в .git — нещо, което от библиотекарката не може да се иска.
     (в) ЗАЩО ТОЧНО ТАКА. В началото на всяко публикуване (вече в изключителния
         участък — нашият git не тече) се махат заключванията на git (*.lock в
         .git и под .git/refs), по-стари от 2 минути: толкова не държи
         заключване нито един жив git, а по-младо може да е на ръчна команда
         в същия миг. Започнат rebase/am/merge се прекратява със --abort —
         katalog.json е изцяло генериран, няма ръчна работа, която да се загуби. */
  /** @param {string} folder @returns {Promise<string[]>} */
  async function recoverInterruptedGit(folder) {
    const gd = gitDirOf(folder);
    if (!gd) return [];
    const done = [];
    const now = Date.now();
    /** @type {string[]} */
    const locks = [];
    try {
      for (const name of fs.readdirSync(gd)) if (name.endsWith('.lock')) locks.push(path.join(gd, name));
    } catch (e) { /* недостъпна папка — git ще каже сам */ }
    /** @param {string} dir @param {number} depth */
    const walk = (dir, depth) => {
      if (depth > 12) return;
      let entries;
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
      for (const e of entries) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p, depth + 1);
        else if (e.name.endsWith('.lock')) locks.push(p);
      }
    };
    walk(path.join(gd, 'refs'), 0);
    for (const f of locks) {
      try {
        if (now - fs.statSync(f).mtimeMs < STALE_LOCK_MS) continue;
        fs.unlinkSync(f);
        done.push('махнато заключване ' + path.relative(gd, f).split(path.sep).join('/'));
      } catch (e) { /* изчезнало междувременно или заключено от Windows — следващият път */ }
    }
    if (fs.existsSync(path.join(gd, 'rebase-merge')) || fs.existsSync(path.join(gd, 'rebase-apply'))) {
      const am = fs.existsSync(path.join(gd, 'rebase-apply', 'applying'));
      const r = await gitRun(folder, am ? ['am', '--abort'] : ['rebase', '--abort']);
      done.push((am ? 'прекратен започнат git am' : 'прекратен започнат rebase') + (r.ok ? '' : ' (неуспешно: ' + (r.stderr || r.stdout) + ')'));
    }
    if (fs.existsSync(path.join(gd, 'MERGE_HEAD'))) {
      const r = await gitRun(folder, ['merge', '--abort']);
      done.push('прекратено започнато сливане' + (r.ok ? '' : ' (неуспешно: ' + (r.stderr || r.stdout) + ')'));
    }
    if (done.length) {
      console.log('Онлайн каталог — възстановяване след прекъснат git:', done.join('; '));
      safeAudit('възстановяване след прекъсната git операция в „' + folder + '“: ' + done.join('; ') + '.');
    }
    return done;
  }
  // Разчита "потребител/хранилище" от адреса на origin — и за https, и за ssh адрес.
  async function gitRemoteSlug(folder) {
    if (!isGitRepo(folder)) return null;
    // Нарочно се чете суровата стойност от конфигурацията, а не "git remote get-url":
    // второто прилага правилата url.<база>.insteadOf и може да върне пренаписан адрес,
    // който вече не показва към кое хранилище в GitHub сочи папката.
    const r = await gitRun(folder, ['config', '--get', 'remote.origin.url']);
    if (!r.ok || !r.stdout) return null;
    const m = r.stdout.match(/github\.com[/:]([^/]+)\/([^/\s]+?)(?:\.git)?$/i);
    return m ? { user: m[1], repo: m[2], url: r.stdout } : { user: '', repo: '', url: r.stdout };
  }
  // Пази всяка библиотека да не публикува в чуждо хранилище: сравнява къде наистина сочи
  // папката с това, което е записано в настройките. Точно това е случаят, при който един
  // каталог може да бъде презаписан с данните на друга библиотека.
  async function catalogRemoteCheck(folder, s) {
    const slug = await gitRemoteSlug(folder);
    const u = (s.gh_user || '').trim(), r = (s.gh_repo || '').trim();
    if (!slug || !slug.user || !u || !r) return { slug, mismatch: false };
    const mismatch = slug.user.toLowerCase() !== u.toLowerCase() || slug.repo.toLowerCase() !== r.toLowerCase();
    return { slug, mismatch };
  }
  /* Старият път — commit на katalog.json в изтегления клон (обикновено main) и
     push. От v2.4.85 се ползва за дневното обновяване на `main` и като резервен
     път, ако GitHub откаже клона `katalog`. */
  /** @param {string} folder @param {string} branch
      @returns {Promise<{ ok: true, committed: boolean, pushed: boolean } | { ok: false, error: string }>} */
  async function publishToCheckedOutBranch(folder, branch) {
    const add = await gitRun(folder, ['add', 'katalog.json']);
    if (!add.ok) return { ok: false, error: gitError('git add', add, 'грешка') };
    /* `[skip ci]` (v2.4.85): обновяването на каталога не е промяна в кода —
       проверката в CI (~8 минути на две машини) за него не казва нищо. */
    const commit = await gitRun(folder, ['commit', '-m', 'Автоматично обновяване на каталога — ' + new Date().toISOString() + ' [skip ci]']);
    const nothing = !commit.ok && /nothing to commit|nothing added to commit|no changes added/i.test(commit.stdout + commit.stderr);
    if (!commit.ok && !nothing) {
      return { ok: false, error: gitError('git commit', commit, 'грешка') };
    }
    /* НИЩО НОВО — НИКАКЪВ PUSH (v2.4.85). Дотук след „nothing to commit“
       следваше push на всеки 5 минути — мрежова заявка, която нищо не качва.
       Push остава само ако клонът е ПРЕД отдалечения (commit от провален по-рано
       опит) или отдалеченият още не е известен (първо публикуване). */
    if (nothing) {
      const head = await gitRun(folder, ['rev-parse', 'HEAD']);
      const up = await gitRun(folder, ['rev-parse', '@{u}']);
      if (head.ok && up.ok && head.stdout === up.stdout) return { ok: true, committed: false, pushed: false };
    }

    let push = await gitRun(folder, ['push', '-u', 'origin', branch]);

    // Отхвърлен push (non-fast-forward) означава, че хранилището е било обновено отдругаде —
    // друг работен компютър, който също публикува каталога, или промяна направена в GitHub.
    // Това е нормално, а не грешка: изтегляме новото състояние, пренасяме нашия commit върху
    // него и опитваме пак. При разминаване в katalog.json печели нашата версия, защото файлът
    // е изцяло генериран от тази база данни — няма ръчни редакции, които да се загубят.
    if (!push.ok && /rejected|non-fast-forward|fetch first|behind/i.test(push.stderr) && !AUTH_RE.test(push.stderr)) {
      const fetch = await gitRun(folder, ['fetch', 'origin', branch]);
      if (!fetch.ok) return { ok: false, error: gitError('git fetch', fetch, 'грешка при изтегляне от GitHub') };

      const rebase = await gitRun(folder, ['rebase', '-X', 'theirs', 'origin/' + branch]);
      if (!rebase.ok) {
        await gitRun(folder, ['rebase', '--abort']);
        return { ok: false, error: 'Хранилището е обновено отдругаде и промените не можаха да се обединят ' +
          'автоматично. Отворете папката на хранилището и изпълнете „git pull“ ръчно, после опитайте пак. ' +
          '(' + (rebase.stderr || rebase.stdout || '') + ')' };
      }
      push = await gitRun(folder, ['push', 'origin', branch]);
    }

    if (!push.ok) return { ok: false, error: gitError('git push', push, 'грешка — проверете интернет връзката и удостоверяването пред GitHub') };
    return { ok: true, committed: commit.ok, pushed: true };
  }
  /* Клонът `katalog`: един commit без родител с единствения файл katalog.json.
     `manual` — „Публикувай сега“: качва и непроменено съдържание (същия commit,
     ако още го има — тоест без нов commit), за да поправи клон, пипнат отвън. */
  /** @param {string} folder @param {any} st @param {{ manual?: boolean }} o
      @returns {Promise<{ ok: true, blob: string, commit: string, changed: boolean, pushed: boolean }
        | { ok: false, error: string, auth?: boolean, rejected?: boolean }>} */
  async function publishKatalogBranch(folder, st, o) {
    const h = await gitRun(folder, ['hash-object', 'katalog.json']);
    if (!h.ok || !/^[0-9a-f]{40,64}$/.test(h.stdout)) return { ok: false, error: gitError('git hash-object', h, 'katalog.json не се чете') };
    let blob = h.stdout;
    const changed = st.blob !== blob;
    // Нищо ново спрямо последно каченото — няма push (v2.4.85, виж AUTO_PUSH по-долу).
    if (!o.manual && st.mode !== 'main' && !changed && st.commit) {
      return { ok: true, blob, commit: st.commit, changed: false, pushed: false };
    }
    let commit = null;
    if (!changed && st.commit) {
      const e = await gitRun(folder, ['cat-file', '-e', st.commit + '^{commit}']);
      if (e.ok) commit = st.commit;
    }
    if (!commit) {
      const w = await gitRun(folder, ['hash-object', '-w', 'katalog.json']);
      if (!w.ok || !/^[0-9a-f]{40,64}$/.test(w.stdout)) return { ok: false, error: gitError('git hash-object', w, 'katalog.json не се записва в .git') };
      blob = w.stdout;
      const tree = await gitRun(folder, ['mktree'], '100644 blob ' + blob + '\tkatalog.json\n');
      if (!tree.ok || !/^[0-9a-f]{40,64}$/.test(tree.stdout)) return { ok: false, error: gitError('git mktree', tree, 'грешка') };
      const c = await gitRun(folder, ['commit-tree', tree.stdout, '-m', 'Онлайн каталог — ' + new Date().toISOString() + ' [skip ci]']);
      if (!c.ok || !/^[0-9a-f]{40,64}$/.test(c.stdout)) return { ok: false, error: gitError('git commit-tree', c, 'грешка') };
      commit = c.stdout;
    }
    const push = await gitRun(folder, ['push', '--force', 'origin', commit + ':' + PUBLISH_REF]);
    if (!push.ok) {
      const raw = push.stderr + '\n' + push.stdout;
      return { ok: false, auth: AUTH_RE.test(raw), rejected: REJECT_RE.test(raw) && !AUTH_RE.test(raw),
        error: gitError('git push (клон ' + PUBLISH_BRANCH + ')', push, 'грешка — проверете интернет връзката и удостоверяването пред GitHub') };
    }
    return { ok: true, blob, commit, changed, pushed: true };
  }
  /** @typedef {{ ok: true, data: undefined, committed: boolean, branch?: string } | { ok: false, error: string }} GitPublishResult */
  /** @param {string} folder @param {{ manual?: boolean, quit?: boolean }} [opts] @returns {Promise<GitPublishResult>} */
  async function gitPublish(folder, opts) {
    const o = opts || {};
    if (!isGitRepo(folder)) return { ok: false, error: 'Папката не е git хранилище (липсва .git). Клонирайте хранилището с "git clone" веднъж, преди да я свържете тук.' };

    const db = getDb();
    const s = db.prepare('SELECT gh_user, gh_repo FROM settings WHERE id = 1').get() || {};
    const chk = await catalogRemoteCheck(folder, s);
    if (chk.mismatch && chk.slug) {   // mismatch е true само при разчетен slug
      return { ok: false, error: 'Спряно: свързаната папка сочи към хранилището ' +
        chk.slug.user + '/' + chk.slug.repo + ', а в настройките е записано ' +
        (s.gh_user || '—') + '/' + (s.gh_repo || '—') +
        '. Публикуването е спряно, за да не се презапише чужд каталог. ' +
        'Проверете дали сте клонирали собственото си хранилище.' };
    }
    await recoverInterruptedGit(folder);

    const branchRes = await gitRun(folder, ['rev-parse', '--abbrev-ref', 'HEAD']);
    const branch = branchRes.ok && branchRes.stdout && branchRes.stdout !== 'HEAD' ? branchRes.stdout : 'main';

    /* Локална самоличност ПРЕДИ първия commit. Одит v2.4.14: на свеж компютър
       без глобална git конфигурация `git commit` отказва и връща собствения си
       текст за user.email — съобщение, което стига до библиотекаря дословно,
       звучи като счупена програма и не се оправя от само себе си при следващите
       опити. Стойностите са локални за работното копие (--local), не пипат нищо
       друго на компютъра, и се задават само ако липсват. (И commit-tree за
       клона `katalog` иска същата самоличност.) */
    const who = await gitRun(folder, ['config', '--local', '--get', 'user.email']);
    if (!who.ok || !who.stdout) {
      await gitRun(folder, ['config', '--local', 'user.email', 'invlib@localhost']);
      await gitRun(folder, ['config', '--local', 'user.name', 'InvLib']);
    }

    const st = readPubState(folder);
    const today = localDate();
    /* Резервен режим (GitHub е отказал клона): стария път през изтегления клон,
       а клонът `katalog` се опитва наново веднъж на ден. Изтеглен клон с името
       `katalog` (ръчна настройка) не се презаписва с принудителен push. */
    const useKatalog = branch !== PUBLISH_BRANCH && (st.mode !== 'main' || st.fallbackDate !== today);
    if (!useKatalog) {
      const m = await publishToCheckedOutBranch(folder, branch);
      if (!m.ok) return m;
      LAST_CONTENT_PUSH_AT = m.pushed ? Date.now() : LAST_CONTENT_PUSH_AT;
      return { ok: true, data: undefined, committed: m.committed, branch };
    }

    const k = await publishKatalogBranch(folder, st, o);
    if (!k.ok) {
      if (!k.rejected) return { ok: false, error: k.error };
      /* GitHub отказа клона, но не и достъпа: старият път през `main`. Ако и той
         падне — това е общ проблем (мрежа, достъп) и се казва неговата грешка. */
      const m = await publishToCheckedOutBranch(folder, branch);
      if (!m.ok) return m;
      const first = !st.fallbackNoted;
      Object.assign(st, { mode: 'main', fallbackDate: today, fallbackNoted: true, mainDate: today });
      writePubState(folder, st);
      if (first) {
        safeAudit('GitHub не прие отделния клон „' + PUBLISH_BRANCH + '“ (' + k.error + '). Каталогът се публикува по стария '
          + 'начин — в клона „' + branch + '“ (сайтът чете …/' + branch + '/katalog.json). Програмата опитва клона наново '
          + 'веднъж на ден; това съобщение не се повтаря.');
      }
      console.error('Онлайн каталог — клонът ' + PUBLISH_BRANCH + ' е отказан, публикувано в ' + branch + ':', k.error);
      LAST_CONTENT_PUSH_AT = m.pushed ? Date.now() : LAST_CONTENT_PUSH_AT;
      return { ok: true, data: undefined, committed: m.committed, branch };
    }
    if (st.mode === 'main') {
      safeAudit('клонът „' + PUBLISH_BRANCH + '“ вече се приема от GitHub — каталогът отново се публикува там.');
    }
    Object.assign(st, { mode: PUBLISH_BRANCH, blob: k.blob, commit: k.commit });
    if (k.pushed) { st.pushedAt = new Date().toISOString(); LAST_CONTENT_PUSH_AT = Date.now(); }
    writePubState(folder, st);
    /* ВЕДНЪЖ ДНЕВНО И В `main` — за по-старите версии на сайта и на
       приложението, които още четат оттам. Провал тук не проваля публикуването:
       сайтът чете клона `katalog`, а `main` се опитва пак при следващия цикъл. */
    if (st.mainDate !== today) {
      const m = await publishToCheckedOutBranch(folder, branch);
      if (m.ok) {
        st.mainDate = today;
        writePubState(folder, st);
      } else {
        console.error('Онлайн каталог — дневното обновяване на клона ' + branch + ' не успя:', m.error);
      }
    }
    return { ok: true, data: undefined, committed: !!k.changed, branch: PUBLISH_BRANCH };
  }
  /* Последният провал на автоматичното публикуване, за да може интерфейсът да го
     покаже. Дотук грешката отиваше САМО в конзолата — а в готово приложение никой
     не отваря конзоли: изтекъл токен или разместено хранилище спираха публикуването
     завинаги, докато екранът продължаваше да обещава обновяване на всеки 5 минути.
     Онлайн каталогът можеше да остане замръзнал с месеци, без никой да разбере. */
  /** @type {{ at: string | null, error: string | null, okAt: string | null }} */
  let LAST_AUTO_PUSH = { at: null, error: null, okAt: null };
  function noteAutoPush(error) {
    const now = new Date().toISOString();
    LAST_AUTO_PUSH.at = now;
    LAST_AUTO_PUSH.error = error || null;
    if (!error) LAST_AUTO_PUSH.okAt = now;
  }
  /* ПРОВАЛИТЕ — САМО ПРИ ПРОМЯНА НА СЪСТОЯНИЕТО, И ВСЕ ПО-РЯДКО (v2.4.85).
     (а) КАКВО СТАВАШЕ. Без интернет всеки цикъл (12 на час) пишеше ред
         „автоматичното публикуване се провали“ в одитната следа и пускаше git
         по мрежата отново — ден без връзка оставяше ~100 еднакви реда, които
         заглушават истинските.
     (б) ЗАЩО Е ГРЕШНО. Одитната следа е за „какво се случи“: първият провал и
         възстановяването са събития, а сто повторения на едното — не.
     (в) ЗАЩО ТОЧНО ТАКА. Ред се пише при ПРЕХОДА: работеше → спря (с грешката,
         веднъж) и спря → тръгна отново. Докато не върви, опитите се разреждат:
         5, 10, 20, 40 минути, после веднъж на час. Успех или „Публикувай сега“
         връщат нормалния ритъм. Червената лента в „Онлайн каталог“ показва
         последната грешка през цялото време, както досега. */
  let FAILS = 0;
  let NEXT_TRY_AT = 0;
  /** @param {number} n - поредни провали */
  function backoffMs(n) {
    return Math.min(60, 5 * Math.pow(2, Math.max(0, n - 1))) * 60 * 1000;
  }
  /** @param {GitPublishResult} r @param {string} who */
  function notePublishOutcome(r, who) {
    if (r.ok) {
      if (FAILS > 0) {
        safeAudit('публикуването в GitHub отново минава (' + who + ', след ' + FAILS
          + (FAILS === 1 ? ' неуспешен опит' : ' неуспешни опита') + ').');
      }
      FAILS = 0;
      NEXT_TRY_AT = 0;
      noteAutoPush(null);
      return;
    }
    FAILS++;
    NEXT_TRY_AT = Date.now() + backoffMs(FAILS);
    noteAutoPush(r.error);
    if (FAILS === 1) {
      safeAudit(who + ' в GitHub се провали: ' + r.error + ' Програмата опитва пак след 5 минути, а докато не върви — '
        + 'все по-рядко (до веднъж на час); при възстановяване в следата излиза нов ред.');
    }
  }
  /* Едно публикуване в даден момент (одит v2.4.24). Таймерът на всеки 5 минути и
     бутонът „Публикувай сега“ пускаха git в ЕДНО И СЪЩО работно копие, без нищо да
     ги разделя, а gitPublish вериги до осем execFile-а по 30 секунди — прозорецът е
     широк. Резултатът беше не просто забавяне, а НЕВЯРНО СЪОБЩЕНИЕ: `git add`
     срещу зает .git/index.lock връщаше суровото английско „fatal: Unable to create
     …/index.lock: File exists“ (точно това, което обвивката наоколо съществува да
     не се случва), а в обратния ред rebase-ът на таймера се спъваше в незаписания
     katalog.json и програмата съветваше библиотекаря да изпълни „git pull“ ръчно —
     инструкция, която няма да помогне, защото хранилището изобщо не е изостанало. */
  let PUBLISHING = false;
  /** @type {Promise<GitPublishResult> | null} */
  let PUBLISHING_PROMISE = null;
  let LAST_CONTENT_PUSH_AT = 0;
  /** @param {string} folder @param {{ manual?: boolean, quit?: boolean }} [opts] @returns {Promise<GitPublishResult>} */
  async function gitPublishExclusive(folder, opts) {
    if (PUBLISHING) {
      return { ok: false, error: 'Публикуване вече тече — изчакайте няколко секунди и опитайте пак.' };
    }
    PUBLISHING = true;
    try {
      PUBLISHING_PROMISE = gitPublish(folder, opts).catch((err) => ({ ok: /** @type {false} */ (false), error: err.message }));
      return await PUBLISHING_PROMISE;
    } finally { PUBLISHING = false; PUBLISHING_PROMISE = null; }
  }
  /* ПРОМЕНИ ОТ ДРУГО РАБОТНО МЯСТО СТИГАТ ДО САЙТА (v2.4.71, кръг 45, М5).
     =====================================================================
     (а) КАКВО СТАВАШЕ. katalog.json се пише от отложения запис
         (scheduleCatalogWrite в main.js), а той се насрочва САМО от
         обработчиците в ТОЗИ процес. Заемане, връщане, нова книга или
         отчисляване, направени на второ работно място към същата база (мрежова
         папка), не насрочват нищо тук — и таймерът на 5 минути качваше в GitHub
         стария файл, без да го генерира наново. Тестерът (две връзки към една
         база): книга, заета от „станция Б“, стоеше „налична“ в katalog.json и
         след 100 s; едва ръчното „Генерирай katalog.json“ я записа „заета“.
         По-лошото: при две клонирани папки таймерът на станцията, която НЕ е
         пипала нищо, качва своя стар файл, а rebase с `-X theirs` в gitPublish
         нарочно дава предимство на нашия commit — тоест върху новия каталог на
         другата станция.
     (б) ЗАЩО Е ГРЕШНО. Онлайн каталогът е единственото, което читателят вижда от
         фонда; отчислена на другия компютър книга остава „налична“, новата
         партида я няма — до случайната следваща промяна точно на тази машина.
         Библиотека с две работни места (гише и каталогизация) живее така
         постоянно, а екранът не казва нищо, защото публикуването „минава“.
     (в) ЗАЩО ТОЧНО ТАКА. Преди качване таймерът пита SQLite дали базата е
         писана от ДРУГА връзка: `PRAGMA data_version` се сменя точно тогава и
         мълчи за нашите собствени записи (те минават по отложения запис, както
         досега). Ако е сменена — katalog.json се генерира наново през същата
         flushCatalogWrite(), която ползват „Генерирай“ и „Публикувай сега“
         (със същия предпазител и същата памет за последния запис), и чак тогава
         се качва. При първия цикъл след пускане отпечатък още няма и файлът
         също се генерира веднъж: какво е правила другата станция, докато тази е
         била изключена, не се знае — съмнение значи ново сглобяване, не старо
         качване. Отпечатъкът се взима ПРЕДИ записа: промяна, влязла докато
         файлът се пише, ще бъде хваната на следващия цикъл, а не изгубена.
         Ако записът е спрян или не успее, стар файл НЕ се качва — като при
         „Публикувай сега“ — а причината застава в червената лента. */
  let DB_SEEN = { db: null, v: null };
  function dataVersionNow() {
    const db = getDb();
    const v = db && typeof db.pragma === 'function' ? db.pragma('data_version', { simple: true }) : null;
    return { db, v };
  }
  function changedElsewhere() {
    const now = dataVersionNow();
    return now.v == null || DB_SEEN.db !== now.db || DB_SEEN.v !== now.v;
  }
  function rememberDbSeen(seen) { DB_SEEN = seen; }
  /** @type {ReturnType<typeof setInterval> | null} */
  let AUTO_PUSH_TIMER = null;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let STARTUP_PUSH_TIMER = null;
  /* Един цикъл на автоматичното публикуване. `startup` — първото публикуване
     ~45 s след пускане (v2.4.85): без ритъма за наличността и без изчакването
     след провал — програмата току-що е тръгнала и сайтът трябва да научи
     състоянието от сутринта, а не след 5 минути. */
  /** @param {{ startup?: boolean }} [opts] */
  async function autoPushTick(opts) {
    const o = opts || {};
    /* При обща база публикува само посоченият компютър (v2.4.96, т. 8). */
    if (typeof deps.catalogAutoHere === 'function' && !deps.catalogAutoHere()) return;
    try {
      const s = getDb().prepare('SELECT catalog_folder FROM settings WHERE id = 1').get();
      if (!s || !s.catalog_folder) {
        // Папката вече не е свързана — няма какво да се публикува, значи няма и
        // за какво да предупреждаваме. Иначе червената лента оставаше завинаги
        // за каталог, който вече не се публикува изобщо.
        noteAutoPush(null);
        return;
      }
      /* СВЪРЗАНА, НО НЕДОСТЪПНА ПАПКА НЕ Е „ВСИЧКО Е НАРЕД“ (v2.4.69, кръг 44, К3).
         (а) Дотук и този случай минаваше през noteAutoPush(null): изключен
             мрежов диск прави папката „не git хранилище“ (няма .git, защото
             няма нищо) и таймерът МАХАШЕ червената лента на всеки 5 минути.
         (б) Точно тогава сайтът спира да се обновява — лентата трябва да
             стои, а не да изчезва.
         (в) Липсваща папка е грешка с ясен изход; съществуваща папка без .git
             остава както досега (екранът вече казва „не е git хранилище“ в
             картата на папката и дава точната команда). */
      if (!fs.existsSync(s.catalog_folder)) {
        noteAutoPush('Папката на онлайн каталога „' + s.catalog_folder + '“ е недостъпна (изключен мрежов диск, '
          + 'преместена или изтрита папка) — каталогът нито се записва, нито се публикува. Свържете диска или '
          + 'изберете папката наново от „Онлайн каталог“.');
        return;
      }
      if (!isGitRepo(s.catalog_folder)) {
        noteAutoPush(null);
        return;
      }
      // Ако точно сега тече ръчно публикуване, този цикъл се пропуска мълчаливо —
      // ръчното ще качи същото. Затова тук няма noteAutoPush за отказа.
      if (PUBLISHING) return;
      // v2.4.85: след провал — изчакване 5, 10, 20 … 60 минути (виж notePublishOutcome).
      if (!o.startup && FAILS > 0 && Date.now() + TICK_SLACK_MS < NEXT_TRY_AT) return;
      const elsewhere = changedElsewhere();
      /* v2.4.85: само наличност (гишето) — най-много веднъж на 30 минути от
         последното истинско качване. Промяна от друго работно място е с
         неизвестен вид и затова минава веднага, както промяната по фонда. */
      const dirt = catalogChanges.peek();
      if (!o.startup && !elsewhere && dirt.circ && !dirt.fund && LAST_CONTENT_PUSH_AT
        && Date.now() - LAST_CONTENT_PUSH_AT + TICK_SLACK_MS < CIRC_PUBLISH_MS) return;
      // М5 (виж коментара при DB_SEEN): промяна от друго работно място → нов katalog.json преди качването.
      if (elsewhere) {
        const seen = dataVersionNow();
        const w = flushCatalogWrite() || {};
        if (w.blocked || (!w.written && w.error)) {
          const why = writeProblemText(w);
          console.error('Автоматично публикуване — katalog.json не е генериран наново:', why);
          noteAutoPush(why + ' Автоматичното публикуване НЕ качи стария файл; опитва отново след 5 минути.');
          return;
        }
        rememberDbSeen(seen);
      }
      const taken = catalogChanges.take();
      const r = await gitPublishExclusive(s.catalog_folder);
      if (!r.ok) catalogChanges.restore(taken);
      if (r.ok && r.committed) console.log('Автоматично публикувано в GitHub:', s.catalog_folder);
      if (!r.ok) console.error('Автоматично публикуване в GitHub — грешка:', r.error);
      notePublishOutcome(r, 'автоматичното публикуване');
    } catch (err) {
      console.error('Автоматично публикуване в GitHub — грешка:', err.message);
      noteAutoPush(err.message);
    }
  }
  function startAutoPushTimer() {
    if (AUTO_PUSH_TIMER) return;
    AUTO_PUSH_TIMER = setInterval(() => autoPushTick(), AUTO_PUSH_INTERVAL_MS);
    /* ПЪРВОТО ПУБЛИКУВАНЕ — МАЛКО СЛЕД ПУСКАНЕ (v2.4.85). Дотук първото идваше
       чак след 5 минути, а промени от вчера (затваряне без мрежа, друго работно
       място) чакаха още толкова. Отложено с 45 s, за да не се бори с отварянето
       на прозореца и с дневното копие; unref — не държи процеса жив. */
    if (!STARTUP_PUSH_TIMER) {
      STARTUP_PUSH_TIMER = setTimeout(() => { STARTUP_PUSH_TIMER = null; return autoPushTick({ startup: true }); }, STARTUP_PUBLISH_MS);
      if (STARTUP_PUSH_TIMER && typeof STARTUP_PUSH_TIMER.unref === 'function') STARTUP_PUSH_TIMER.unref();
    }
  }
  // Изгледът „Онлайн каталог“ пита оттук и показва предупреждение, ако последният
  // опит е бил неуспешен.
  /* `write` (v2.4.69, К3/К1): последният опит за запис на katalog.json —
     { at, ok, blocked, error, published, now, message, folder } или null.
     Публикуването и записът са две различни неща: успешен `git push` на стария
     файл не значи, че сайтът е актуален, затова екранът ги показва поотделно.
     `failures`/`nextTryAt` (v2.4.85): колко поредни провала и кога е следващият
     автоматичен опит — за лентата „Автоматичното публикуване не е успяло“. */
  ipcMain.handle('catalog:autoPushStatus', /** @returns {IpcReply<'catalog:autoPushStatus'>} */ () => run(() => Object.assign({}, LAST_AUTO_PUSH, {
    failures: FAILS, nextTryAt: FAILS > 0 && NEXT_TRY_AT ? new Date(NEXT_TRY_AT).toISOString() : null,
    write: catalogWriteState()
  })));
  function stopAutoPushTimer() {
    if (AUTO_PUSH_TIMER) { clearInterval(AUTO_PUSH_TIMER); AUTO_PUSH_TIMER = null; }
    if (STARTUP_PUSH_TIMER) { clearTimeout(STARTUP_PUSH_TIMER); STARTUP_PUSH_TIMER = null; }
  }
  /* ---------------- ЗАТВАРЯНЕ С НЕПУБЛИКУВАНИ ПРОМЕНИ (v2.4.57, v2.4.85) ----------------
     Какво е ставало дотук: main.js при 'window-all-closed' викаше
     stopAutoPushTimer() ПРЕДИ flushCatalogWrite(). Тоест katalog.json се записва
     в работното копие, но `git push` не се изпълнява — той има само две пътеки,
     таймера на 5 минути (вече спрян) и бутона „Публикувай сега“. Записаното
     остава в локалната папка и никой не разбира.
     Защо това е грешно ЗА БИБЛИОТЕКАТА: акт за отчисляване в 16:58 ч. и
     затваряне в 17:00 ч. означава, че отчислените книги стоят видими и „налични“
     на сайта до следващия работен ден — читател идва за книга, която библиотеката
     вече е бракувала. Същото важи и за новопостъпилите: партидата е вписана, а
     сайтът я няма. Разминаването може да трае дни (празници, отпуска) и
     единственото място, където изобщо личи, е конзолата, която никой не отваря.

     v2.4.57 не пускаше git при затваряне (верига от мрежови команди с таймаути
     от по 30 s би задържала затварянето минути), а показваше СИНХРОНЕН диалог
     при всяко непубликувано — тоест почти всеки натоварен ден.
     v2.4.85: при затваряне публикуването СЕ ПУСКА, във фонов режим и с ТАВАН
     (publishOnQuit по-долу, 12 s в main.js — CATALOG_QUIT_PUBLISH_MS): копието
     и затварянето на базата чакат най-много толкова, после продължават, а
     недовършеният git се спира. Диалогът остава само за случая, в който
     публикуването при затваряне НЕ успее или не стигне до края си. Проверката
     „има ли какво“ не пита git: единственото, което ни трябва, е „променян ли е
     katalog.json след последното успешно публикуване“ — на този въпрос
     отговаря самата файлова система. */
  const SESSION_START = Date.now();
  function unpublishedCatalogChange() {
    if (typeof deps.catalogAutoHere === 'function' && !deps.catalogAutoHere()) return null;   // т. 8
    const s = getDb().prepare('SELECT catalog_folder FROM settings WHERE id = 1').get() || {};
    if (!s.catalog_folder || !isGitRepo(s.catalog_folder)) return null;
    const file = path.join(s.catalog_folder, 'katalog.json');
    if (!fs.existsSync(file)) return null;
    const mtime = fs.statSync(file).mtimeMs;
    /* Отправната точка е последното УСПЕШНО публикуване в тази сесия (успех е и
       „нямаше какво да се публикува“ — виж noteAutoPush). Ако такова няма,
       отправната точка е пускането на програмата: файл, пипнат след старта и
       непубликуван оттогава, е точно случаят, който търсим. Промени от предишни
       сесии не се броят — за тях е публикуването след старта, а не затварянето. */
    const since = LAST_AUTO_PUSH.okAt ? Date.parse(LAST_AUTO_PUSH.okAt) : SESSION_START;
    if (!(mtime > since)) return null;
    return { folder: s.catalog_folder, at: new Date(mtime).toISOString() };
  }
  /** @type {{ started: boolean, done: boolean, ok: boolean, error: string | null, capMs: number }} */
  const QUIT_PUBLISH = { started: false, done: false, ok: false, error: null, capMs: 0 };
  /* Публикуване при затваряне (v2.4.85). Без какво да се публикува връща null —
     затварянето продължава синхронно, точно както досега. Иначе обещание, което
     се изпълнява с true/false (успяло / не успяло или не стигнало до края в
     capMs) и никога не хвърля. Таймерите се спират ВЕДНАГА — по време на
     изчакването не бива да тръгне нов цикъл. Вървящо публикуване (на таймера
     или на бутона) се изчаква в същия таван, после се проверява дали е качило
     всичко. */
  /** @param {number} capMs @returns {Promise<boolean> | null} */
  function publishOnQuit(capMs) {
    stopAutoPushTimer();
    let folder = null;
    try {
      const pending = unpublishedCatalogChange();
      if (pending) folder = pending.folder;
      else if (PUBLISHING) folder = (getDb().prepare('SELECT catalog_folder FROM settings WHERE id = 1').get() || {}).catalog_folder || null;
    } catch (err) {
      console.error('Публикуване при затваряне — проверката не мина:', err.message);
      return null;
    }
    if (!folder) return null;
    Object.assign(QUIT_PUBLISH, { started: true, done: false, ok: false, error: null, capMs });
    const work = (async () => {
      while (PUBLISHING_PROMISE) { try { await PUBLISHING_PROMISE; } catch (e) { /* не хвърля */ } }
      if (QUIT_ABANDONED) return null;
      if (!unpublishedCatalogChange()) return /** @type {GitPublishResult} */ ({ ok: true, data: undefined, committed: false });
      return gitPublishExclusive(folder, { quit: true });
    })().catch((err) => /** @type {GitPublishResult} */ ({ ok: false, error: err.message }));
    /** @type {ReturnType<typeof setTimeout> | undefined} */
    let cap;
    /** @type {Promise<null>} */
    // Без unref: таванът ТРЯБВА да удари, дори git да виси и нищо друго да не държи процеса.
    const timeout = new Promise((r) => { cap = setTimeout(() => r(null), capMs); });
    return Promise.race([work, timeout]).then((r) => {
      clearTimeout(cap);
      if (!r) {
        QUIT_ABANDONED = true;
        // Недовършеният git се спира: затварянето продължава, а остатъкът (заключване
        // в .git) се почиства при следващото публикуване — виж recoverInterruptedGit.
        for (const c of RUNNING_GIT) { try { c.kill(); } catch (e) { /* вече е приключил */ } }
        QUIT_PUBLISH.error = 'публикуването не приключи до ' + Math.round(capMs / 1000) + ' секунди';
        console.error('Публикуване при затваряне: ' + QUIT_PUBLISH.error + ' — прекъснато');
        return false;
      }
      QUIT_PUBLISH.done = true;
      QUIT_PUBLISH.ok = !!r.ok;
      QUIT_PUBLISH.error = r.ok ? null : r.error;
      try { notePublishOutcome(r, 'публикуването при затваряне'); }
      catch (err) { console.error('Публикуване при затваряне:', err.message); }
      return !!r.ok;
    }, () => false);
  }
  function warnUnpublishedCatalogOnQuit() {
    // Публикуването при затваряне е минало — няма за какво да се предупреждава.
    if (QUIT_PUBLISH.started && QUIT_PUBLISH.done && QUIT_PUBLISH.ok) return null;
    let pending = null;
    try {
      pending = unpublishedCatalogChange();
    } catch (err) {
      /* Базата вече може да е в затваряне, папката — недостъпна. Изходът не
         зависи от този доклад и НЕ бива да се проваля заради него, но мълчание
         тук би било същият дефект, който поправяме — затова остава в конзолата. */
      console.error('Проверка за непубликувани промени при затваряне:', err.message);
      return null;
    }
    if (!pending) return null;
    const why = QUIT_PUBLISH.started
      ? 'опитът за публикуване при затваряне не успя (' + (QUIT_PUBLISH.error || 'неизвестна причина') + ')'
      : 'програмата се затваря, преди да ги е публикувала';
    const text = 'Промените по фонда са записани в папката на онлайн каталога, но НЕ са публикувани в GitHub — '
      + why + '. Докато не се публикуват, сайтът показва стария каталог. При следващото пускане програмата '
      + 'публикува сама след по-малко от минута; ако промяната е спешна (например отчислени книги), отворете '
      + 'програмата и натиснете „Онлайн каталог“ → „Публикувай в GitHub сега“.';
    try { logAudit('Онлайн каталог', 'ВНИМАНИЕ при затваряне: ' + text); }
    catch (err) { console.error('Дневникът при затваряне:', err.message); }
    /* Диалогът е СИНХРОНЕН и нарочно: това е последното нещо, което програмата
       има да каже, и след него процесът си отива. Показва се само когато има
       какво да се публикува и публикуването при затваряне не е успяло. */
    try {
      if (dialog && typeof dialog.showMessageBoxSync === 'function') {
        dialog.showMessageBoxSync({
          type: 'warning', buttons: ['Разбрах'], defaultId: 0,
          title: 'Онлайн каталогът не е публикуван',
          message: 'Онлайн каталогът не е публикуван',
          detail: text
        });
      }
    } catch (err) { console.error('Съобщение при затваряне:', err.message); }
    return text;
  }
  /* Адресите, от които сайтът чете (v2.4.85). Каталогът се публикува в клона
     `katalog`; `gh_branch` (обикновено main) е клонът на работното копие, който
     се обновява веднъж дневно. В резервен режим (GitHub е отказал клона) —
     адресът на `gh_branch`, защото тогава само там е актуалното. */
  /** @param {any} s @param {string} [branch] */
  function ghRawUrl(s, branch) {
    const u = (s.gh_user || '').trim(), r = (s.gh_repo || '').trim();
    const b = branch || (s.gh_branch || 'main').trim() || 'main';
    if (!u || !r) return null;
    return `https://raw.githubusercontent.com/${u}/${r}/${b}/katalog.json`;
  }
  /** @param {any} s @param {string} branch */
  function cdnUrl(s, branch) {
    const u = (s.gh_user || '').trim(), r = (s.gh_repo || '').trim();
    if (!u || !r) return null;
    return `https://cdn.jsdelivr.net/gh/${u}/${r}@${branch}/katalog.json`;
  }
  /** @param {string | null} folder @param {any} s @returns {string} */
  function publishBranchFor(folder, s) {
    const main = (s.gh_branch || 'main').trim() || 'main';
    if (folder && isGitRepo(folder) && readPubState(folder).mode === 'main') return main;
    return PUBLISH_BRANCH;
  }
  // Предлага име на хранилище по името на библиотеката — на латиница, с тирета, защото
  // GitHub не приема кирилица и интервали в имената на хранилища.
  const TRANSLIT = { а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',
    н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sht',ъ:'a',ь:'',ю:'yu',я:'ya' };
  function suggestRepoName(s) {
    const base = (s.lib_name || s.org || '').toLowerCase()
      .replace(/[а-я]/g, c => (c in TRANSLIT ? TRANSLIT[c] : c))
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/-{2,}/g, '-');
    const short = base.split('-').filter(w => w.length > 2).slice(0, 4).join('-');
    return (short || 'biblioteka') + '-katalog';
  }

  ipcMain.handle('catalog:status', /** @returns {IpcReply<'catalog:status'>} */ () =>
    run(() => {
      const db = getDb();
      const s = db.prepare('SELECT catalog_folder, gh_user, gh_repo, gh_branch, lib_name, org FROM settings WHERE id = 1').get();
      /* Каталожният домейн НАРОЧНО е консервативен и НЕ ползва NULL-безопасната
         форма, за разлика от Таблото и справките: документ с непознат статус
         (внос отпреди enum тригера) НЕ се публикува навън — по-добре да липсва
         от публичния каталог, отколкото сайтът да го обяви за наличен и читател
         да дойде за книга, чието състояние никой не знае. Тази проверка стои и в
         самия износ (buildCatalogPayload в main.js) и в двете броячки тук —
         трите ТРЯБВА да са еднакви, иначе екранът обещава повече записи,
         отколкото файлът съдържа. Виж test/main-catalog-norms.test.js. */
      const pub = db.prepare(`SELECT COUNT(*) AS n FROM books WHERE status != 'отчислен' AND COALESCE(department,'') != 'служебен'`).get().n;
      /* `b.status = 'наличен'` — дословно същото условие, което слага флага „налична"
         в изнесения файл (publicBookFields в main.js: `b.available > 0 &&
         b.status === 'наличен'`). Дотук тук се броеше само по свободни бройки:
         документ със статус „липсващ“ или „за реставрация“ няма отворено заемане,
         тоест излизаше „наличен“ на екрана, а в каталога — не. Екранът обещаваше
         повече зелени етикети, отколкото сайтът показва. */
      /* v2.4.69 (кръг 44, К4 и К8): от бройките се изваждат и заделените
         резервации, и нашите документи, изпратени по входяща МЗС заявка —
         дословно както в buildCatalogPayload (main.js). Иначе екранът пак би
         обещавал повече „налични“, отколкото сайтът показва. */
      /* Със същите агрегатни LEFT JOIN-ове като товара, а не с три подзаявки на
         ред: mzs_requests няма индекс по book_id, а 15 000 корелирани обхождания
         на регистъра при всяко отваряне на екрана са излишни. */
      const avail = db.prepare(`
        SELECT COUNT(*) AS n FROM books b
        LEFT JOIN inventory i ON i.book_id = b.id
        LEFT JOIN (SELECT book_id, COUNT(*) AS n FROM loans WHERE date_in IS NULL GROUP BY book_id) o ON o.book_id = b.id
        LEFT JOIN (SELECT book_id, COUNT(*) AS n FROM holds WHERE status = 'заделена' GROUP BY book_id) hz ON hz.book_id = b.id
        LEFT JOIN (SELECT book_id, COUNT(*) AS n FROM mzs_requests
                   WHERE direction = 'входящо' AND book_id IS NOT NULL AND status IN ('изпратено', 'получено')
                   GROUP BY book_id) mz ON mz.book_id = b.id
        WHERE b.status = 'наличен' AND COALESCE(b.department,'') != 'служебен'
          AND COALESCE(i.quantity, 0) - COALESCE(o.n, 0) - COALESCE(hz.n, 0) - COALESCE(mz.n, 0) > 0
      `).get().n;
      /* v2.4.85: сайтът чете клона, в който програмата публикува (`katalog`, а в
         резервен режим — gh_branch); `rawUrlMain` е дневното копие в gh_branch. */
      const pb = publishBranchFor(s.catalog_folder, s);
      return {
        folder: s.catalog_folder || null, total: pub, available: avail,
        isGitRepo: isGitRepo(s.catalog_folder), rawUrl: ghRawUrl(s, pb),
        rawUrlMain: ghRawUrl(s), cdnUrl: cdnUrl(s, pb), publishBranch: pb,
        ghUser: s.gh_user, ghRepo: s.gh_repo, ghBranch: s.gh_branch,
        suggestedRepo: suggestRepoName(s), libName: s.lib_name || s.org || ''
      };
    })
  );
  // Проверява накъде наистина сочи свързаната папка. Извиква се от интерфейса, за да се
  // покаже предупреждение, преди да се стигне до публикуване.
  ipcMain.handle('catalog:remoteCheck', /** @returns {IpcAsyncReply<'catalog:remoteCheck'>} */ async () => {
    try {
      const s = getDb().prepare('SELECT catalog_folder, gh_user, gh_repo FROM settings WHERE id = 1').get() || {};
      if (!s.catalog_folder) return { ok: true, data: null };
      const chk = await catalogRemoteCheck(s.catalog_folder, s);
      return { ok: true, data: { mismatch: chk.mismatch, remote: chk.slug } };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });
  /* СМЯНАТА НА ХРАНИЛИЩЕТО ОСТАВЯ РЕД В СЛЕДАТА (v2.4.65, кръг 42, Б21)
     ==========================================================================
     (а) Дотук този канал минаваше мълчаливо. А точно тези три полета решават
     КОЙ АДРЕС чете публичният сайт на читалището: от тях се сглобява raw
     адресът на `katalog.json` (ghRawUrl) и по тях се проверява дали работната
     папка не сочи към ЧУЖДО хранилище (catalogRemoteCheck). Смяната им
     пренасочва каталога на библиотеката към друг профил в GitHub.
     (б) ЗАЩО Е ГРЕШНО. Онлайн каталогът е публичният регистър на фонда и
     единственото, което читателят вижда, без да влиза в библиотеката. Промяна,
     след която сайтът чете от друго място, е промяна в публикувания регистър —
     а до v2.4.64 съседното `catalog:chooseFolder` вече оставяше ред, тоест
     половината от същото действие се документираше, а другата не.
     (в) ЗАЩО ТОЧНО ТАКА. Вписва се СТАРОТО и НОВОТО, защото въпросът, който
     после се задава, е „откога сайтът чете от този адрес и какъв беше преди“.
     Ако нищо не се е променило (екранът записва формата и без промяна), ред не
     се прави — следа от незасегнати записи заглушава истинските. */
  ipcMain.handle('catalog:updateGh', /** @param {unknown} e @param {IpcArg<'catalog:updateGh'>} arg @returns {IpcReply<'catalog:updateGh'>} */ (e, { gh_user, gh_repo, gh_branch }) =>
    run(() => {
      const db = getDb();
      const before = db.prepare('SELECT gh_user, gh_repo, gh_branch FROM settings WHERE id=1').get() || {};
      const user = (gh_user || '').trim();
      const repo = (gh_repo || '').trim();
      const branch = (gh_branch || 'main').trim() || 'main';
      db.prepare('UPDATE settings SET gh_user=?, gh_repo=?, gh_branch=? WHERE id=1').run(user, repo, branch);
      const slug = (u, r, b) => (u || r ? (u || '—') + '/' + (r || '—') + ' (клон ' + (b || 'main') + ')' : '(не е зададено)');
      const old = slug(before.gh_user, before.gh_repo, before.gh_branch);
      const now = slug(user, repo, branch);
      if (old !== now) {
        logAudit('Онлайн каталог', 'хранилището в GitHub беше променено: ' + old + ' → ' + now
          + '. Оттук нататък публичният каталог на сайта се чете от този адрес.');
      }
    })
  );
  ipcMain.handle('catalog:chooseFolder', /** @returns {IpcAsyncReply<'catalog:chooseFolder'>} */ async () => {
    try {
      const db = getDb();
      const { canceled, filePaths } = await dialog.showOpenDialog(getMainWindow(), {
        title: 'Изберете локалното работно копие (git clone) на GitHub хранилището с каталога',
        properties: ['openDirectory', 'createDirectory']
      });
      if (canceled || !filePaths[0]) return { ok: false, error: 'Отказано от потребителя.' };
      const folder = filePaths[0];
      db.prepare('UPDATE settings SET catalog_folder = ? WHERE id = 1').run(folder);

      // Ако потребителят и хранилището още не са попълнени, се вземат от самата папка —
      // така новата библиотека получава своите настройки, без да ги въвежда на ръка.
      const s = db.prepare('SELECT gh_user, gh_repo FROM settings WHERE id = 1').get() || {};
      const chk = await catalogRemoteCheck(folder, s);
      let adopted = null;
      if (chk.slug && chk.slug.user && !(s.gh_user || '').trim() && !(s.gh_repo || '').trim()) {
        db.prepare('UPDATE settings SET gh_user = ?, gh_repo = ? WHERE id = 1').run(chk.slug.user, chk.slug.repo);
        adopted = chk.slug;
      }

      /* РЕЗУЛТАТЪТ ОТ ПЪРВИЯ ЗАПИС СЕ ГЛЕДА (v2.4.69, кръг 44, К1).
         (а) Дотук записът при свързване се пускаше и резултатът се изхвърляше:
             празна (или пробна) база, свързана към папката на истинския
             каталог, получаваше „Папката е свързана — katalog.json се обновява
             автоматично“, докато предпазителят всъщност беше СПРЯЛ записа.
         (б) Това е точно моментът, в който библиотекарката трябва да разбере,
             че тази база не е онази, от която е публикуван каталогът — преди да
             впише първата пробна книга.
         (в) Резултатът пътува до екрана (`write`), а редът в следата казва и
             дали записът е минал, спрян или неуспешен. */
      const w = flushCatalogWrite({ manual: true }) || {};
      logAudit('Онлайн каталог', 'папка за автоматичен запис: ' + folder
        + (w.blocked ? ' — първият запис е СПРЯН от предпазителя (публикувани ' + w.published + ', в тази база '
          + w.now + '); публикуваният katalog.json е оставен непроменен'
          : (w.error ? ' — първият запис НЕ успя: ' + w.error : '')));
      return { ok: true, data: folder, adopted, mismatch: chk.mismatch, remote: chk.slug,
        write: { written: !!w.written, blocked: !!w.blocked, error: w.error || null,
          published: w.published ?? null, now: w.now ?? null, message: writeProblemText(w) } };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });
  /* СПИРАНЕТО НА ОНЛАЙН КАТАЛОГА СЪЩО ОСТАВЯ РЕД (v2.4.65, кръг 42, Б21).
     Свързването (`catalog:chooseFolder`) се вписва от v2.4.49, а РАЗвързването —
     не. А то е по-тежкото от двете: от този миг публикуваният `katalog.json`
     замръзва в състоянието си отпреди секунда и сайтът на читалището показва
     фонд, който вече не отговаря на инвентарната книга — без нито едно
     предупреждение и без начин после да се разбере откога. Тук е и мястото да
     се каже, че файлът НЕ се маха: изключва се само записът от програмата
     нататък, а публикуваното си остава публикувано. */
  ipcMain.handle('catalog:disconnectFolder', /** @returns {IpcReply<'catalog:disconnectFolder'>} */ () =>
    run(() => {
      const db = getDb();
      const before = (db.prepare('SELECT catalog_folder FROM settings WHERE id = 1').get() || {}).catalog_folder || '';
      db.prepare('UPDATE settings SET catalog_folder = NULL WHERE id = 1').run();
      if (before) {
        logAudit('Онлайн каталог', 'автоматичният запис беше СПРЯН — папката „' + before
          + '“ вече не е свързана. Публикуваният файл katalog.json НЕ е изтрит: онлайн каталогът остава '
          + 'достъпен, но замръзва в състоянието си отпреди спирането и вече няма да следва инвентарната книга.');
      }
    })
  );
  // Одит v2.3.1 №8: и двата канала по-долу проверяваха САМО `w.blocked`, а не
  // `w.written` — реален провал на самия запис (напр. изключен мрежов диск:
  // ENOENT) минаваше за успех. `writeCatalogIfConfigured()` (main.js) вече
  // връща `error` с причината в такъв случай — тук се проверява и се показва.
  /* СЪОБЩЕНИЕТО СОЧИ СЪЩЕСТВУВАЩ БУТОН (v2.4.69, кръг 44, К11).
     (а) Дотук тук пишеше „използвайте „Ръчно извеждане““ — заглавие на карта,
         не бутон, а съседните съобщения в books.js и deaccession-acts.js пращаха
         към „Ръчен запис“, какъвто изобщо няма.
     (б) Съобщение, което праща към несъществуващо място, оставя библиотекарката
         без изход точно когато публикуването е спряно.
     (в) Текстът идва готов от main.js (writeCatalogIfConfigured → `message`) и
         назовава „Запиши въпреки това…“ в „Онлайн каталог“ — бутон, който
         екранът показва до предупреждението, — и резервния път „Ръчно извеждане
         → Каталог (JSON)…“. По-стар main.js без `message` получава същия текст
         оттук. */
  function writeProblemText(w) {
    if (!w || (!w.blocked && !w.error)) return null;
    const m = w.message || (w.blocked
      ? 'записът на онлайн каталога е СПРЯН: фондът в тази база излиза много по-малък от публикувания. Ако това '
        + 'наистина е фондът за публикуване, отворете „Онлайн каталог“ и натиснете „Запиши въпреки това…“ (или '
        + '„Ръчно извеждане“ → „Каталог (JSON)…“ върху katalog.json в папката).'
      : 'записът на каталога не успя: ' + w.error + '. Проверете дали папката е достъпна (свързан ли е мрежовият диск?).');
    return m.charAt(0).toUpperCase() + m.slice(1);
  }
  function assertCatalogWriteOk(w) {
    if (w.blocked || (!w.written && w.error)) throw new Error(writeProblemText(w));
    if (!w.written) {
      throw new Error('Записът на каталога не успя. Проверете дали папката е достъпна (свързан ли е мрежовият диск?).');
    }
  }
  ipcMain.handle('catalog:gitPublishNow', /** @returns {IpcAsyncReply<'catalog:gitPublishNow'>} */ async () => {
    const s = getDb().prepare('SELECT catalog_folder FROM settings WHERE id = 1').get();
    if (!s || !s.catalog_folder) return { ok: false, error: 'Първо изберете папка (git clone на хранилището).' };
    const seen = dataVersionNow();
    const w = flushCatalogWrite({ manual: true });
    try { assertCatalogWriteOk(w); }
    catch (err) { noteAutoPush(err.message); return { ok: false, error: err.message }; }
    rememberDbSeen(seen);   // М5: файлът току-що е сглобен от базата — таймерът няма нужда да го прави пак
    /* v2.4.85: бутонът връща нормалния ритъм — изчакването след провали се
       нулира (виж notePublishOutcome); ред за възстановяването се пише само
       ако преди това наистина не е вървяло. */
    const prevFails = FAILS;
    FAILS = 0;
    NEXT_TRY_AT = 0;
    const taken = catalogChanges.take();
    const r = await gitPublishExclusive(s.catalog_folder, { manual: true });
    if (!r.ok) catalogChanges.restore(taken);
    if (r.ok) {
      logAudit('Онлайн каталог', 'публикувано в GitHub' + (r.branch ? ' (клон ' + r.branch + ')' : '')
        + (r.committed ? '' : ' (нямаше промяна)') + (prevFails ? ' — след ' + prevFails
          + (prevFails === 1 ? ' неуспешен автоматичен опит' : ' неуспешни автоматични опита') : ''));
    }
    /* И ръчното публикуване обновява състоянието — иначе предупреждението за
       провалено автоматично публикуване продължава да твърди, че каталогът на
       сайта е стар, точно след като библиотекарят го е публикувал по бутона,
       който самото предупреждение му препоръчва. */
    notePublishOutcome(r, 'публикуването по бутона');
    return r;
  });
  /* `{ force: true }` (v2.4.69, К1) — изходът от предпазителя: екранът го праща
     САМО след „Запиши въпреки това…“ и изричен въпрос с двете числа. Тук остава
     редът в следата — кой брой е заменил кой, — защото това е съзнателно
     свиване на публичния каталог и после се пита „кой и кога го направи“. */
  ipcMain.handle('catalog:writeNow', /** @param {unknown} e @param {IpcArg<'catalog:writeNow'>} opts @returns {IpcReply<'catalog:writeNow'>} */ (e, opts) =>
    run(() => {
      const s = getDb().prepare('SELECT catalog_folder FROM settings WHERE id = 1').get();
      if (!s || !s.catalog_folder) throw new Error('Първо изберете папка за автоматичен запис.');
      const force = !!(opts && opts.force);
      const seen = dataVersionNow();
      const w = force ? flushCatalogWrite({ force: true, manual: true }) : flushCatalogWrite({ manual: true });
      assertCatalogWriteOk(w);
      rememberDbSeen(seen);   // М5: вж. DB_SEEN
      if (force && w.forced) {
        logAudit('Онлайн каталог', 'katalog.json е записан ВЪПРЕКИ предпазителя, по изрично потвърждение: '
          + 'публикуваните ' + w.published + ' записа са заменени с ' + w.now + '. Сайтът ще покаже новия брой след '
          + 'следващото публикуване.');
      }
      return true;
    })
  );

  /* ---------------- Експорт в библиотечни формати ----------------
     UNIMARC/MARCXML и Dublin Core. Целта е данните да не са заключени в тази
     програма: при преминаване към COBISS или към сводния каталог се подава файл,
     вместо да се преписват записите на ръка. */
  const xesc = (v) => String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;')
    // Управляващите знаци правят XML файла невалиден и някои редактори го отхвърлят
    // изцяло; табулация, нов ред и връщане на каретката са допустими и се пазят.
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
  const LANG_ISO = {
    'български': 'bul', 'английски': 'eng', 'руски': 'rus', 'немски': 'ger', 'френски': 'fre',
    'испански': 'spa', 'италиански': 'ita', 'турски': 'tur', 'гръцки': 'gre', 'румънски': 'rum',
    'сръбски': 'srp', 'македонски': 'mac', 'полски': 'pol', 'чешки': 'cze', 'украински': 'ukr'
  };
  /* Кодът на езика и дали наименованието му носи сведение (одит v2.4.21).
     Търсенето е без значение на главни букви и на крайни интервали: библиотекар,
     преименувал „английски“ на „Английски“ в номенклатурата, изнасяше `und` за
     всяка английска книга. А „друг“/„други“/„неизвестен“ са стойности по
     подразбиране без съдържание — бележка „Език: друг“ в общото поле 300 или в
     dc:description е шум в сводния каталог на всеки такъв запис. */
  const LANG_EMPTY = new Set(['друг', 'други', 'неизвестен', 'неизвестно', 'няма', '-', '—']);
  function langInfo(language) {
    const name = String(language || '').trim();
    if (!name) return { code: '', note: '' };
    const code = LANG_ISO[name.toLowerCase()] || 'und';
    const note = code === 'und' && !LANG_EMPTY.has(name.toLowerCase()) ? name : '';
    return { code, note };
  }
  // „Вазов, Иван“ → фамилия $a + име $b, както изисква UNIMARC 700.
  function splitName(name) {
    const s = String(name || '').trim();
    if (!s) return null;
    const i = s.indexOf(',');
    if (i > 0) return { a: s.slice(0, i).trim(), b: s.slice(i + 1).trim() };
    const w = s.split(/\s+/);
    return w.length > 1 ? { a: w[w.length - 1], b: w.slice(0, -1).join(' ') } : { a: s, b: '' };
  }
  /* Контролният номер на записа (UNIMARC 001) трябва да е УНИКАЛЕН в рамките на
     файла — приемащата система отхвърля или, по-лошо, презаписва запис с вече
     срещнат 001. Дотук беше `b.inv_number ?? b.id`: инвентарният номер е UNIQUE в
     схемата, но при документ БЕЗ инвентарен номер се падаше обратно към вътрешния
     rowid, който спокойно може да съвпадне с нечий чужд инвентарен номер (книга с
     инв. № 7 и некаталогизиран запис с id 7 дават два записа с 001 = 7).
     Затова резервният номер носи представка, каквато инвентарен номер няма как да
     има (колоната е INTEGER). Същото важи и за dc:identifier. */
  function recordId(b) {
    return (b.inv_number === null || b.inv_number === undefined || b.inv_number === '')
      ? 'invlib-id-' + b.id : String(b.inv_number);
  }
  function marcRecord(b, s) {
    const df = [];
    const add = (tag, i1, i2, subs) => {
      const parts = subs.filter(([, v]) => String(v ?? '').trim() !== '');
      if (!parts.length) return;
      df.push(`    <datafield tag="${tag}" ind1="${i1}" ind2="${i2}">\n` +
        parts.map(([c, v]) => `      <subfield code="${c}">${xesc(v)}</subfield>`).join('\n') +
        `\n    </datafield>`);
    };
    if (b.isbn) add('010', ' ', ' ', [['a', b.isbn]]);
    /* 101$a е КОДИРАНО поле — трибуквен код по ISO 639-2. Дотук непознат за
       таблицата език влизаше дословно („японски“), тоест файлът съдържаше кодирано
       поле с некодирана стойност и валидиращите системи го отхвърлят. Непознатият
       език става `und` (undetermined), а оригиналното наименование се пази в обща
       бележка 300, за да не се загуби. */
    const lang = langInfo(b.language);
    if (lang.code) add('101', '0', ' ', [['a', lang.code]]);
    // $h е „номер на част“ — томът на многотомно издание. Дотук той пътуваше в
    // поле 225 ($v) БЕЗ задължителното $a, тоест като поредица без заглавие.
    add('200', '1', ' ', [['a', b.title], ['e', b.subtitle], ['f', b.author], ['h', b.volume]]);
    add('210', ' ', ' ', [['a', b.city], ['c', b.publisher], ['d', b.year]]);
    add('215', ' ', ' ', [['a', b.pages]]);
    // 225 = заявка за поредица. $a (заглавие на поредицата) е задължително, затова
    // полето се строи само когато поредица наистина има.
    if (b.series) add('225', ' ', ' ', [['a', b.series], ['v', b.series_no]]);
    if (lang.note) add('300', ' ', ' ', [['a', 'Език: ' + lang.note]]);
    add('330', ' ', ' ', [['a', b.annotation]]);
    for (const kw of String(b.keywords || '').split(/[,;]/).map(s2 => s2.trim()).filter(Boolean)) {
      add('606', ' ', ' ', [['a', kw]]);
    }
    add('675', ' ', ' ', [['a', b.udk]]);
    const n = splitName(b.author);
    if (n) add('700', ' ', '1', [['a', n.a], ['b', n.b]]);
    /* 801 (Източник на записа) е задължително поле в UNIMARC и дотук липсваше
       изцяло: приемащата система нямаше как да разбере от коя библиотека идват
       записите — при сводния каталог това е точно въпросът, на който файлът трябва
       да отговори. $a страна, $b агенция (библиотеката), $c дата на обработката,
       $g правила за каталогизация. */
    const agency = ((s || {}).lib_name || (s || {}).org || '').trim();
    /* $c е дата в ОСНОВНАТА форма по ISO 8601 — YYYYMMDD, без тирета (одит v2.4.18).
       Дотук се изнасяше „2026-09-01“: стриктният валидатор — същият, заради който
       полето 801 изобщо беше добавено — отхвърля точно него. */
    add('801', ' ', '0', [['a', 'BG'], ['b', agency],
      ['c', localDate().replace(/-/g, '')], ['g', 'unimarc']]);
    // 995 е полето за екземпляри в българската практика (COMARC).
    /* 995$k Е СИГНАТУРАТА ПО ОБЩОТО ПРАВИЛО (v2.4.71, кръг 45, М7).
       (а) Дотук $k беше голото `b.call_number`. Книга, описана с помощниците на
           програмата — УДК „821.163.2-31“ и авторски знак „В 14“, без нищо в
           полето „Сигнатура“, — излизаше в UNIMARC БЕЗ $k (тестерът: 995 носеше
           само $f, $o и $r), а katalog.json и етикетът на гърба ѝ казват
           „821.163.2-31 В 14“. Колоната „Сигнатура“ в CSV-то беше празна по
           същата причина.
       (б) Сигнатурата е адресът на документа на рафта и реквизит на
           инвентарната книга (чл. 16, ал. 1 от Наредба № 3). Файлът за COBISS
           или за сводния каталог е пренос на описанията — ако там липсва
           адресът, който библиотеката вече показва навсякъде другаде,
           приемащата система получава екземпляр, който не може да бъде намерен,
           а служителят преписва сигнатурите на ръка, книга по книга.
       (в) Правилото не се преписва: вика се effectiveCallNumber() от
           handlers/books.js (попълнената „Сигнатура“ печели, иначе УДК +
           авторски знак) — същата функция, от която идва полето `g` в
           katalog.json. Затова EXPORT_SELECT по-долу тегли и `b.author_mark`. */
    add('995', ' ', ' ', [['f', b.inv_number], ['d', b.department], ['k', effectiveCallNumber(b)],
      ['o', b.category_name], ['r', b.status]]);
    return `  <record>\n` +
      `    <leader>     nam  22     3a 4500</leader>\n` +
      `    <controlfield tag="001">${xesc(recordId(b))}</controlfield>\n` +
      df.join('\n') + `\n  </record>`;
  }
  function buildMarcXml(books, s) {
    return `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<!-- UNIMARC в MARCXML структура. Изведено от библиотечна система „InvLib“. -->\n` +
      `<collection xmlns="http://www.loc.gov/MARC21/slim">\n` +
      books.map(b => marcRecord(b, s)).join('\n') + `\n</collection>\n`;
  }
  function buildDublinCore(books, s) {
    const rec = (b) => {
      const el = [];
      const put = (t, v) => { if (String(v ?? '').trim() !== '') el.push(`      <dc:${t}>${xesc(v)}</dc:${t}>`); };
      put('title', [b.title, b.subtitle].filter(Boolean).join(': '));
      put('creator', b.author);
      put('publisher', b.publisher);
      put('date', b.year);
      /* Същото правило като при UNIMARC 101 $a (одит v2.4.18: поправката там беше
         направена, а тук — не). dc:language е КОДИРАНО поле по препоръката на Dublin
         Core (ISO 639); „японски“ в него е неразчитаемо за приемащата система, която
         подрежда по код. Непознат език → `und`, а самото наименование се пази в
         бележка, за да не се губи сведението. */
      const lang = langInfo(b.language);
      put('language', lang.code);
      put('description', b.annotation);
      /* СЛЕД анотацията, не преди нея (одит v2.4.18, преглед на поправката отгоре).
         „друг“ е една от стойностите по подразбиране в номенклатурата на езиците и
         НЕ е в LANG_ISO — тоест бележката излизаше на съвсем обикновени записи, и то
         като ПЪРВИЯ dc:description. Приемаща система, която взима първия, показваше
         „Език по описание: друг“ на мястото на анотацията. */
      if (lang.note) put('description', 'Език по описание: ' + lang.note);
      put('type', b.category_name || 'text');
      put('format', b.pages);
      put('identifier', b.isbn ? 'ISBN ' + b.isbn : '');
      // Същата представка като при UNIMARC 001 — иначе документ без инвентарен
      // номер получава „inv:<rowid>“, който може да съвпадне с чужд инвентарен номер.
      put('identifier', 'inv:' + recordId(b));
      put('coverage', b.city);
      put('rights', s.lib_name || s.org || '');
      for (const kw of String(b.keywords || '').split(/[,;]/).map(x => x.trim()).filter(Boolean)) put('subject', kw);
      if (b.udk) put('subject', 'УДК ' + b.udk);
      return `    <record>\n${el.join('\n')}\n    </record>`;
    };
    return `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">\n` +
      books.map(rec).join('\n') + `\n</metadata>\n`;
  }
  /* Изнасяните навън записи следват СЪЩИТЕ изключения като онлайн каталога
     (buildCatalogPayload в main.js и двете броячки в catalog:status): без
     отчислени и без служебния отдел. Дотук UNIMARC и Dublin Core изнасяха ЦЯЛАТА
     таблица: сводният каталог получаваше записи за документи, които библиотеката
     вече не притежава (чл. 30 – 39 ги е отчислила), плюс служебните екземпляри,
     които никога не се предлагат на читател. Дотук числото в потвърждението
     („N записа") също броеше тях. */
  /* NULL-безопасно, за разлика от каталожния домейн по-горе, и това е съзнателна
     разлика: онлайн каталогът обещава наличност пред читател и там непознат статус
     основателно се пази вътре, а тук файлът е ПРЕНОС на записи към COBISS или към
     сводния каталог — да се изгуби запис при мигриране, защото статусът му е NULL
     (внесена база отпреди enum тригера), е по-тежко от това да пътува със статус,
     който приемащата система вижда дословно в 995$r. */
  const EXPORT_WHERE = `WHERE COALESCE(b.status,'') != 'отчислен' AND COALESCE(b.department,'') != 'служебен'`;
  /* ЛЕКА ПРОЕКЦИЯ ЗА ИЗНОСИТЕ, ВМЕСТО BOOK_SELECT (v2.4.64).
     =====================================================================
     И трите износа (UNIMARC, Dublin Core, CSV) минаваха през BOOK_SELECT, а
     той е направен за ЕДИН документ на екрана, не за целия фонд наведнъж:
       • `b.*` — 38 колони, включително описанието, авторския знак, адреса на
         корицата, cn_sort, datelastseen, created_at и номерата на акта и на
         партидата, които нито един от трите файла не съдържа;
       • КОРЕЛИРАНА ПОДЗАЯВКА за отворените заемания, изпълнена по веднъж НА РЕД
         (15 000 пъти).
     Измерено върху истинска база (15 000 документа, 13 800 изнасяни):
         самата заявка: BOOK_SELECT 124 ms · 10,60 МБ в паметта
                        тази проекция 89 ms · 7,05 МБ в паметта
         целият износ:  UNIMARC 527 → 455 ms, Dublin Core 301 → 287 ms,
                        CSV 280 → 227 ms (двата варианта, редуващо се в един
                        процес върху една и съща база)
     Това е СЪЩОТО преобразувание, което v2.4.31 вече направи за
     buildCatalogPayload (main.js): изброени колони + един агрегат по
     idx_loans_open вместо подзаявка на ред.

     СЪДЪРЖАНИЕТО НА ФАЙЛОВЕТЕ НЕ СЕ ПРОМЕНЯ. Изброени са всички полета, които
     marcRecord/buildDublinCore и колоните на CSV-то четат, плюс quantity и
     available в същия вид, в който ги дава BOOK_SELECT — заявката връща същите
     редове, в същия ред, със същите стойности; разликата е само в колоните,
     които никой не чете. quantity/available остават нарочно, макар днес нито
     един от трите файла да не ги извежда: така редът е ЗАМЕСТИТЕЛ на
     BOOK_SELECT и нова колона в някой износ утре няма да върне тихо
     корелираната подзаявка на ред. Пази се от test/katalog-v2464.test.js: там
     двата варианта на заявката се пускат върху една и съща база и трите файла
     се сравняват байт по байт. */
  const EXPORT_SELECT = `
    SELECT b.id, b.inv_number, b.barcode, b.register_date, b.title, b.subtitle, b.author,
           b.year, b.volume, b.isbn, b.pages, b.language, b.udk, b.call_number, b.author_mark,
           b.city, b.publisher, b.series, b.series_no, b.keywords, b.annotation,
           b.department, b.status, b.price,
           c.name AS category_name,
           COALESCE(i.quantity, 0) AS quantity,
           COALESCE(i.quantity, 0) - COALESCE(o.n, 0) AS available
    FROM books b
    LEFT JOIN categories c ON c.id = b.category_id
    LEFT JOIN inventory i ON i.book_id = b.id
    LEFT JOIN (SELECT book_id, COUNT(*) AS n FROM loans WHERE date_in IS NULL GROUP BY book_id) o ON o.book_id = b.id
  `;
  /* Без `where` връща ЦЕЛИЯ фонд — това е случаят на CSV износа, който по
     замисъл изнася и отчислените (вж. коментара при него). */
  function exportBooksFor(where) {
    return getDb().prepare(`${EXPORT_SELECT} ${where || ''} ORDER BY b.inv_number`).all();
  }
  function exportExcludedCount() {
    return getDb().prepare(`SELECT COUNT(*) AS n FROM books b
      WHERE COALESCE(b.status,'') = 'отчислен' OR COALESCE(b.department,'') = 'служебен'`).get().n;
  }
  ipcMain.handle('catalog:exportMarc', /** @returns {IpcAsyncReply<'catalog:exportMarc'>} */ async () => {
    try {
      const { canceled, filePath } = await dialog.showSaveDialog(getMainWindow(), {
        title: 'Извеждане в UNIMARC / MARCXML',
        defaultPath: 'fond-unimarc.xml',
        filters: [{ name: 'MARCXML', extensions: ['xml'] }]
      });
      if (canceled || !filePath) return { ok: false, error: 'Отказано от потребителя.' };
      const books = exportBooksFor(EXPORT_WHERE);
      const s = getDb().prepare('SELECT lib_name, org FROM settings WHERE id = 1').get() || {};
      fs.writeFileSync(filePath, buildMarcXml(books, s), 'utf8');
      logAudit('Извеждане UNIMARC', filePath + ' — ' + books.length + ' записа');
      return { ok: true, data: { path: filePath, count: books.length, excluded: exportExcludedCount() } };
    } catch (err) { return { ok: false, error: err.message }; }
  });
  /* Страницата за сайта (v2.4.94) — общият шаблон с попълнени адрес на
     хранилището и заглавие. Виж katalog-page.js. */
  ipcMain.handle('catalog:exportPage', /** @returns {IpcAsyncReply<'catalog:exportPage'>} */ async () => {
    try {
      const { buildKatalogPage, templatePath } = require('../katalog-page');
      const s = getDb().prepare('SELECT gh_user, gh_repo, gh_branch, org, lib_name FROM settings WHERE id = 1').get() || {};
      const html = buildKatalogPage(fs.readFileSync(templatePath(app), 'utf8'), s);   // проверява настройките преди диалога
      const { canceled, filePath } = await dialog.showSaveDialog(getMainWindow(), {
        title: 'Страница на онлайн каталога за сайта',
        defaultPath: 'page-katalog.html',
        filters: [{ name: 'HTML', extensions: ['html'] }]
      });
      if (canceled || !filePath) return { ok: false, error: 'Отказано от потребителя.' };
      fs.writeFileSync(filePath, html, 'utf8');
      logAudit('Онлайн каталог', 'изведена страница за сайта (' + s.gh_user + '/' + s.gh_repo + '): ' + filePath);
      return { ok: true, data: { path: filePath, ghUser: String(s.gh_user || '').trim(), ghRepo: String(s.gh_repo || '').trim() } };
    } catch (err) { return { ok: false, error: err.message }; }
  });

  ipcMain.handle('catalog:exportDc', /** @returns {IpcAsyncReply<'catalog:exportDc'>} */ async () => {
    try {
      const { canceled, filePath } = await dialog.showSaveDialog(getMainWindow(), {
        title: 'Извеждане в Dublin Core',
        defaultPath: 'fond-dublincore.xml',
        filters: [{ name: 'XML', extensions: ['xml'] }]
      });
      if (canceled || !filePath) return { ok: false, error: 'Отказано от потребителя.' };
      const books = exportBooksFor(EXPORT_WHERE);
      const s = getDb().prepare('SELECT lib_name, org FROM settings WHERE id = 1').get() || {};
      fs.writeFileSync(filePath, buildDublinCore(books, s), 'utf8');
      logAudit('Извеждане Dublin Core', filePath + ' — ' + books.length + ' записа');
      return { ok: true, data: { path: filePath, count: books.length, excluded: exportExcludedCount() } };
    } catch (err) { return { ok: false, error: err.message }; }
  });

  ipcMain.handle('catalog:export', /** @returns {IpcAsyncReply<'catalog:export'>} */ async () => {
    try {
      const { canceled, filePath } = await dialog.showSaveDialog(getMainWindow(), {
        title: 'Извеждане на онлайн каталог',
        defaultPath: 'katalog.json',
        filters: [{ name: 'JSON', extensions: ['json'] }]
      });
      if (canceled || !filePath) return { ok: false, error: 'Отказано от потребителя.' };
      const payload = buildCatalogPayload();
      /* Същият записвач като при автоматичното публикуване (v2.4.49): дотук
         ръчното извеждане пишеше по стария начин и изведеният файл, сложен в
         папката на каталога, връщаше 2 МБ разлика в git при всяка книга. */
      fs.writeFileSync(filePath, catalogJsonText(payload), 'utf8');
      logAudit('Извеждане на каталог', filePath + ' — ' + payload.items.length + ' записа');
      return { ok: true, data: filePath };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });
  ipcMain.handle('catalog:exportCsv', /** @returns {IpcAsyncReply<'catalog:exportCsv'>} */ async () => {
    try {
      const { canceled, filePath } = await dialog.showSaveDialog(getMainWindow(), {
        title: 'Извеждане на фонда (CSV)',
        defaultPath: 'fond.csv',
        filters: [{ name: 'CSV', extensions: ['csv'] }]
      });
      if (canceled || !filePath) return { ok: false, error: 'Отказано от потребителя.' };
      /* Отделна заявка за бройките: проекцията на износа връща `quantity` =
         наличност за заемане (COALESCE(i.quantity, 0)), а тук е нужна ОТЧЕТНАТА
         бройка (COALESCE(i.quantity, 1)) — същото правило като в КДБФ и
         инвентарната книга. Без колона за бройка сборът на цените в Excel дава
         стойност на фонда, занижена с всеки втори и следващ екземпляр.
         exportBooksFor() БЕЗ условие: CSV-то по замисъл изнася целия фонд,
         включително отчислените — за разлика от UNIMARC/Dublin Core. */
      const rows = exportBooksFor();
      const fq = new Map(getDb().prepare(
        'SELECT b.id, COALESCE(i.quantity, 1) AS fund_qty FROM books b LEFT JOIN inventory i ON i.book_id = b.id'
      ).all().map(r => [r.id, r.fund_qty]));
      const h = ['Инв. №', 'Баркод', 'Дата на вписване', 'Категория', 'Автор', 'Заглавие', 'Поредица', 'Място', 'Издателство',
        'Година', 'ISBN', 'Език', 'УДК', 'Сигнатура', 'Отдел', 'Бройки', 'Цена (€)', 'Цена (лв.)', 'Обща стойност (€)', 'Състояние'];
      // Защита срещу CSV/formula injection (Фаза 3): свободните текстови полета (заглавие,
      // автор и т.н.) идват от каталогизатора и биха могли случайно или нарочно да
      // започват с =, +, -, @ — символи, които Excel/LibreOffice изпълняват като формула
      // при отваряне на файла (напр. заглавие "=cmd|'/c calc'!A1"). Водещ апостроф
      // отпред неутрализира изпълнението, без видимо да променя стойността.
      const esc = csvCell;
      const csv = [h.join(';')].concat(rows.map(b => {
        const q = fq.has(b.id) ? fq.get(b.id) : 1;
        return [
          b.inv_number, b.barcode, b.register_date, b.category_name, b.author, b.title,
          [b.series, b.series_no].filter(Boolean).join(' '), b.city, b.publisher,
          /* „Сигнатура“ — по общото правило, както 995$k (v2.4.71, М7): дотук
             суровото поле оставяше колоната празна за книга, описана с УДК и
             авторски знак, а етикетът и katalog.json я показват. */
          b.year, b.isbn, b.language, b.udk, effectiveCallNumber(b), b.department,
          /* Цените се пазят в ЕВРО от v2.4.51; левът е справочна колонка до тях.
             Общата стойност се смята в записаната валута, не от преобразуваната —
             иначе сборът в изнесения файл не съвпада със сбора в програмата. */
          q, (b.price || 0).toFixed(2), ((b.price || 0) * 1.95583).toFixed(2),
          ((b.price || 0) * q).toFixed(2), b.status
        ].map(esc).join(';');
      })).join('\r\n');
      fs.writeFileSync(filePath, '﻿' + csv, 'utf8');
      // Всяко друго извеждане на данни навън се вписва в одитната следа; това
      // единствено не се вписваше — а изнася целия фонд заедно с цените.
      logAudit('Извеждане на фонда (CSV)', filePath + ' — ' + rows.length + ' записа');
      return { ok: true, data: filePath };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  return { startAutoPushTimer, stopAutoPushTimer, warnUnpublishedCatalogOnQuit, publishOnQuit };
};
