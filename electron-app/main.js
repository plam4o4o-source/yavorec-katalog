const { app, BrowserWindow, ipcMain, dialog, net, shell, Menu, session } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const Database = require('better-sqlite3');
const { ftsQuery, BOOKS_FTS_SETUP_SQL, READERS_FTS_SETUP_SQL } = require('./search-fts');
const { applyEnumTriggers } = require('./db/enum-triggers');
const { createDebouncer } = require('./debounce');
const { csvCell, isValidEmail, normalizeScanCode } = require('./security-utils');
const { ensureDbFolderAvailable } = require('./db-folder');
const { ensureHolidaysSeeded } = require('./bg-holidays');
const { localDate } = require('./local-date');
const { autoUpdater } = require('electron-updater');

let db;
let CURRENT_USER = '';
/* По-нова схема, забелязана ДОКАТО програмата работи (v2.4.96, т. 7) — виж run()
   и handlers/network.js. null = всичко е наред. */
/** @type {number | null} */
let DB_SCHEMA_OUTDATED = null;

// Фиксиран курс на БНБ, същият като в интерфейса.
const EUR_RATE = 1.95583;

/* ---------------- Постоянен дневник на грешки (за диагностика от разстояние) ----------------
   Пакетираната програма няма видима конзола за библиотекаря — досега всяка грешка,
   съобщена само с console.error, изчезваше безследно. Тук всичко, минало през
   console.error/console.warn, се записва и във файл в потребителската папка, плюс
   необработените изключения/promise-и, които иначе биха убили процеса без следа.
   Ротация: един файл на ден (log-YYYY-MM-DD.txt), пазят се последните LOG_KEEP_DAYS. */
const LOG_KEEP_DAYS = 30;
function logsDir() {
  const dir = path.join(app.getPath('userData'), 'logs');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
/* Приема и масив (от обвивките на console.*), и обикновени аргументи. Одит
   v2.4.14: пет от седемте места подаваха НИЗ, `args.map` хвърляше TypeError,
   собственият catch на функцията го поглъщаше и в дневника не влизаше нищо —
   включително при „Стартирането пропадна“, тоест точно когато библиотекарят е
   помолен да изпрати дневника. */
function logToFile(level, args, ...rest) {
  if (!Array.isArray(args)) args = [args, ...rest];
  return logToFileArr(level, args);
}
function logToFileArr(level, args) {
  try {
    if (!app.isReady()) return; // да не пипаме fs пътища, зависещи от userData, преди 'ready'
    const dir = logsDir();
    const day = localDate();
    const file = path.join(dir, `log-${day}.txt`);
    const text = args.map(a => {
      if (a instanceof Error) return a.stack || a.message;
      if (typeof a === 'string') return a;
      try { return JSON.stringify(a); } catch (e) { return String(a); }
    }).join(' ');
    fs.appendFileSync(file, `[${new Date().toISOString()}] [${level}] ${text}\n`, 'utf8');
  } catch (e) { /* ако дори логът гръмне, няма какво повече да направим тук */ }
}
function pruneOldLogs() {
  try {
    const dir = logsDir();
    const cutoff = Date.now() - LOG_KEEP_DAYS * 24 * 60 * 60 * 1000;
    for (const name of fs.readdirSync(dir)) {
      const m = name.match(/^log-(\d{4}-\d{2}-\d{2})\.txt$/);
      if (!m) continue;
      if (new Date(m[1] + 'T00:00:00Z').getTime() < cutoff) fs.unlinkSync(path.join(dir, name));
    }
  } catch (e) { /* почистването на стари логове никога не бива да пречи на стартирането */ }
}
const _origConsoleError = console.error.bind(console);
const _origConsoleWarn = console.warn.bind(console);
console.error = (...args) => { _origConsoleError(...args); logToFile('ERROR', args); };
console.warn = (...args) => { _origConsoleWarn(...args); logToFile('WARN', args); };
process.on('uncaughtException', (err) => {
  console.error('Необработена грешка в програмата (uncaughtException):', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('Необработено отхвърляне на promise (unhandledRejection):', reason);
});

/* ---------------- Местоположение на базата данни (за работа в мрежа) ----------------
   Малък config.json в постоянната потребителска папка сочи къде реално живее
   library.db — по подразбиране до самата програма/userData, но може да бъде
   и папка на мрежов диск, споделена от няколко работни компютъра. */
function configPath() {
  const dir = app.getPath('userData');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'config.json');
}
/* Празен обект при ПЪРВО пускане е нормално. Празен обект при неуспешно ЧЕТЕНЕ на
   съществуващ файл е нещо съвсем друго — и дотук двете бяха неразличими. Всяка
   грешка се превръщаше в „няма настройки“, а `app:setUser` (който се вика при
   всяка смяна на служителя от горния десен ъгъл) прави чети-промени-запиши: така
   един-единствен неуспешен прочит — например докато антивирусна програма държи
   файла, обичайно под Windows — изтриваше `dbFolder` ЗАВИНАГИ. На следващата
   сутрин програмата се отваряше на празна локална база, при това мълчаливо:
   предпазната мрежа за „мрежовата папка е недостъпна“ не се задейства, защото
   според програмата такава никога не е била задавана.

   Сега провалът се различава от липсата. При повреден или непрочетен файл
   readConfig хвърля, а извикващият решава какво да прави — а `writeConfig` пази
   отделно копие `config.bad.json`, преди да презапише, за да може пътят да бъде
   възстановен ръчно. */
function readConfigOrThrow() {
  const p = configPath();
  if (!fs.existsSync(p)) return {};            // първо пускане — наистина няма настройки
  const raw = fs.readFileSync(p, 'utf8');      // при заета/недостъпна папка хвърля — и трябва
  const cfg = JSON.parse(raw);                 // при повреден JSON хвърля — и трябва
  if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) throw new Error('config.json не е обект');
  return cfg;
}
function readConfig() {
  try { return readConfigOrThrow(); }
  catch (e) {
    console.error('config.json не можа да бъде прочетен:', e.message);
    return {};
  }
}
/* Пише атомарно (настрани → преименувай), за да не остане пресечен файл при спиране
   на тока насред записа — точно този файл сочи къде е базата на библиотеката. */
function writeConfig(cfg) {
  const p = configPath();
  const tmp = p + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2), 'utf8');
  fs.renameSync(tmp, p);
}
/* Чети-промени-запиши БЕЗ риск да загуби вече записани стойности: ако четенето се
   провали, записът се отказва изцяло, вместо да презапише файла с окастрен обект.
   По-добре смяната на служителя да не се запомни, отколкото пътят до базата да
   изчезне. */
function updateConfig(mutate) {
  let cfg;
  try { cfg = readConfigOrThrow(); }
  catch (e) {
    const p = configPath();
    try {
      if (fs.existsSync(p)) fs.copyFileSync(p, p.replace(/\.json$/, '.bad.json'));
    } catch (e2) { /* копието е удобство, не условие */ }
    console.error('config.json не се прочете — записът е отказан, за да не се загуби пътят до базата:', e.message);
    return false;
  }
  mutate(cfg);
  writeConfig(cfg);
  return true;
}
function defaultDbDir() {
  return app.isPackaged ? app.getPath('userData') : path.join(__dirname, 'db');
}
/* Разделя SQL текст на отделни изявления. Пропуска низовете в кавички и
   коментарите, за да не реже вътре в тях, и — съществено — разпознава тялото
   BEGIN … END на тригер: db/schema.sql съдържа точно един такъв
   (trg_loans_capacity), чието тяло има собствена точка и запетая. Първата версия
   го режеше на две негодни половини и при резервната пътека тригерът, който пази
   срещу двойно заемане на един екземпляр, изчезваше безшумно. */
function splitSqlStatements(sql) {
  const out = [];
  let cur = '', q = null, depth = 0;
  /* Думата се приема само ако е ЦЯЛА от двете страни: `end_date` и `ENDING`
     не са ключовата дума END. Дотук се проверяваше само лявата граница, а
     [A-Za-z]+ спира на `_` и на цифра — тоест идентификатор в тялото на тригер
     се четеше като край на блок. */
  const wordAt = (i) => {
    const m = /^[A-Za-z]+/.exec(sql.slice(i, i + 12));
    if (!m) return '';
    const after = sql[i + m[0].length];
    if (after && /[A-Za-z0-9_]/.test(after)) return '';
    return m[0].toUpperCase();
  };
  const isWordBoundary = (i) => i === 0 || !/[A-Za-z0-9_]/.test(sql[i - 1]);
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (q) { cur += ch; if (ch === q) q = null; continue; }
    if (ch === "'" || ch === '"') { q = ch; cur += ch; continue; }
    if (ch === '-' && sql[i + 1] === '-') { while (i < sql.length && sql[i] !== '\n') i++; cur += '\n'; continue; }
    /* Блоковите коментари се пропускат изцяло. Дотук се разпознаваха само
       редовите: db/schema.sql вече съдържа блокови, а апостроф вътре в такъв
       отваряше състояние „низ“, което никога не се затваря — целият остатък от
       файла се слепваше в едно изявление. */
    if (ch === '/' && sql[i + 1] === '*') {
      const close = sql.indexOf('*/', i + 2);
      i = close === -1 ? sql.length : close + 1;
      cur += ' ';
      continue;
    }
    if (isWordBoundary(i)) {
      const w = wordAt(i);
      // BEGIN брои само вътре в CREATE TRIGGER — иначе би хванало и BEGIN TRANSACTION,
      // каквото schema.sql не съдържа, но по-добре да не разчитаме на това.
      if (w === 'BEGIN' && /CREATE\s+TRIGGER/i.test(cur)) depth++;
      /* CASE … END вътре в тялото на тригер НЕ затваря блока. SQLite допуска
         такъв израз и старата версия го приемаше за край: тригерът изчезваше, а
         остатъкът от тялото му (например DELETE) се изпълняваше като обикновено
         изявление върху живата база. Затова CASE увеличава дълбочината заедно с
         BEGIN, а END намалява — така двете се съкращават взаимно. */
      else if (w === 'CASE' && depth > 0) depth++;
      else if (w === 'END' && depth > 0) {
        depth--;
        cur += sql.slice(i, i + 3); i += 2;
        // Точката и запетаята след последния END затваря целия CREATE TRIGGER.
        continue;
      }
    }
    if (ch === ';' && depth === 0) { if (cur.trim()) out.push(cur.trim() + ';'); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function resolveDbDir() {
  const cfg = readConfig();
  if (cfg.dbFolder && fs.existsSync(cfg.dbFolder)) return cfg.dbFolder;
  return defaultDbDir();
}
/* Обща ли е базата (мрежова папка)? Дотук отговорът се вземаше от
   `!!readConfig().dbFolder` — но resolveDbDir() пада към ЛОКАЛНАТА папка, когато
   dbFolder е зададена, а е недостъпна, и ensureDbFolderAvailable() с отговор
   „Работи с локална база“ НЕ маха реда от config.json. Тогава journal_mode се
   слагаше DELETE върху локален файл, а диалогът за по-нова база съветваше
   „изтрийте реда dbFolder“ за база, която изобщо не е мрежова (одит v2.4.21).
   Мрежова е тази база, чиято папка НЕ е локалната по подразбиране. */
function dbIsNetwork() {
  try { return path.resolve(resolveDbDir()) !== path.resolve(defaultDbDir()); }
  catch (e) { return !!readConfig().dbFolder; }
}
function resolveDbPath() {
  const dir = resolveDbDir();
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'library.db');
}

/* Настроена, но недостъпна папка (изключен мрежов диск) караше resolveDbDir() тихо да
   се върне към локалната папка, където веднага се създаваше НОВА, ПРАЗНА база — на
   екрана „всичко е изчезнало“, а въведеното след това остава завинаги отделено от
   общата база. Сега се пита изрично, преди базата да бъде отворена. Самото решение
   живее в db-folder.js без зависимост от Electron, за да е тестваемо. */
/* КАКВО ВСЪЩНОСТ Е „ЛОКАЛНАТА БАЗА“ (v2.4.71, кръг 45, находка С4).
   (а) КАКВО СТАВАШЕ ДОТУК. Двата диалога — „папката с базата не е достъпна“ и
   „config.json не се чете“ — обещаваха „ПРАЗНА локална база“. На компютър, чиято
   база е била ПРЕМЕСТЕНА в мрежовата папка („Работа в мрежа“ копира файла и
   оставя стария на мястото му), локалната база НЕ е празна: тя е пълната стара
   база от деня на преместването. Тестерът (s11-papka.js missing) натисна
   „Работи с локална база“ и получи фонд, читатели и заемания, които изглеждат
   като истинските — но са отпреди седмици.
   (б) ЗАЩО Е ГРЕШНО. Празната база веднага личи; пълната стара — не.
   Библиотекарката работи цял ден в нея, днешните заемания и новите документи
   влизат в стария файл, а общата база продължава без тях: данните се разцепват
   на две бази, без никой да разбере кога.
   (в) ЗАЩО ТОЧНО ТАКА. Текстът казва каквото ИМА на диска: ако локален файл
   няма (или е празен) — „нова, празна база“; ако има — „старата локална база“,
   с датата на последната промяна и броя документи в нея, за да се разпознае
   на пръв поглед. Файлът не се преименува и не се пипа: може да е единственото
   копие на нещо, а решението е на човека пред екрана. */
function localDbFileStamp(ms) {
  const d = new Date(ms), p = (n) => String(n).padStart(2, '0');
  return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + d.getFullYear() + ' г. ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ' ч.';
}
function describeLocalFallback() {
  const p = path.join(defaultDbDir(), 'library.db');
  let st = null;
  try { st = fs.existsSync(p) ? fs.statSync(p) : null; }
  catch (e) { console.error('Локалната база не се прочете:', e.message); }
  if (!st || st.size === 0) {
    return { exists: false, text: 'програмата ще създаде НОВА, ПРАЗНА локална база на този компютър' };
  }
  let touched = st.mtimeMs;
  try { if (fs.existsSync(p + '-wal')) touched = Math.max(touched, fs.statSync(p + '-wal').mtimeMs); }
  catch (e) { console.error('Журналът на локалната база не се прочете:', e.message); }
  let books = null;
  try {
    const ro = new Database(p, { readonly: true, fileMustExist: true });
    try { books = ro.prepare('SELECT COUNT(*) AS n FROM books').get().n; } finally { ro.close(); }
  } catch (e) { books = null; }
  return {
    exists: true,
    text: 'програмата ще отвори СТАРАТА локална база на този компютър — последна промяна на '
      + localDbFileStamp(touched)
      + (books != null ? ', ' + books + (books === 1 ? ' документ' : ' документа') + ' във фонда' : '')
      + '. Най-често това е базата отпреди преместването в общата папка: в нея НЯМА нищо, въведено '
      + 'в общата база след тази дата, макар да изглежда пълна'
  };
}
function askAboutMissingDbFolder(folder) {
  const local = describeLocalFallback();
  const choice = dialog.showMessageBoxSync({
    type: 'warning',
    noLink: true,
    buttons: ['Опитай отново', 'Работи с локална база', 'Изход'],
    defaultId: 0,
    cancelId: 2,
    title: 'Папката с базата данни не е достъпна',
    message: 'Настроената папка с базата данни не е достъпна:\n' + folder,
    detail: 'Обикновено това означава, че мрежовият диск не е свързан или че компютърът, '
      + 'който споделя папката, е изключен.\n\n'
      + '• „Опитай отново“ — свържете диска и натиснете бутона.\n'
      + '• „Работи с локална база“ — ' + local.text + '. Данните, '
      + 'въведени в нея, НЯМА да попаднат в общата база.\n'
      + '• „Изход“ — затваря програмата, без да променя нищо. Това е безопасният избор.'
  });
  return choice === 0 ? 'retry' : (choice === 1 ? 'local' : 'quit');
}

// CREATE TABLE IF NOT EXISTS в schema.sql не пипа таблица, която вече съществува —
// затова колони, добавени в по-нова версия на програмата, трябва изрично да се
// добавят и към вече съществуваща база данни (иначе UPDATE/SELECT към тях гърми
// с "no such column" в стари, вече инсталирани бази). table/columns са фиксирани
// литерали в кода (не потребителски вход), затова е безопасно да се сглобяват в SQL.
function ensureColumns(table, columns) {
  const existing = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map(r => r.name));
  for (const [name, ddl] of Object.entries(columns)) {
    if (!existing.has(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${ddl}`);
  }
}

/* Ключ за сортиране на сигнатури: числата се допълват с нули отпред, така че
   „Ч-9" да се нареди преди „Ч-84" (като числа), а не след него (като текст). */
function cnSortKey(s) {
  return String(s || '').toUpperCase().trim().replace(/\d+/g, m => m.padStart(6, '0'));
}
/* Засява номенклатура (authorised_values), ако категорията е празна: първо
   стандартният списък, после и стойностите, които вече се срещат в books —
   така падащото меню не губи нищо от съществуващите данни. */
function seedAuthorisedValues(category, defaults) {
  const n = db.prepare('SELECT COUNT(*) AS n FROM authorised_values WHERE category = ?').get(category).n;
  if (n > 0) return;
  const field = { department: 'department', language: 'language', location: 'department' }[category];
  const existing = category === 'location' ? [] :
    db.prepare(`SELECT DISTINCT ${field} AS v FROM books WHERE ${field} IS NOT NULL AND TRIM(${field}) <> ''`).all().map(r => r.v);
  const values = [...defaults];
  for (const v of existing) if (!values.includes(v)) values.push(v);
  const ins = db.prepare('INSERT OR IGNORE INTO authorised_values (category, value, sort) VALUES (?, ?, ?)');
  db.transaction(() => values.forEach((v, i) => ins.run(category, v, i))).immediate();
}

/* Отворена ли е при ТОЗИ старт нова/празна база (файлът липсваше или беше с
   дължина 0) — С2, виж askRestoreForEmptyDb(). */
let DB_OPENED_EMPTY = false;
function initDb() {
  const dbPath = resolveDbPath();
  const isNew = !fs.existsSync(dbPath);
  /* С2 (v2.4.71): файл с дължина 0 (спрян ток насред запис, антивирусна, която
     го е „изчистила“) SQLite отваря като НОВА база — за библиотекарката това е
     същото като изчезнал файл и се третира като него. */
  let isEmptyFile = false;
  try { isEmptyFile = !isNew && fs.statSync(dbPath).size === 0; }
  catch (e) { console.error('Размерът на базата не се прочете:', e.message); }
  DB_OPENED_EMPTY = isNew || isEmptyFile;
  const isNetwork = dbIsNetwork(); // папката НЕ е локалната по подразбиране — обичайно мрежов диск
  db = new Database(dbPath);
  /* busy_timeout е настройка на връзката, не запис във файла — и трябва да е ПРЕДИ
     пазача: първото четене на user_version иначе чака подразбиращите се 5 s, а
     миграция над 5 s на другата станция по мрежов дял дава „locked“ вместо
     изчакване (одит v2.4.21). */
  db.pragma('busy_timeout = ' + (isNetwork ? 20000 : 8000));
  /* ПЪРВОТО нещо след отварянето — преди journal_mode (който преобразува файла и
     оставя -wal/-shm до него), преди schema.sql и преди старите backfill-и
     по-долу. Виж дългата бележка при самата функция за какво беше измерено, че се
     случва, когато проверката стои по-късно. */
  const versionAtOpen = assertSchemaNotNewer();
  /* ОБНОВЯВАНЕ НА ОБЩАТА БАЗА ПРИ ДРУГИ СВЪРЗАНИ КОМПЮТРИ (v2.4.96, т. 7). Тази
     версия ще вдигне схемата, а другите компютри с по-стара програма ще откажат
     да работят, докато не се обновят. Дотук това ставаше без дума. */
  if (isNetwork && versionAtOpen > 0 && versionAtOpen < CURRENT_SCHEMA_VERSION && !approveSharedSchemaUpgrade(versionAtOpen)) {
    try { db.close(); } catch (e) { /* затворена */ }
    const declined = /** @type {Error & { code?: string }} */ (new Error('Обновяването на общата база е отложено.'));
    declined.code = 'UPGRADE_DECLINED';
    throw declined;
  }
  // WAL разчита на споделена памет (mmap) между процесите, която не работи надеждно през
  // мрежови дялове (SMB/CIFS) — там rollback journal (DELETE) е по-безопасният избор по
  // документацията на SQLite. По-дългият busy_timeout дава повече време за изчакване вместо
  // веднага да гърми "database is locked", когато няколко компютъра пишат почти едновременно.
  db.pragma(isNetwork ? 'journal_mode = DELETE' : 'journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  // fs.readFileSync reads transparently through app.asar for plain text files,
  // so the same path works both in dev and in a packaged build.
  const schemaSql = fs.readFileSync(path.join(__dirname, 'db', 'schema.sql'), 'utf8');
  /* Изпълнява се като едно цяло, но с изрична резервна пътека. Одит v2.4.14:
     db.exec() спира на ПЪРВАТА грешка и всичко след нея във файла остава
     неизпълнено — а целият schema.sql минава ПРЕДИ който и да е ensureColumns().
     Днес това е латентно, защото всяка издадена схема има колоните, върху които
     стъпват индексите; активира се в мига, в който някой добави в schema.sql
     индекс върху колона, която ensureColumns() създава — напълно естествена
     бъдеща стъпка (точно такъв беше idx_books_acquisition във версия 7). Тогава
     един ред отнасяше целия краеведски модул, който стои по-надолу във файла, а
     програмата казваше на библиотекаря „повреден файл, възстановете копие“ при
     напълно здрава база.

     Затова при провал файлът се изпълнява изявление по изявление: успелите си
     остават, неуспелите се запомнят и се ОПИТВАТ ОТНОВО след блоковете
     ensureColumns() (виж retryPendingSchema по-долу), когато липсващите колони
     вече съществуват. Остатъкът се вписва в дневника, вместо да спира
     стартирането. */
  let pendingSchema = [];
  try {
    db.exec(schemaSql);
  } catch (e) {
    console.error('Схемата не се изпълни наведнъж (' + e.message + ') — минава се изявление по изявление.');
    pendingSchema = splitSqlStatements(schemaSql).filter(stmt => {
      try { db.exec(stmt); return false; } catch (e2) { return true; }
    });
  }

  ensureColumns('settings', {
    lbl_mode: "TEXT DEFAULT 'sheet'",
    lbl_w: 'INTEGER DEFAULT 40',
    lbl_h: 'INTEGER DEFAULT 30',
    lbl_cols: 'INTEGER DEFAULT 3',
    lbl_gap: 'REAL DEFAULT 3',
    lbl_margin: 'REAL DEFAULT 8',
    /* v2.4.69 (находка Е2 от пълния тест): отделно поле отгоре и отляво и
       отделно разстояние хоризонтално и вертикално. С едно поле за четирите
       страни и едно разстояние за двете посоки готовите листове (Avery L7160:
       горе 15,1 мм, ляво 7,2 мм, 2,5 мм между колоните, 0 между редовете) не
       можеха да се настроят — първият ред излизаше с 8 мм по-високо. Миграция
       18 ги попълва от lbl_margin/lbl_gap, за да не мръдне нищо при обновяване. */
    lbl_mt: 'REAL DEFAULT 8',
    lbl_ml: 'REAL DEFAULT 8',
    lbl_gx: 'REAL DEFAULT 3',
    lbl_gy: 'REAL DEFAULT 3',
    lbl_border: 'INTEGER DEFAULT 1',
    sig_w: 'INTEGER DEFAULT 25',
    sig_h: 'INTEGER DEFAULT 35',
    card_w: 'INTEGER DEFAULT 90',
    card_h: 'INTEGER DEFAULT 60',
    logo: 'TEXT',
    theme: "TEXT DEFAULT '1'",
    scan_sound: 'INTEGER DEFAULT 1',
    catalog_folder: 'TEXT',
    catalog_publisher: 'TEXT',   // v2.4.96 — виж catalogAutoHere()
    gh_user: 'TEXT',
    gh_repo: 'TEXT',
    gh_branch: "TEXT DEFAULT 'main'",
    limit_books: 'INTEGER DEFAULT 0',
    limit_readers: 'INTEGER DEFAULT 0'
  });

  ensureColumns('loans', {
    renewals: 'INTEGER DEFAULT 0'
  });

  ensureColumns('readers', {
    guarantor_name: 'TEXT',
    guarantor_relation: 'TEXT',
    guarantor_phone: 'TEXT'
  });

  ensureColumns('settings', {
    notice_subject: 'TEXT',
    notice_body: 'TEXT',
    notice_sms: 'TEXT',
    sru_endpoint: 'TEXT',
    suspend_per_day: 'REAL DEFAULT 0',
    suspend_max: 'INTEGER DEFAULT 90',
    remind2_days: 'INTEGER DEFAULT 14',
    remind3_days: 'INTEGER DEFAULT 30',
    anonymize_years: 'INTEGER DEFAULT 0'
  });

  /* Снимката на бройките в акта за отчисляване — за вече съществуващи бази. */
  ensureColumns('deaccession_items', {
    quantity: 'INTEGER'
  });
  /* Анулиране на акт (v2.4.56) — колоните се добавят ТУК, а не само лениво в
     handlers/deaccession-acts.js, защото шест други места ги четат: КДБФ,
     таблото, статистиката (два пъти) и справките броят отчислените ПРЕЗ
     revoked_at IS NULL. Ако колоната се появяваше едва при първото пипане на
     акт, таблото на прясна база гърмеше с „no such column“, преди някой изобщо
     да е отворил „Отчисляване“. */
  ensureColumns('deaccession_acts', {
    revoked_at: 'TEXT', revoke_reason: 'TEXT', revoked_by: 'TEXT',
    /* v2.4.61: препратката към протокола от инвентаризация (чл. 40), пренесена
       от проекта, и подписът на СЪСТАВЯНЕТО — дотук се знаеше кой е анулирал
       акта, но не и кой го е съставил. Разпечатката на акта ги чете и двете,
       затова колоните трябва да ги има още преди първото отваряне на
       „Отчисляване“, не чак при първия съставен акт. */
    note: 'TEXT', created_at: 'TEXT', created_by: 'TEXT'
  });
  /* Изгубен/невърнат документ (v2.4.56) — по същата причина като по-горе: тези
     колони се четат и извън handlers/loans.js. Статистиката вади „спазени
     срокове“ през COALESCE(lost,0) = 0, актът за отчисляване чете кой читател е
     изгубил документа, а settings:update пише двете нови настройки. Ако се
     появяваха едва при първото приключване на изгубено заемане, всяко от трите
     щеше да гърми на база, в която такова заемане още няма. */
  ensureColumns('loans', {
    lost: 'INTEGER', lost_date: 'TEXT', lost_resolution: 'TEXT', lost_amount: 'REAL',
    lost_account_line_id: 'INTEGER', lost_replacement_book_id: 'INTEGER',
    lost_replacement_note: 'TEXT', lost_note: 'TEXT',
    /* v2.4.61: колко от loans.fine е начислено от акта за отчисляване по
       чл. 30, т. 5 — за да върне анулирането точно толкова и забавата да не се
       начисли два пъти (виж db/schema.sql при самата колона). */
    deaccession_fine: 'REAL',
    /* v2.4.61: и редът в account_lines, с който актът е начислил тази забава —
       за да може анулирането да го върне (виж db/schema.sql при колоната). */
    deaccession_fine_line_id: 'INTEGER'
  });
  ensureColumns('settings', {
    lost_price_multiplier: 'REAL', lost_fallback_amount: 'REAL'
  });
  /* v2.4.61: бройката на липсващия документ, снимана при приключването на
     проверката — протоколът по чл. 40 – 41 брои документи, а не редове, и
     отпечатаният протокол не бива да се променя, ако някой после поправи
     „Налични бройки“ (виж db/schema.sql при самата колона). Заварените редове
     остават NULL и се четат като „наживо“ — за тях снимка няма и не може да
     има. */
  ensureColumns('inventory_session_missing', { quantity: 'INTEGER' });
  /* Еднократно допълване на бройките за актовете, съставени ПРЕДИ тази версия.
     Без него КДБФ спира да се връзва между годините: наличността се смята по
     живите бройки на документите (3 екземпляра), а отчисленото по празната
     снимка се броеше за 1 — тоест „Наличност 01.01“, изведена от
     „31.12 − постъпили + отчислени“, не съвпадаше с отпечатаната наличност
     31.12 на предходната година. Две разпечатки една до друга в папката по
     Наредба № 3, които не се връзват.
     Стойността идва от текущия ред в inventory — за стар акт това е
     единственото, с което програмата разполага, и е точно числото, с което
     книгата е била броена във фонда преди отчисляването. След допълването
     снимката е фиксирана и повече не се променя. */
  if (db.prepare('SELECT COUNT(*) AS n FROM deaccession_items WHERE quantity IS NULL').get().n) {
    const filled = db.prepare(`
      UPDATE deaccession_items
         SET quantity = COALESCE((SELECT i.quantity FROM inventory i WHERE i.book_id = deaccession_items.book_id), 1)
       WHERE quantity IS NULL
    `).run().changes;
    logToFile('info', 'Допълнени бройки в ' + filled + ' реда от актове за отчисляване отпреди v2.4.9.');
  }

  ensureColumns('books', {
    status_date: 'TEXT',
    datelastseen: 'TEXT',
    permanent_location: 'TEXT',
    cn_sort: 'TEXT'
  });

  // v1.70.0 — поредица (за многотомни/номерирани издания); липсваше напълно
  // (нито поле, нито таблица) — многотомните заглавия не можеха да се
  // групират/издирват като поредица.
  ensureColumns('books', {
    series: 'TEXT',
    series_no: 'TEXT'
  });

  ensureColumns('readers', {
    gdpr_consent_date: 'TEXT',
    parent_consent_date: 'TEXT',
    suspended_until: 'TEXT'
  });

  ensureColumns('loans', {
    anon_category: 'TEXT',
    /* CREATE TABLE IF NOT EXISTS в schema.sql НЕ добавя колона към вече
       съществуваща таблица — затова присъствието ѝ в описанието на таблицата
       важи само за нови бази. Дотук колоната се създаваше единствено от лениво
       извикваната миграция в handlers/deaccession-acts.js, тоест само след като
       библиотеката състави или анулира акт за отчисляване. Всяка заявка отвън,
       която я ползва (handlers/stats.js изключва оттук заеманията, закрити от
       акт), гърмеше с „no such column“ на всяка инсталация, която още не е
       правила отчисляване — а това е точно екранът „Справки и статистика“,
       нужен за годишния отчет. */
    deaccession_act_id: 'INTEGER'
  });

  ensureColumns('readers', {
    alert_note: 'TEXT'
  });

  ensureColumns('settings', {
    work_days: "TEXT DEFAULT '0,1,2,3,4,5,6'"
  });

  ensureColumns('audit_log', {
    diff: 'TEXT'
  });

  /* Онлайн достъп за читатели (v2.4.76). Идемпотентно, тук, а не като номерирана
     миграция: колоните са инертни (никой не ги чете без код за активация), а
     вдигането на user_version би спряло по-старите станции към обща мрежова база
     (пазачът напред по версия) заради възможност, която те не ползват. */
  ensureColumns('readers', {
    online_consent: 'INTEGER DEFAULT 0',
    online_consent_date: 'TEXT',
    online_pin_hash: 'TEXT',
    online_pin_set_at: 'TEXT'
  });
  ensureColumns('settings', {
    online_bridge_url: 'TEXT',
    online_upload_key: 'TEXT',
    online_activation: 'TEXT',
    online_last_sync: 'TEXT',
    online_last_error: 'TEXT'
  });
  /* Лекото изпращане към моста (v2.4.83): отпечатъкът на последната пълна
     снимка, моментът ѝ и обявените от моста features. Същото правило — без
     вдигане на user_version; по-стара станция просто не ги чете. */
  ensureColumns('settings', {
    online_last_hash: 'TEXT',
    online_last_full: 'TEXT',
    online_bridge_features: 'TEXT'
  });

  /* Изявленията от schema.sql, които не минаха при първия опит, се опитват пак —
     сега липсващите колони вече са добавени от блоковете ensureColumns() по-горе.
     Виж дългата бележка при db.exec(schemaSql). */
  if (pendingSchema.length) {
    const still = pendingSchema.filter(stmt => {
      try { db.exec(stmt); return false; } catch (e) { return true; }
    });
    logToFile(still.length ? 'error' : 'info',
      'Схемата: ' + (pendingSchema.length - still.length) + ' от ' + pendingSchema.length
      + ' отложени изявления минаха след допълването на колоните.'
      + (still.length ? ' Останали неизпълнени: ' + still.length + '.' : ''));
    pendingSchema = still;
  }

  // Еднократни попълвания на новите колони от вече наличните данни. Условието
  // "IS NULL" ги прави безвредни при всяко следващо стартиране.
  // datelastseen — от сканиранията на минали инвентаризации (сурови данни има отдавна).
  db.exec(`UPDATE books SET datelastseen = (
    SELECT MAX(sc.scanned_at) FROM inventory_session_scans sc WHERE sc.book_id = books.id
  ) WHERE datelastseen IS NULL AND EXISTS (
    SELECT 1 FROM inventory_session_scans sc WHERE sc.book_id = books.id)`);
  /* cn_sort — от сигнатурата ПО ОБЩОТО ПРАВИЛО (v2.4.69, находка П4 от пълния
     тест). Дотук се пълнеше само от попълненото поле „Сигнатура“; книга, описана с
     помощниците на програмата (УДК от „Избери…“, авторски знак от „Предложи“),
     поле няма, и подредбата „По сигнатура“ я слагаше най-отзад. Сега ключът идва
     от effectiveCallNumber() — същата функция, по която сигнатурата излиза в
     „Книги“, в инвентарната книга, на етикета и в онлайн каталога. */
  const { effectiveCallNumber } = require('./handlers/books');
  const noCn = db.prepare(`SELECT id, call_number, udk, author_mark FROM books
    WHERE cn_sort IS NULL AND (TRIM(COALESCE(call_number, '')) <> ''
      OR TRIM(COALESCE(udk, '')) <> '' OR TRIM(COALESCE(author_mark, '')) <> '')`).all();
  if (noCn.length) {
    const upd = db.prepare('UPDATE books SET cn_sort = ? WHERE id = ?');
    db.transaction(() => noCn.forEach(b => upd.run(cnSortKey(effectiveCallNumber(b)), b.id))).immediate();
  }
  // Датирани съгласия — при вече отбелязано съгласие без дата се записва датата на
  // регистрация: най-добрата налична долна граница, по-честна от днешната дата.
  db.exec(`UPDATE readers SET gdpr_consent_date = COALESCE(registered_at, date('now', 'localtime'))
    WHERE gdpr_consent = 1 AND gdpr_consent_date IS NULL`);
  db.exec(`UPDATE readers SET parent_consent_date = COALESCE(registered_at, date('now', 'localtime'))
    WHERE parent_consent = 1 AND parent_consent_date IS NULL`);
  // Номенклатури — при празна категория се засява от познатите списъци плюс
  // стойностите, които вече се срещат из фонда (за да не изчезне нищо от менютата).
  seedAuthorisedValues('department', ['за възрастни', 'за деца', 'краеведски', 'справочен', 'периодика', 'служебен']);
  seedAuthorisedValues('language', ['български', 'руски', 'английски', 'немски', 'френски', 'друг']);
  seedAuthorisedValues('location', []);

  // (v2.2.0) Тук стоеше еднократна поправка на данни от версии 1.7.0 – 1.7.3, зашита
  // за конкретно населено място. Отпада: всички инсталации отдавна са минали през
  // 1.7.4+, а програмата е универсална — в кода ѝ не бива да фигурира нито една
  // библиотека поименно. Настройките на всяка библиотека се попълват само през
  // „Настройки" и се пазят в нейната собствена база.

  runMigrations();

  /* Официалните празници за текущата и следващата година влизат сами в
     „Календар на библиотеката“ (виж bg-holidays.js — там е и защо всяка
     година се засява само веднъж и ръчните промени не се презаписват).
     Стои СЛЕД runMigrations(), защото ползва колоната settings.holidays_seeded
     от миграция v6. Грешка тук не бива да спре стартирането — календарът е
     удобство, не условие за работа. */
  try {
    const hol = ensureHolidaysSeeded(db, today());
    for (const y of hol.seededYears) {
      logAudit('Календар', 'официалните празници за ' + y + ' г. са добавени автоматично (' +
        hol.addedByYear[y] + ' дни)');
    }
  } catch (err) { console.error('Официални празници:', err.message); }

  /* ВГРАДЕНАТА ТАБЛИЦА ЗА АВТОРСКИ ЗНАК (v2.4.63).
     =====================================================================
     Дотук програмата не носеше таблица: докато библиотекарката не посочи свой
     файл, копчето „Предложи“ до полето „Авторски знак“ нямаше откъде да
     предлага и сигнатурата (реквизит по чл. 16) се пишеше на ръка за всяка
     книга. Сега числата идват с програмата (db/author-table.js).

     ЗАЩО НЕ Е МИГРАЦИЯ, макар да е „еднократно попълване на данни“. Миграцията
     вдига PRAGMA user_version, а пазачът assertSchemaNotNewer() СПИРА всяка
     станция, чиято програма познава по-ниска версия — и това е правилно, когато
     схемата наистина се е променила. Тук не се променя НИЩО по схемата: това са
     само редове в таблица, с които станция на предишната версия работи без
     никакъв проблем. Вдигане на версията заради тях би заключило второто
     работно място в деня на обновяването (виж дългата бележка при
     CURRENT_SCHEMA_VERSION — разминаването е НОРМАЛНОТО състояние в този ден)
     за нещо, което не го засяга. Затова засяването стои тук, до празниците:
     проверява се условие, а не версия, и е безопасно при всяко пускане.

     САМО В ПРАЗНА ТАБЛИЦА. Библиотека, която вече е внесла СВОЕТО издание, не
     бива да го загуби: нейните знаци са по нейните числа и подреждат нейния
     рафт, а две различни издания дават различни числа за една и съща фамилия.
     Ръчният път назад е „Настройки“ → „Фонд“ → „Авторски знак“ → „Върни
     вградената“, където презаписването е изричен избор на човека.

     В ЕДНА ТРАНЗАКЦИЯ и с хваната грешка: при прекъсване по средата НЕ бива да
     остане наполовина пълна таблица — търсенето взима най-голямото
     буквосъчетание, което не надминава фамилията, тоест липсващите редове не
     личат никъде, а дават МЪЛЧАЛИВО други числа. Или цялата, или никаква;
     следващото пускане опитва пак. Провалът не спира програмата — таблицата е
     удобство, не условие за работа с фонда. */
  try {
    if (!db.prepare('SELECT COUNT(*) AS n FROM author_table').get().n) {
      const rows = require('./handlers/author-mark').builtinRows();
      if (rows.length) {
        const ins = db.prepare('INSERT OR REPLACE INTO author_table (prefix, mark) VALUES (?, ?)');
        db.transaction(() => { for (const r of rows) ins.run(r.prefix, r.mark); }).immediate();
        /* Следата се пише ИЗВЪН транзакцията на данните и със своя защита: тя е
           също запис в базата и грешка в нея не бива да отменя вече заредената
           таблица, нито да спира стартирането. */
        try {
          logAudit('Таблица за авторски знак', 'вградената таблица е заредена — ' + rows.length
            + ' реда. Копчето „Предложи“ до полето „Авторски знак“ вече предлага знак по фамилията. '
            + 'Ако библиотеката работи по СВОЕ издание на авторските таблици, внесете го от '
            + '„Настройки“ → „Фонд“ → „Авторски знак“ — внесеното застава върху вграденото, а вече '
            + 'записаните знаци по документите не се променят от нищо тук.');
        } catch (e) { console.error('Следа за вградената таблица:', e.message); }
      }
    }
  } catch (err) {
    console.error('Вградената таблица за авторски знак не се зареди:', err.message);
  }

  if (isNew) console.log('Нова база данни създадена на:', dbPath);
  else if (isEmptyFile) console.log('Празен файл на базата (0 байта) — отворен като нова база:', dbPath);
}

/* ---------------- Версия на схемата (PRAGMA user_version) ----------------
   От тук нататък всяка НОВА промяна по схемата (нова колона/таблица, еднократно
   попълване на данни) се регистрира по-долу в MIGRATIONS вместо да се добавя
   свободно в initDb(). Всяка миграция се изпълнява точно веднъж, в транзакция,
   по нарастващ номер на версия; изпълнените версии се пазят в PRAGMA user_version,
   така че при следващо стартиране да е ясно кое вече е приложено.

   По-старите блокове ensureColumns()/UPDATE по-горе в initDb() НЕ са прекодирани
   в миграции — те вече са изпълнени във всички съществуващи инсталации и остават
   само като мост за тях (безвредни са, защото са идемпотентни). CURRENT_SCHEMA_VERSION
   просто маркира "всичко познато досега е приложено" за база данни, която стига дотук
   без нито една регистрирана миграция по-долу (напр. чисто нова инсталация). */
/* Одит v2.4.14: константата беше останала на 6, докато най-високата миграция вече
   е 8 — тоест последният ред на runMigrations() (изравняването за база, стигнала
   дотук без нито една регистрирана миграция) беше недостижим, а коментарът
   по-горе вече не описваше кода. Държи се изрично равна на последната миграция. */
const CURRENT_SCHEMA_VERSION = 20;
const MIGRATIONS = [
  // v2 — колони за защита на ЕГН/№ ЛК на читателите с обща парола (виж
  // "Защита на лични данни" по-долу): pdp_salt (сол за извеждане на ключа) и
  // pdp_verifier (криптиран известен низ, за проверка на паролата).
  { version: 2, run: () => { ensureColumns('settings', { pdp_salt: 'TEXT', pdp_verifier: 'TEXT' }); } },
  // v3 — FTS5 индекси за търсене по книги (title/subtitle/author) и читатели
  // (name), с unicode61 токенайзер: решава едновременно пълното сканиране при
  // всяко търсене и дефекта, че кирилицата не се сгъва по регистър в LIKE
  // ("белият" не намираше "Белият"). Виж search-fts.js за подробности.
  { version: 3, run: () => { db.exec(BOOKS_FTS_SETUP_SQL); db.exec(READERS_FTS_SETUP_SQL); } },
  // v4 — два допълнителни индекса (Фаза 4, "евтини поправки" от анализа):
  // books.barcode нямаше никакъв индекс, въпреки че books:byBarcode и
  // сканирането от таблото търсят точно по него при всяко сканиране на
  // баркод; loans(book_id, date_in) е композитен индекс за най-честата
  // проверка "тази книга заета ли е в момента" (използва се в BOOK_SELECT
  // за ВСЕКИ ред от списъка с книги — коренна причина за забавяне при
  // голям фонд). Нарочно БЕЗ UNIQUE на barcode: съществуващи инсталации
  // може вече да имат дублирани/празни баркодове от по-стари данни или
  // ръчно въведени грешки — добавянето на UNIQUE constraint би счупило
  // миграцията (и оттам — стартирането на програмата) на всяка база с
  // такъв дубликат, без предварителна проверка/почистване на данните.
  // Истинското UNIQUE изисква отделна стъпка за откриване и решаване на
  // дублиращите се баркодове от библиотекаря, не тихо налагане тук.
  { version: 4, run: () => {
    db.exec('CREATE INDEX IF NOT EXISTS idx_books_barcode ON books(barcode)');
    db.exec('CREATE INDEX IF NOT EXISTS idx_loans_book_open ON loans(book_id, date_in)');
  } },
  // v5 — "CHECK/authority на enum-подобните TEXT колони" (последната точка от
  // "евтините поправки" на анализа за Фаза 4). Логиката е в db/enum-triggers.js
  // (вижте там пълния коментар защо са тригери, а не истински CHECK constraint,
  // и списъка на изрично изключените колони) — изнесена в отделен модул, за да
  // може и тестовете да прилагат абсолютно същите тригери върху собствената си
  // тестова база, по образец на BOOKS_FTS_SETUP_SQL/READERS_FTS_SETUP_SQL.
  { version: 5, run: () => { applyEnumTriggers(db); } },
  // v6 — кои години вече имат автоматично вписани официални празници в
  // calendar_closed (виж bg-holidays.js). Пази се списък, а не флаг, за да
  // се засява всяка нова година точно веднъж и изтритото от библиотекаря да
  // не се връща само.
  { version: 6, run: () => { ensureColumns('settings', { holidays_seeded: 'TEXT' }); } },
  /* v7 (v2.3.0) — два пропуска, намерени с измерване и с одит:
     1) books(acquisition_id) нямаше индекс, макар „Постъпления" да прави по две
        корелирани подзаявки на партида точно по това поле. Измерено при 15 000
        книги: 1317 ms за 400 реда; със същия индекс — 9 ms (146× по-бързо).
     2) inventory_sessions.mode: видът на проверката (пълна / представителна по
        чл. 40, т. 2) се решаваше при приключване, но никъде не се пазеше — в
        списъка приключена представителна с 0 липсващи изглеждаше точно като пълна
        с 0 липсващи, а при проверка от регионалната библиотека няма как да се
        докаже кое е било. Старите сесии остават NULL — за тях просто не се знае. */
  { version: 7, run: () => {
    db.exec('CREATE INDEX IF NOT EXISTS idx_books_acquisition ON books(acquisition_id)');
    ensureColumns('inventory_sessions', { mode: 'TEXT' });
  } },
  /* v8 (v2.4.14) — три находки от одита на схемата, всичките измерени:

     1) inventory_session_scans нямаше НИКАКЪВ индекс освен първичния ключ.
        Допълването на datelastseen по-долу в initDb() прави корелирана подзаявка
        по book_id за ВСЯКА книга: измерено при 15 000 книги и 12 000 сканирания —
        6607 ms при първото стартиране след обновяване и 912 ms при ВСЯКО
        следващо (книгите, които никога не са били сканирани, остават с
        datelastseen IS NULL завинаги и плащат пълното сканиране пак и пак).
        Със същия индекс: 31 ms и ~0 ms. Същият прецедент като idx_books_acquisition
        във версия 7.

     2) Нямаше UNIQUE(session_id, book_id): дедупликацията беше само проверка в
        JavaScript, при това извън транзакция, докато по документиран сценарий две
        работни места работят срещу обща мрежова база — двете минават проверката
        едновременно и базата приема дубликата. Един и същ физически документ се
        брои два пъти в протокола пред регионалната библиотека и в изпълнението на
        нормата по чл. 40. Съществуващите дубликати се изчистват ПРЕДИ индекса
        (иначе създаването му гърми и спира стартирането): пази се най-ранното
        сканиране — то е това, което протоколът реално документира.

     3) Индексите по чужди ключове, които се четат често: deaccession_items(act_id)
        (по две корелирани подзаявки на акт в КДБФ и в списъка с актове),
        inventory_checks(book_id) и periodical_issues(periodical_id). */
  { version: 8, run: () => {
    const dup = db.prepare(`
      DELETE FROM inventory_session_scans WHERE id NOT IN (
        SELECT MIN(id) FROM inventory_session_scans GROUP BY session_id, book_id
      )`).run().changes;
    if (dup) console.log(`Премахнати ${dup} дублирани сканирания при инвентаризация.`);
    db.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_iss_session_book ON inventory_session_scans(session_id, book_id);
      CREATE INDEX IF NOT EXISTS idx_iss_book ON inventory_session_scans(book_id);
      CREATE INDEX IF NOT EXISTS idx_deacc_items_act ON deaccession_items(act_id);
      CREATE INDEX IF NOT EXISTS idx_inv_checks_book ON inventory_checks(book_id);
      CREATE INDEX IF NOT EXISTS idx_periodical_issues_pid ON periodical_issues(periodical_id);
    `);
  } },
  /* v9 (v2.4.14) — тригерите за enum колоните се прилагат ОТНОВО.

     applyEnumTriggers() се извикваше само от миграция 5, а всяка вече издадена
     инсталация е на user_version >= 7 — тоест трите нови пазача от v2.4.14
     (account_lines.type, inventory_sessions.mode, authorised_values.category)
     стигаха САМО до чисто нови инсталации. Точно за account_lines.type
     съществува поправката: handlers/stats.js сравнява буквално с 'обезщетение',
     и начисление с друг етикет се показва под чуждо име в едната справка и
     изчезва от другата. Функцията ползва CREATE TRIGGER IF NOT EXISTS, тоест
     повторното прилагане е безвредно и за вече покритите колони. */
  { version: 9, run: () => { applyEnumTriggers(db); } },
  /* v10 (v2.4.17) — протоколът по чл. 40 става истински документ: номер, година,
     заповед за комисията, и числата КЪМ ПРИКЛЮЧВАНЕТО (пул и заети), защото
     pool_size е снимка от започването и разминаването правеше протокола
     аритметично невъзможен. Старите сесии остават с NULL — за тях протоколът
     пада обратно към pool_size и не твърди нищо, което не знае. */
  { version: 10, run: () => {
    ensureColumns('inventory_sessions', {
      no: 'INTEGER', year: 'TEXT', order_no: 'TEXT', pool_final: 'INTEGER', on_loan: 'INTEGER'
    });
  } },
  /* v11 (v2.4.17) — актът за дарение и протоколът по чл. 3, ал. 2 спират да лъжат
     за две неща:
     1) КОМИСИЯТА. Дотук се печатаха живите имена от Настройки, а
        handlers/deaccession-acts.js ги презаписва при всеки утвърден акт за
        отчисляване. Тоест актът за дарение от януари, препечатан през април,
        назоваваше комисията от последното отчисляване. Сега партидата пази
        собствена снимка; старите партиди остават с NULL и се печатат с празни
        редове за подпис вместо с нечии чужди имена.
     2) ОБЯВЕНАТА СТОЙНОСТ. `sum` беше `REAL DEFAULT 0` и празното поле влизаше
        като 0, което изгледът четеше с `a.sum || acqValue(...)` — тоест мълчаливо
        печаташе ИЗЧИСЛЕНИЯ сбор на реда „Обща стойност по документа“. Нулата се
        превръща в NULL („не е обявена“): за съществуващите редове това е точно
        каквото са означавали (изрична нула беше невъзможна за въвеждане, защото
        `a.sum ? parseFloat(a.sum) : 0` я сплескваше до същата нула), затова нито
        едно отпечатано число не се променя — само вече се знае кое е обявено и
        кое изчислено. */
  { version: 11, run: () => {
    ensureColumns('acquisitions', { committee1: 'TEXT', committee2: 'TEXT', committee3: 'TEXT' });
    db.prepare('UPDATE acquisitions SET sum = NULL WHERE sum = 0').run();
  } },
  /* v12 (v2.4.24) — протоколът по чл. 40 трябва да се СЪБИРА. Документ „за
     реставрация“ е при подвързвача и по определение не може да бъде сканиран на
     място; дотук той влизаше в липсите наравно с изчезналите и състоянието му се
     презаписваше на „липсващ“. Сега се извинява като заетите — а за да не остане
     необяснима разлика между „в обхвата“ и сбора на редовете, броят му се снима
     до pool_final/on_loan и се отпечатва в протокола. Старите сесии остават с
     NULL и протоколът не твърди нищо за тях. */
  { version: 12, run: () => {
    ensureColumns('inventory_sessions', { at_binder: 'INTEGER' });
    /* Изчистените числови настройки, записани като ПРАЗЕН НИЗ преди v2.4.24
       (handlers/settings.js вече ги нормализира при запис). SQLite пази '' като
       текст, а `x == null ? подразбиращо : x` го подминава — remind2_days = ''
       правеше всяко напомняне ниво 3, extensions_count = '' махаше лимита от
       продължения. Празно поле значи „по подразбиране“, тоест NULL. */
    for (const col of ['loan_days', 'max_books', 'extensions_count', 'extension_days',
      'fine_per_day', 'annual_fee', 'free_access_pct', 'next_inv_number',
      'suspend_per_day', 'suspend_max', 'remind2_days', 'remind3_days', 'anonymize_years']) {
      db.prepare(`UPDATE settings SET ${col} = NULL WHERE typeof(${col}) = 'text' AND trim(${col}) = ''`).run();
    }
  } },
  /* v13 (одит v2.4.26, преглед на поправките от v2.4.25) — същото изчистване като
     v12, но за circulation_rules (правилата по категория), не за settings
     (общите стойности). circRules:save преди v2.4.25 приемаше срока за заемане и
     дните за продължение без никаква проверка на границата — заварен ред с 0 или
     отрицателно число показваше грешен срок на гишето, докато handlers/loans.js
     мълчаливо прилагаше 30 дни (`s.loan_days || 30`). NULL значи „общата
     стойност“ навсякъде другаде в тази таблица — редовете тук се привеждат към
     същия смисъл, вместо да останат заклещени с невъзможна за прилагане цифра. */
  { version: 13, run: () => {
    db.prepare("UPDATE circulation_rules SET loan_days = NULL WHERE loan_days IS NOT NULL AND loan_days <= 0").run();
    db.prepare("UPDATE circulation_rules SET extension_days = NULL WHERE extension_days IS NOT NULL AND extension_days <= 0").run();
  } },
  /* v2.4.44: снимка на ПРОВЕРЕНИТЕ към приключването (виж schema.sql). Старите
     сесии остават с NULL и протоколът пада обратно към броя сканирания — както
     прави и с pool_final. Не се презаписват със задна дата: подписаният протокол
     е това, което е било отпечатано тогава. */
  { version: 14, run: () => {
    ensureColumns('inventory_sessions', { scanned_final: 'INTEGER' });
  } },
  /* ============================ ЛЕВА → ЕВРО (v2.4.51) ============================
     От 01.01.2026 г. лицевата валута на страната е еврото и официалните
     документи по Наредба № 3 (инвентарна книга, КДБФ, актовете за отчисляване)
     се водят в него. Дотук програмата пазеше сумите в ЛЕВА и смяташе еврото при
     показване — което е грешно не само козметично: сборът от закръглени
     преобразувания НЕ е равен на преобразувания сбор, тоест инвентарната книга
     показваше обща стойност, която не съвпада със сбора на собствените си
     редове. Затова стойностите се преобразуват ВЕДНЪЖ, тук, и оттук нататък
     всяка сметка се прави в записаната валута.

     Курсът е фиксираният и необратим по Регламент (ЕС) 2025/1409 — 1.95583,
     същият, който стои в EUR_RATE горе в този файл и в src/views/core.js.

     Закръгляването е до цял ЕВРОцент, както изисква преобразуването: без него
     цената остава с плаваща опашка и всеки сбор я влачи. `ROUND(x, 2)` на SQLite
     е точно това.

     Кои колони НЕ се пипат, макар да са REAL — проверено в schema.sql, не по име:
       • circulation_rules.suspend_per_day и settings.suspend_per_day — ДНИ
         преустановено заемане, не пари;
       • settings.lbl_gap и settings.lbl_margin — милиметри по листа с етикети.
     Преобразуването им би счупило наказанията и печата на етикети.

     Резервно копие: миграциите текат в транзакция (виж runMigrations()), а
     програмата прави автоматично копие при пускане — този ред е необратим по
     съдържание, затова копието отпреди обновяването остава единственият път
     назад и е нарочно оставено недокоснато. */
  { version: 15, run: () => {
    const вЕвро = (таблица, колона) => db.prepare(
      `UPDATE ${таблица} SET ${колона} = ROUND(${колона} / ${EUR_RATE}, 2) WHERE ${колона} IS NOT NULL`
    ).run();
    /* Сборът на цените по партида се снима ПРЕДИ преобразуването на цените —
       после същата заявка дава вече евро и сравнението „обявена = сбор“ би
       сравнявало лева с евро. */
    const сборПоПартида = () => new Map(db.prepare(`
      SELECT b.acquisition_id AS id, COALESCE(SUM(b.price * COALESCE(inv.quantity, 1)), 0) AS v
      FROM books b LEFT JOIN inventory inv ON inv.book_id = b.id
      WHERE b.acquisition_id IS NOT NULL GROUP BY b.acquisition_id
    `).all().map(r => [r.id, r.v]));
    const сборПреди = сборПоПартида();
    const партиди = db.prepare('SELECT id, sum FROM acquisitions WHERE sum IS NOT NULL').all();

    вЕвро('books', 'price');

    /* Обявената по документа стойност се преобразува така, че партида, в която
       тя Е СЪВПАДАЛА със сбора на цените, да съвпада и след това. Самостоятелно
       закръгляне ги разминава с цент (5 × 2.99 лв. и обявени 14.95 лв. дават
       7.65 € срещу 7.64 €) и печатът добавя абзаца „обявената стойност се
       различава от сбора“ върху ВЕЧЕ ПОДПИСАН акт за дарение (открито при
       прегледа на кръга). Партида, при която двете и преди са се разминавали,
       се закръгля самостоятелно — разминаването е факт от документа. */
    const сборСлед = сборПоПартида();
    const цент = (x) => Math.round((Number(x) || 0) * 100);
    const поставиОбявена = db.prepare('UPDATE acquisitions SET sum = ? WHERE id = ?');
    for (const п of партиди) {
      const съвпадаше = цент(п.sum) === цент(сборПреди.get(п.id) || 0);
      поставиОбявена.run(
        съвпадаше ? Math.round((сборСлед.get(п.id) || 0) * 100) / 100
                  : Math.round(п.sum / EUR_RATE * 100) / 100, п.id);
    }
    вЕвро('deaccession_items', 'price');
    вЕвро('loans', 'fine');
    /* Сметките на читателите се преобразуват КУМУЛАТИВНО по читател, а не ред по
       ред. Ред по ред закръглянето се натрупва и оставя фантомно салдо по вече
       погасена сметка: +0.05, +0.05, −0.10 лв. (баланс 0) дава +0.03, +0.03,
       −0.05 = +0.01 €, тоест читател, който не дължи нищо, светва в червено и не
       може да бъде изтрит. Тук всеки ред се смята така, че ТЕКУЩИЯТ баланс след
       него да е точното закръгляне на стария баланс — стандартният начин за
       преобразуване на валута по редове. Крайният баланс съвпада винаги, а
       отделният ред се разминава най-много с един евроцент. */
    const редове = db.prepare('SELECT id, reader_id, amount FROM account_lines ORDER BY reader_id, id').all();
    const поставиСума = db.prepare('UPDATE account_lines SET amount = ? WHERE id = ?');
    let текущЧитател = null, кумЛева = 0, кумЕвро = 0;
    for (const р of редове) {
      if (р.reader_id !== текущЧитател) { текущЧитател = р.reader_id; кумЛева = 0; кумЕвро = 0; }
      kумулирай(р);
    }
    function kумулирай(р) {
      kумЛеваДобави(р.amount);
      const целЕвро = Math.round(кумЛева / EUR_RATE * 100) / 100;
      const нов = Math.round((целЕвро - кумЕвро) * 100) / 100;
      кумЕвро = Math.round((кумЕвро + нов) * 100) / 100;
      поставиСума.run(нов, р.id);
    }
    function kумЛеваДобави(x) { кумЛева = Math.round((кумЛева + (Number(x) || 0)) * 1e6) / 1e6; }
    вЕвро('inventory_session_missing', 'price');
    вЕвро('periodical_issues', 'price');
    вЕвро('settings', 'fine_per_day');
    вЕвро('settings', 'annual_fee');
  } },
  /* ========================= ПЕРИОДИКАТА (v2.4.61) =========================
     Четири неща, които новата схема (db/schema.sql) дава на всяка НОВА база, а
     заварените — тоест всяка работеща библиотека — трябва да получат тук.

     1) ТРИГЕРИТЕ ЗА НОМЕНКЛАТУРИТЕ СЕ ПРИЛАГАТ НАНОВО, защото в списъка влиза
        нова стойност: периодичност „ежедневно“ (вестникът — най-често срещаната
        периодика в читалището). applyEnumTriggers() пресъздава тригерите с DROP
        преди CREATE от v2.4.56 нататък, тоест повторното прилагане наистина
        обновява списъка; без този ред първото заведено ежедневно издание в
        заварена база би паднало с „Непозната стойност за periodicals.freq“ —
        съобщение, което не значи нищо за човека пред екрана.

     2) categories.code — непроменливият ключ на началните видове документи.
        Попълва се по ИМЕ, но само където кодът още е свободен: библиотека, която
        вече е преименувала „продължаващо издание“, няма да съвпадне по име и
        остава без код — затова отдолу има и резервно разпознаване по вида на
        документите, които вече са вписани като годишни комплекти. Всичко
        останало си остава без код и нищо в програмата не зависи от него.

     3) UNIQUE(periodical_id, issue_no, date) върху кардекса. Заварена база може
        да съдържа дубликати от годините, в които програмата ги приемаше — тогава
        създаването на индекса се проваля. Това НЕ бива да спре стартирането
        (миграциите текат в транзакция и една грешка би оставила програмата
        незапускаема), затова провалът се хваща, описва се в конзолата и в
        одитната следа, и остава проверката в handlers/periodicals.js. Нищо не се
        трие само: два еднакви реда в кардекса значат или сгрешено вписване, или
        два действително получени екземпляра, и само библиотекарят знае кое.

     4) Индекс (periodical_id, date) — кардексът вече се отваря ПО ГОДИНА
        (periodicals:get), тоест датата се пита при всяко отваряне на картон. */
  { version: 16, run: () => {
    applyEnumTriggers(db);
    ensureColumns('categories', { code: 'TEXT' });
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_code ON categories(code)');
    const seeded = [
      ['книга', 'book'], ['продължаващо издание', 'periodical'], ['графично издание', 'graphic'],
      ['картографско издание', 'cartographic'], ['нотно издание', 'music'], ['аудиодокумент', 'audio'],
      ['видеодокумент', 'video'], ['електронен документ', 'electronic'], ['патент/стандарт', 'patent'],
      ['друго', 'other']
    ];
    const setCode = db.prepare('UPDATE categories SET code = ? WHERE name = ? AND code IS NULL '
      + 'AND NOT EXISTS (SELECT 1 FROM categories c2 WHERE c2.code = ?)');
    for (const [name, code] of seeded) setCode.run(code, name, code);
    /* Резервното разпознаване за преименуван вид на периодиката: ако никой ред
       няма код 'periodical', но във фонда вече има инвентирани годишни комплекти,
       техният вид Е видът на периодиката — както и да се казва днес.
       ГЛЕДА СЕ САМО СРЕД ВИДОВЕТЕ БЕЗ КОД (поправка след прегледа на кръга).
       Заварена база, в която част от годишните комплекти са вписани по погрешка
       под вида „книга“, даваше на познаването точно него — и UPDATE-ът отнемаше
       кода 'book', за да сложи 'periodical' на негово място. От този миг
       Дневникът брои ВСЯКО заемане на книга в реда „Периодични издания“ на
       Раздел Б (handlers/dnevnik.js чете вида през кода), а нищо на екрана не
       подсказва защо. Кодът на вече разпознат вид не се пипа; ако всички
       кандидати са с код, периодиката просто остава без код — точно както при
       всеки друг преименуван вид, и всичко продължава да работи по име. */
    if (!db.prepare("SELECT 1 FROM categories WHERE code = 'periodical'").get()) {
      const guess = db.prepare(`SELECT b.category_id AS id, COUNT(*) AS n FROM books b
        JOIN categories c ON c.id = b.category_id
        WHERE b.volume = 'годишен комплект' AND c.code IS NULL
        GROUP BY b.category_id ORDER BY n DESC LIMIT 1`).get();
      if (guess) {
        db.prepare("UPDATE categories SET code = 'periodical' WHERE id = ?").run(guess.id);
        const nm = db.prepare('SELECT name FROM categories WHERE id = ?').get(guess.id);
        logAudit('Видове документи', 'видът „' + (nm ? nm.name : guess.id) + '“ е разпознат като вида за '
          + 'периодика (по ' + guess.n + ' вече инвентирани годишни комплекта) — Дневникът и инвентирането '
          + 'вече го намират по вътрешен код, а не по име');
      }
    }
    try {
      db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_per_issue_unique ON periodical_issues(periodical_id, issue_no, date)');
    } catch (err) {
      const dups = db.prepare(`SELECT COUNT(*) AS n FROM (
        SELECT periodical_id, issue_no, date FROM periodical_issues
        WHERE date IS NOT NULL GROUP BY periodical_id, issue_no, date HAVING COUNT(*) > 1)`).get().n;
      console.error('Кардексът на периодиката съдържа повтарящи се броеве — уникалният индекс не е създаден:', err.message);
      logAudit('Периодика', 'в кардекса има ' + dups + ' повтарящи се броя (един и същ номер и дата на едно издание) '
        + 'и затова защитата в базата не можа да бъде включена: ' + err.message
        + '. Новите вписвания се пазят от проверката в програмата; заварените повторения прегледайте в картона на '
        + 'изданието и изтрийте излишния ред — сборът за годината става цена на годишния комплект в инвентарната книга.');
    }
    db.exec('CREATE INDEX IF NOT EXISTS idx_per_issue_year ON periodical_issues(periodical_id, date)');
  } },
  /* v2.4.67 — ПРОЦЕНТЪТ ЗА НОРМАТИВА ПО ЧЛ. 41 СЕ СНИМА ПРИ ПРИКЛЮЧВАНЕ.
     Допустимите естествени загуби (0,5 % при свободен достъп до 50 %, 1 % над
     него) се смятаха при всяко отпечатване на протокола от ТЕКУЩАТА настройка
     free_access_pct. Смяната ѝ по-късно пренаписваше норматива на вече подписан
     протокол по чл. 40: 7 липсващи при допустими 5 („над норматива — чл. 51 – 53“)
     ставаха 7 при допустими 10 („в рамките на нормата“).
     ЗАВАРЕНИТЕ приключени сесии получават процента, който е в настройките в
     момента на обновяването — той е най-доброто налично доказателство, а всяка
     по-късна смяна вече не ги пипа. Протоколите, отпечатани преди обновяването
     със същия процент, остават същите; ако процентът е бил сменян ПРЕДИ
     обновяването, това е невъзстановимо и не се предполага нищо.
     ВНИМАНИЕ ПРИ ОБЩА МРЕЖОВА БАЗА: версията на схемата става 17, тоест работно
     място с по-стара програма отказва да отвори базата (assertSchemaNotNewer),
     докато не бъде обновено — по същия начин като при всяка досегашна миграция. */
  { version: 17, run: () => {
    ensureColumns('inventory_sessions', { free_access_pct: 'INTEGER' });
    db.exec(`UPDATE inventory_sessions
      SET free_access_pct = (SELECT free_access_pct FROM settings WHERE id = 1)
      WHERE closed = 1 AND free_access_pct IS NULL`);
  } },
  /* v18 (v2.4.69) — основите, от които зависят поправките от пълния тест.
     1. account_lines.type „забава“ (находка Г2): тригерите се пресъздават ПРЕДИ
        преименуването, защото тригерът за UPDATE OF type иначе би отказал новата
        стойност. Преименуват се само редове, писани от chargeOverdueFine() —
        начисления вид „обезщетение“ с бележка, която започва с „Забава“ (така
        пише програмата от v2.4.61 насам, и при гишето, и при акта по т. 5).
        Ръчно въведено „обезщетение“ за повредена корица остава каквото е.
     2. periodical_issues.volume_year (находка Л2): годината на комплекта;
        заварените получават годината на датата — точно онова, по което
        програмата ги е групирала досега, тоест нищо вече вписано не мърда.
     3. mzs_requests: book_id, reader_id и датите по състояния (К6–К8).
     4. settings.lbl_mt/lbl_ml/lbl_gx/lbl_gy (Е2) — от досегашното общо поле и
        разстояние, за да излиза всеки вече настроен лист точно както преди. */
  { version: 18, run: () => {
    applyEnumTriggers(db);
    db.exec(`UPDATE account_lines SET type = 'забава'
      WHERE kind = 'начисление' AND type = 'обезщетение' AND note LIKE 'Забава%'`);
    ensureColumns('periodical_issues', { volume_year: 'INTEGER' });
    db.exec(`UPDATE periodical_issues SET volume_year = CAST(substr(date, 1, 4) AS INTEGER)
      WHERE volume_year IS NULL AND date GLOB '[0-9][0-9][0-9][0-9]*'`);
    ensureColumns('mzs_requests', {
      book_id: 'INTEGER REFERENCES books(id) ON DELETE SET NULL',
      reader_id: 'INTEGER REFERENCES readers(id) ON DELETE SET NULL',
      date_sent: 'TEXT', date_received: 'TEXT', date_returned: 'TEXT'
    });
    db.exec(`UPDATE settings SET lbl_mt = lbl_margin, lbl_ml = lbl_margin,
      lbl_gx = lbl_gap, lbl_gy = lbl_gap WHERE id = 1`);
  } },
  /* v19 (v2.4.71) — основите за поправките от пълния тест на всички модули (кръг 45).
     1. reader_registrations (находка Д3): историята на записванията и
        пререгистрациите. Таблицата идва от schema.sql; тук се попълва САМО от онова,
        което програмата сама води като регистрация — датата на записване и
        последната пререгистрация. Тоест след обновяването всяка минала година
        дава ТОЧНО същото число, което е давала преди него, а оттук нататък
        историята се трупа ред по ред. (Преглед на кръга, v2.4.71: първата
        редакция добавяше и по ред за всяка начислена „годишна такса“ като
        „следа от пререгистрация“. Програмата обаче НЕ начислява таксата при
        пререгистрация — тя се начислява на ръка от „Сметка“, и то и без
        пререгистрация. Така обновяването добавяше читатели към вече отчетени
        години — точно смяната със задна дата, срещу която е самата таблица.)
     2. periodicals.language (находка Д2): заварените издания получават
        „български“ — досега програмата изобщо не е питала за език, а
        абонаментите на читалищата са почти само български вестници и списания.
        Същото отива в заварените годишни комплекти без език (свързани по
        поредицата = заглавието на изданието). И двете се казват в одитната
        следа с броя, за да може библиотекарят да поправи чуждоезично списание.
     3. inventory_sessions.last_book_id/added_late/mzs_away (И1, М1) — виж долу.
     4. director в acquisitions/deaccession_acts/inventory_sessions (И6) — виж долу. */
  { version: 19, run: () => {
    db.exec(`INSERT OR IGNORE INTO reader_registrations (reader_id, reader_key, date, kind)
      SELECT id, 'r' || id, substr(registered_at, 1, 10), 'записване' FROM readers
      WHERE registered_at GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]*'`);
    db.exec(`INSERT OR IGNORE INTO reader_registrations (reader_id, reader_key, date, kind)
      SELECT id, 'r' || id, substr(re_registered_at, 1, 10), 'пререгистрация' FROM readers
      WHERE re_registered_at GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]*'`);
    ensureColumns('periodicals', { language: 'TEXT' });
    /* 3. inventory_sessions: last_book_id, added_late, mzs_away (находки И1 и
       М1). Заварените сесии остават с NULL: за тях границата „постъпили след
       началото“ не се знае и не се измисля — обработчикът пада на досегашното
       броене, а протоколът им излиза както е бил подписан. */
    ensureColumns('inventory_sessions', { last_book_id: 'INTEGER', added_late: 'INTEGER', mzs_away: 'INTEGER' });
    /* 4. director (находка И6) в партидите, актовете за отчисляване и
       инвентаризациите — снимка на името на ръководителя към съставянето, за
       да стои до „УТВЪРДИЛ“. Полето „Ръководител“ в Настройки досега не се
       печаташе никъде. Заварените документи остават без име (празна линия за
       ръчно попълване): кой е бил председател тогава, базата не знае. */
    ensureColumns('acquisitions', { director: 'TEXT' });
    ensureColumns('deaccession_acts', { director: 'TEXT' });
    ensureColumns('inventory_sessions', { director: 'TEXT' });
    const perN = db.prepare("UPDATE periodicals SET language = 'български' WHERE language IS NULL OR TRIM(language) = ''").run().changes;
    const volN = db.prepare(`UPDATE books SET language = 'български'
      WHERE volume = 'годишен комплект' AND (language IS NULL OR TRIM(language) = '')
        AND series IN (SELECT title FROM periodicals)`).run().changes;
    if (perN || volN) {
      logAudit('Периодика', 'обновяване до v2.4.71: езикът на ' + perN + ' издания и на ' + volN
        + ' годишни комплекта е попълнен като „български“ (досега програмата не питаше за език и Дневникът '
        + 'ги броеше в Раздел Б като „други“). Ако някое списание е на друг език — сменете го в картона на изданието.');
    }
  } },
  /* v20 (v2.4.96) — основите за Н5 и Н7 (предложенията от прегледа на Koha
     26.05/26.11, одобрени от потребителя).
     1. notice_log.channel получава стойност „приложение“ — напомнянето, изпратено
        като лично съобщение в мобилното приложение. Наборът на колоната се пази
        от тригер (db/enum-triggers.js), а тригерите се пресъздават само в
        миграция — затова е номерирана миграция, а не идемпотентно допълване като
        колоните на онлайн достъпа: без нея новата стойност би била отказана от
        стария тригер в заварена база.
     2. notice_log.body и notice_log.employee — текстът на писмото и служителят
        (регистърът на напомнянията); account_lines.employee — служителят, приел
        или начислил сумата (дневният отчет на касата). Заварените редове остават
        с NULL — нищо не се измисля.
     ВНИМАНИЕ ПРИ ОБЩА МРЕЖОВА БАЗА: версията на схемата става 20, тоест работно
     място с по-стара програма отказва да я отвори, докато не бъде обновено. */
  { version: 20, run: () => {
    applyEnumTriggers(db);
    ensureColumns('notice_log', { body: 'TEXT', employee: 'TEXT' });
    ensureColumns('account_lines', { employee: 'TEXT' });
  } }
];
/* Пазач НАПРЕД по версия на схемата (одит v2.4.18, преглед на поправките от
   v2.4.17). Дотук по-стара версия отваряше без възражение база, мигрирана от
   по-нова: филтърът в runMigrations() просто не намираше нищо за прилагане. Това
   не е теоретично — режимът с две работни места към обща мрежова база е изрично
   поддържан, а те се обновяват едно по едно, тоест разминаването е НОРМАЛНОТО
   състояние в деня на обновяването. Пример от самата версия 2.4.17: миграция 11
   обръща смисъла на `acquisitions.sum = 0` от „празно поле“ на „обявена нула“.
   Станция на 2.4.16 срещу вече мигрирана база продължава да пише 0 за непопълнено
   поле, а обновената станция после печата „Обща стойност по документа: 0.00 лв.“
   като ОБЯВЕНА нула върху подписан счетоводен документ.

   ЗАЩО НА ДВЕ МЕСТА (одит v2.4.20, преглед на поправката от v2.4.19): първият
   вариант на този пазач (v2.4.18) стоеше само в runMigrations() — тоест СЛЕД
   `journal_mode`, след schema.sql, след всички ensureColumns() и след старите
   backfill-и в initDb(). Измерено с истинския main.js срещу здрава база с
   user_version = 99: файлът сменяше контролната си сума, `readers
   .gdpr_consent_date` се пренаписваше от NULL на дата от стария backfill, базата
   се преобразуваше в WAL и оставаше с -wal/-shm файлове до нея — а диалогът
   твърдеше „не ѝ е направено нищо“. v2.4.19 премести проверката като ПЪРВОТО
   нещо след отварянето (`PRAGMA user_version` само чете) — но САМО я премести,
   и това отвори обратния процеп: в деня на обновяването другото, вече обновено
   работно място може да мигрира общата база в секундите, В КОИТО този initDb()
   тече (проверката при отварянето вече е минала). Възпроизведено детерминирано
   (test/helpers/newer-schema-worker.js, режим 'race'): версията скача на 99 по
   средата на initDb() и програмата отваряше ПЪЛНА работна сесия срещу по-новата
   база — точно каквото пазачът съществува да спре. Затова проверката се повтаря
   в началото на runMigrations(), под същия err.code; `late` отличава втория
   случай, защото диалогът има право на твърдението „нищо не е записано“ само за
   първия.

   Функцията е `function` (hoisted), затова initDb() може да я вика, макар да е
   определена по-долу; CURRENT_SCHEMA_VERSION е инициализирана много преди първото
   извикване (initDb() тръгва чак в app.whenReady()). */
function assertSchemaNotNewer(late) {
  const v = db.pragma('user_version', { simple: true });
  /* Връща прочетената версия: runMigrations() я ползва за `from`, вместо да чете
     втори път. Две четения = процеп, в който скок на версията между тях минава
     пазача и дава празен списък миграции (одит v2.4.21, възпроизведено с кука). */
  if (v <= CURRENT_SCHEMA_VERSION) return v;
  /* Дръжката се затваря веднага: файлът е на споделена папка и няма причина да
     стои заключен от нас, докато библиотекарят чете съобщението. */
  try { db.close(); } catch (e) { /* при отказ няма какво да поправяме */ }
  const err = /** @type {DbNewerSchemaError} */ (new Error('Базата данни е с версия на схемата ' + v + ', а тази инсталация на InvLib '
    + 'познава до версия ' + CURRENT_SCHEMA_VERSION + '. Базата е обновена от по-нова версия на програмата.'));
  err.code = 'DB_NEWER_SCHEMA';
  err.late = !!late;
  /* Диалогът разграничава двата случая: при обща (мрежова) папка изходът минава
     през реда dbFolder в config.json; при чисто локална база такъв ред НЯМА и
     съветът да бъде изтрит би бил невярна инструкция (одит v2.4.20 — дотук се
     печаташе безусловно, включително „базата е обща (мрежова папка)“ за база,
     която не е). */
  err.isNetwork = dbIsNetwork();
  err.configPath = configPath();
  err.dbPath = path.join(resolveDbDir(), 'library.db');
  throw err;
}
/* Пита, преди тази версия да обнови общата база, ако в момента са свързани
   компютри с ДРУГА версия на програмата (виж initDb). true = продължи. */
function approveSharedSchemaUpgrade(fromVersion) {
  const mine = app.getVersion();
  const others = NET.othersSync().filter(o => o.version !== mine);
  if (!others.length) return true;
  const choice = dialog.showMessageBoxSync({
    type: 'warning', noLink: true,
    buttons: ['Изход', 'Обнови базата'],
    defaultId: 0, cancelId: 0,
    title: 'Обновяване на общата база данни',
    message: 'InvLib v' + mine + ' ще обнови общата база данни (схема ' + fromVersion + ' → ' + CURRENT_SCHEMA_VERSION + ').',
    detail: 'В момента с нея работят и: ' + require('./network-presence').describeOthers(others) + '.\n\n'
      + 'След обновяването тези компютри ще спрат да записват и ще трябва да бъдат обновени до v' + mine
      + ' — работата, която не е записана там, ще трябва да се въведе наново.\n\n'
      + '• „Изход“ — нищо не се променя. Помолете колегите да запишат и затворят програмата, после я пуснете отново.\n'
      + '• „Обнови базата“ — продължава сега. Инсталаторът на новата версия е и в общата папка, '
      + 'в подпапка „invlib-obnovyavane“, ако обновлението е изтеглено от тази програма.'
  });
  return choice === 1;
}
function runMigrations() {
  // Повторение на пазача под прозореца на initDb() — виж дългата бележка горе.
  const from = assertSchemaNotNewer(true);
  const pending = MIGRATIONS.filter(m => m.version > from).sort((a, b) => a.version - b.version);
  for (const m of pending) {
    // Одит v2.3.1 №2/№22: `from` е прочетено ЕДНОКРАТНО, извън транзакция —
    // при две станции, стартиращи едновременно срещу празна обща (мрежова)
    // база, и двете могат да изчислят еднакво `pending`, преди която и да е
    // да е приложила и една миграция. .immediate() по-долу вече сериализира
    // самия запис (виж поправката на конкурентността), но не пречи на ВТОРАТА
    // станция да опита да приложи миграция, която ПЪРВАТА вече е приложила,
    // докато ѝ е чакала реда. Проверено директно с два реални процеса
    // (test/two-process-locking.test.js): при СЕГАШНИТЕ миграции това не
    // гърми, защото всяка от тях се оказва случайно идемпотентна сама по себе
    // си (ensureColumns()/CREATE ... IF NOT EXISTS/FTS5 мълчаливо толерира
    // повторен INSERT — виж search-fts.js). Разчитането на тази случайност
    // обаче е точно рискът, който одитът посочи — бъдеща миграция може и да
    // не е идемпотентна (напр. UPDATE, който трупа стойност). Затова
    // user_version се прочита ОТНОВО тук, ВЪТРЕ в самата транзакция (под
    // заключването за запис, взето от .immediate()) — станцията, дошла
    // втора, вижда версията вече вдигната и прескача m.run() съвсем изрично.
    db.transaction(() => {
      const current = db.pragma('user_version', { simple: true });
      if (current >= m.version) return;
      m.run();
      db.pragma('user_version = ' + m.version);
    }).immediate();
    console.log(`Схемата на базата данни е обновена до версия ${m.version}.`);
  }
  const finalVersion = pending.length ? pending[pending.length - 1].version : from;
  if (finalVersion < CURRENT_SCHEMA_VERSION) db.pragma('user_version = ' + CURRENT_SCHEMA_VERSION);
}

/* ---------------- Местоположение на базата данни (за работа в мрежа) ----------------
   IPC handler-ите извадени в handlers/db-location.js (Фаза 4, стъпка 9 от
   разбиването на монолита main.js на модули по домейн). configPath/
   readConfig/writeConfig/resolveDbDir/resolveDbPath остават тук — ползва ги
   и initDb() при стартиране, извън обхвата на този модул. */
require('./handlers/db-location')(ipcMain, {
  app, dialog, fs, path,
  getDb: () => db, setDb: (v) => { db = v; }, getMainWindow: () => mainWindow,
  run, readConfig, writeConfig, updateConfig, resolveDbDir, resolveDbPath,
  /* logAudit/getCurrentUser — от v2.4.65. Преместването на базата и „ползвай
     съществуващата база от тази папка“ на практика сменят коя библиотека
     работи програмата, а дотук не оставяха нито ред в следата: проверяващият
     виждаше необясним скок в номерацията и нямаше откъде да разбере, че на
     тази дата базата е сменена. Редът се пише в ДВЕТЕ бази — в изоставяната
     и в целевата, — защото само така остава четим от която и да е от тях. */
  logAudit, getCurrentUser: () => CURRENT_USER
});

/* ---------------- Работа в локална мрежа (v2.4.96) ----------------
   Свързаните компютри, връзката с мрежовата папка, промените от другите
   компютри, по-новата схема и дългите операции — виж handlers/network.js.
   Не прави нищо, когато базата е в локалната папка по подразбиране. */
const NET = require('./handlers/network')(ipcMain, {
  app, shell, getDb: () => db, getMainWindow: () => mainWindow, run, resolveDbDir, dbIsNetwork,
  getCurrentUser: () => CURRENT_USER, schemaVersion: CURRENT_SCHEMA_VERSION, logToFile,
  logAudit: (a, d) => logAudit(a, d),
  onSchemaNewer: (v) => {
    DB_SCHEMA_OUTDATED = v;
    logToFile('warn', 'Базата е обновена до схема ' + v + ' от друг компютър, докато програмата работи — действията са спрени.');
  },
  /* app.quit(), не app.exit(): затварянето минава по обичайния път — каталог,
     копие при затваряне, затваряне на базата — и чак тогава тръгва наново. */
  relaunch: () => { app.relaunch(); app.quit(); }
});
/* Дългите операции, които заключват общата база за дълго — другите компютри
   виждат „внос на данни от 14:02“, докато чакат (т. 9). */
const BUSY_CHANNELS = {
  'import:run': 'внос на данни',
  'inventorySessions:close': 'приключване на инвентаризация',
  'reset:wipe': 'изтриване на всички данни',
  'exportAll:run': 'пълен износ на данните',
  'authorMark:fillApply': 'попълване на авторски знаци'
};
const busyIpcMain = NET.busyIpc(BUSY_CHANNELS);

/* ---------------- Резервни копия ----------------
   Извадени в handlers/backup.js (Фаза 4, стъпка 1 от разбиването на монолита
   main.js на модули по домейн) — самостоятелен домейн, никой друг код не
   вика функциите му. autoBackupIfNeeded() се извиква по-долу в
   app.whenReady(). */
const backupHandlers = require('./handlers/backup')(ipcMain, {
  app, dialog, fs, path,
  getDb: () => db, setDb: (v) => { db = v; }, getMainWindow: () => mainWindow,
  run, logAudit, resolveDbDir, resolveDbPath,
  /* readConfig/updateConfig — за втората (незадължителна) папка за копие: пътят
     ѝ е настройка на ТОЗИ компютър (USB/друг диск), не на общата база, затова
     живее в config.json, а не в таблицата settings. currentSchemaVersion —
     за отказа да се възстанови копие от по-нова версия на програмата (иначе
     assertSchemaNotNewer спира програмата ВЕЧЕ след подмяната на базата). */
  readConfig, updateConfig, currentSchemaVersion: CURRENT_SCHEMA_VERSION,
  /* defaultDbDir/dbIsNetwork — от v2.4.96 (т. 1): при обща база всеки компютър
     пази и СВОЕ копие за деня на собствения си диск (виж mirrorToLocal). */
  defaultDbDir, dbIsNetwork,
  /* getCurrentUser — от v2.4.65, заради реда „базата беше заменена с копие от…“,
     който успешното възстановяване вече вписва в НОВАТА база (дотук се вписваше
     само при провал, тоест възстановената база мълчеше за собствената си
     подмяна). Без това име редът наследяваше последния служител от старата
     следа — тоест назоваваше човек, който може и да не е бил на компютъра. */
  getCurrentUser: () => CURRENT_USER
});
const { autoBackupIfNeeded, startAutoBackupTimer, stopAutoBackupTimer, backupBeforeQuit } = backupHandlers;

/* ---------------- Защита на лични данни: ЕГН / № лична карта (обща парола) ----------------
   Извадени в handlers/pdp.js (Фаза 4, стъпка 35). maskReaderRow/
   maskReaderRows/preparePiiForWrite се връщат обратно, защото
   handlers/readers.js (по-нататък в този файл) вече ги ползва по референция. */
const { maskReaderRow, maskReaderRows, preparePiiForWrite } = require('./handlers/pdp')(ipcMain, {
  getDb: () => db, run, logAudit
});

function createWindow() {
  const win = new BrowserWindow({
    /* width/height остават РАЗМЕРЪТ ПРИ ВЪЗСТАНОВЯВАНЕ: прозорецът се отваря
       максимизиран (виж maximize() по-долу), но „Възстанови надолу“ трябва да
       даде използваем прозорец, а не да се свие до минимума. */
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 640,
    resizable: true,
    /* Прозорецът се създава СКРИТ и се показва чак когато съдържанието е
       готово за рисуване. Иначе библиотекарят вижда за миг прозорец 1280×800,
       който след това подскача до цял екран. Показването става на
       'ready-to-show' по-долу. */
    show: false,
    icon: path.join(__dirname, 'icon.ico'),
    title: 'InvLib · Библиотечна система',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      /* Изрично (v2.4.92): от Electron 20 пясъчникът е включен по подразбиране,
         но „по подразбиране“ се сменя с версията и с всяка друга настройка тук
         (напр. nodeIntegration). Екранният слой няма достъп до Node и файловата
         система — само до каналите от preload.js. */
      sandbox: true
    }
  });
  /* Отваря се на цял екран (МАКСИМИЗИРАН, не kiosk/fullscreen): лентата на
     задачите и заглавната лента остават достъпни, а прозорецът може да се
     възстанови и премести както обикновено.

     И максимизирането, и показването стават чак на 'ready-to-show'. Причината
     maximize() да НЕ е по-рано: по документацията на Electron „maximize() ще
     покаже прозореца, ако той още не се показва“ — тоест извикан веднага след
     създаването, той сам би отменил show:false и библиотекарят би видял празен
     бял прозорец, докато съдържанието се зарежда. Затова редът е:
     скрит → съдържанието е готово → максимизирай → покажи.

     Ако 'ready-to-show' по някаква причина не дойде (счупен рендер), прозорецът
     щеше да остане скрит завинаги и програмата би изглеждала като незастартирала
     — затова има и предпазен таймер, който прави същото независимо от всичко. */
  let shown = false;
  const showOnce = () => {
    if (shown || win.isDestroyed()) return;
    shown = true;
    win.maximize();
    win.show();
  };
  win.once('ready-to-show', showOnce);
  setTimeout(showOnce, 5000).unref?.();
  win.setMenuBarVisibility(false);
  /* Скритото меню НЕ маха ускорителите му (одит v2.4.27): Ctrl+R / Ctrl+Shift+R
     презареждаха renderer-а и изтриваха отворената форма или сесията за
     инвентаризация без дума, Ctrl+Shift+I отваряше DevTools с пълен достъп до
     window.api, F11 — цял екран. Menu.setApplicationMenu(null) ги премахва;
     Ctrl+C/V/X в полетата продължават да работят от системата. */
  if (Menu && typeof Menu.setApplicationMenu === 'function' && typeof Menu.buildFromTemplate === 'function') {
    // Мащабът (Ctrl+= / Ctrl+- / Ctrl+0) остава — библиотекар с по-слабо зрение го
    // ползва; менюто е скрито (setMenuBarVisibility), ускорителите работят.
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { label: 'Изглед', submenu: [{ role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' }] }
    ]));
  }
  // Сигурност (Фаза 3): приложението никога легитимно не отваря нов прозорец
  // и не навигира извън заредения src/index.html (вътрешното "рутиране" по
  // изгледи е само смяна на location.hash, което не задейства тези събития —
  // виж app.js). Всеки опит — независимо дали от неочакван код, компрометиран
  // renderer или инжектирано съдържание — се отказва тук. Ако все пак дойде
  // легитимен адрес за отваряне (напр. бъдещ линк с target="_blank"), той се
  // праща към системния браузър вместо в самия прозорец на приложението.
  /* Отварянето в НОВ ПРОЗОРЕЦ НА ПРИЛОЖЕНИЕТО се отказва винаги — виж одита
     v2.4.14 по-долу. Пропускането към СИСТЕМНИЯ БРАУЗЪР е разрешено само за
     изрично изброени адреси, а не с общо правило за http(s): „Настройки“ →
     „Помощ и обратна връзка“ показва <a target="_blank"> към сайта на
     разработчика (виж DEV_SITE_URL в src/views/settings.js) и, докато този
     списък беше празен, линкът тихо не правеше нищо — открито при проверка
     след жалба, че „сайтът от Настройки не се отваря“. Само за адреси ТОЧНО
     от списъка (не префикс, не поддомейн) и само https. От v2.4.96 в
     списъка е и сайтът на разработчика (DEV_AUTHOR_URL в settings.js; знакът
     на разработчика в лентата и в „Настройки“ води натам). */
  const ALLOWED_EXTERNAL_URLS = new Set(['https://invlib.com/', 'https://phdigital.eu/']);
  win.webContents.setWindowOpenHandler(({ url }) => {
    /* Отварянето в нов прозорец се отказва винаги. Пропускането към браузъра е
       ОГРАНИЧЕНО (одит v2.4.14 + поправка v2.4.57): в програмата няма нито
       една връзка с target="_blank" извън списъка по-горе — проверено с
       търсене — тоест никой друг клон не обслужва нищо, а оставяше изходен
       канал: всяка бъдеща дупка в екранния слой можеше да извика
       window.open('https://…?d=' + данни) и главният процес щеше послушно да го
       отвори в браузъра. Единственото друго външно отваряне, което програмата
       прави, е mailto: в handlers/notices.js, където адресът минава през
       проверка. */
    if (ALLOWED_EXTERNAL_URLS.has(url)) {
      shell.openExternal(url).catch(err => console.warn('Отварянето на', url, 'в браузъра не се получи:', err.message));
      return { action: 'deny' };
    }
    if (url) console.warn('Отказано отваряне на външен адрес от екранния слой:', url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  return win;
}

/* ---------------- Проверка на базата при стартиране (PRAGMA quick_check) ----------------
   Одитът намери НУЛА проверки за цялост в цялата програма: SQLite открива
   повреда чак когато се допре до счупената страница, тоест библиотекарката
   научава за нея по средата на работния ден — при отваряне на един конкретен
   читател или при печат на един конкретен регистър. Дотогава програмата е
   работила „нормално“ и е направила няколко АВТОМАТИЧНИ КОПИЯ на вече
   повредената база, изтласквайки здравите извън прозореца на пазене.

   quick_check (а не integrity_check) е нарочно: прави същия обход на
   страниците, но без скъпата проверка на всички индекси — при база от
   няколко десетки MB отнема части от секундата и не бави стартирането.
   Прави се ПРЕДИ прозореца и преди авто-копието: повредена база не бива да
   стане днешното резервно копие. */
function checkDbIntegrityAtStartup() {
  let res;
  try {
    res = String(db.pragma('quick_check', { simple: true }) || '');
  } catch (err) {
    res = 'проверката не можа да бъде извършена: ' + err.message;
  }
  if (res.toLowerCase() === 'ok') return true;
  logToFile('error', 'PRAGMA quick_check върху базата: ' + res);
  try { logAudit('База данни', 'ВНИМАНИЕ: проверката на базата при стартиране откри повреда: ' + res); }
  catch (e) { /* одитната следа е в същата база — може и да не се запише */ }
  /* Суровият отговор на SQLite („*** in database main *** Page 412: btreeInitPage
     () returns error code 11“) не казва нищо на човек и звучи като обвинение.
     Затова: какво е станало, какво значи и кои са ДВАТА безопасни изхода. */
  const choice = dialog.showMessageBoxSync({
    type: 'warning',
    noLink: true,
    buttons: ['Възстанови резервно копие…', 'Продължи на свой риск', 'Изход'],
    defaultId: 0,
    cancelId: 2,
    title: 'Базата данни показва признаци на повреда',
    message: 'Проверката на базата данни при стартиране откри повреда във файла.',
    detail: 'Това обикновено става при спиране на тока насред запис, при прекъсната връзка с мрежовия '
      + 'диск или при повреден сектор на диска.\n\n'
      + '• „Възстанови резервно копие…“ — безопасният избор. Програмата показва списък с наличните '
      + 'резервни копия; текущият файл се запазва настрани, преди да бъде подменен.\n'
      + '• „Продължи на свой риск“ — програмата ще работи, но част от данните може да липсват или '
      + 'да се появят грешки. Направете резервно копие ВЕДНАГА и го запишете на друг диск.\n'
      + '• „Изход“ — затваря програмата, без да променя нищо.\n\n'
      + 'Технически отговор на проверката (за поддръжката): ' + res
  });
  if (choice === 0) { openEmergencyRestoreWindow('Проверката при стартиране откри повреда в базата данни.'); return false; }
  if (choice === 2) { app.exit(0); return false; }
  return true; // изрично „продължавам на свой риск“
}

/* ---------------- Авариен прозорец за възстановяване ----------------
   Дотук при неотваряема база програмата показваше диалог с инструкция
   библиотекарката САМА да преименува library.db в %APPDATA%\… и чак после да
   пусне програмата отново. За човек, който няма работа с папки на Windows,
   това е задънена улица: екранът за възстановяване е ВЪТРЕ в програмата, а
   програмата не тръгва — тоест точно в мига, в който резервните копия са
   единствената надежда, до тях няма никакъв път през интерфейса.

   Сега: малък прозорец със списъка на наличните копия и бутон „Възстанови
   това“. Целият механизъм по възстановяването е в handlers/backup.js и се
   ползва както си е — през същите канали backup:list и backup:restoreFromList,
   които екранът „Настройки“ вика (предпазно копие, проверки на файла,
   разшифроване, атомарна подмяна, рестарт). Тук няма нито ред логика по
   възстановяване, само списък и бутон.

   Страницата се сглобява тук и се записва във ВРЕМЕННАТА папка, а не в src/:
   аварийният екран трябва да работи и когато самата инсталация е повредена, а
   и няма смисъл да стои като отделен файл, който някой ден ще се разминава с
   останалите изгледи. preload.js се зарежда по обичайния начин, затова
   window.api работи. */
function emergencyRestoreHtml(reason) {
  /* CSP (v2.4.92): страницата дотук нямаше никаква. Тя е file:// с достъп до
     window.api — затова нищо отвън, без fetch/iframe (за file:// 'self' е целият
     диск), само вграденият скрипт и стил по-долу. */
  return `<!doctype html><html lang="bg"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>InvLib — възстановяване на базата данни</title>
<style>
  body { font-family: "Segoe UI", system-ui, sans-serif; background:#f4f1ea; color:#20242c; margin:0; padding:24px; }
  h1 { font-size:19px; margin:0 0 6px }
  .sub { color:#6b6257; font-size:13px; margin:0 0 16px }
  .warn { background:#fdecea; border-left:4px solid #b3261e; padding:10px 12px; border-radius:4px; margin-bottom:16px; font-size:13.5px }
  table { border-collapse:collapse; width:100%; background:#fff; font-size:13px }
  th, td { text-align:left; padding:7px 9px; border-bottom:1px solid #e5e0d6 }
  th { background:#efe9dd; font-weight:600 }
  button { font:inherit; padding:6px 12px; border:1px solid #8a7a5c; background:#8a7a5c; color:#fff; border-radius:4px; cursor:pointer }
  button.sec { background:#fff; color:#20242c }
  input[type=password] { font:inherit; padding:6px; width:230px; border:1px solid #c8bfae; border-radius:4px }
  .row { margin:14px 0 }
  #msg { margin-top:14px; font-size:13.5px }
  .mono { font-family: Consolas, monospace; font-size:12px }
</style></head><body>
<h1>Базата данни не може да бъде отворена</h1>
<p class="sub">${reason ? String(reason).replace(/[<&]/g, '') : ''}</p>
<div class="warn">Изберете резервно копие и натиснете „Възстанови това“. Преди подмяната програмата
записва копие на сегашния файл (<span class="mono">before-restore-…</span>), така че нищо не се губи
безвъзвратно. След възстановяването програмата се стартира наново сама.</div>
<div class="row">Ако копието е криптирано (🔒), въведете паролата за защита на личните данни:
  <input type="password" id="pw" autocomplete="off"></div>
<div id="list">Зареждане на списъка…</div>
<div id="msg"></div>
<script>
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const fmt = (ms) => new Date(ms).toLocaleString('bg-BG');
  const kb = (n) => (n / 1048576).toFixed(1) + ' MB';
  async function load() {
    const box = document.getElementById('list');
    const res = await window.api.backup.list();
    if (!res || !res.ok) { box.textContent = 'Списъкът с копия не можа да бъде прочетен: ' + ((res && res.error) || ''); return; }
    const rows = res.data || [];
    if (!rows.length) {
      box.innerHTML = '<b>В папката с резервните копия няма нито един файл.</b> Ако имате копие на USB '
        + 'или на друг компютър, копирайте го в папката с копията и пуснете програмата отново.';
      return;
    }
    box.innerHTML = '<table><thead><tr><th>Файл</th><th>Дата и час</th><th>Размер</th><th>Вид</th><th></th></tr></thead><tbody>'
      + rows.map((b, i) => '<tr><td class="mono">' + esc(b.name) + '</td><td>' + fmt(b.mtime) + '</td><td>' + kb(b.size)
        + '</td><td>' + (b.encrypted ? '🔒 криптирано' : 'обикновено') + '</td>'
        + '<td><button data-i="' + i + '">Възстанови това</button></td></tr>').join('')
      + '</tbody></table>';
    box.querySelectorAll('button').forEach(btn => {
      btn.onclick = () => restore(rows[+btn.dataset.i]);
    });
  }
  async function restore(b) {
    const msg = document.getElementById('msg');
    if (!window.confirm('Сегашната база ще бъде заменена с копието от ' + fmt(b.mtime) + '. Да продължа ли?')) return;
    msg.textContent = 'Възстановяване…';
    const pw = document.getElementById('pw').value;
    const res = await window.api.backup.restoreFromList({ path: b.path, password: pw });
    if (res && res.ok && res.data && res.data.needsPassword) {
      msg.textContent = 'Копието е криптирано — въведете паролата в полето горе и натиснете бутона пак.';
      return;
    }
    if (!res || !res.ok) { msg.textContent = 'Възстановяването не се получи: ' + ((res && res.error) || 'неизвестна грешка'); return; }
    msg.textContent = 'Готово. Програмата се стартира наново…';
  }
  load();
</script></body></html>`;
}
let emergencyWindow = null;
function openEmergencyRestoreWindow(reason) {
  try {
    const file = path.join(app.getPath('temp'), 'invlib-restore-' + process.pid + '.html');
    fs.writeFileSync(file, emergencyRestoreHtml(reason), 'utf8');
    emergencyWindow = new BrowserWindow({
      width: 900, height: 620, title: 'InvLib — възстановяване на базата данни',
      icon: path.join(__dirname, 'icon.ico'),
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
    });
    emergencyWindow.setMenuBarVisibility(false);
    emergencyWindow.loadFile(file);
    return true;
  } catch (err) {
    logToFile('error', 'Аварийният прозорец за възстановяване не се отвори: ' + err.message);
    /* Последна възможност — старият текстов съвет. По-добре инструкция за ръчна
       работа с файлове, отколкото нищо на екрана. */
    try {
      dialog.showErrorBox('InvLib не можа да отвори екрана за възстановяване',
        'Резервните копия са в папка „backups“ до базата данни:\n' + path.join(resolveDbDir(), 'backups')
        + '\n\nПреименувайте library.db на library-повреден.db (не я триете) и копирайте най-новото копие '
        + 'с име library.db на нейно място. Криптирано копие (.invbak) НЕ става за това — при него се '
        + 'обадете на поддръжката.\n\nГрешка: ' + err.message);
    } catch (e) { /* ако и диалогът не тръгне, поне не увисваме */ }
    return false;
  }
}

/* ---------------- Изчезнала или празна база при налични копия (v2.4.71, кръг 45, С2) ----------------
   (а) КАКВО СТАВАШЕ ДОТУК. Изтрит library.db (антивирусна „карантина“,
   случайно изтриване) или файл с дължина 0 (спрян ток насред запис) —
   initDb() тихо създаваше НОВА база и програмата тръгваше като току-що
   инсталирана: право в „Първоначална настройка“. Единствената следа беше ред
   „Нова база данни създадена“ в дневника на конзолата. Екранът не споменаваше
   нито с дума, че в папката до базата стоят пет здрави копия (тестер:
   s3-povreda.js zero/deleted). А при затваряне празната база ставаше
   НАЙ-НОВОТО копие в списъка — над последното здраво.
   (б) ЗАЩО Е ГРЕШНО. Библиотекарката вижда „нова библиотека“, решава, че нещо
   се е объркало с инсталацията, и започва да въвежда наново — или затваря
   програмата, с което празната база изтласква здравите копия нагоре в
   списъка и надолу в степенуваното пазене. Изходът (възстановяване от копие)
   съществува, но програмата мълчи за него точно в мига, в който е нужен.
   (в) ЗАЩО ТОЧНО ТАКА. Щом базата е нова/празна И в папката с копията има
   копия, програмата ПИТА, преди да отвори прозореца: „Базата не е намерена —
   да възстановя ли копие?“, с името и датата на най-новото ЗДРАВО копие
   (проверено — handlers/backup.js, findStartupBackups). Изходите:
     • „Възстанови най-новото здраво копие“ — същият път като „Възстанови“ в
       списъка (проверки, подмяна, рестарт), без предпазно копие на празната
       база (то щеше да стане най-новият файл);
     • „Избери копие от списъка…“ — аварийният екран (там има и поле за
       паролата на криптираните);
     • „Започни с празна база“ — само изрично; вписва се в следата, а копията,
       които са в папката в този миг, не се трият до края на сесията;
     • „Изход“ — нищо не се пипа.
   Без копия в папката въпрос няма — това е истинското първо пускане. */
function askRestoreForEmptyDb() {
  let info;
  try { info = backupHandlers.findStartupBackups(); }
  catch (err) {
    logToFile('error', 'Копията не можаха да бъдат прегледани при старт с празна база: ' + err.message);
    return true;
  }
  if (!info || !info.count) return true;
  const best = info.newestHealthy;
  const buttons = [], actions = [];
  if (best && !best.encrypted) { buttons.push('Възстанови най-новото здраво копие'); actions.push('newest'); }
  buttons.push('Избери копие от списъка…'); actions.push('list');
  buttons.push('Започни с празна база'); actions.push('empty');
  buttons.push('Изход'); actions.push('quit');
  const bestText = best
    ? 'Най-новото здраво копие е „' + best.name + '“ от ' + localDbFileStamp(best.mtime)
      + (best.encrypted ? ' — то е КРИПТИРАНО: изберете го от списъка и въведете паролата за защита на личните данни' : '')
      + '.'
    : 'Нито едно от проверените копия не мина проверката — отворете списъка и опитайте с по-старо.';
  const choice = dialog.showMessageBoxSync({
    type: 'warning',
    noLink: true,
    buttons,
    defaultId: 0,
    cancelId: buttons.length - 1,
    title: 'Базата данни не е намерена',
    message: 'Базата не е намерена — да възстановя ли копие?',
    detail: 'На мястото на базата данни на библиотеката няма файл (или файлът е празен):\n' + resolveDbPath()
      + '\n\nТака изглежда базата след антивирусна „карантина“, спрян ток насред запис или случайно изтриване. '
      + 'В папката с резервните копия има ' + info.count + (info.count === 1 ? ' копие' : ' копия') + '. ' + bestText + '\n\n'
      + (actions[0] === 'newest' ? '• „Възстанови най-новото здраво копие“ — безопасният избор; програмата се стартира наново сама.\n' : '')
      + '• „Избери копие от списъка…“ — всички копия с дата и час; за криптираните се въвежда паролата.\n'
      + '• „Започни с празна база“ — САМО ако това наистина е нова библиотека. Копията остават в папката.\n'
      + '• „Изход“ — затваря програмата, без да променя нищо.'
  });
  const act = actions[choice] || 'quit';
  /* Празният файл, който initDb() току-що създаде (схема, без нито един запис),
     НЕ бива да остане на диска при „Изход“ или при отваряне на списъка: иначе
     при следващото пускане файлът вече „съществува“, въпросът не се задава и
     програмата тихо тръгва с празната база — точно находката С2. Затова се
     затваря и се маха; на диска остава каквото е имало преди старта (нищо). */
  const discardFreshEmptyDb = () => {
    try { if (db) db.close(); } catch (e) { console.error('Празната база не се затвори:', e.message); }
    db = null;
    const p = resolveDbPath();
    for (const s of ['', '-wal', '-shm', '-journal']) {
      try { if (fs.existsSync(p + s)) fs.unlinkSync(p + s); }
      catch (e) { logToFile('error', 'Празният файл на базата не можа да бъде махнат: ' + p + s + ' — ' + e.message); }
    }
  };
  if (act === 'newest') {
    try {
      backupHandlers.restoreFromBackupsDir(best.path, '', { liveIsEmpty: true });
    } catch (err) {
      logToFile('error', 'Възстановяване на най-новото копие при старт: ' + err.message);
      try {
        dialog.showErrorBox('Копието не можа да бъде възстановено',
          err.message + '\n\nОтваря се списъкът с всички копия — изберете друго.');
      } catch (e) { console.error('Диалогът за грешка не се показа:', e.message); }
      discardFreshEmptyDb();
      openEmergencyRestoreWindow('Най-новото копие не можа да бъде възстановено: ' + err.message);
    }
    return false; // възстановяването рестартира програмата само
  }
  if (act === 'list') {
    discardFreshEmptyDb();
    openEmergencyRestoreWindow('Базата данни не е намерена (файлът липсва или е празен). Изберете копие за възстановяване.');
    return false;
  }
  if (act === 'empty') {
    const kept = backupHandlers.confirmEmptyStart();
    try {
      logAudit('База данни', 'ВНИМАНИЕ: при старта файлът на базата данни липсваше (или беше празен), а в папката '
        + 'с копията има ' + info.count + (info.count === 1 ? ' копие' : ' копия') + '. По изричен избор („Започни с '
        + 'празна база“) програмата работи с НОВА, ПРАЗНА база. ' + bestText + ' Копията остават в папката; '
        + kept + ' автоматични копия са защитени от изчистване до края на тази сесия.');
    } catch (e) { console.error('Следата за празната база не се записа:', e.message); }
    return true;
  }
  discardFreshEmptyDb();
  app.exit(0);
  return false;
}

/* ---------------- Автоматично обновяване (GitHub Releases) ----------------
   Работи само в инсталирана (пакетирана) версия — при `npm start` в режим
   на разработка автоматично се прескача, за да не пречи. Изисква публичен
   GitHub Release, съдържащ инсталатора и latest.yml (виж README). */
function initAutoUpdate(win) {
  if (!app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  const send = (channel, data) => { if (win && !win.isDestroyed()) win.webContents.send(channel, data); };
  autoUpdater.on('checking-for-update', () => send('update:status', { state: 'checking' }));
  autoUpdater.on('update-available', (info) => send('update:status', { state: 'available', version: info.version }));
  autoUpdater.on('update-not-available', () => send('update:status', { state: 'not-available' }));
  autoUpdater.on('download-progress', (p) => send('update:status', { state: 'downloading', percent: Math.round(p.percent) }));
  autoUpdater.on('update-downloaded', (info) => {
    send('update:status', { state: 'downloaded', version: info.version });
    /* При обща база инсталаторът се копира и в общата папка (v2.4.96, т. 7):
       другите компютри се обновяват оттам — без интернет и без да чакат своята
       проверка. Не спира и не бави нищо. */
    NET.shareInstaller(info && info.downloadedFile).then((dest) => {
      if (dest) send('update:status', { state: 'downloaded', version: info.version, shared: dest });
    }, () => {});
  });
  autoUpdater.on('error', (err) => send('update:status', { state: 'error', message: err.message }));
  autoUpdater.checkForUpdates().catch(err => console.error('Автообновяване:', err.message));
}
ipcMain.handle('app:checkForUpdates', /** @returns {IpcReply<'app:checkForUpdates'>} */ () =>
  run(() => {
    if (!app.isPackaged) throw new Error('Проверката за обновления работи само в инсталираната програма.');
    autoUpdater.checkForUpdates().catch(err => console.error('Автообновяване:', err.message));
    return true;
  })
);
/* КОПИЕ ПРЕДИ „ИНСТАЛИРАЙ И РЕСТАРТИРАЙ“ (v2.4.71, кръг 45, С19).
   (а) Копието при затваряне се прави в 'window-all-closed' (виж по-долу), а
   autoUpdater.quitAndInstall() затваря програмата по свой път и не излъчва това
   събитие — тоест точно при обновяването работата от последните часове оставаше
   без копие при затваряне (тестерът го отбелязва като вероятно — без пакетирана
   програма не се проверява до край, затова тук не се разчита на събитието).
   (б) Обновяването е моментът, в който програмата сменя кода си, а миграцията
   на новата версия пипа базата — най-лошото време да липсва прясно копие.
   (в) Копието се прави ИЗРИЧНО, ПРЕДИ quitAndInstall(), по същия път като при
   затваряне (backupBeforeQuit — само ако базата е променяна). Провал на копието
   не спира обновяването, но се вписва в дневника; таймерът се спира, за да не
   тръгне второ копие насред изхода. */
ipcMain.handle('app:installUpdate', /** @returns {IpcReply<'app:installUpdate'>} */ () => run(() => {
  stopAutoBackupTimer();
  stopOnlineTimer();
  /* Насроченото изпращане към моста (v2.4.83) — същото като в
     'window-all-closed': тръгва веднага и се чака най-много
     ONLINE_QUIT_FLUSH_MS, после обновяването продължава. Без нищо насрочено
     пътят е синхронен, както досега. */
  let pendingOnline = null;
  try { pendingOnline = flushOnlineSyncOnQuit(ONLINE_QUIT_FLUSH_MS); }
  catch (err) { logToFile('error', 'Изпращането към моста преди обновяването — грешка: ' + err.message); }
  if (pendingOnline) {
    pendingOnline.then(finishInstallUpdate, finishInstallUpdate);
    return;
  }
  finishInstallUpdate();
}));
function finishInstallUpdate() {
  /* Насроченият запис на онлайн каталога — също ПРЕДИ изхода, както в
     'window-all-closed' (v2.4.71, след С19): акт или заемане в последните
     секунди иначе оставаше невидимо в katalog.json до следващото пускане на
     вече обновената програма. Таймерът за публикуване се спира, за да не
     тръгне git насред изхода. */
  try { if (catalogWriteDebouncer.pending()) flushCatalogWrite(); }
  catch (err) { logToFile('error', 'Записът на онлайн каталога преди обновяването — грешка: ' + err.message); }
  stopAutoPushTimer();
  try { backupBeforeQuit(); }
  catch (err) { logToFile('error', 'Резервно копие преди обновяването — грешка: ' + err.message); }
  autoUpdater.quitAndInstall();
}

/* ---------------- Анонимно отчитане на инсталацията (v2.4.56) ----------------
   Целият механизъм, заедно с изчерпателния списък какво се изпраща и какво
   НЕ се изпраща, е в install-report.js. Тук стои само свързването:

   • Върви САМО в инсталираната програма — както при автообновяването. При
     `npm start` и в тестовете (които зареждат истинския main.js) не се пуска
     нищо; иначе броячът щеше да отчита разработката и CI като библиотеки.
   • Не се чака: викa се БЕЗ await, след като прозорецът вече е създаден.
     Стартирането не зависи по никакъв начин от изхода.
   • Не хвърля навън НИЩО, дори синхронно. Цялото тяло е в try/catch, а не
     само обещанието: докато install-report.js липсваше в `build.files`,
     require() хвърляше — но ЕДИНСТВЕНО в инсталираната програма, тоест
     точно там, където никой разработчик не гледа. Оттам грешката влизаше в
     общия .catch на whenReady и показваше „Стартирането пропадна“:
     отчитането на инсталации щеше да СПРЕ програмата на всяка библиотека.
     Хванато от test/build-files-coverage.test.js; тук стои и вторият пояс,
     защото нищо в този модул не бива да е условие за стартиране.
   • Изключване: ред `"installReporting": false` в config.json на машината. */
function initInstallReport() {
  if (!app.isPackaged) return;
  /* setImmediate, а не направо: преди първия `await` в модула има синхронна
     работа — require(), четене на config.json, а при първо пускане и запис на
     файл. Милисекунди са, но нямат работа в тика, който показва прозореца:
     „не блокира стартирането“ трябва да е вярно буквално, не приблизително. */
  setImmediate(() => {
    try {
      initInstallReportUnsafe();
    } catch (err) {
      console.warn('Отчитане на инсталацията не се пусна:', err && err.message);
    }
  });
}
function initInstallReportUnsafe() {
  const installReport = require('./install-report');
  const os = require('os');
  const crypto = require('crypto');
  installReport.reportInstall({
    fs, path,
    userDataDir: app.getPath('userData'),
    version: app.getVersion(),
    platform: process.platform,
    release: os.release(),
    randomUUID: () => crypto.randomUUID(),
    fetch: (net && typeof net.fetch === 'function') ? net.fetch.bind(net) : undefined,
    enabled: readConfig().installReporting !== false,
    log: (level, msg) => (level === 'warn' ? console.warn(msg) : console.error(msg))
  }).then((code) => {
    if (code === 'registered' || code === 'sent') logToFile('info', 'Отчитане на инсталацията: ' + code);
  }).catch((err) => {
    console.warn('Отчитане на инсталацията пропадна:', err && err.message);
  });
}

let mainWindow;

/* Само едно копие на програмата наведнъж. Без това всяко следващо щракване върху
   иконата вдига нов процес срещу СЪЩИЯ файл на базата; а при неуспешен старт (виж
   .catch по-долу) тези процеси остават невидими и заключват файла един по един.
   Второто стартиране само изважда напред вече отворения прозорец. */
if (!app.requestSingleInstanceLock()) {
  app.exit(0);
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    /* Между createWindow() и 'ready-to-show' прозорецът е СКРИТ, а не минимизиран
       (v2.4.15 въведе show:false). focus() не показва скрит прозорец — тоест в
       този промеждутък второто щракване по иконата не правеше нищо и
       библиотекарят щракаше пак, защото „нищо не се случва“. */
    if (!mainWindow.isDestroyed()) mainWindow.show();
    mainWindow.focus();
  });
}

/* РАЗРЕШЕНИЯТА НА ЕКРАННИЯ СЛОЙ (v2.4.92).
   По подразбиране Electron ОДОБРЯВА всяко искане за разрешение — камера,
   микрофон, местоположение, известия, USB/HID/сериен порт, цял екран. Програмата
   не ползва нито едно от тях (баркод четецът е клавиатура), тоест единственият,
   който би ги поискал, е чужд код, попаднал в екранния слой. Затова всичко се
   отказва, освен копирането в клипборда — бутоните „Копирай“ (писмо до читател,
   адрес за телефона, скрипт за антивирусната) минават през
   navigator.clipboard.writeText. ЧЕТЕНЕ от клипборда не е разрешено. */
const ALLOWED_PERMISSIONS = new Set(['clipboard-sanitized-write']);
function lockDownPermissions() {
  const ses = session && session.defaultSession;
  if (!ses) return;   // тестовият двойник на electron няма session
  ses.setPermissionRequestHandler((wc, permission, callback) => callback(ALLOWED_PERMISSIONS.has(permission)));
  ses.setPermissionCheckHandler((wc, permission) => ALLOWED_PERMISSIONS.has(permission));
  if (typeof ses.setDevicePermissionHandler === 'function') ses.setDevicePermissionHandler(() => false);
}
/* ВСЕКИ ПРОЗОРЕЦ, не само главният (v2.4.92): без навигация извън заредения
   файл, без <webview>, без нови прозорци. Главният прозорец слага след това
   собствен обработчик за отваряне (createWindow — пропуска единствено адреса на
   сайта към браузъра); аварийният прозорец за възстановяване дотук нямаше нито
   една от тези забрани. */
app.on('web-contents-created', (event, contents) => {
  contents.on('will-navigate', (e) => e.preventDefault());
  contents.on('will-attach-webview', (e) => e.preventDefault());
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
});

app.whenReady().then(() => {
  lockDownPermissions();
  pruneOldLogs();
  /* Повреден или непрочетим config.json е тихата версия на „базата изчезна“:
     програмата пада на локалната папка и отваря ПРАЗНА база, а библиотекарят
     вижда библиотека без нито една книга, без нищо да обяснява защо. Затова
     провалът се показва изрично, преди базата да бъде докосната. */
  try {
    readConfigOrThrow();
  } catch (err) {
    logToFile('error', 'config.json не се прочете: ' + err.message);
    /* С4 (v2.4.71): „локалната база“ тук може да е СТАРАТА пълна база отпреди
       преместването в мрежата — виж describeLocalFallback(). */
    const local = describeLocalFallback();
    const choice = dialog.showMessageBoxSync({
      type: 'error',
      noLink: true,
      buttons: ['Изход', 'Продължи с локална база'],
      defaultId: 0,
      cancelId: 0,
      title: 'Настройките на програмата не могат да бъдат прочетени',
      message: 'Файлът с настройките (config.json) не можа да бъде прочетен.',
      detail: 'В него се пази пътят до базата данни на библиотеката. Докато не бъде прочетен, '
        + 'програмата не знае къде е базата: ' + local.text + '.\n\n'
        + 'Причина: ' + err.message + '\n'
        + '(Ако до config.json се е появил файл config.bad.json, той е копие на повредения — '
        + 'от него може да се прочете пътят до базата. При заключен файл такова копие може и да липсва.)\n\n'
        + '• „Изход“ — безопасният избор. Затворете програмата на другите компютри, проверете дали '
        + 'антивирусната програма не държи файла, и опитайте пак.\n'
        + '• „Продължи с локална база“ — данните, въведени оттук нататък, НЯМА да попаднат в общата база.'
    });
    if (choice === 0) { app.exit(0); return; }
  }
  // Преди каквото и да е докосване на базата — виж askAboutMissingDbFolder по-горе.
  if (!ensureDbFolderAvailable({ readConfig, existsSync: fs.existsSync, ask: askAboutMissingDbFolder })) {
    logToFile('warn', 'Стартирането е прекратено — настроената папка с базата данни не е достъпна.');
    app.exit(0);
    return;
  }
  /* С17 (v2.4.71): часът на файла ПРЕДИ сервизните записи на стартирането —
     за да различава копието при затваряне „работа отпреди“ от „самото пускане“. */
  try { backupHandlers.noteDbStateBeforeOpen(); }
  catch (e) { console.error('Състоянието на базата преди отварянето:', e.message); }
  initDb();
  /* Проверката на целостта е ПРЕДИ авто-копието и преди прозореца: повредена
     база не бива да стане днешното резервно копие, а библиотекарката не бива да
     работи половин ден върху файл, който вече се разпада. Връща false, когато е
     избрала „Изход“ или е тръгнала към аварийното възстановяване — тогава
     прозорецът на програмата изобщо не се отваря. */
  if (!checkDbIntegrityAtStartup()) return;
  // "Кой служител работи в момента" е настройка на този компютър (не на споделената база
  // данни) — всяко работно място пази собствения си избор в локалния config.json.
  CURRENT_USER = readConfig().lastUserName || '';
  /* С2 (v2.4.71): изчезнала/празна база при налични копия — въпрос, преди
     прозорецът и преди първото копие. false = тръгнало е възстановяване или
     „Изход“; прозорецът на програмата тогава не се отваря. */
  if (DB_OPENED_EMPTY && !askRestoreForEmptyDb()) return;
  /* И по таймер (на 3 часа, само при променена база), защото компютър в
     читалище често стои включен със седмици — а дотук копие се правеше САМО при
     стартиране, тоест цяла седмица работа висеше на един-единствен файл отпреди
     седем дни. Спира се в 'window-all-closed' по-долу, където се прави и
     последното копие за деня. */
  startAutoBackupTimer();
  // Одит v2.3.1 №25: „заделена" резервация нямаше никакъв механизъм за
  // изтичане — веднъж на старт е достатъчно (срокът е в цели дни, виж
  // HOLD_EXPIRE_DAYS в handlers/holds.js), периодичен таймер е излишен.
  /* Изтичането на резервации е удобство, не условие за старт (одит v2.4.27):
     по мрежов дял SQLITE_BUSY оттук падаше в общия .catch и показваше „Базата
     данни не можа да бъде отворена“ при напълно здрава база. */
  try { expireStaleHolds(); } catch (e) { console.error('Изтекли резервации при старт:', e.message); }
  startAutoPushTimer();
  /* v2.4.76: таймерът за онлайн достъпа на читателите тръгва само при валиден
     код за активация; иначе няма нито таймер, нито заявка навън. */
  if (onlineActivated()) startOnlineTimer();
  /* v2.4.83: и едно пълно изпращане малко след старта (STARTUP_DELAY_MS в
     handlers/online-access.js) — мобилното приложение вижда състоянието от
     сутринта веднага, а не след първия интервал на таймера. Отложено, за да не
     се бори с отварянето на прозореца; без активация не прави нищо. */
  scheduleStartupOnlineSync();
  mainWindow = createWindow();
  initAutoUpdate(mainWindow);
  /* Работа в мрежа (v2.4.96) — само при обща база; не хвърля. */
  try { NET.start(); } catch (err) { console.error('Следенето на мрежовата папка не тръгна:', err.message); }
  /* ДНЕВНОТО АВТОМАТИЧНО КОПИЕ — СЛЕД ПРОЗОРЕЦА (v2.4.64, измерване на старта).
     ==========================================================================
     ДОТУК autoBackupIfNeeded() стоеше четири реда ПРЕДИ createWindow() и цялата
     му работа се плащаше от времето до появата на прозореца. Измерено при база
     19,47 МБ (node /tmp/r41/backup-split.js): 140 ms преди поправката на самата
     проверка, 64 ms след нея — и всичките те стояха между щракването върху
     иконата и първото нещо, което библиотекарят вижда. Копието е работа, която
     не интересува никого в този момент: то не подготвя нито един екран и нито
     едно число на таблото.

     СЕГА: прозорецът се създава пръв, а копието тръгва, когато съдържанието му е
     заредено ('did-finish-load'), тоест след като екранът вече е нарисуван. Така
     64-те ms падат извън пътя на показването, вместо да се прибавят към него.

     НИЩО ПО-ДОЛУ НЕ ЗАВИСИ ОТ НЕГО. Проверено поименно: startAutoBackupTimer()
     по-горе само пуска интервал (и сам вика autoBackupIfNeeded(), ако при
     следващото си събуждане види, че копие за деня няма); expireStaleHolds(),
     startAutoPushTimer(), createWindow(), initAutoUpdate() и initInstallReport()
     не четат нито дневното копие, нито състоянието му. Картата „Настройки“ →
     „Резервно копие“ пита backup:autoStatus чак когато библиотекарят я отвори, и
     чете диска в този момент, а не запомнена стойност от старта.

     ГАРАНЦИЯТА, ЧЕ КОПИЕ ЗА ДЕНЯ ВСЕ ПАК СЕ ПРАВИ, не отслабва — пази се от три
     страни: (1) 'did-finish-load'; (2) предпазен таймер от 5 s, ако рендерът не
     съобщи, че е готов (счупен или много бавен диск с профила на Electron);
     (3) затварянето на програмата — backupBeforeQuit() в 'window-all-closed'
     минава през autoBackupTick(), която първо гледа дали дневното копие изобщо
     съществува и го прави, ако липсва. Тоест дори прозорец, затворен две секунди
     след отварянето, оставя копието за деня. Пазачът startupBackupDone пази
     функцията да не се изпълни два пъти (и без него autoBackupIfNeeded() излиза
     веднага при вече съществуващ файл, но нека не се разчита на това). */
  let startupBackupDone = false;
  const startupAutoBackup = () => {
    if (startupBackupDone) return;
    startupBackupDone = true;
    /* Не хвърля навън (вътре има try/catch за целия ход — виж handlers/backup.js),
       но тук вече няма кой да го поеме: викаме се от събитие, не от старта. */
    try { autoBackupIfNeeded(); }
    catch (err) { console.error('Автоматично резервно копие при старт — грешка:', err.message); }
  };
  try {
    mainWindow.webContents.once('did-finish-load', startupAutoBackup);
  } catch (e) {
    /* Без webContents (тестов заместител на BrowserWindow) остава само таймерът
       по-долу — копието пак се прави, само че с 5 s закъснение. */
    console.warn('Прозорецът не съобщава кога е зареден:', e.message);
  }
  setTimeout(startupAutoBackup, 5000).unref?.();
  /* Последно в реда нарочно: прозорецът вече е създаден, базата — отворена.
     Нищо по-долу не зависи от изхода, а самата функция не хвърля (виж
     initInstallReport по-горе). */
  initInstallReport();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) mainWindow = createWindow();
  });
}).catch((err) => {
  /* Без този .catch всяка грешка при старта (най-често повредена или недостъпна
     база — прекъснато писане по мрежов дял, антивирус, лош сектор) се превръщаше в
     необработено отхвърляне на promise: createWindow() никога не се стигаше, прозорец
     не се появяваше, съобщение нямаше, а процесът оставаше жив завинаги. За
     библиотекаря това изглежда като „щраквам иконата и не се случва нищо".
     Проверено: повредена база → 0 прозореца, 0 диалога, процесът виси.
     Затова тук: разбираемо съобщение, точния технически текст в дневника, и изход. */
  /* „Изход“ на въпроса за обновяване на общата база (v2.4.96) — не е грешка. */
  if (err && err.code === 'UPGRADE_DECLINED') {
    logToFile('info', 'Обновяването на общата база е отложено по избор — програмата се затваря.');
    app.exit(0);
    return;
  }
  const detail = (err && err.message) ? err.message : String(err);
  try { logToFile('error', 'Стартирането пропадна: ' + detail); } catch (e) { /* дневникът е последната ни грижа тук */ }
  /* Прекласифициране (одит v2.4.21). Между двата пазача старият код изпълнява СВОЯ
     DDL и своите еднократни попълвания срещу схема, която не познава. Ако която и да
     е от тези стъпки гръмне (бъдеща миграция с преименувана колона стига), грешката
     няма code DB_NEWER_SCHEMA и падаше в общия диалог — „преименувайте library.db
     … възстановете копието“ — върху здрава, по-нова база: точно съветът, срещу
     който пазачът съществува. Затова тук се отваря втора връзка САМО за четене и се
     пита версията; ако е по-висока от познатата, това е по-нова база, каквато и да е
     била конкретната грешка. */
  if (!(err && err.code === 'DB_NEWER_SCHEMA')) {
    try {
      const p = path.join(resolveDbDir(), 'library.db');
      if (fs.existsSync(p)) {
        const ro = new Database(p, { readonly: true });
        let v;
        try { v = ro.pragma('user_version', { simple: true }); } finally { try { ro.close(); } catch (e) { /* няма значение */ } }
        if (Number.isFinite(v) && v > CURRENT_SCHEMA_VERSION) {
          // Както прави самият пазач: файлът на споделената папка не стои заключен от нас.
          try { if (db) db.close(); } catch (e) { /* няма какво да поправяме */ }
          const e2 = /** @type {DbNewerSchemaError} */ (new Error('Базата данни е с версия на схемата ' + v + ', а тази инсталация на InvLib познава до версия '
            + CURRENT_SCHEMA_VERSION + '. Базата е обновена от по-нова версия на програмата. (Спряно при: ' + detail + ')'));
          e2.code = 'DB_NEWER_SCHEMA'; e2.late = true; e2.isNetwork = dbIsNetwork(); e2.configPath = configPath(); e2.dbPath = p;
          err = e2;
        }
      }
    } catch (e) { /* не можем да прекласифицираме — остава общият диалог */ }
  }
  try {
    /* Съветът дотук беше „копирайте последното копие върху library.db“ и той е
       ОПАСЕН по два начина. Първо, при включена защита на личните данни най-новото
       копие е .invbak — криптирано; копирано върху library.db то дава файл, който
       програмата не може да отвори, а оригиналът вече е презаписан. Второ, „базата
       е заключена от друга станция“ стига до същия този диалог и не е повреда
       изобщо — възстановяване там означава да се загуби работата на другия компютър.
       Затова: първо се пази копие на текущия файл, възстановяването минава през
       самата програма, а заключването се назовава отделно. */
    /* Базата е ЗДРАВА, просто по-нова от тази инсталация (виж assertSchemaNotNewer).
       Отделен диалог, защото съветите по-долу — „преименувайте library.db“ и
       „възстановете резервно копие“ — тук биха унищожили работата, въведена с
       по-новата версия. Диалогът внимава с две разлики (одит v2.4.20):
         • err.late — базата е станала по-нова ПО ВРЕМЕ на стартирането (другото,
           вече обновено работно място я е мигрирало в същите секунди). Тогава
           твърдението „не е записала нищо“ не ни се полага: сервизната част на
           стартирането вече е минала. Казва се само каквото е вярно.
         • err.isNetwork — изходът през реда dbFolder в config.json съществува само
           когато такъв ред ИМА. За чисто локална база (пуснат по-стар инсталатор
           върху вече мигрирани данни) съветът да бъде изтрит несъществуващ ред е
           невярна инструкция и се пропуска. */
    if (err && err.code === 'DB_NEWER_SCHEMA') {
      dialog.showErrorBox('InvLib на този компютър е по-стар от базата данни',
        (err.message || detail) + '\n\nФайл: ' + (err.dbPath || '') + '\n\n'
        /* Одит v2.4.21: при късния отказ сервизната част на стартирането ВЕЧЕ е
           записала — журнал, липсващи колони, еднократни попълвания (измерено:
           readers.gdpr_consent_date от NULL на дата, authorised_values, WAL). Това
           са данни на библиотеката, пренаписани по стария начин, и „не е записала
           ваши данни“ беше невярно. Казва се точно какво е станало и защо базата
           все пак не бива да се пипа. */
        + (err.late
          ? 'Друго работно място обнови базата, докато тази програма стартираше. Програмата спря, преди да '
            + 'отвори работна сесия — нищо от вашата работа не е въведено. Сервизната част на стартирането обаче '
            + 'вече беше минала (журнал, липсващи колони, еднократни попълвания по стария начин), затова обновете '
            + 'ТОЗИ компютър, преди отново да работите с базата.'
          : 'Базата НЕ е повредена и програмата не е записала нищо в нея — спря веднага '
            + 'след като я отвори, за да не запише данни по стария си начин.')
        + '\n\nКакво да направите:\n'
        + '• Обновете InvLib на ТОЗИ компютър до версията, която ползват останалите работни места '
        + '(„Настройки“ → „Обновяване“ → „Провери сега“ на обновен компютър показва коя е тя).\n'
        + '• НЕ възстановявайте резервно копие и НЕ преименувайте library.db — това би изтрило '
        + 'работата, въведена с по-новата версия.'
        /* От v2.4.96 обновеният компютър оставя инсталатора в общата папка. */
        + (err.isNetwork && NET.installerDirIfAny()
          ? '\n\nИнсталаторът на новата версия е в общата папка:\n' + NET.installerDirIfAny()
            + '\nПуснете го от там — не е нужен интернет.'
          : '')
        + (err.isNetwork
          /* Прозорецът изобщо не се отваря, тоест „Настройки“ → „Работа в мрежа“ е
             недостижимо: работно място, насочено към споделената папка, няма как да
             се върне към локална база през самата програма. Затова пътят се назовава
             тук — с точния файл, вместо да остане да се търси. */
          ? '\n\nАко обновяването не е възможно веднага, а компютърът трябва да работи: базата е обща '
            + '(мрежова папка), а „Настройки“ не могат да се отворят, докато програмата не тръгне. '
            + 'Върнете я към локалната, като изтриете реда „dbFolder“ от файла:\n' + (err.configPath || '')
            + '\nВниманието е важно: така този компютър работи със СОБСТВЕНА база и въведеното в нея '
            + 'няма да попадне в общата.'
          : ''));
      app.exit(1);
      return;
    }
    /* WINDOWS Е БЛОКИРАЛ МОДУЛА НА БАЗАТА (v2.4.93). „An Application Control policy
       has blocked this file … better_sqlite3.node“ е Smart App Control (Windows 11)
       или друга политика за контрол на приложенията: Windows отказва да зареди
       файла. До v2.4.97 причината беше липсата на цифров подпис; от v2.5.0 всеки
       файл е подписан и това остава за повреден файл или друга политика. Базата изобщо не е
       докосната. Дотук този текст стигаше до диалога за ЗАКЛЮЧЕНА база по-долу —
       проверката /locked/ намираше „bLOCKED“ — и библиотекарят четеше, че „базата
       се ползва от друг компютър“ и да затвори другите работни места. */
    const nativeBlocked = (err && err.code === 'ERR_DLOPEN_FAILED')
      || /Application Control policy|better_sqlite3\.node|\.node\b.*(not a valid Win32|blocked|specified module could not be found)/i.test(detail);
    if (nativeBlocked) {
      dialog.showErrorBox('InvLib не можа да се стартира — Windows блокира част от програмата',
        'Windows отказа да зареди модула за базата данни (better_sqlite3.node).\n\n' + detail + '\n\n'
        + 'Базата данни НЕ е повредена и не е докосната. Причината е защитата на Windows: „Интелигентен '
        + 'контрол на приложенията“ (Smart App Control) или антивирусната спира файл на програмата.\n'
        + 'Какво да направите:\n'
        + '• Инсталирайте наново последната версия от invlib.com — от v2.5.0 всеки файл е с цифров подпис. '
        + 'Данните остават.\n'
        + '• Ако не помогне: Старт → „Защита в Windows“ → „Управление на приложения и браузър“ → „Интелигентен контрол на '
        + 'приложенията“. Ако е „Включено“ или „Оценяване“, това е причината.\n'
        + '• Изключването му позволява програмата да работи, но Windows НЕ позволява да се включи отново без '
        + 'преинсталиране — решете дали го искате на този компютър.\n'
        + '• Ако е изключено, а грешката остава — добавете папката на програмата в изключенията на '
        + 'антивирусната и инсталирайте наново.\n'
        + '• НЕ възстановявайте резервно копие — базата е наред.\n'
        + '• Подробности и помощ: наръчникът, раздел 14.1, или пишете на разработчика.');
      app.exit(1);
      return;
    }
    /* \b: „blocked“ НЕ е „locked“ (виж по-горе). */
    const locked = /\b(locked|busy)\b|SQLITE_(BUSY|LOCKED)/i.test(detail);
    if (locked) {
      /* Заключена база НЕ е повреда — другото работно място просто пише в
         момента. Тук не се предлага възстановяване: то би изтрило работата на
         другия компютър. */
      dialog.showErrorBox('InvLib не можа да се стартира',
        'Базата данни не можа да бъде отворена.\n\n' + detail + '\n\n'
        + 'Този текст обикновено НЕ означава повреда, а че базата се ползва от друг компютър '
        + 'или от втори отворен прозорец на програмата.\nКакво да направите:\n'
        + '• Затворете програмата на другите работни места и опитайте пак.\n'
        + '• Проверете дали програмата не е останала отворена два пъти на този компютър.\n'
        + '• НЕ възстановявайте резервно копие — това би изтрило работата на другия компютър.\n'
        + '• Ако проблемът остава, изпратете дневника от папката „logs" на разработчика.');
      app.exit(1);
      return;
    }
    /* Дотук на този ред стоеше съвет библиотекарката сама да преименува
       library.db в %APPDATA% и чак после да пусне програмата пак — тоест точно
       когато резервните копия са единствената надежда, пътят до тях минаваше
       през файловите папки на Windows, а екранът за възстановяване оставаше
       недостъпен (той е ВЪТРЕ в програмата, която не тръгва). Сега вместо
       инструкция се отваря самият екран: списък с копията и бутон. */
    const choice = dialog.showMessageBoxSync({
      type: 'error',
      noLink: true,
      buttons: ['Възстанови резервно копие…', 'Изход'],
      defaultId: 0,
      cancelId: 1,
      title: 'InvLib не можа да се стартира',
      message: 'Базата данни не можа да бъде отворена.',
      detail: detail + '\n\n'
        + 'Най-честата причина е повреден файл или недостъпна папка (изключен мрежов диск).\n\n'
        + '• Ако базата е на мрежов диск — проверете дали дискът е включен, затворете това съобщение '
        + 'и пуснете програмата отново.\n'
        + '• Ако дискът е наред, файлът най-вероятно е повреден. Натиснете „Възстанови резервно копие…“: '
        + 'програмата показва наличните копия и връща избраното вместо повредения файл. Сегашният файл '
        + 'се запазва настрани (before-restore-…), нищо не се изтрива безвъзвратно, а криптираните '
        + 'копия се разшифроват автоматично.\n'
        + '• Ако проблемът остава, изпратете дневника от папката „logs“ на разработчика.'
    });
    if (choice === 0 && openEmergencyRestoreWindow('Базата данни не можа да бъде отворена: ' + detail)) {
      return; // прозорецът поема нататък; програмата НЕ излиза
    }
  } catch (e) { /* ако и диалогът не тръгне, поне не увисваме */ }
  app.exit(1);
});

/* Таванът на изчакването на изпращането към моста при затваряне и при
   „Инсталирай и рестартирай“ (v2.4.83). */
const ONLINE_QUIT_FLUSH_MS = 5000;
/* Таванът на публикуването на онлайн каталога при затваряне (v2.4.85) — тече
   УСПОРЕДНО с изпращането към моста, тоест затварянето чака най-много толкова
   общо, не сбора от двете. */
const CATALOG_QUIT_PUBLISH_MS = 12000;
app.on('window-all-closed', () => {
  NET.stop();
  stopAutoBackupTimer();
  stopOnlineTimer();
  /* НАСРОЧЕНОТО ИЗПРАЩАНЕ КЪМ МОСТА (v2.4.83). Промяна от последната минута
     (заемане, продължение, съобщение до читател) чакаше в отложеното изпращане
     и при затваряне просто изчезваше — мобилното приложение я виждаше чак при
     следващото пускане на програмата. Сега тръгва веднага, а затварянето я
     чака най-много ONLINE_QUIT_FLUSH_MS (бавна връзка не бива да държи
     програмата отворена) и чак след това продължава с каталога, копието и
     затварянето на базата — изпращането чете от нея. Без нищо насрочено
     (винаги — без код за активация) пътят е синхронен, точно както досега. */
  let pendingOnline = null;
  try { pendingOnline = flushOnlineSyncOnQuit(ONLINE_QUIT_FLUSH_MS); }
  catch (err) { logToFile('error', 'Изпращането към моста при затваряне — грешка: ' + err.message); }
  /* ПУБЛИКУВАНЕ НА КАТАЛОГА ПРИ ЗАТВАРЯНЕ (v2.4.85). Дотук при затваряне
     katalog.json само се записваше, а непубликуваното се казваше със синхронен
     диалог — почти всеки натоварен ден (виж publishOnQuit в handlers/catalog.js).
     Сега насроченото се записва ВЕДНАГА, публикуването тръгва във фонов режим
     (и спира таймерите си), а затварянето го чака най-много
     CATALOG_QUIT_PUBLISH_MS; диалогът остава само ако то не успее. Без нищо за
     публикуване пътят е синхронен, както досега. */
  let pendingCatalog = null;
  try {
    if (catalogWriteDebouncer.pending()) flushCatalogWrite();
    pendingCatalog = publishOnQuit(CATALOG_QUIT_PUBLISH_MS);
  } catch (err) { logToFile('error', 'Публикуването на онлайн каталога при затваряне — грешка: ' + err.message); }
  const pendingQuit = [pendingOnline, pendingCatalog].filter(Boolean);
  if (pendingQuit.length) {
    Promise.all(pendingQuit).then(finishQuit, finishQuit);
    return;
  }
  finishQuit();
});
/* Останалото от затварянето — непроменено от v2.4.82, само изнесено във
   функция, за да може да изчака изпращането към моста по-горе. */
function finishQuit() {
  // Само ако наистина има насрочен (debounced) запис (одит v2.4.27) — иначе всяко
  // затваряне пренаписваше многомегабайтния каталог в (мрежовата) папка и
  // произвеждаше git commit без промяна във фонда.
  if (catalogWriteDebouncer.pending()) flushCatalogWrite();
  /* РЕДЪТ ТУК Е ЗНАЧЕЩ (v2.4.57). Дотук stopAutoPushTimer() стоеше НАД записа на
     каталога: katalog.json се записваше, но публикуването вече беше спряно, а то
     има само две пътеки — таймера на 5 минути и бутона „Публикувай сега“.
     Акт в 16:58 ч. и затваряне в 17:00 ч. значеше, че отчисленото остава видимо
     на сайта до следващия работен ден. Сега първо се записва, после се проверява
     дали има непубликувано и се казва на библиотекаря (виж
     warnUnpublishedCatalogOnQuit в handlers/catalog.js — там е и обяснението защо
     при затваряне НЕ се пуска git: мрежова верига с таймаути би задържала
     затварянето минути и би изглеждала като повредена програма), и чак накрая се
     спира таймерът. v2.4.85: публикуването при затваряне вече е минало (или е
     изтекъл таванът му) в 'window-all-closed' — записът тук хваща само промяна,
     насрочена по време на изчакването (напр. от отговора на моста), а
     предупреждението излиза само ако публикуването не е успяло. */
  warnUnpublishedCatalogOnQuit();
  stopAutoPushTimer();
  /* Последно копие за деня — ПРЕДИ db.close(), докато връзката още работи (копието
     се прави през db.serialize(), не с четене на файла отстрани). Работният ден на
     библиотекаря приключва с натискане на хиксчето; дотук следващото копие идваше
     чак при следващото пускане, тоест повреда през нощта отнасяше цялото днешно
     обслужване — заемания, връщания, новопостъпили. Прави се само ако базата
     наистина е променяна след последното копие (виж backup.js). */
  try { backupBeforeQuit(); }
  catch (err) { console.error('Резервно копие при затваряне — грешка:', err.message); }
  if (db) db.close();
  /* С17 (v2.4.71): отпечатъкът на файла СЛЕД затварянето (SQLite вече е прехвърлил
     -wal) — по него следващото пускане познава, че базата не е пипана отвън и не
     прави копие само защото часът на файла е по-нов от последното копие. */
  try { backupHandlers.noteCleanClose(); }
  catch (err) { console.error('Състоянието при затваряне не се записа:', err.message); }
  if (process.platform !== 'darwin') app.quit();
}

/* ---------------- Помощни функции ---------------- */
/** „14:02“ от ISO време — за изречения като „прави внос от 14:02“. */
function clockOf(iso) {
  const d = new Date(String(iso || ''));
  if (Number.isNaN(d.getTime())) return '—';
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}
function friendlyDbError(err) {
  const m = err.message || '';
  if (err.code === 'SQLITE_CONSTRAINT_UNIQUE' || m.includes('UNIQUE constraint failed')) {
    if (m.includes('books.inv_number')) return 'Този инвентарен номер вече е зает от друг документ.';
    if (m.includes('books.barcode')) return 'Този баркод вече е зает от друг документ.';
    if (m.includes('readers.card_no')) return 'Тази читателска карта вече е издадена на друг читател.';
    if (m.includes('categories.name')) return 'Категория с това име вече съществува.';
    if (m.includes('employees.name')) return 'Служител с това име вече съществува.';
    return 'Стойността вече съществува и трябва да бъде уникална.';
  }
  if (err.code === 'SQLITE_CONSTRAINT_FOREIGNKEY' || m.includes('FOREIGN KEY constraint failed')) {
    return 'Действието е невъзможно, защото записът е свързан с други данни.';
  }
  if (err.code === 'SQLITE_CONSTRAINT_NOTNULL' || m.includes('NOT NULL constraint failed')) {
    return 'Задължително поле липсва.';
  }
  if (err.code === 'SQLITE_BUSY' || err.code === 'SQLITE_BUSY_SNAPSHOT' || m.includes('database is locked')) {
    /* Кой държи базата (v2.4.96, т. 9) — ако другият компютър е обявил дълга операция. */
    const busy = NET.isNetwork() ? NET.othersSync().filter(o => o.op) : [];
    if (busy.length) {
      return 'Базата е заета: ' + busy.map(o => 'компютърът ' + o.host + (o.user ? ' (' + o.user + ')' : '')
        + ' прави „' + o.op.text + '“ от ' + clockOf(o.op.since)).join('; ')
        + '. Изчакайте да свърши и опитайте пак — нищо не е записано от това действие.';
    }
    return 'Друг компютър записва в базата данни в момента — изчакайте малко и опитайте пак.';
  }
  /* ПРЕКЪСНАТА ВРЪЗКА С МРЕЖОВАТА ПАПКА (v2.4.96, т. 2). Дотук стигаше суровото
     „disk I/O error“. При обща база това почти винаги е мрежата. */
  if (/^SQLITE_(IOERR|CANTOPEN)/.test(String(err.code || '')) || /disk I\/O error|unable to open database file/i.test(m)) {
    if (NET.isNetwork()) {
      NET.noteIoError();
      return 'Връзката с мрежовата папка с базата данни е прекъсната (или дискът не отговаря). Действието '
        + 'не е завършено. Проверете мрежата и компютъра с общата папка. Програмата следи сама и ще каже, '
        + 'когато връзката се върне.';
    }
    return 'Файлът на базата данни не може да бъде прочетен или записан (' + m + '). Проверете диска и дали '
      + 'антивирусната програма не го държи.';
  }
  if (m.includes('no such column') || m.includes('no such table')) {
    return 'Базата данни не е напълно обновена за тази версия на програмата. Затворете и рестартирайте програмата; ако грешката продължи, пишете за поддръжка. (' + m + ')';
  }
  return m;
}
/** Отговорът на канал: { ok: true, data } или { ok: false, error }.
    @template T @param {() => T} fn @returns {IpcResult<T>} */
function run(fn) {
  /* Друг компютър обнови базата до по-нова версия, докато тази програма
     работи (v2.4.96, т. 7). Старият код не бива да пише в нея по стария начин —
     затова всяко следващо действие се отказва с ясно изречение. */
  if (DB_SCHEMA_OUTDATED != null) {
    return { ok: false, error: 'Друг компютър обнови общата база до по-нова версия на InvLib. Тази програма е '
      + 'по-стара и спря да записва, за да не развали данните. Затворете я и обновете InvLib на този компютър.' };
  }
  try {
    return { ok: true, data: fn() };
  } catch (err) {
    console.error(err);
    return { ok: false, error: friendlyDbError(err) };
  }
}
function logAudit(action, detail, diff) {
  const info = db.prepare('INSERT INTO audit_log (user, action, detail, diff) VALUES (?, ?, ?, ?)')
    .run(CURRENT_USER || '', action, detail || '', diff && diff.length ? JSON.stringify(diff) : null);
  // Собственият ред не е „промяна от друг компютър“ (handlers/network.js, т. 3).
  NET.noteOwnAudit(info.lastInsertRowid);
}
// Сравнява старите и новите стойности само на посочените полета и връща онези, които
// реално са се променили — за одитната следа (action_logs.diff в Koha), не целия ред.
function diffFields(oldObj, newObj, fields) {
  const out = [];
  for (const f of fields) {
    const before = oldObj ? oldObj[f] : undefined;
    const after = newObj ? newObj[f] : undefined;
    const nb = before == null ? '' : String(before);
    const na = after == null ? '' : String(after);
    if (nb !== na) out.push({ field: f, before: before ?? null, after: after ?? null });
  }
  return out;
}
/* Местната дата, не UTC — виж local-date.js (v2.4.67). */
const today = () => localDate();
const yearOf = (d) => (d || today()).slice(0, 4);
function value(rows) { return rows.reduce((s, r) => s + (Number(r.price) || 0), 0); }
function pctRequired(n) { return n <= 50000 ? 10 : n <= 200000 ? 5 : 2; }
function naturalLoss(n, freeAccessPct) { return (freeAccessPct > 50 ? n * 10 : n * 5) / 1000; }

/* ---------------- Текущ служител (за одитната следа) ---------------- */
ipcMain.handle('app:setUser', /** @param {unknown} e @param {IpcArg<'app:setUser'>} name @returns {IpcReply<'app:setUser'>} */ (e, name) =>
  run(() => {
    CURRENT_USER = (name || '').trim();
    // Не readConfig()+writeConfig(): при неуспешен прочит това презаписваше
    // файла с празен обект и трие `dbFolder`. Виж updateConfig по-горе.
    updateConfig((cfg) => { cfg.lastUserName = CURRENT_USER; });
    return CURRENT_USER;
  })
);
ipcMain.handle('app:getUser', /** @returns {IpcReply<'app:getUser'>} */ () => run(() => CURRENT_USER));

/* ---------------- Служители ----------------
   Извадени в handlers/employees.js (Фаза 4, стъпка 6 от разбиването на
   монолита main.js на модули по домейн). */
require('./handlers/employees')(ipcMain, {
  getDb: () => db, run, logAudit,
  syncCurrentUser: (name) => {
    if (name === undefined) return CURRENT_USER;
    CURRENT_USER = (name || '').trim();
    updateConfig((cfg) => { cfg.lastUserName = CURRENT_USER; });
    // Значката в прозореца се обновява при следващото ѝ прочитане; тук се праща и
    // изрично, ако прозорецът е жив.
    try { const w = BrowserWindow.getAllWindows()[0]; if (w && !w.isDestroyed()) w.webContents.send('app:userChanged', CURRENT_USER); } catch (e) { /* без прозорец */ }
    return CURRENT_USER;
  }
});
ipcMain.handle('app:getVersion', /** @returns {IpcReply<'app:getVersion'>} */ () => run(() => app.getVersion()));
// Отваря папката с дневниците на грешки (logs/) в системния файлов мениджър —
// удобно, за да прикачи librarianят файловете при заявка за поддръжка.
ipcMain.handle('app:openLogsFolder', /** @returns {IpcReply<'app:openLogsFolder'>} */ () => run(() => { shell.openPath(logsDir()); }));

/* ---------------- Търсене по ISBN (Google Books, Open Library) и SRU (MARC) ----------------
   Извадени в handlers/isbn-lookup.js (Фаза 4, стъпка 10 от разбиването на
   монолита main.js на модули по домейн) — изцяло самостоятелен домейн. */
require('./handlers/isbn-lookup')(ipcMain, { net, getDb: () => db });

/* ---------------- Настройки ----------------
   Извадени в handlers/settings.js (Фаза 4, стъпка 33, един от "големите
   пет"). settings:noticeDefaults остава тук (не в handlers/settings.js) —
   вижте коментара в handlers/settings.js защо: TDZ капан като при logEvent,
   защото DEFAULT_NOTICE_* идват от handlers/notices.js, чийто require()
   стои по-нататък в този файл. LOGO_MIME/LOCAL_PHOTO_MAX_BYTES се връщат
   обратно, защото handlers/local-photo.js (по-нататък в този файл) вече ги
   ползва по референция. */
const { LOGO_MIME, LOCAL_PHOTO_MAX_BYTES } = require('./handlers/settings')(ipcMain, {
  getDb: () => db, run, logAudit, dialog, getMainWindow: () => mainWindow, fs, path
});
ipcMain.handle('settings:noticeDefaults', /** @returns {IpcReply<'settings:noticeDefaults'>} */ () =>
  run(() => ({
    subject: DEFAULT_NOTICE_SUBJECT, body: DEFAULT_NOTICE_BODY, sms: DEFAULT_NOTICE_SMS,
    placeholders: NOTICE_PLACEHOLDERS
  }))
);

/* ---------------- Категории ----------------
   Извадени в handlers/categories.js (Фаза 4, стъпка 7 от разбиването на
   монолита main.js на модули по домейн). */
/* scheduleCatalogWrite (v2.4.69, находка К2 от пълния тест): промените тук
   сменят онова, което сайтът показва, а дотук katalog.json оставаше стар до
   следващата случайна промяна по фонда. Функцията е обявена по-долу и се вдига
   (function declaration), затова може да се подаде още тук. */
require('./handlers/categories')(ipcMain, { getDb: () => db, run, logAudit, scheduleCatalogWrite });
/* Авторски знак — предлага знака по фамилията от таблица, внесена от файл на
   самата библиотека (програмата не носи таблицата, виж модула). */
require('./handlers/author-mark')(busyIpcMain, {
  getDb: () => db, run, logAudit, dialog, getMainWindow: () => mainWindow, fs, path,
  importers: require('./importers'),
  /* v2.4.71 (находка М6): груповото попълване на авторски знак сменя
     сигнатурата в онлайн каталога (УДК + авторски знак, от П4 насам) — без
     тази зависимост katalog.json оставаше със старата до следващата случайна
     промяна. */
  scheduleCatalogWrite
});

/* ---------------- Книги (фонд) + Лимит на броя записи ----------------
   Извадени в handlers/books.js (Фаза 4, стъпка 34, последният от "големите
   пет"). BOOK_SELECT/BOOK_FIELDS/checkRecordLimit се връщат обратно, защото
   по-рано извадени модули (acquisitions.js, deaccession-acts.js, loans.js,
   catalog.js, readers.js) вече ги ползват по пряка референция в обект,
   подаден на require(), позициониран СЛЕД това място — същият модел, както
   при LOAN_SELECT/firstActiveHold. */
const { BOOK_SELECT, BOOK_FIELDS, checkRecordLimit } = require('./handlers/books')(ipcMain, {
  getDb: () => db, run, logAudit, today, ftsQuery, cnSortKey, diffFields,
  /* flushCatalogWrite (v2.4.57) — новото постъпление вече записва публичния
     каталог СИНХРОННО и вписва провала в дневника, точно както отчисляването
     (afterBookWritten в handlers/books.js). И двете са hoisted function
     declarations по-долу в този файл, затова подаването им тук е безопасно. */
  scheduleCatalogWrite, flushCatalogWrite, normalizeScanCode,
  catalogAutoHere   // v2.4.96, т. 8 — на компютър, който не публикува, вписването не пипа папката на каталога
});

/* ---------------- Контрол на авторитетните данни ----------------
   Извадени в handlers/authorities.js (Фаза 4, стъпка 11 от разбиването на
   монолита main.js на модули по домейн). */
require('./handlers/authorities')(ipcMain, { getDb: () => db, run, logAudit, scheduleCatalogWrite });

/* ---------------- Контролирани номенклатури (Koha: authorised_values) ----------------
   Извадени в handlers/av.js (Фаза 4, стъпка 12 от разбиването на монолита
   main.js на модули по домейн). */
require('./handlers/av')(ipcMain, { getDb: () => db, run, logAudit, scheduleCatalogWrite });

/* ---------------- Инвентарна книга (Приложение № 4 към чл. 16, ал. 1) ----------------
   Извадени в handlers/inv-book.js (Фаза 4, стъпка 13 от разбиването на
   монолита main.js на модули по домейн). */
require('./handlers/inv-book')(ipcMain, { getDb: () => db, run });

/* ---------------- Постъпления (партиди) ----------------
   Извадени в handlers/acquisitions.js (Фаза 4, стъпка 14 от разбиването на
   монолита main.js на модули по домейн). BOOK_SELECT се подава по
   стойност (const низ, никога не се преприсвоява). */
require('./handlers/acquisitions')(ipcMain, { getDb: () => db, run, logAudit, BOOK_SELECT, yearOf });

/* ---------------- Отчисляване (актове) ----------------
   Извадени в handlers/deaccession-acts.js (Фаза 4, стъпка 15 от разбиването
   на монолита main.js на модули по домейн). */
require('./handlers/deaccession-acts')(ipcMain, {
  getDb: () => db, run, logAudit, BOOK_SELECT, yearOf, scheduleCatalogWrite, flushCatalogWrite, normalizeScanCode,
  /* v2.4.61: актът по чл. 30, т. 5 закрива заемането на НЕвърнат документ така,
     както го закрива и „Документът е изгубен“ — с начислена забава и събитие от
     вид „изгубен“. За двете му трябват функции, които живеят по-надолу в този
     файл:
       • logEvent е hoisted function declaration (виж бележката при него) и се
         подава пряко, точно както при handlers/housebound.js;
       • closedDaysBetween идва от handlers/calendar.js, който се регистрира СЛЕД
         този ред, затова се подава обвит в стрелкова функция: тя се изпълнява
         чак при съставяне на акт, когато const-ът отдавна е инициализиран.
         Смисълът е забавата в акта да е СЪЩОТО число, което екранът „Просрочени“
         и напомнителното писмо показват — три различни суми за едно просрочие
         вече веднъж са били дефект (виж бележката при loans:overdue). */
  logEvent, closedDaysBetween: (a, b) => closedDaysBetween(a, b), today,
  /* v2.4.71 (находка Ч4): забавата се брои от първия работен ден след падежа —
     същото правило като в handlers/loans.js, обвито по същата причина. */
  nextWorkDay: (d) => nextWorkDay(d)
});

/* ---------------- КДБФ — книга за движение на фонда ---------------- */
require('./handlers/kdbf')(ipcMain, { getDb: () => db, run, yearOf });
/* Съгласуване на фондовите числа (v2.4.57) — сравнява ключовете, по които
   различните екрани броят фонда, и казва на библиотекаря КОГА и ЗАЩО се
   разминават. Виж дългата бележка в handlers/fund-check.js. */
require('./handlers/fund-check')(ipcMain, { getDb: () => db, run, logAudit, yearOf, today }); // today — Н9 (v2.4.96): „дата на вписване в бъдещето“ по местния ден

/* ---------------- Читатели ---------------- */
require('./handlers/readers')(ipcMain, {
  getDb: () => db, run, logAudit, today, ftsQuery,
  maskReaderRow, maskReaderRows, preparePiiForWrite, diffFields, checkRecordLimit,
  dialog, getMainWindow: () => mainWindow, fs, csvCell, normalizeScanCode,
  /* v2.4.69 (находка Г5): изтриването на читател със заделена книга повиква
     следващия в опашката — със същата функция, с която го прави заличаването
     по чл. 17 (handlers/gdpr.js). Модулът има резервен път през
     require('./loans'), но зависимостта трябва да се вижда тук. */
  activateHoldOnReturn: (bookId) => activateHoldOnReturn(bookId),
  /* v2.4.96 (Н2): при смяна на категорията на дете, навършило 14 г., картонът
     казва как ще се сменят срокът, лимитът и продълженията — по ИСТИНСКИТЕ
     правила от handlers/circ-rules.js. Те се регистрират по-долу, затова се
     подават обвити в стрелкова функция (изпълнява се чак при смяната, когато
     const-ът отдавна е инициализиран — същото като closedDaysBetween на актовете). */
  circRule: (category) => circRule(category),
  /* v2.4.71 (находка М4): изтриването на читател, което освобождава заделена
     книга, я прави „налична“ — и онлайн каталогът трябва да го разбере (при
     заличаването по ОРЗД същото вече става в handlers/gdpr.js). */
  scheduleCatalogWrite,
  /* v2.4.76: промяна или изтриване на картон → снимката за мобилното
     приложение се изпраща наново (само при активиран онлайн достъп). Обвивка,
     защото модулът се регистрира по-долу. */
  scheduleOnlineSync: () => scheduleOnlineSync()
});

/* ---------------- Печат → PDF файл ----------------
   Директно записване на текущия печатен документ в PDF (printToPDF) —
   заобикаля системния диалог на Windows, който не визуализира Electron
   съдържание. Виж коментара в handlers/print.js. */
require('./handlers/print')(ipcMain, {
  getMainWindow: () => mainWindow, dialog, fs, path, app, shell, logAudit
});

/* ---------------- Читателска сметка (Koha: accountlines) ----------------
   amount > 0 = начислено (дължи се), amount < 0 = платено. Балансът е SUM(amount).
   Не е касов модул — само дневник на движенията + квитанция за печат. */
/* getCurrentUser (v2.4.96, Н5): всеки ред в сметката пази служителя, който го е
   записал — дневният отчет на касата разделя приетите пари по служител. Getter,
   защото CURRENT_USER се сменя от лентата горе. */
require('./handlers/account')(ipcMain, { getDb: () => db, run, logAudit, today, getCurrentUser: () => CURRENT_USER });

/* ---------------- Предложения за покупка от читатели (Koha: suggestions) ----------------
   заявено → одобрено → поръчано → получено/отказано. При „получено" може да се закачи
   към партида в Постъпления, за да остане следа откъде реално е дошла книгата. */
require('./handlers/suggestions')(ipcMain, { getDb: () => db, run, logAudit, today });

/* ---------------- Обслужване по домовете (Koha: housebound) ----------------
   Извадени в handlers/housebound.js (Фаза 4, стъпка 8 от разбиването на
   монолита main.js на модули по домейн). logEvent се подава по референция
   (function declaration по-долу в "Заемания" — hoisted, вече е дефинирана
   тук). */
require('./handlers/housebound')(ipcMain, {
  getDb: () => db, run, logAudit, logEvent, today
});

/* ---------------- Лични данни: анонимизиране (Koha: pseudonymization) ----------------
   Върнати заемания, по-стари от N години, губят връзката с името: закачат се за
   служебния запис „— анонимизирани заемания —", а категорията и годината се снимат в
   anon_category — статистиката остава вярна („дете, 2024 г."), името изчезва.
   Настройка anonymize_years = 0 изключва всичко. Необратимо е — затова е ръчен бутон. */
/* activateHoldOnReturn идва от handlers/holds.js, който се регистрира ПО-ДОЛУ
   (виж „Резервации“) — тоест тук името още е в TDZ. Подава се като функция, която
   стига до него чак при извикване (заличаване по искане на читател), когато
   всичко вече е заредено. Директно подаване би хвърлило ReferenceError при
   стартиране — капанът с реда на зареждане от docs/ARCHITECTURE.md. */
require('./handlers/gdpr')(ipcMain, {
  getDb: () => db, run, logAudit,
  activateHoldOnReturn: (bookId) => activateHoldOnReturn(bookId),
  /* v2.4.69: отказаната при заличаване заделена резервация сменя наличността
     на сайта. */
  scheduleCatalogWrite,
  /* v2.4.76: заличеният читател отпада от снимката за мобилното приложение при
     следващото изпращане. Функцията е обявена по-долу (const), затова се подава
     през обвивка — стига до нея чак при извикване. */
  scheduleOnlineSync: () => scheduleOnlineSync()
});

/* ---------------- Онлайн достъп за читатели (мобилно приложение) ----------------
   Изключено по подразбиране и невидимо за всяка библиотека без код за
   активация: handlers/online-access.js проверява подписания код при всяко
   действие и без него нито насрочва, нито праща, нито показва раздел. Снимката
   на съгласилите се читатели (карта, хеш на ПИН, отворени заемания) се праща
   към мост по HTTPS — отложено (createDebouncer, като katalog.json) след
   промяна на гишето или в картона и на половин час по таймер. Регистрира се
   ПРЕДИ handlers/loans.js и handlers/readers.js ги ползват — но те получават
   обвивки (виж по-горе/по-долу), така че редът не е капан. */
const { scheduleOnlineSync, startOnlineTimer, stopOnlineTimer, onlineActivated,
  scheduleStartupOnlineSync, flushOnlineSyncOnQuit } = require('./handlers/online-access')(ipcMain, {
  getDb: () => db, run, logAudit, today, createDebouncer,
  getVersion: () => app.getVersion(),
  log: (level, msg) => logToFile(level, msg),
  /* v2.4.81: „може ли да се удължи“ и „удължи от приложението“ идват от
     handlers/loans.js, регистриран по-долу (const в TDZ дотогава) — обвивка,
     която се чете чак при изпращане, както и scheduleOnlineSync по-горе. */
  loanTools: () => ({ canRenew: canRenewLoan, renewFromApp: renewLoanFromApp })
});

/* ---------------- Календар на библиотеката ----------------
   Извадени в handlers/calendar.js (Фаза 4, стъпка 4 от разбиването на
   монолита main.js на модули по домейн). isWorkDay/nextWorkDay/
   closedDaysBetween се връщат обратно тук, защото ги ползва и домейнът
   "Заемания" по-долу (все още неизваден). */
const { isWorkDay, nextWorkDay, closedDaysBetween } =
  require('./handlers/calendar')(ipcMain, { getDb: () => db, run, logAudit });

/* ---------------- Правила за обслужване по категория читатели ----------------
   Извадени в handlers/circ-rules.js (Фаза 4, стъпка 5 от разбиването на
   монолита main.js на модули по домейн). circRule/readerCategory се връщат
   обратно тук, защото ги ползва и домейнът "Заемания" по-долу (все още
   неизваден). */
const { circRule, readerCategory } =
  require('./handlers/circ-rules')(ipcMain, { getDb: () => db, run, logAudit });

/* ---------------- Поток от събития ----------------
   logEvent остава hoisted function declaration тук (не се мести в
   handlers/loans.js), защото handlers/housebound.js вече го изисква по
   референция по-рано във файла (Фаза 4, стъпка 8) — местенето му в модул
   би счупило реда на зареждане (TDZ грешка при const местене над hoisting). */
function logEvent(kind, opts) {
  try {
    const o = opts || {};
    let bk = null, rd = null;
    if (o.bookId) {
      bk = db.prepare(`SELECT b.language, b.udk, c.name AS category_name
        FROM books b LEFT JOIN categories c ON c.id = b.category_id WHERE b.id = ?`).get(o.bookId);
    }
    if (o.readerId) rd = db.prepare('SELECT category FROM readers WHERE id = ?').get(o.readerId);
    db.prepare(`INSERT INTO events (date, kind, book_id, reader_id, reader_category, book_language, book_udk, book_category, note)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(o.date || today(), kind, o.bookId || null, o.readerId || null,
        rd ? rd.category : null, bk ? bk.language : null, bk ? bk.udk : null,
        bk ? bk.category_name : null, o.note || null);
  } catch (err) {
    /* Дотук грешката се преглъщаше тук — и това обезсмисляше транзакциите около
       заемане/връщане: уловено изключение НЕ отменя транзакция в SQLite, тоест
       UPDATE-ът на заемането се записваше, а събитието — не, и годишният отчет
       оставаше с едно заемане по-малко от инвентарната книга. Точно провалът,
       който транзакцията трябва да изключи.
       Затова изключението се препредава: извикващият е в транзакция и тя ще бъде
       отменена изцяло. Записът в дневника остава — той носи техническата причина. */
    console.error('Регистър на събитията:', err.message);
    throw new Error('Действието не беше вписано в регистъра на събитията (' + err.message
      + ') — операцията е отменена, за да не се разминат отчетите. Опитайте отново.');
  }
}

/* ---------------- Резервации ----------------
   Извадени в handlers/holds.js (Фаза 4, стъпка 21 от разбиването на
   монолита main.js на модули по домейн). firstActiveHold/
   consumeHoldOnCheckout/activateHoldOnReturn се връщат обратно тук, защото
   ги ползва домейнът "Заемания" по-долу. */
const { firstActiveHold, consumeHoldOnCheckout, activateHoldOnReturn, freeCopies, activeHolds, expireStaleHolds } =
  require('./handlers/holds')(ipcMain, { getDb: () => db, run, logAudit, normalizeScanCode, scheduleCatalogWrite });

/* ---------------- Заемания ----------------
   Извадени в handlers/loans.js (Фаза 4, стъпка 22 от разбиването на
   монолита main.js на модули по домейн) — един от "големите пет".
   LOAN_SELECT се връща обратно, защото го ползват и все още неизвадените
   домейни "Табло" и "Просрочени: напомняния". */
const { LOAN_SELECT, effectiveDaysLate, canRenew: canRenewLoan, renewFromApp: renewLoanFromApp } = require('./handlers/loans')(ipcMain, {
  getDb: () => db, run, logAudit, today, logEvent, BOOK_SELECT, scheduleCatalogWrite,
  circRule, readerCategory, nextWorkDay, closedDaysBetween,
  firstActiveHold, consumeHoldOnCheckout, activateHoldOnReturn, normalizeScanCode,
  freeCopies, activeHolds,
  scheduleOnlineSync   // v2.4.76: заемане/връщане/продължаване сменят снимката за мобилното приложение
});

/* ---------------- Периодика ----------------
   Преместено ПРЕДИ "Табло" (беше по-надолу), защото Табло вече ползва
   countOverduePeriodicals за реда "За днес" — периодика няма нужда от нищо,
   регистрирано между старото и новото си място, преместването е безопасно. */
const { countOverduePeriodicals } =
  /* v2.4.56: периодиката вече инвентира годишни комплекти във фонда, затова ѝ
     трябват същите зависимости като на книгите — общата проверка за лимита на
     записите (иначе модулът носи СВОЕ копие на правилото и двете се разминават
     при първата промяна на съобщението) и насрочването на записа в онлайн
     каталога (иначе новият комплект се появява в katalog.json чак при следващата
     промяна по книга). yearOf е за годината на комплекта. */
  require('./handlers/periodicals')(ipcMain, {
    getDb: () => db, run, logAudit, today, yearOf, checkRecordLimit, scheduleCatalogWrite
  });

/* ---------------- Табло ---------------- */
require('./handlers/dashboard')(ipcMain, {
  getDb: () => db, run, today, yearOf, pctRequired, isWorkDay, LOAN_SELECT, countOverduePeriodicals,
  effectiveDaysLate
});

/* ---------------- Инвентаризация ---------------- */
require('./handlers/inventory-sessions')(busyIpcMain, {
  getDb: () => db, run, logAudit, pctRequired, naturalLoss, normalizeScanCode,
  /* v2.4.69 (К2): намерен „липсващ“ и приключена проверка с липси сменят
     наличността на сайта. */
  scheduleCatalogWrite
});

/* ---------------- Просрочени: напомняния ----------------
   Извадени в handlers/notices.js (Фаза 4, стъпка 25 от разбиването на
   монолита main.js на модули по домейн). Константите за шаблоните по
   подразбиране и списъкът от плейсхолдъри се връщат обратно, защото ги
   ползва все още неизвадената "Настройки" (settings:noticeDefaults). */
const { DEFAULT_NOTICE_SUBJECT, DEFAULT_NOTICE_BODY, DEFAULT_NOTICE_SMS, NOTICE_PLACEHOLDERS } =
  require('./handlers/notices')(ipcMain, {
    getDb: () => db, run, today, LOAN_SELECT, EUR_RATE, isValidEmail, shell, effectiveDaysLate,
    /* v2.4.96 (Н7): регистърът на напомнянията пази кой служител е отпечатал или
       изпратил писмото, а изпращането в приложението оставя ред в одитната следа. */
    getCurrentUser: () => CURRENT_USER, logAudit,
    /* v2.4.96 (Н7, „Изпрати и в приложението“): вратата на онлайн достъпа (кодът
       за активация) и насрочването на изпращането към моста. И двете идват от
       handlers/online-access.js, регистриран ПО-ГОРЕ в този файл — тук вече са
       готови стойности, не обвивки. */
    onlineActivated, scheduleOnlineSync
  });

/* ---------------- МЗС ---------------- */
/* scheduleCatalogWrite (v2.4.69, находка К8): наш документ, изпратен по входяща
   заявка за МЗС, е „зает“ онлайн, докато е при другата библиотека. */
require('./handlers/mzs')(ipcMain, { getDb: () => db, run, logAudit, yearOf, scheduleCatalogWrite });

// Дневник на библиотеката (Раздел А / Раздел Б) → handlers/dnevnik.js
// (Фаза 4, стъпка 30). dnevnikSumRow се връща обратно, защото
// handlers/stats.js (извадено по-рано) вече го ползва по референция.
const { dnevnikSumRow } = require('./handlers/dnevnik')(ipcMain, {
  /* today — за отказа на бъдеща дата (v2.4.71, Д5): същото „днес“ по местния
     часовник, което ползва и гишето. */
  getDb: () => db, run, logAudit, dialog, getMainWindow: () => mainWindow, fs, today
});

/* ============================================================================
   КРАЕВЕДСКИ МОДУЛИ: аналитично описание, персоналии, летопис, снимки, връзки
   (Фаза 4, стъпка 31) → handlers/analytics.js, persons.js, chronicle.js,
   local-photo.js, links.js. Всеки подмодул чете направо от getDb() — не са
   нужни препратки между тях, освен общите таблици.
   ============================================================================ */
require('./handlers/analytics')(ipcMain, { getDb: () => db, run, logAudit });
require('./handlers/persons')(ipcMain, { getDb: () => db, run, logAudit });
require('./handlers/chronicle')(ipcMain, { getDb: () => db, run, logAudit });
/* logAudit СЕ ПОДАВА И НА ДВАТА ПОСЛЕДНИ КРАЕВЕДСКИ МОДУЛА (v2.4.61).
   =====================================================================
   Дотук тези два модула — единствените в цялата програма — се извеждаха БЕЗ
   logAudit. Одитът на кръг 37 показа какво значи това на практика: добавянето
   и махането на краеведска връзка и на снимка не оставяха никаква следа, а
   връзката „личност → документ“ е точно това, което после обосновава една
   краеведска справка пред проверяващ.
   От същия кръг двата модула вече вписват следа, но със СОБСТВЕНА резервна
   функция, която пише направо в audit_log — и затова колоната `user` оставаше
   празна: името на служителя (CURRENT_USER) живее тук, в main.js, и се долепя
   именно от logAudit. Един ред на всеки от двата require-а стига следата да
   бъде подписана с човека, който е направил промяната; модулите ползват
   deps.logAudit, щом бъде подаден (виж бележките в двата файла). */
require('./handlers/local-photo')(ipcMain, {
  getDb: () => db, run, logAudit, dialog, getMainWindow: () => mainWindow, fs, path, LOGO_MIME, LOCAL_PHOTO_MAX_BYTES
});
require('./handlers/links')(ipcMain, { getDb: () => db, run, logAudit });

/* ============================================================================
   ПРИЕМАНЕ НА ДАННИ ОТ ДРУГИ СИСТЕМИ → handlers/data-import.js (Фаза 4,
   стъпка 36). Цел: читалище с изоставена стара база (АБ, iLib, чужд Excel)
   да мине на тази програма без преписване на ръка.
   ============================================================================ */
require('./handlers/data-import')(busyIpcMain, {
  getDb: () => db, run, logAudit, dialog, getMainWindow: () => mainWindow, fs, path, BOOK_FIELDS, today, cnSortKey,
  EUR_RATE,
  /* v2.4.69 (К2): внесените книги дотук не стигаха до сайта, а екранът
     „Онлайн каталог“ броеше повече записи, отколкото имаше във файла. */
  scheduleCatalogWrite
});

/* ============================================================================
   МОБИЛНО СКАНИРАНЕ → handlers/mobile.js (Фаза 4, стъпка 36). Вместо RFID:
   страница, която се отваря на телефона и ползва камерата като баркод
   четец. Списъкът се пренася обратно като текст или файл.
   ============================================================================ */
require('./handlers/mobile')(ipcMain, {
  getDb: () => db, run, logAudit, dialog, getMainWindow: () => mainWindow, fs, path, normalizeScanCode,
  scheduleCatalogWrite   // v2.4.69 (К2) — виж inventory-sessions по-горе
});

/* ============================================================================
   ПОМОЩ СРЕЩУ АНТИВИРУСНИ БЛОКИРОВКИ → handlers/security-exclusions.js
   (Фаза 4, стъпка 36). Подписът (от v2.5.0) намалява фалшивите
   тревоги, но не ги изключва: Defender и други антивирусни може да спрат както
   инсталирането, така и работата на вече инсталираната програма.
   ============================================================================ */
require('./handlers/security-exclusions')(ipcMain, {
  getDb: () => db, run, logAudit, dialog, getMainWindow: () => mainWindow, fs, path, app, resolveDbDir
});

/* ---------------- Одитна следа ----------------
   `logAudit` и `getCurrentUser` се подават от v2.4.65. Дотук модулът получаваше
   само базата, затова `audit:export` — ЕДИНСТВЕНОТО извеждане на данни навън,
   което не оставяше следа, при положение че коментарът в handlers/catalog.js
   обявява точно обратното правило — нямаше с какво да се впише, а когато си
   написа вписване на място, то трябваше да гадае кой работи в момента, като
   чете последния ред на самата следа. Тоест колоната „кой“ на реда за износа
   назоваваше служителя от ПРЕДИШНОТО действие. Сега се подават и двете и
   местните заместители в модула отпадат от само себе си. */
require('./handlers/audit')(ipcMain, {
  getDb: () => db, run, logAudit, getCurrentUser: () => CURRENT_USER
});

/* ---------------- „Изтриване на всички данни“ (започване на чисто) ----------------
   До v2.4.63 чиста база се получаваше само ръчно: затвори програмата, намери
   папката, преименувай library.db. Целият ред на действията и — по-важното —
   решението кое ОСТАВА след изтриването и защо, живеят в handlers/reset.js.
   Стои точно тук, до одитната следа, защото първото, което прави след
   изтриването, е да впише първия ред на новата следа.
   checkDbFile е sqliteProblem() на handlers/backup.js: предпазното копие преди
   изтриването се проверява със същата функция, с която се проверява всяко
   друго резервно копие, вместо с нейно второ копие. */
require('./handlers/reset')(busyIpcMain, {
  app, fs, path, getDb: () => db, run, logAudit, resolveDbDir, resolveDbPath,
  checkDbFile: backupHandlers.checkDbFile, getCurrentUser: () => CURRENT_USER,
  /* Копието преди изтриването се прави от САМИЯ модул за резервни копия
     (v2.4.64): „запиши настрани → провери → преименувай“ е един и същ ред и на
     двете места и не бива да живее в два преписа. handlers/reset.js ползва
     подадената функция и пада към собствената си реализация само ако някой ден
     тя липсва — виж бележката при makeBackupDefault там. */
  makeBackup: backupHandlers.doBackupTo });

/* ---------------- Пълен износ на данните (CSV в ZIP) ----------------
   Изнася ВСЯКА таблица от базата, а не само четирите, за които имаше износ.
   Личните данни се пазят вътре в самия модул — виж дългия коментар там. */
require('./handlers/export-all')(busyIpcMain, {
  getDb: () => db, logAudit, today, dialog, getMainWindow: () => mainWindow, fs, csvCell
});

/* ---------------- История на търсенията (Koha: search_history) ---------------- */
require('./handlers/search-history')(ipcMain, { getDb: () => db, run, getCurrentUser: () => CURRENT_USER });

/* ---------------- Посещения ---------------- */
require('./handlers/visits')(ipcMain, { getDb: () => db, run, logAudit, today }); // today — Д5 (v2.4.71)

/* ---------------- Справки и статистика + Готови справки ----------------
   Извадени в handlers/stats.js (Фаза 4, стъпка 29 от разбиването на
   монолита main.js на модули по домейн). dnevnikSumRow е hoisted function
   declaration от все още неизвадения домейн "Дневник на библиотеката". */
require('./handlers/stats')(ipcMain, { getDb: () => db, run, yearOf, value, dnevnikSumRow });

// Полетата и обвивката {library, place, generated, items} трябва да съвпадат ТОЧНО с
// формàта, който `inventar-biblioteka.html` и страницата page-katalog.html на сайта вече
// очакват (кратки ключове inv/a/t/s/c/p/y/v/l/u/g/o/k/n/cv/av/d/i, от v2.4.89 и vol/pg) — сайтът чете това по
// живо от GitHub и не знае нищо за схемата на Electron версията.
/* opacMap: вътрешна стойност → публичен надпис от номенклатурите (opac_label).
   Навън не трябва да се вижда вътрешният жаргон — затова отделът и езикът минават
   през превода, ако библиотекарят е задал публичен надпис. */
/* СИГНАТУРАТА В КАТАЛОГА Е ПО ОБЩОТО ПРАВИЛО (v2.4.69, кръг 44, П4 — каталожната част).
   (а) Дотук полето `g` беше голото `b.call_number`. Книга, описана с помощниците
       на програмата (УДК от „Избери…“, авторски знак от „Предложи“), няма нищо в
       „Сигнатура“ — етикетът на гърба ѝ казва „638(497.2) Й 83“, а онлайн
       каталогът показваше празно място точно там, където страницата пише „по нея
       се намира на рафта“.
   (б) Читателят, дошъл с телефона пред рафта, търси по адреса, който е на гърба
       на книгата. Празен или различен адрес го праща да пита на гишето — а
       сигнатурата е и реквизит на инвентарната книга (чл. 16, ал. 1), тоест
       онлайн каталогът не бива да казва друго.
   (в) Правилото НЕ се преписва тук: вика се изнесеното effectiveCallNumber() от
       handlers/books.js (попълнена „Сигнатура“ печели, иначе УДК + авторски знак),
       същото, което ползват етикетът, „Книги“ и инвентарната книга. Затова и
       SELECT-ът на товара тегли `b.author_mark`. */
const { effectiveCallNumber } = require('./handlers/books');
function publicBookFields(b, opacMap) {
  const pub = (cat, v) => (opacMap && opacMap[cat] && opacMap[cat][v]) || v || '';
  return {
    inv: b.inv_number, a: b.author || '', t: b.title || '', s: b.subtitle || '',
    c: b.city || '', p: b.publisher || '', y: b.year || '', v: b.category_name || '',
    l: pub('language', b.language), u: b.udk || '', g: effectiveCallNumber(b), o: pub('department', b.department),
    // „Налична" зависи и от състоянието, не само от свободните бройки: книга със
    // статус „липсващ" или „за реставрация" физически я няма на рафта, а публичният
    // каталог я обявяваше за налична само защото по нея няма отворено заемане —
    // читателят идва специално за книга, за която библиотеката вече знае, че липсва.
    k: b.keywords || '', n: b.annotation || '', cv: b.cover_url || '',
    // Одит v2.3.1 №9: NULL status (стари/непрегледани данни — обикновено от
    // внос отпреди enum тригера) МИНАВАШЕ за „наличен" тук, значи и в
    // публичния онлайн каталог — читател виждаше „налична" книга, чието
    // реално състояние библиотеката дори не е потвърдила. NULL вече не се
    // третира като наличност никъде — само изричното 'наличен'.
    av: (b.available > 0 && b.status === 'наличен') ? 1 : 0,
    // d = дата на постъпване: страницата извежда „Нови постъпления" сама от нея.
    // Старите версии на страницата не познават ключа и просто го подминават.
    d: b.register_date || '',
    /* i = ISBN (v2.4.81). Сайтът и мобилното приложение го чакаха, а дотук
       товарът изобщо не го носеше: books.isbn съществува (и „Книги“ търси по
       него), но SELECT-ът по-долу не го теглеше и publicBookFields нямаше ключ
       за него — тоест „празен ISBN за всяка книга“. Излиза нормализиран —
       само цифри и X — както го търси четецът на баркодове; книга без ISBN
       носи празен низ, както всички останали текстови ключове. */
    i: publicIsbn(b.isbn),
    /* vol = том / част, pg = страници (v2.4.89). И двете се попълват в картата
       на книгата („Том / част“, „Страници“), но товарът не ги теглеше — тоест
       многотомно издание излизаше на сайта като едно заглавие без номер на тома,
       а читателят не можеше да разбере кой том има на рафта. Излизат САМО когато
       са попълнени: повечето книги нямат том, а празен ключ на всеки от 15 000
       реда е излишни ~250 КБ, които всеки посетител тегли. Страницата приема
       липсващ ключ за празен; стара страница новите ключове просто подминава. */
    ...publicText('vol', b.volume),
    ...publicText('pg', b.pages)
  };
}
function publicText(key, v) {
  const t = String(v == null ? '' : v).trim();
  return t ? { [key]: t } : {};
}
function publicIsbn(v) {
  return String(v || '').toUpperCase().replace(/[^0-9X]/g, '');
}
function buildCatalogPayload() {
  /* НЕ NULL-безопасно, и това е нарочно — виж бележката при catalog:status в
     handlers/catalog.js: документ с непознат статус не се публикува навън. */
  /* v2.4.31 (производителност): BOOK_SELECT тегли `b.*` (38 колони, 20 МБ при
     15 000 книги) и брои отворените заемания с корелирана подзаявка на ред;
     каталогът ползва 18 полета (publicBookFields; от v2.4.89 — 20) и „налична“ — един агрегат по
     idx_loans_open върши същото. Измерено: 547 ms → ~150 ms на запис на каталога,
     който се пуска след всяка промяна във фонда и на всеки 5 минути. */
  /* „НАЛИЧНА“ ИЗВАЖДА И ЗАДЕЛЕНОТО, И ИЗПРАТЕНОТО ПО МЗС (v2.4.69, кръг 44, К4 и К8).
     (а) Дотук свободни бройки = бройки − отворени заемания. Книга със ЗАДЕЛЕНА
         резервация стои на рафта за резервации и гишето отказва да я даде на друг
         („Книгата е резервирана за …“), а katalog.json я обявяваше `av: 1` —
         тестер № 5 го видя с книга, върната и заделена за читател Б. Същото с
         наш документ, изпратен по входяща МЗС заявка: той физически е в другата
         библиотека, а сайтът го показваше „наличен“.
     (б) Онлайн каталогът е единственото, което читателят вижда, преди да тръгне
         към библиотеката. „Налична“ за книга, която никой няма да му даде, е
         празен път — а за заделената е и обида към онзи, за когото е заделена.
     (в) Изваждат се две малки агрегатни таблици (заделените резервации и
         входящите МЗС заявки в състояние „изпратено“/„получено“ със свързан наш
         документ), със същия вид LEFT JOIN като заеманията — без подзаявка на
         ред. Броят се бройки, не „има/няма“, защото стар неразделен запис с 3
         бройки и 1 заделена все пак има 2 свободни. СЪЩАТА формула стои в
         catalog:status (handlers/catalog.js), за да казва екранът колкото файлът;
         test/katalog-mzs-v2469.test.js ги сравнява. */
  const books = db.prepare(`
    SELECT b.inv_number, b.author, b.title, b.subtitle, b.city, b.publisher, b.year, b.language,
           b.udk, b.call_number, b.author_mark, b.department, b.keywords, b.annotation, b.cover_url, b.status, b.register_date,
           b.isbn, b.volume, b.pages,
           c.name AS category_name,
           COALESCE(i.quantity, 0) - COALESCE(o.n, 0) - COALESCE(hz.n, 0) - COALESCE(mz.n, 0) AS available
    FROM books b
    LEFT JOIN categories c ON c.id = b.category_id
    LEFT JOIN inventory i ON i.book_id = b.id
    LEFT JOIN (SELECT book_id, COUNT(*) AS n FROM loans WHERE date_in IS NULL GROUP BY book_id) o ON o.book_id = b.id
    LEFT JOIN (SELECT book_id, COUNT(*) AS n FROM holds WHERE status = 'заделена' GROUP BY book_id) hz ON hz.book_id = b.id
    LEFT JOIN (SELECT book_id, COUNT(*) AS n FROM mzs_requests
               WHERE direction = 'входящо' AND book_id IS NOT NULL AND status IN ('изпратено', 'получено')
               GROUP BY book_id) mz ON mz.book_id = b.id
    WHERE b.status != 'отчислен' AND COALESCE(b.department,'') != 'служебен' ORDER BY b.title`).all();
  const s = db.prepare('SELECT lib_name, org, place FROM settings WHERE id = 1').get() || {};
  const opacMap = {};
  for (const r of db.prepare(`SELECT category, value, opac_label FROM authorised_values WHERE opac_label IS NOT NULL AND TRIM(opac_label) <> ''`).all()) {
    (opacMap[r.category] = opacMap[r.category] || {})[r.value] = r.opac_label;
  }
  // Витрините сочат книги по публичния им ключ (инв. №). Книга, която е спряла да
  // се публикува (отчислена/служебна), отпада мълчаливо; празна витрина не се излъчва.
  const published = new Set(books.map(b => b.inv_number));
  const shelves = db.prepare(`
    SELECT sh.name, b.inv_number FROM catalog_shelves sh
    JOIN catalog_shelf_items si ON si.shelf_id = sh.id
    JOIN books b ON b.id = si.book_id
    ORDER BY sh.sort, sh.name, si.sort, b.title
  `).all().reduce((m, r) => {
    if (!published.has(r.inv_number)) return m;
    (m[r.name] = m[r.name] || []).push(r.inv_number);
    return m;
  }, {});
  const shelfList = Object.entries(shelves).map(([name, items]) => ({ name, items }));
  /* ПУБЛИЧНИТЕ НАДПИСИ НА ОТДЕЛИТЕ ЗА ПЛОЧКИТЕ НА САЙТА (v2.4.69, кръг 44, К9).
     (а) Страницата на сайта има готови плочки „Детски книги“ (отдел „за деца“),
         „Краезнание“ („краеведски“), „Справочници“ („справочен“). Щом отделът
         получи публичен надпис в Настройки (напр. „Детски отдел“), поле `o`
         вече носи надписа, плочката не намира нито едно заглавие и изчезва —
         тестер № 5, снимка katalog-1366-publichen-nadpis-plochki.png.
     (б) Публичният надпис е точно за да изглежда каталогът по-добре навън, а
         не за да изчезне най-посещаваният раздел за деца.
     (в) Товарът носи речник „стойност → публичен надпис“ САМО за отделите,
         които имат надпис и се срещат в публикуваните записи; страницата
         превежда през него стойността на плочката. Служебните и
         непубликуваните отдели не влизат, тоест навън не излиза нищо, което
         сайтът вече не показва. Стар katalog.json без ключа работи както досега. */
  const deptLabels = {};
  const depMap = opacMap.department || {};
  for (const b of books) {
    const v = b.department;
    if (v && depMap[v] && depMap[v] !== v) deptLabels[v] = depMap[v];
  }
  return {
    /* org (v2.4.94): страницата на сайта вече не носи името на читалището в себе
       си — взима го оттук (org, иначе library) заедно с place. */
    library: s.lib_name || '', org: s.org || '', place: s.place || '',
    generated: localDate(),
    items: books.map(b => publicBookFields(b, opacMap)),
    ...(shelfList.length ? { shelves: shelfList } : {}),
    ...(Object.keys(deptLabels).length ? { departments: deptLabels } : {})
  };
}
function catalogPayloadItemCount(payload) {
  return Array.isArray(payload) ? payload.length : (payload && Array.isArray(payload.items) ? payload.items.length : 0);
}
/* katalog.json — ЕДИН ЗАПИС НА РЕД, вместо всяко поле на свой ред.
   =====================================================================
   Файлът не се чете от програмата, а се ТЕГЛИ от всеки посетител на публичния
   каталог на сайта — по мобилен интернет, в село. Измерено при 14 644 заглавия:
   с разредката по подразбиране („null, 2“) файлът е 6,01 МБ, а със същите данни,
   подредени по един запис на ред — 4,00 МБ. Една трета по-малко, при непроменено
   съдържание: JSON.parse на страницата получава точно същия обект.

   ЗАЩО НЕ просто JSON.stringify без разредка: файлът стои в git и се качва на
   всеки пет минути. Едно поле, сменено в една книга, при слят на един ред файл
   прави целия файл „един променен ред“ — git не може да го смести и всяко
   качване носи цели 4 МБ. Ред на запис пази смисления diff: променя се точно
   един ред, а хранилището расте с толкова.

   ЗАЩО Е БЕЗОПАСНО: текстът се сглобява на ръка, затова СЕ ПРОВЕРЯВА, преди да
   бъде записан. Счупен katalog.json значи потъмнял каталог на сайта, а това не
   бива да зависи от една моя запетая.

   КАКВО ТОЧНО СЕ ПРОВЕРЯВА И ЗАЩО ВЕЧЕ НЕ Е ЦЕЛИЯТ ФАЙЛ (v2.4.64).
   =====================================================================
   Дотук проверката беше `JSON.stringify(JSON.parse(text)) === JSON.stringify(payload)`
   върху ЦЕЛИЯ товар. Измерено на истински фонд (15 000 документа, 13 800
   публикувани): сглобяването на текста е 24 ms, а проверката отгоре — един
   JSON.parse (17 ms) и два JSON.stringify на няколко мегабайта. Пуснати едно
   след друго върху същия товар: цялата функция 89 ms със старата проверка
   срещу 25 ms с новата, при ДОСЛОВНО същия текст. Тези ~60 ms се плащаха при
   ВСЯКО заемане и връщане на гишето, 50 – 150 пъти на ден, само за да се
   потвърди нещо, което не зависи от броя на записите.

   Защото текстът НЕ е ръчно екраниране: всяка стойност — и ключът, и записът —
   минава през JSON.stringify. Ръчни са само пунктуацията и подредбата ({ } [ ]
   , : и новите редове), а те са едни и същи за 2 и за 13 800 записа. Оттук и
   двете реални опасности, и по една проверка срещу всяка:
     1) Стойност, която JSON.stringify НЕ може да представи (undefined, функция)
        — тя връща `undefined` и на нейно място в текста би се озовала голата
        дума „undefined“, тоест невалиден файл. Това ЗАВИСИ от данните, затова
        се проверява стойност по стойност, при самото сглобяване (сравнение с
        undefined на вече сметнатия низ — без нова работа). BigInt и цикличните
        връзки хвърлят и се хващат от try/catch по-долу.
     2) Грешка в самата пунктуация (моята запетая). Тя НЕ зависи от данните —
        затова се проверява върху УМАЛЕНО копие на товара: същите ключове, а от
        всеки масив само първият и последният ИСТИНСКИ запис. Умаленото копие
        минава пълната стара проверка (сглобяване → JSON.parse → сравнение), но
        върху два записа вместо 13 800: под 0,1 ms вместо ~60 ms. Сглобява се със
        същата функция, с която и целият файл — различава се само броят записи,
        слепени с ',\n' между двете скоби.
   При най-малкото разминаване се пише по стария начин (JSON.stringify с
   разредка) — по-голям файл, но сигурно валиден.

   Функцията нарочно е САМОДОСТАТЪЧНА (всички помощни функции са вътре в нея):
   три теста я вадят от main.js по текст и я изпълняват отделно — вж.
   test/perf-v2448.test.js, test/handlers-catalog.test.js,
   test/catalog-export-roundtrip.test.js. */
function catalogJsonText(payload) {
  const build = (obj) => {
    const enc = (v) => JSON.stringify(v);
    const parts = [];
    for (const [k, v] of Object.entries(obj)) {
      const key = enc(k);
      if (key === undefined) return null;
      if (Array.isArray(v)) {
        const rows = [];
        for (const x of v) {
          const t = enc(x);
          if (t === undefined) return null;   // undefined/функция → голата дума „undefined“ в текста
          rows.push('    ' + t);
        }
        parts.push('  ' + key + ': [' + (rows.length ? '\n' + rows.join(',\n') + '\n  ' : '') + ']');
      } else {
        const t = enc(v);
        if (t === undefined) return null;
        parts.push('  ' + key + ': ' + t);
      }
    }
    return '{\n' + parts.join(',\n') + '\n}\n';
  };
  // Умаленото копие: същите ключове, от всеки масив — първият и последният запис.
  const probe = {};
  for (const [k, v] of Object.entries(payload)) {
    probe[k] = Array.isArray(v) ? (v.length > 2 ? [v[0], v[v.length - 1]] : v.slice()) : v;
  }
  try {
    const text = build(payload);
    const probeText = text === null ? null : build(probe);
    if (text !== null && probeText !== null && JSON.stringify(JSON.parse(probeText)) === JSON.stringify(probe)) {
      return text;
    }
    console.error('katalog.json: сглобеният текст не се разчита като същия обект — пише се по стария начин.');
  } catch (err) {
    console.error('katalog.json: сглобеният текст не е валиден JSON (' + err.message + ') — пише се по стария начин.');
  }
  return JSON.stringify(payload, null, 2);
}
// Връща {written:true} при успешен запис, {written:false, blocked:true} ако предпазната
// мярка е спряла записа (виж коментара долу), или {written:false} при обикновена грешка/
// липсваща папка. Автоматичните извиквания (след запис на книга, заемане и т.н.) само
// подминават резултата; ръчните бутони го ползват, за да покажат ясно съобщение.
//
// Декъплинг на записа при всяка мутация (Фаза 2): вместо да презаписваме
// целия katalog.json синхронно при всяко книга/заемане (write amplification
// — файлът може да е няколко MB при 15 000+ записа), натрупваме "мръсен"
// флаг и записваме веднъж, известно време след последната промяна. Ръчните
// действия (writeNow, gitPublishNow) вместо това "изпразват" веднага текущия
// таймер и пишат синхронно, за да дадат точна обратна връзка на потребителя.
/* ЕДНО СГЛОБЯВАНЕ НА ТОВАРА ЗА ЕДНА ПРОМЯНА В БАЗАТА (v2.4.64).
   =====================================================================
   buildCatalogPayload() е 95 – 105 ms при 13 800 публикувани документа
   (заявката + publicBookFields за всеки ред; целият catalog:write е 180 ms,
   тоест товарът е по-голямата част). Дотук ВСЕКИ консуматор си го сглобяваше
   сам: отложеният
   запис на katalog.json (writeCatalogIfConfigured) и ръчното „Каталог (JSON)…“
   (catalog:export в handlers/catalog.js) — две пълни сглобявания по 95 ms за
   едни и същи данни, когато библиотекарката натисне „Генерирай katalog.json“ и
   веднага след това изведе същия каталог във файл.

   Затова товарът се пази, докато базата не се е променила. „Не се е променила“
   се мери с ДВА брояча на самата SQLite, защото всеки от тях вижда само своята
   половина от света:
     • total_changes() — променените редове през ТАЗИ връзка. Вдига се при всяко
       вмъкване/промяна/изтриване, включително по настройките и по публичните
       надписи (authorised_values), а не само по книгите и заеманията;
     • PRAGMA data_version — сменя се, когато промяна е записана от ДРУГА връзка
       към същия файл (второ работно място на мрежовата папка, възстановено
       копие, отворена отстрани база). total_changes() за такива промени мълчи.
   В ключа влизат още датата (полето `generated` в товара е днешната дата) и
   самият обект на връзката (при смяна/възстановяване на базата db се пресъздава
   и total_changes() тръгва от нула). Всичко, което е измислено да пази
   СЪДЪРЖАНИЕТО — да се променя по-рядко — тук нарочно работи в обратната
   посока: съмнение = ново сглобяване.

   Товарът е няколко десетки мегабайта в паметта при пълен фонд, затова
   scheduleCatalogWrite() го пуска веднага щом се появи промяна: от този момент
   той е излишен и само държи памет до следващото сглобяване. */
/** @type {{ db: unknown, stamp: string | null, payload: ReturnType<typeof buildCatalogPayload> | null }} */
const CATALOG_PAYLOAD_CACHE = { db: null, stamp: null, payload: null };
function catalogDataStamp() {
  const n = db.prepare('SELECT total_changes() AS n').get().n;
  const v = db.pragma('data_version', { simple: true });
  return n + '|' + v + '|' + localDate();
}
function dropCatalogPayloadCache() {
  CATALOG_PAYLOAD_CACHE.db = null;
  CATALOG_PAYLOAD_CACHE.stamp = null;
  CATALOG_PAYLOAD_CACHE.payload = null;
}
function catalogPayloadNow() {
  const stamp = catalogDataStamp();
  if (CATALOG_PAYLOAD_CACHE.payload && CATALOG_PAYLOAD_CACHE.db === db && CATALOG_PAYLOAD_CACHE.stamp === stamp) {
    return CATALOG_PAYLOAD_CACHE.payload;
  }
  const payload = buildCatalogPayload();
  CATALOG_PAYLOAD_CACHE.db = db;
  CATALOG_PAYLOAD_CACHE.stamp = stamp;
  CATALOG_PAYLOAD_CACHE.payload = payload;
  return payload;
}
/* ПРЕДПАЗИТЕЛЯТ ХВАЩА И РЯЗКОТО СВИВАНЕ, НЕ САМО НУЛАТА (v2.4.69, кръг 44, К1).
   =====================================================================
   (а) КАКВО СТАВАШЕ. Предпазителят спираше записа само когато новият товар е
       ТОЧНО празен. Тестер № 5: публикуван каталог с 10 записа → „Изтриване на
       всички данни“ → същата папка се свързва отново → ЕДНА пробна книга. След
       4 секунди katalog.json мина от 10 записа на 1, а следващото автоматично
       публикуване го качи в GitHub. Една проба стигаше, за да изчезне целият
       публичен каталог, и нищо на екрана не го каза.
   (б) ЗАЩО Е ГРЕШНО. Онлайн каталогът е единственото, което читателите виждат
       от фонда. Нова база на нов компютър, възстановено старо копие или
       започване на чисто, свързани към папката на ИСТИНСКИЯ каталог, го
       заменят с нещо, което не е фондът на библиотеката — а „празен върху
       непразен“ пази само от първата секунда на тази грешка.
   (в) ЗАЩО ТОЧНО ТАКА. Спира се и когато новият товар е под ПОЛОВИНАТА от вече
       публикувания. Истинският фонд не губи половината си между два записа —
       дори голямо отчисляване по акт е десетки документа от хиляди, а
       изключенията (пилотна библиотека с 3 книги) имат изход: екранът „Онлайн
       каталог“ показва предупреждението и бутон „Запиши въпреки това…“, който
       минава през въпрос и оставя ред в следата (catalog:writeNow с force в
       handlers/catalog.js). Броят в публикувания файл се чете веднъж и се
       помни до промяна на файла (дата + размер) — иначе всеки запис би четял
       и разбирал отново 4–5 МБ само за да преброи редовете. */
const CATALOG_SHRINK_RATIO = 0.5;
const CATALOG_PUBLISHED_COUNT = { file: null, mtimeMs: null, size: null, n: null };
// Последният текст, записан ОТ ТАЗИ програма в katalog.json (виж writeCatalogIfConfigured).
const CATALOG_LAST_TEXT = { file: null, hash: null, mtimeMs: null, size: null };
function publishedCatalogCount(file) {
  let st;
  try { st = fs.statSync(file); }
  catch (err) {
    if (err.code === 'ENOENT') return null;   // още няма публикуван файл — няма какво да се пази
    throw err;                                 // недостъпна папка е грешка на записа, не „празно“
  }
  const c = CATALOG_PUBLISHED_COUNT;
  if (c.file === file && c.mtimeMs === st.mtimeMs && c.size === st.size) return c.n;
  let n = null;
  try {
    n = catalogPayloadItemCount(JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch (err) {
    /* Повреден файл не бива да спира поправянето си: записът продължава, а
       причината остава в конзолата — следващият успешен запис го подменя. */
    console.error('katalog.json в папката не се разчита (' + err.message + ') — предпазителят няма с какво да сравни и записът продължава.');
  }
  Object.assign(c, { file, mtimeMs: st.mtimeMs, size: st.size, n });
  return n;
}
function rememberPublishedCount(file, n) {
  try {
    const st = fs.statSync(file);
    Object.assign(CATALOG_PUBLISHED_COUNT, { file, mtimeMs: st.mtimeMs, size: st.size, n });
  } catch (err) {
    console.error('katalog.json е записан, но датата му не се чете (' + err.message + ') — следващият запис ще го преброи наново.');
    Object.assign(CATALOG_PUBLISHED_COUNT, { file: null, mtimeMs: null, size: null, n: null });
  }
}
/* ПОСЛЕДНИЯТ ЗАПИС СЕ ПОМНИ И СЕ ПОКАЗВА (v2.4.69, кръг 44, К3).
   =====================================================================
   (а) КАКВО СТАВАШЕ. Автоматичният запис (редакция, заемане, връщане,
       изтриване) връщаше { written:false, error } на отложения таймер, който го
       изхвърляше — грешката стигаше само до конзолата. Предупреждаваше
       единствено вписването на НОВА книга. Тестер № 5 с изключен мрежов диск:
       редакцията и гишето не казаха нищо, „Онлайн каталог“ не показа нищо, а
       таймерът за публикуване махаше червената лента, защото папката „вече не
       е git хранилище“.
   (б) ЗАЩО Е ГРЕШНО. Сайтът показва стар фонд — отчислени книги „налични“,
       нови ги няма — докато някой случайно не впише нова книга. Библиотекарката
       няма как да разбере, че нещо трябва да се оправи.
   (в) ЗАЩО ТОЧНО ТАКА. Всеки опит за запис (автоматичен или ръчен) обновява
       CATALOG_LAST_WRITE; екранът „Онлайн каталог“ го чете през
       catalog:autoPushStatus и показва червена лента, докато следващият запис не
       мине. В одитната следа се пише само ПРЕХОДЪТ (спря / тръгна отново), не
       всеки опит: 50 неуспешни връщания на гишето не бива да правят 50 реда. */
const CATALOG_LAST_WRITE = { at: null, ok: null, blocked: false, error: null, published: null, now: null, message: null, folder: null };
function catalogWriteState() {
  return CATALOG_LAST_WRITE.at ? Object.assign({}, CATALOG_LAST_WRITE) : null;
}
function noteCatalogWrite(res, folder) {
  const s = CATALOG_LAST_WRITE;
  const failed = !!(res.blocked || res.error);
  const kind = res.blocked ? 'blocked' : (res.error ? 'error:' + res.error : 'ok');
  const prevKind = s.at ? (s.blocked ? 'blocked' : (s.error ? 'error:' + s.error : 'ok')) : null;
  Object.assign(s, {
    at: new Date().toISOString(), ok: !failed, blocked: !!res.blocked, error: res.error || null,
    published: res.published ?? null, now: res.now ?? null, message: res.message || null, folder
  });
  try {
    if (failed && kind !== prevKind) logAudit('Онлайн каталог', 'ВНИМАНИЕ: ' + res.message);
    else if (!failed && prevKind && prevKind !== 'ok') {
      logAudit('Онлайн каталог', 'записът на katalog.json в „' + folder + '“ отново минава — сайтът получава актуалния фонд при следващото публикуване.');
    }
  } catch (err) {
    console.error('Онлайн каталог — редът в следата не се записа:', err.message);
  }
  return res;
}
// Предпазна мярка: не презаписвай непразен публикуван каталог с празен ИЛИ с рязко
// свит (под половината) — виж дългия коментар при CATALOG_SHRINK_RATIO по-горе.
// Връща { published, now, message } или null. Отделено (v2.4.69, преглед на кръга),
// за да може и вписването на книга да каже СЕГА, че отложеният запис ще бъде спрян —
// виж catalogWriteWouldBlock по-долу.
function catalogShrinkBlock(file, n) {
  const published = publishedCatalogCount(file);
  if (!(published > 0 && (n === 0 || n < published * CATALOG_SHRINK_RATIO))) return null;
  const exit = 'Ако това наистина е фондът за публикуване, отворете „Онлайн каталог“ и натиснете „Запиши въпреки това…“ '
    + '(или „Ръчно извеждане“ → „Каталог (JSON)…“ върху katalog.json в папката). Ако не е — не вписвайте нищо ново, '
    + 'а възстановете правилната база от резервно копие; публикуваният каталог остава непроменен дотогава.';
  const message = (n === 0
    ? 'записът на онлайн каталога е СПРЯН: фондът в тази база излиза празен, а публикуваният katalog.json има '
      + published + (published === 1 ? ' запис. ' : ' записа. ')
    : 'записът на онлайн каталога е СПРЯН: публикуваният katalog.json има ' + published + ' записа, а тази база би го '
      + 'свела до ' + n + ' — под половината. Така се пази публичният каталог от пробна или непълна база (нов компютър, '
      + 'изтрити данни, възстановено старо копие). ') + exit;
  return { published, now: n, message };
}
/* КОЙ КОМПЮТЪР ПУБЛИКУВА КАТАЛОГА (v2.4.96, т. 8).
   (а) Папката на онлайн каталога е настройка в БАЗАТА, тоест обща за всички
       компютри. При обща база всеки компютър пишеше katalog.json и пускаше git
       — двойна работа, а на компютър, където този път не съществува (C:\katalog
       е само на единия), всяко вписване завършваше с предупреждение.
   (б) Затова може да се посочи ЕДИН компютър (settings.catalog_publisher), който
       пише и публикува автоматично. Другите не пишат автоматично, но бутоните в
       „Онлайн каталог“ работят навсякъде — изричното действие е на човека.
   (в) Празно = всеки компютър, както досега; локална база — винаги „тук“. */
function catalogAutoHere() {
  let shared = false;
  try { shared = dbIsNetwork(); } catch (e) { shared = false; }
  if (!shared || !db) return true;
  try {
    const s = db.prepare('SELECT catalog_publisher FROM settings WHERE id = 1').get();
    const who = s && s.catalog_publisher ? String(s.catalog_publisher) : '';
    return !who || who.toLowerCase() === NET.selfHost().toLowerCase();
  } catch (e) {
    return true;
  }
}
function writeCatalogIfConfigured(opts) {
  let folder = null;
  try {
    const s = db.prepare('SELECT catalog_folder FROM settings WHERE id = 1').get();
    if (!s || !s.catalog_folder) {
      // Няма свързана папка — няма и какво да се съобщава за стар запис в нея.
      CATALOG_LAST_WRITE.at = null;
      return { written: false };
    }
    folder = s.catalog_folder;
    /* Автоматичният запис — само на компютъра, който публикува (т. 8). Ръчните
       бутони подават { manual: true } и пишат навсякъде. */
    if (!(opts && (opts.manual || opts.force)) && !catalogAutoHere()) return { written: false, skipped: true };
    const file = path.join(s.catalog_folder, 'katalog.json');
    const payload = catalogPayloadNow();
    const n = payload.items.length;
    // Броят в публикувания файл ПРЕДИ записа — нужен и за отчета по-долу (forced).
    const published = publishedCatalogCount(file);
    const shrink = !(opts && opts.force) ? catalogShrinkBlock(file, n) : null;
    if (shrink) {
      console.error('Пропуснат запис на каталога: ' + shrink.published + ' → ' + n + ' записа.');
      return noteCatalogWrite(Object.assign({ written: false, blocked: true }, shrink), folder);
    }
    /* Записва се настрани и се преименува (одит v2.4.24) — точно както writeConfig
       по-горе, и по същата причина, само че тук залогът е по-голям: файлът е
       няколко мегабайта при 15 000 заглавия и по проект стои в git/мрежова папка.
       Обикновеният запис първо ИЗПРАЗВА файла; прекъсване насред него (спиране на
       тока, паднал мрежов диск) оставяше пресечен JSON, а публичният каталог на
       сайта тъмнееше до следващата успешна редакция на книга, без нищо на екрана
       да го каже. Преименуването на едно и също устройство е атомарно. */
    /* СЪЩИЯТ ТЕКСТ НЕ СЕ ПИШЕ ПАК (преглед на кръга, v2.4.71). При обща база
       всяко действие на другото работно място (търсене, ред в одитната следа)
       сменя data_version и таймерът за публикуване сглобяваше и записваше
       многомегабайтовия файл на всеки 5 минути, без фондът да е мърдал. Ако
       текстът е точно онзи, който ТУК е записан последно, и файлът оттогава не
       е пипан (дата и размер), записът се пропуска — резултатът е същият. */
    const text = catalogJsonText(payload);
    const hash = require('crypto').createHash('sha1').update(text).digest('hex');
    const same = (() => {
      const c = CATALOG_LAST_TEXT;
      if (c.file !== file || c.hash !== hash) return false;
      try { const st = fs.statSync(file); return st.mtimeMs === c.mtimeMs && st.size === c.size; }
      catch (e) { return false; }
    })();
    if (!same) {
      const tmp = file + '.tmp';
      fs.writeFileSync(tmp, text, 'utf8');
      fs.renameSync(tmp, file);
      try { const st = fs.statSync(file); Object.assign(CATALOG_LAST_TEXT, { file, hash, mtimeMs: st.mtimeMs, size: st.size }); }
      catch (e) { Object.assign(CATALOG_LAST_TEXT, { file: null, hash: null }); }
    }
    rememberPublishedCount(file, n);
    moveWrittenKindsToPublish();   // v2.4.85 — виж CATALOG_PUBLISH_DIRT
    return noteCatalogWrite({ written: true, published, now: n,
      forced: !!(opts && opts.force) && published > 0 && (n === 0 || n < published * CATALOG_SHRINK_RATIO) }, folder);
  } catch (err) {
    console.error('Автоматичен запис на каталога:', err.message);
    // Одит v2.3.1 №8: до тук стигаше само конзолата — catalog:writeNow
    // проверяваше единствено полето `blocked`, така че реален провал на
    // записа (напр. изключен мрежов диск: ENOENT) минаваше за успех и
    // библиотекарят виждаше зелено "Каталогът е обновен.", докато
    // публикуваният katalog.json си оставаше стар/недокоснат. `error` тук
    // носи причината до самия IPC канал, за да я покаже интерфейсът.
    // От v2.4.69 (К3) резултатът се и ПОМНИ — вж. CATALOG_LAST_WRITE по-горе.
    return noteCatalogWrite({ written: false, error: err.message,
      message: 'записът на онлайн каталога в папката „' + (folder || '') + '“ не успя: ' + err.message
        + '. Проверете дали папката е достъпна (свързан ли е мрежовият диск?). Докато записът не мине, сайтът '
        + 'показва стария каталог; програмата опитва отново при всяка следваща промяна, а „Генерирай katalog.json“ '
        + 'в „Онлайн каталог“ опитва веднага.' }, folder);
  }
}
/* ДВЕ СКОРОСТИ НА ОТЛОЖЕНИЯ ЗАПИС (v2.4.64).
   =====================================================================
   КАКВО БЕШЕ: един-единствен таймер от 4 секунди за всичко. Измерено на
   истинска база (15 000 документа, 13 800 публикувани, katalog.json 4,82 МБ):
   catalog:write 180 ms, а „заемане на гишето + записът, който таймерът прави
   след него“ — 178 ms, от които
   самото сканиране е 1 – 2 ms. Тоест почти цялото време е записът на каталога.
   Сканиранията на гишето идват през 10 – 20 секунди, а таймерът е 4 — той на
   практика не слива нищо: 50 – 150 заемания и връщания на ден правят 50 – 150
   пълни презаписа на многомегабайтния файл, 9 – 28 секунди на ден, и то често
   в папка на мрежов диск.

   ЗАЩО ДВЕ СКОРОСТИ, А НЕ ПРОСТО ПО-ДЪЛГО ЧАКАНЕ ЗА ВСИЧКО: двата вида промени
   не струват еднакво на библиотеката.
     • Наличността на документ (заемане, връщане, подновяване, изгубен) може да
       изостане с минута на сайта: читателят и без това идва след това до
       библиотеката, а докато е на път, книгата може да бъде заета от друг —
       „налична“ в онлайн каталога никога не е обещание за запазване.
     • Промяна във ФОНДА (нова книга, редакция, отчисляване, акт, периодика,
       витрина) е точно обратното: библиотекарката тъкмо е вписала партидата или
       е отчислила книги и очаква да ги види на сайта; отчислена книга, която
       продължава да се предлага, праща читател за нещо, което го няма.
   Затова фондът пази досегашните 4 секунди, а циркулацията чака 90 (в
   допустимото 60 – 120 s от измерването). При сканирания през 10 – 20 s това
   слива 5 – 9 гишета в един запис: 50 – 150 записа на ден стават ~15 – 25, или
   9 – 28 s/ден → 2 – 4 s/ден, и то в моменти, когато никой не чака екрана.

   КАК СЕ ДЪРЖАТ ЗАЕДНО: таймерите са два, но записът е ЕДИН. Първата промяна
   вдига CATALOG_WRITE_STATE.pending; който таймер удари пръв, записва всичко
   натрупано и сваля флага, а другият, когато дойде неговият ред, вижда, че няма
   какво да пише, и не прави нищо (затова се записва през
   runPendingCatalogWrite, а не направо през writeCatalogIfConfigured). Така
   редакция на книга по време на гишето изтегля и заеманията напред, вместо да
   добави втори запис. Забавянето НЕ се подновява при всяко следващо сканиране
   (createDebouncer пази първия насрочен момент): 90 секунди са таван от първата
   незаписана промяна, а не пълзящ срок, който натоварено гише може да отлага
   безкрайно.

   ПРИ ЗАТВАРЯНЕ: вж. app.on('window-all-closed') по-горе —
   там `if (catalogWriteDebouncer.pending()) flushCatalogWrite();` стои ПРЕДИ
   проверката за непубликувани промени, и pending() вече означава „има промяна,
   която нито един от двата таймера още не е записал“. Това е по-важно отпреди:
   връщане в 16:59 ч. и затваряне в 17:00 ч. щеше да изгуби записа, ако изходът
   гледаше само таймера на фонда. */
const CATALOG_WRITE_CIRCULATION = 'circulation';
const CATALOG_WRITE_DEBOUNCE_FUND_MS = 4000;
const CATALOG_WRITE_DEBOUNCE_CIRC_MS = 90000;
/* fund/circ (v2.4.85): какви промени чакат записа — виж CATALOG_PUBLISH_DIRT. */
const CATALOG_WRITE_STATE = { pending: false, fund: false, circ: false };
/* ВИДЪТ НА ПРОМЯНАТА СТИГА ДО ПУБЛИКУВАНЕТО (v2.4.85).
   (а) Дотук двете скорости спираха до файла: веднъж записан, katalog.json се
       качваше в GitHub на следващия 5-минутен цикъл, все едно дали е сменена
       наличността на една книга или е вписана цяла партида — тоест commit и
       push на всеки 5 минути през целия работен ден на гишето.
   (б) Всяко качване е няколко мегабайта по мрежата на читалището, а
       наличността на сайта не е обещание за запазване (виж по-долу).
   (в) Видовете се трупат при насрочването (CATALOG_WRITE_STATE) и минават тук
       ЧАК КОГАТО записът във файла е минал — публикуването вижда точно това,
       което е във файла, а не насрочено, но още незаписано. handlers/catalog.js
       ги взима преди качване (take) и ги връща при провал (restore): само
       наличност се качва най-много веднъж на 30 минути, фондът — при следващия
       цикъл. Промяна без вид (по-старите модули, друго работно място) се
       публикува веднага. */
const CATALOG_PUBLISH_DIRT = { fund: false, circ: false };
const catalogChanges = {
  peek: () => ({ fund: CATALOG_PUBLISH_DIRT.fund, circ: CATALOG_PUBLISH_DIRT.circ }),
  take() {
    const k = this.peek();
    CATALOG_PUBLISH_DIRT.fund = false;
    CATALOG_PUBLISH_DIRT.circ = false;
    return k;
  },
  /** @param {{ fund?: boolean, circ?: boolean } | null | undefined} k */
  restore(k) {
    if (!k) return;
    if (k.fund) CATALOG_PUBLISH_DIRT.fund = true;
    if (k.circ) CATALOG_PUBLISH_DIRT.circ = true;
  }
};
// Записът е минал — натрупаните видове вече са във файла и чакат публикуване.
function moveWrittenKindsToPublish() {
  if (CATALOG_WRITE_STATE.fund) CATALOG_PUBLISH_DIRT.fund = true;
  if (CATALOG_WRITE_STATE.circ) CATALOG_PUBLISH_DIRT.circ = true;
  CATALOG_WRITE_STATE.fund = false;
  CATALOG_WRITE_STATE.circ = false;
}
// Изпълнява се от двата таймера: пише САМО ако има ненаписана промяна.
function runPendingCatalogWrite() {
  if (!CATALOG_WRITE_STATE.pending) return { written: false };
  CATALOG_WRITE_STATE.pending = false;
  return writeCatalogIfConfigured();
}
// generic debounce/coalesce помощник (debounce.js) — schedule() слива много
// бързи последователни мутации в един-единствен запис; flush() го изпълнява
// веднага (използва се от ръчните действия writeNow/gitPublishNow/chooseFolder
// и при затваряне на приложението, за да не се загуби последната промяна).
const catalogFundWriter = createDebouncer(runPendingCatalogWrite, CATALOG_WRITE_DEBOUNCE_FUND_MS);
const catalogCircWriter = createDebouncer(runPendingCatalogWrite, CATALOG_WRITE_DEBOUNCE_CIRC_MS);
/* kind === 'circulation' идва от гишето (handlers/loans.js — заемане, връщане,
   изгубен документ). Всичко друго — и повикванията без аргумент от по-старите
   модули — минава по бързата пътека: неизвестен вид промяна се публикува
   веднага, а не се бави. */
function scheduleCatalogWrite(kind) {
  CATALOG_WRITE_STATE.pending = true;
  dropCatalogPayloadCache();   // старият товар вече не отговаря на базата — освобождава и паметта
  if (kind === CATALOG_WRITE_CIRCULATION) { CATALOG_WRITE_STATE.circ = true; catalogCircWriter.schedule(); }
  else { CATALOG_WRITE_STATE.fund = true; catalogFundWriter.schedule(); }
}
/* Ръчните действия и изходът: пише СИНХРОННО и връща резултата (writeNow и
   gitPublishNow го показват на библиотекаря — вж. assertCatalogWriteOk в
   handlers/catalog.js). Двата таймера се гасят предварително: flush() на
   createDebouncer изпълнява функцията си, но тя вижда свален флаг и не пише —
   така изгасването не струва втори запис на 4,82 МБ. */
/* opts.force (v2.4.69, К1) идва САМО от catalog:writeNow след изричното „Запиши
   въпреки това…“ на екрана — вж. предпазителя при CATALOG_SHRINK_RATIO. */
function flushCatalogWrite(opts) {
  CATALOG_WRITE_STATE.pending = false;
  catalogFundWriter.flush();
  catalogCircWriter.flush();
  return writeCatalogIfConfigured(opts);
}
/* Състоянието на последния запис стига до handlers/catalog.js ПРЕЗ самата
   функция, която модулът вече получава (flushCatalogWrite), за да не се пипа
   регистрацията му: `flushCatalogWrite.lastWrite()` → копие на
   CATALOG_LAST_WRITE или null. Модулът предпочита изрична зависимост
   `getCatalogWriteState`, ако някой ден бъде подадена. */
flushCatalogWrite.lastWrite = catalogWriteState;
/* Ще бъде ли спрян отложеният запис от предпазителя (v2.4.69, преглед на кръга)?
   Вписването на книга при непразен фонд само НАСРОЧВА записа — резултатът му не
   стигаше до формата, тоест точно сценарият К1 (пробна база в папката на истинския
   каталог) минаваше без дума. Товарът се сглобява през кеша по отпечатък на базата,
   така че насроченият запис след малко го взима наготово — проверката не струва
   второ сглобяване. Връща { blocked, message } или null. Подава се през самата
   функция, както lastWrite, за да не се пипа регистрацията на модула. */
flushCatalogWrite.wouldBlock = function catalogWriteWouldBlock() {
  if (!catalogAutoHere()) return null;   // тук не се пише автоматично (т. 8)
  try {
    const s = db.prepare('SELECT catalog_folder FROM settings WHERE id = 1').get();
    if (!s || !s.catalog_folder) return null;
    const shrink = catalogShrinkBlock(path.join(s.catalog_folder, 'katalog.json'), catalogPayloadNow().items.length);
    return shrink ? { blocked: true, message: shrink.message } : null;
  } catch (err) {
    return null; // недостъпната папка се казва от самия запис (probeCatalogFolder / noteCatalogWrite)
  }
};
const catalogWriteDebouncer = { pending: () => CATALOG_WRITE_STATE.pending, schedule: scheduleCatalogWrite, flush: flushCatalogWrite };

/* ---------------- Онлайн каталог (публикуване през GitHub) + Витрини +
   Експорт в библиотечни формати ----------------
   Извадени в handlers/catalog.js (Фаза 4, стъпка 32 от разбиването на
   монолита main.js на модули по домейн) и handlers/shelves.js (стъпка 3).
   scheduleCatalogWrite/flushCatalogWrite/buildCatalogPayload остават тук
   (виж коментарите по-горе при дефиницията им) — по-рано извадени модули
   вече ги ползват по пряка референция в обект, подаден на техния require(),
   изпълнен ПРЕДИ това място; преместването им би било TDZ капан като при
   logEvent. startAutoPushTimer/stopAutoPushTimer се връщат обратно, защото
   app.whenReady()/window-all-closed ги викат само вътре в отложени
   callback-и — редът там няма значение. */
require('./handlers/shelves')(ipcMain, {
  getDb: () => db, run, logAudit, scheduleCatalogWrite, normalizeScanCode
});
/* buildCatalogPayload: catalogPayloadNow — ръчното извеждане („Каталог (JSON)…“)
   получава СЪЩИЯ товар, който е сглобен за автоматичния запис, ако базата не се
   е променила междувременно (вж. CATALOG_PAYLOAD_CACHE по-горе). Дотук двете
   пътеки сглобяваха един и същ товар поотделно — по 95 ms при 13 800 документа.
   Името на зависимостта остава buildCatalogPayload: за handlers/catalog.js това
   е „дай ми товара на каталога“, а откъде идва — кеширан или пресметнат — е
   работа на main.js. */
/* catalogChanges (v2.4.85) — видът на записаните, но непубликувани промени
   (виж CATALOG_PUBLISH_DIRT); publishOnQuit — публикуването при затваряне. */
const { startAutoPushTimer, stopAutoPushTimer, warnUnpublishedCatalogOnQuit, publishOnQuit } = require('./handlers/catalog')(ipcMain, {
  getDb: () => db, run, logAudit, dialog, getMainWindow: () => mainWindow, fs, path, execFile,
  /* catalogAutoHere — v2.4.96, т. 8: автоматичното публикуване само от посочения компютър. */
  csvCell, flushCatalogWrite, buildCatalogPayload: catalogPayloadNow, catalogAutoHere, catalogJsonText, catalogChanges, app
});
