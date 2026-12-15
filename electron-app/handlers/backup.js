// Резервни копия — извадени от main.js в отделен модул (Фаза 4, стъпка 1 от
// разбиването на монолита на модули по домейн). Първи кандидат за извличане,
// защото е напълно самостоятелен: никой друг домейн (книги/заемания/читатели)
// не вика функциите тук, и обратно.
//
// Инжектиране на зависимости (dependency injection), не голи module-scope
// променливи — защото main.js държи няколко споделени, ПРОМЕНЛИВИ стойности
// (db, mainWindow), които се преприсвояват по време на изпълнение:
//   - mainWindow се пресъздава при app.on('activate', ...) — затова се подава
//     getMainWindow() (функция), не самата стойност, за да вижда модула
//     винаги ТЕКУЩИЯ прозорец, а не онзи от момента на регистрация (по това
//     време mainWindow дори още не съществува — ipcMain.handle(...) се
//     изпълнява веднага при зареждане на main.js, преди app.whenReady()).
//   - db се присвоява истински само веднъж (в initDb()); единственото друго
//     преприсвояване е "db = null" точно преди app.exit(0) при възстановяване
//     от резервно копие (процесът приключва веднага след това, така че на
//     практика не се стига до втори прочит) — но за да няма нужда да се
//     разчита на това стечение на обстоятелствата, преприсвояването минава
//     през setDb(), а не през локална променлива в този файл.
/** @param {any} ipcMain @param {HandlerDeps} deps */
module.exports = function registerBackupHandlers(ipcMain, deps) {
  const {
    app, dialog, fs, path,
    getDb, setDb, getMainWindow,
    run, logAudit, resolveDbDir, resolveDbPath,
    /* Незадължителни (подават се от main.js, но не и от тестовете на модула):
       readConfig/updateConfig — за втората папка за копие (настройка на ТОЗИ
       компютър, не на общата база: USB диск или мрежов дял е различен за всяко
       работно място); currentSchemaVersion — за проверката „не е ли копието от
       по-нова версия на програмата“ преди възстановяване. */
    readConfig, updateConfig, currentSchemaVersion,
    /* defaultDbDir/dbIsNetwork — v2.4.96, т. 1 (виж mirrorToLocal). */
    defaultDbDir, dbIsNetwork
  } = deps;
  const { isEncryptedBackup, encryptBackupFile, decryptBackupBuffer } = require('../backup-crypto');
  const pii = require('../pii-crypto');
  const { localDate } = require('../local-date');
  const crypto = require('crypto'); // само за отпечатък на паролата в паметта, виж todayEncryptedWith
  /* Истинска връзка към SQLite — нужна е само за PRAGMA integrity_check върху
     ПРЯСНО ЗАПИСАНО копие и върху файл, предложен за възстановяване. Отваря се
     САМО за четене и се затваря веднага. */
  const Database = require('better-sqlite3');

  /* СТЕПЕНУВАНО ПАЗЕНЕ на автоматичните копия. Дотук правилото беше едно:
     „последните 30 дни“ — и на 31-ия ден няма нищо. Точно това не отговаря на
     начина, по който грешките в библиотечен фонд излизат наяве: сгрешено
     групово отчисляване, изтрит читател или объркан внос се забелязват при
     годишната инвентаризация или при сверката по Наредба № 3, тоест месеци
     по-късно. Затова: всекидневни копия за месец назад, по едно на седмица за
     три месеца и по едно на месец за две години. Цената е няколко десетки
     файла, а не стотици. */
  const AUTO_BACKUP_KEEP_DAYS = 30;      // всекидневни
  const AUTO_BACKUP_WEEKLY_DAYS = 90;    // след тях — по едно на седмица (3 месеца)
  const AUTO_BACKUP_MONTHLY_DAYS = 730;  // след тях — по едно на месец (2 години)
  /* Колко МЕЖДИННИ копия (auto-ГГГГ-ММ-ДД-ЧЧММ) се пазят в рамките на един ден.
     Таймерът по-долу работи на 3 часа, тоест при работен ден от 8 часа стават
     най-много 3 нови файла; четири е „днешното плюс вчерашният край на деня“ и
     държи папката в разумен размер, вместо по едно копие на час до безкрай. */
  const AUTO_BACKUP_INTRADAY_KEEP = 4;
  /* Копие и по ТАЙМЕР. Дотук копие се правеше САМО при стартиране (единственото
     извикване на autoBackupIfNeeded() в main.js): компютър в читалище, който
     стои включен седмица без рестарт, нямаше НИТО едно ново копие цяла седмица —
     а точно там се въвеждат новите постъпления. Три часа е компромисът между
     „скорошно копие“ и „не пиши по цял ден в мрежовата папка“; при това копие се
     прави само ако базата наистина е променяна (виж dbChangedSince). */
  const AUTO_BACKUP_INTERVAL_MS = 3 * 60 * 60 * 1000;
  /* Имената на автоматичните копия, които са били в папката в мига, в който
     библиотекарката изрично е избрала „Започни с празна база“ при налични копия
     (С2, виж confirmEmptyStart). До края на сесията степенуваното изчистване не
     ги пипа — иначе междинните копия на празната база (до 4 на ден) изтласкват
     точно последните здрави копия на изчезналата. */
  const protectedFromPrune = new Set();
  /* С18 — същото число като PDP_MIN_PASSWORD в handlers/pdp.js. */
  const MANUAL_BACKUP_MIN_PASSWORD = 10;

  function backupsDir() {
    const dir = path.join(resolveDbDir(), 'backups');
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  /* ВТОРА ПАПКА ЗА КОПИЕ (незадължителна). Всички копия дотук живееха в
     backups/ ДО САМАТА база — тоест един изгорял диск, една изтрита папка или
     една криптовирусна зараза отнася базата и всичките 30 копия заедно с нея.
     Затова дневното копие може да се дублира във втора папка (USB, друг диск,
     мрежов дял). Пътят се пази в config.json на ТОЗИ компютър, защото „D:\“ или
     „\\СЪРВЪР\архив“ значи различно нещо на всяко работно място. Ако папката не
     е зададена или не е достъпна, програмата работи точно както досега — но го
     КАЗВА в „Настройки“, вместо мълчаливо да не прави второто копие. */
  function secondBackupFolder() {
    try {
      if (typeof readConfig !== 'function') return '';
      const cfg = readConfig() || {};
      return cfg.backupFolder2 ? String(cfg.backupFolder2) : '';
    } catch (e) {
      return ''; // непрочетен config.json не бива да проваля самото копие
    }
  }
  // Последният опит за дублиране — интерфейсът го показва (backup:autoStatus).
  let lastSecondCopy = null;
  function mirrorToSecondFolder(srcPath) {
    const folder = secondBackupFolder();
    if (!folder || !srcPath) return null;
    const at = new Date().toISOString();
    try {
      if (!fs.existsSync(folder)) {
        throw new Error('папката не е достъпна (изключен диск, изваден USB или изтрита папка)');
      }
      /* Същият модел като навсякъде другаде тук: пиши настрани и преименувай.
         Прекъснат запис върху USB (изваден по време на копирането) иначе оставя
         отрязан файл с правилното име — в списъка изглежда като здраво копие. */
      const dest = path.join(folder, path.basename(srcPath));
      /* Уникален временен файл и тук (С5): втората папка също може да е обща. */
      const staged = stagingPath(dest);
      try {
        fs.copyFileSync(srcPath, staged);
        fs.renameSync(staged, dest);
      } finally {
        try { if (fs.existsSync(staged)) fs.unlinkSync(staged); } catch (e) { console.error('Временен файл във втората папка остана:', staged, e.message); }
      }
      /* Ако това е криптираното копие за деня, некриптираният му близнак във
         втората папка пада — иначе точно там (обикновено USB, който се разнася
         между дома и читалището) остава пълен регистър с ЕГН в чист текст. */
      if (dest.endsWith('.invbak')) {
        const twin = dest.slice(0, -'.invbak'.length) + '.db';
        try { if (fs.existsSync(twin)) fs.unlinkSync(twin); } catch (e) { /* остава; одитът го отбелязва долу */ }
      }
      lastSecondCopy = { ok: true, at, folder, file: dest, error: null };
      return dest;
    } catch (err) {
      lastSecondCopy = { ok: false, at, folder, file: null, error: err.message };
      try {
        logAudit('Резервно копие', 'ВНИМАНИЕ: копието НЕ можа да бъде дублирано във втората папка ('
          + folder + '): ' + err.message + '. Копието в папката до базата е налице.');
      } catch (e) { /* одитът не бива да проваля копието */ }
      notifyAutoBackup('err', 'Резервното копие не можа да бъде записано във втората папка ('
        + folder + '). Копието до базата е направено. Проверете дали дискът е включен.');
      return null;
    }
  }

  /* ЛОКАЛНО КОПИЕ НА ВСЕКИ КОМПЮТЪР ПРИ ОБЩА БАЗА (v2.4.96, т. 1).
     (а) КАКВО СТАВАШЕ ДОТУК. При обща база копията отиват в backups/ до самата
         база — тоест на СЪЩИЯ мрежов диск. Повреда на този диск (или на
         компютъра, който споделя папката) отнася базата и всичките копия заедно.
         Втора папка съществува, но само ако някой я е настроил; почти никой не я
         настройва.
     (б) ЗАЩО ТАКА. Всеки компютър, свързан с общата база, пази на СВОЯ диск
         (до локалната база по подразбиране, в „backups-obshta-baza“) копие на
         дневното копие — и когато сам го е направил, и когато друг компютър го
         е направил преди него (тогава той само го сваля). Два компютъра в
         библиотеката = три места с копие за деня.
     (в) ЗАЩО ТОЧНО ТАКА. Пази се дневното копие такова, каквото е (криптирано
         остава криптирано — некриптираният близнак се маха, както във втората
         папка), и последните LOCAL_KEEP дни. Провалът не спира нищо и не
         пречи на общото копие — казва се в картата и в дневника. */
  const LOCAL_KEEP = 14;
  let lastLocalCopy = null;
  function localBackupsDir() {
    if (typeof defaultDbDir !== 'function') return '';
    try { return path.join(defaultDbDir(), 'backups-obshta-baza'); } catch (e) { return ''; }
  }
  function sharedDb() {
    try { return typeof dbIsNetwork === 'function' && !!dbIsNetwork(); } catch (e) { return false; }
  }
  function mirrorToLocal(srcPath) {
    if (!sharedDb() || !srcPath) return null;
    const folder = localBackupsDir();
    if (!folder) return null;
    const at = new Date().toISOString();
    try {
      fs.mkdirSync(folder, { recursive: true });
      const dest = path.join(folder, path.basename(srcPath));
      const staged = stagingPath(dest);
      try {
        fs.copyFileSync(srcPath, staged);
        fs.renameSync(staged, dest);
      } finally {
        try { if (fs.existsSync(staged)) fs.unlinkSync(staged); } catch (e) { /* остава; следващият път */ }
      }
      if (dest.endsWith('.invbak')) {
        const twin = dest.slice(0, -'.invbak'.length) + '.db';
        try { if (fs.existsSync(twin)) fs.unlinkSync(twin); } catch (e) { /* остава */ }
      }
      // Пазят се последните LOCAL_KEEP дневни копия (по име — датата е в него).
      const daily = fs.readdirSync(folder).filter(f => /^auto-\d{4}-\d{2}-\d{2}\.(db|invbak)$/.test(f)).sort();
      const days = [...new Set(daily.map(f => f.slice(5, 15)))];
      const drop = new Set(days.slice(0, Math.max(0, days.length - LOCAL_KEEP)));
      for (const f of daily) if (drop.has(f.slice(5, 15))) { try { fs.unlinkSync(path.join(folder, f)); } catch (e) { /* зает */ } }
      lastLocalCopy = { ok: true, at, folder, file: dest, error: null };
      return dest;
    } catch (err) {
      lastLocalCopy = { ok: false, at, folder, file: null, error: err.message };
      try {
        logAudit('Резервно копие', 'ВНИМАНИЕ: дневното копие на общата база НЕ можа да бъде запазено и на този компютър ('
          + folder + '): ' + err.message + '. Копието в общата папка е налице.');
      } catch (e) { /* одитът не бива да проваля копието */ }
      return null;
    }
  }
  /** Днешното дневно копие на общата база е направено (от този или от друг компютър), а тук го няма — сваля се. */
  function ensureLocalCopyOfToday(plainDest, encDest) {
    if (!sharedDb()) return;
    const folder = localBackupsDir();
    if (!folder) return;
    for (const src of [encDest, plainDest]) {
      if (!fs.existsSync(src)) continue;
      if (fs.existsSync(path.join(folder, path.basename(src)))) return;
      mirrorToLocal(src);
      return;
    }
  }

  /* Кои пътища изобщо може да бъдат инсталирани като активна база. Досега
     backup:restoreFromList/restoreBrowse приемаха ПРОИЗВОЛЕН низ от renderer-а и
     го слагаха на мястото на базата. Сега:
       • от „списъка с резервни копия“ — само файл, който наистина е в папката с
         резервните копия (нормализиран път, сравнение на самата папка, така че
         „…/backups/../…“ не минава);
       • от „избери файл“ — само път, който САМИЯТ main процес е получил от
         системния диалог в тази сесия (нужно е, защото при криптиран файл
         интерфейсът пита за парола и вика handler-а втори път със същия път). */
  const normPath = (p) => {
    const r = path.resolve(String(p || ''));
    return process.platform === 'win32' ? r.toLowerCase() : r;
  };
  const dialogApprovedPaths = new Set();
  function isInBackupsDir(p) {
    if (!p) return false;
    return normPath(path.dirname(String(p))) === normPath(backupsDir());
  }
  function isApprovedSource(p) {
    return isInBackupsDir(p) || dialogApprovedPaths.has(normPath(p));
  }

  function decryptBackupToTemp(srcPath, password) {
    const dec = decryptBackupBuffer(srcPath, password); // хвърля с потребителско съобщение при грешна парола/повреда
    const tmp = path.join(app.getPath('temp'), 'inventar-restore-' + Date.now() + '.db');
    fs.writeFileSync(tmp, dec);
    return tmp;
  }

  /* Одит #19: доскоро тук се четеше директно ЖИВИЯТ файл на базата
     (fs.copyFileSync за некриптирано копие; encryptBackupFile(resolveDbPath(),
     ...) четеше същия файл със суров fs.readFileSync за криптирано) — байт по
     байт, покрай better-sqlite3, без никаква координация с текущо изпълняваща
     се транзакция. wal_checkpoint(TRUNCATE) по-долу смалява прозореца на
     практика, но не го затваря теоретично — правилният инструмент е истинско
     SQLite API за снимка на базата, а не копиране на суровите байтове на
     диска.

     db.serialize() (better-sqlite3, обвивка около sqlite3_serialize) взема
     консистентна снимка ПРЕЗ отворената връзка, вместо да чете файла отстрани
     — точно каквото иска одитът. НЕ е използвано db.backup() (другата
     „истинска" SQLite backup функция, която одитът предлага изрично): тя на
     better-sqlite3 връща Promise и пише файла НА ЧАСТИ през setImmediate —
     проверено директно, веднага след извикването ѝ файлът на диска дори още
     не съществува. autoBackupIfNeeded() по-долу обаче се вика fire-and-forget
     при стартиране (main.js, без await) и множество тестове (handlers-
     backup.test.js, fixes-backup-v23.test.js — извън обхвата на тази
     поправка) проверяват диска веднага СЛЕД синхронно извикване, без await.
     db.serialize() дава същата защита (истинско SQLite API вместо суров прочит
     на живия файл), но остава напълно синхронна операция, затова не се налага
     целият верижен извикващ код да стане асинхронен. */
  /* Здрав ли е даден файл с база данни. Одитът установи НУЛА попадения на
     integrity_check/quick_check в целия код: програмата записваше копие и
     обявяваше успех, без изобщо да е поглеждала какво е записала. Повреда по
     мрежов дял или прекъснат запис дава файл с правилен размер и правилно име,
     който се чупи чак в деня, в който потрябва — обикновено точно когато
     базата вече е загубена. Затова: заглавие „SQLite format 3“, пробно отваряне
     САМО за четене и PRAGMA integrity_check. Връща null при здрав файл или
     изречение на български, което може да се покаже на човек.
     opts.quick → PRAGMA quick_check вместо integrity_check. Ползва се САМО за
     прясно записано копие, чийто източник току-що е проверен (verifyFreshBackup
     — там е и цялото обяснение защо). Файл, дошъл отвън и предложен за
     ВЪЗСТАНОВЯВАНЕ, минава през дълбоката проверка по подразбиране. */
  function sqliteHeaderOk(filePath) {
    let fd = null;
    try {
      fd = fs.openSync(filePath, 'r');
      const head = Buffer.alloc(16);
      fs.readSync(fd, head, 0, 16, 0);
      return head.subarray(0, 15).toString('utf8') === 'SQLite format 3';
    } catch (e) {
      return false;
    } finally {
      if (fd !== null) { try { fs.closeSync(fd); } catch (e) { /* дръжката и без това си отива */ } }
    }
  }
  /* ПОВРЕДЕНА СТРАНИЦА — НА БЪЛГАРСКИ (v2.4.65, кръг 42, находка В10).
     (а) Дотук `sqliteProblem()` превеждаше само двете СЪОБЩЕНИЯ ЗА ГРЕШКА на
     SQLite („database disk image is malformed“, „file is not a database“), но
     когато файлът се ОТВАРЯ и се проваля самата проверка, изходът на
     `integrity_check` се вграждаше дословно в българското изречение:
         „Избраният файл не може да бъде възстановен: проверката на базата
          съобщава: *** in database main *** Tree 3 page 151 cell 12: Rowid 65
          out of order … Fragmentation of 395 bytes reported as 0 on page 151.
          Базата данни на библиотеката НЕ е променяна.“
     (б) ЗАЩО Е ГРЕШНО. Това е екранът, на който библиотекарката стои, защото
     базата ѝ вече е повредена — най-лошият възможен момент да получи шест реда
     английски термини за B-дървета. От текста не личи нито какво да направи,
     нито че има още копия в списъка; а той е и дълъг колкото цял абзац.
     (в) ЗАЩО ТОЧНО ТАКА. Казва се това, което решава въпроса — файлът е
     повреден и НЕ става за възстановяване, опитайте с по-старо копие — и чак
     след това, в скоби и с етикет, суровият изход остава за човека, който
     евентуално ще помага по телефона. Изходът се свива до първия му ред: той
     назовава повредата, а следващите са същото за съседните клетки. */
  function describeIntegrityFailure(res) {
    const raw = String(res == null ? '' : res).trim();
    const first = raw.split('\n').map(x => x.trim()).filter(x => x && !/^\*\*\*/.test(x))[0] || raw;
    return 'файлът е повреден — проверката на базата намери повредена страница вътре в него. '
      + 'Такова копие не става за възстановяване: изберете по-старо копие от списъка '
      + '(техническа подробност за поддръжката: „' + first + '“)';
  }
  function sqliteProblem(filePath, opts) {
    const deep = !(opts && opts.quick);
    if (!fs.existsSync(filePath)) return 'файлът не съществува';
    if (!sqliteHeaderOk(filePath)) {
      return 'файлът не е база данни на SQLite (липсва заглавието „SQLite format 3“) — '
        + 'най-често това е криптирано копие, архив или съвсем друг файл';
    }
    let ro = null;
    /* С16: -wal/-shm, които САМАТА проверка създава до проверявания файл (копие
       в режим WAL, донесено отвън или направено от по-стара версия), се махат
       след нея. Пипат се само онези, които ги НЯМАШЕ преди отварянето. */
    const hadSidecar = {};
    for (const s of ['-wal', '-shm']) { try { hadSidecar[s] = fs.existsSync(filePath + s); } catch (e) { hadSidecar[s] = true; } }
    try {
      ro = new Database(filePath, { readonly: true, fileMustExist: true });
      const res = ro.pragma(deep ? 'integrity_check' : 'quick_check', { simple: true });
      if (String(res).toLowerCase() !== 'ok') return describeIntegrityFailure(res);
      return null;
    } catch (err) {
      /* Суровите английски съобщения на SQLite („database disk image is
         malformed“) не казват нищо на библиотекаря — превеждат се тук. */
      const m = String(err.message || '');
      if (/not a database|file is encrypted/i.test(m)) return 'файлът не е разпознат като база данни';
      if (/malformed|corrupt/i.test(m)) return 'файлът е повреден (непълен или презаписан)';
      return 'файлът не можа да бъде отворен за проверка: ' + m;
    } finally {
      if (ro) { try { ro.close(); } catch (e) { console.error('Проверката на копието не затвори файла:', e.message); } }
      for (const s of ['-wal', '-shm']) {
        if (hadSidecar[s]) continue;
        try { if (fs.existsSync(filePath + s)) fs.unlinkSync(filePath + s); }
        catch (e) { console.error('Остатък от проверката не можа да бъде изтрит:', filePath + s, e.message); }
      }
    }
  }
  /* Проверка на ПРЯСНО ЗАПИСАНО копие — включително криптирано. Криптираният
     файл се разшифрова в ЛОКАЛНАТА временна папка (не до копието: папката с
     копията по документиран сценарий е споделена в мрежата, а разшифрованият
     файл е пълен регистър с ЕГН) и се проверява като обикновена база. */
  /* ЗАЩО quick_check, А НЕ integrity_check (v2.4.64, измерване на стартирането).
     ===========================================================================
     ИЗМЕРЕНОТО. При базата от измерването (19,47 МБ — 15 000 документа, 3 000
     читатели, 12 000 заемания) автоматичното копие при стартиране струваше
     140 ms, разбити така (node /tmp/r41/backup-split.js, медиана от 5 повторения):
       wal_checkpoint(TRUNCATE)                 0 ms
       db.serialize() → буфер 19,5 МБ          17 ms
       fs.writeFileSync на .tmp                 5 ms
       проверка на заглавието „SQLite format 3“ 1 ms
       отваряне на копието само за четене       0 ms
       PRAGMA integrity_check ВЪРХУ КОПИЕТО   117 ms   ← ТУК
       rename .tmp → auto-ГГГГ-ММ-ДД.db         0 ms
     Тоест 117 от 140 ms — над осем десети от цялото копие — отиваха в ПОВТОРНА
     дълбока проверка. PRAGMA quick_check върху същия файл е 41 ms.

     КАКВО ХВАЩА quick_check: целия обход на страниците на базата — отрязан или
     непълен файл, нечетима страница, разпаднато B-дърво, редове, които не
     отговарят на схемата си, счупени страници с презаписан или липсващ край.
     Точно това, срещу което тази проверка съществува: ПРЕКЪСНАТ ИЛИ НЕПЪЛЕН
     ЗАПИС — спиране на тока, изваден USB насред копирането, прекъснат мрежов
     дял, антивирусна, захапала файла по средата. Копие с такава повреда не
     минава quick_check и doBackupTo() го отказва, изтрива .tmp-а и оставя
     предишното копие непокътнато — точно както досега.

     КАКВО НЕ ХВАЩА: quick_check пропуска САМО сверяването на индексите срещу
     таблиците (ред в индекс без ред в таблицата, разместена подредба, дублирана
     стойност в UNIQUE индекс) — тя е скъпата част на integrity_check. Такова
     разминаване обаче НЕ се ражда от записа на копието: db.serialize() изнася
     страниците на вече отворената база такива, каквито са. Разминат индекс в
     копието значи разминат индекс в ЖИВАТА база отпреди копирането — това е
     предварителна повреда на източника, не провал на записа.

     ЗАЩО ТОВА Е ПРАВИЛНАТА РАЗМЯНА ТОЧНО ТУК. Източникът на това копие не е
     непознат файл, а базата, която същата програма е проверила преди по-малко от
     секунда: checkDbIntegrityAtStartup() в main.js прави PRAGMA quick_check върху
     ЖИВАТА база ~200 ms преди авто-копието и при повреда изобщо не пуска
     програмата напред. Дълбоката проверка тук питаше втори път за здравето на
     току-що проверена база и плащаше 117 ms при всяко пускане. Въпросът, на който
     тази проверка ТРЯБВА да отговори, е друг — „стигна ли всичко до диска“ — и на
     него quick_check отговаря изцяло.

     КЪДЕ ДЪЛБОКАТА ПРОВЕРКА ОСТАВА: при ВЪЗСТАНОВЯВАНЕ (sqliteProblem() без opts
     — виж backup:restoreFromList/restoreBrowse по-долу). Там файлът идва отвън:
     от чужд компютър, от USB, отпреди месеци, никой не го е проверявал, и той
     предстои да ЗАМЕНИ живата база. Там 117 ms не значат нищо срещу цената на
     възстановена повредена база, затова deep остава по подразбиране. */
  function verifyFreshBackup(filePath, password) {
    if (!password) return sqliteProblem(filePath, { quick: true });
    let buf;
    try {
      buf = decryptBackupBuffer(filePath, password);
    } catch (err) {
      return 'копието не се отваря с паролата за защита на личните данни (' + err.message + ')';
    }
    if (buf.subarray(0, 15).toString('utf8') !== 'SQLite format 3') {
      return 'разшифрованото копие не е база данни на SQLite';
    }
    const tmp = path.join(app.getPath('temp'), 'inventar-verify-' + Date.now() + '-' + process.pid + '.db');
    try {
      fs.writeFileSync(tmp, buf);
      /* Същата размяна като при некриптираното копие по-горе, и с още едно
         основание: целостта на САМИЯ .invbak вече е доказана — decryptBackupBuffer
         проверява етикета на AES-GCM, който не минава при нито един отрязан или
         променен байт. Тук остава да се потвърди, че разшифрованото е здрава база,
         и за това quick_check стига. */
      return sqliteProblem(tmp, { quick: true });
    } catch (err) {
      return 'копието не можа да бъде проверено: ' + err.message;
    } finally {
      try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch (e) { /* временен файл */ }
    }
  }

  /* Самият запис (без стажиране и проверка) — виж doBackupTo по-долу, което е
     единственият вход към него. */
  function writeRawBackupTo(destPath, password) {
    const db = getDb();
    if (db) db.pragma('wal_checkpoint(TRUNCATE)');
    if (!db) {
      // Няма отворена връзка към базата (напр. извикано точно около
      // presetDb(null) при възстановяване) — просто копирай файла, както
      // досега; db.serialize() няма върху какво да работи.
      if (password) encryptBackupFile(resolveDbPath(), destPath, password);
      else fs.copyFileSync(resolveDbPath(), destPath);
      return;
    }
    const snapshot = db.serialize();
    /* КОПИЕТО Е В РЕЖИМ БЕЗ -wal/-shm (v2.4.71, кръг 45, находка С16).
       (а) Снимката на локалната база носи в заглавието си „режим WAL“ (байтове
       18 и 19 = 2). Проверката на прясното копие го отваря само за четене и SQLite
       създава до него `*.tmp-shm` и `*.tmp-wal`, които след преименуването
       остават сирачета до всяко копие — тестерът намери по два такива файла до
       всяко копие; при копие на 3 часа и две години пазене това са около 117 МБ
       боклук в мрежовата папка.
       (б) Файлове, които никой не чете, в папка, която по документиран сценарий
       е обща и често е на малък дял.
       (в) Байтове 18–19 = 1 е обикновеният режим с журнал — копието е същата
       база, само без изискването за -wal/-shm при отваряне. Живата база не се
       пипа (това е буфер в паметта), а при възстановяване main.js сам слага WAL
       отново (initDb). */
    if (snapshot.length > 19 && snapshot[18] === 2 && snapshot[19] === 2) { snapshot[18] = 1; snapshot[19] = 1; }
    if (!password) {
      fs.writeFileSync(destPath, snapshot);
      return;
    }
    /* encryptBackupFile() чете от ПЪТ, не от Buffer — затова снимката първо
       каца в некриптиран временен файл до крайната цел, а криптирането се
       прилага върху НЕГО. Редът е същият, какъвто беше и преди тази
       поправка (резервно копие на некриптирания файл, после криптиране върху
       копието) — само източникът на некриптираната снимка вече е
       db.serialize(), не суров прочит на живия .db. */
    /* Временният файл отива в ЛОКАЛНАТА временна папка, НЕ до крайната цел.
       Одит v2.4.14: папката с копията по документиран сценарий е споделена в
       мрежата, а този файл е пълна база в чист текст — ЕГН и № на лична карта
       на всички читатели. Изтриваше се в `finally`, тоест при нормален ход
       живееше секунди; при спиране на тока, убит процес или файл, заключен от
       антивирусна, оставаше на дяла завинаги. Прекриптирането на историческите
       копия по-долу вече пишеше на правилното място — горещият път, който се
       изпълнява при ВСЯКО криптирано копие, беше пропуснат. */
    const plainTmp = path.join(app.getPath('temp'), 'inventar-bak-' + Date.now() + '-' + process.pid + '.db');
    try {
      fs.writeFileSync(plainTmp, snapshot);
      encryptBackupFile(plainTmp, destPath, password);
    } finally {
      try { fs.unlinkSync(plainTmp); } catch (e) { /* временен файл — не е фатално, ако остане */ }
    }
  }

  /* ЕДИНСТВЕНИЯТ вход към записа на копие. Дотук НЕкриптираното копие се
     пишеше направо върху крайното име (fs.writeFileSync(destPath, snapshot)),
     докато криптираното минаваше през .tmp → проверка → преименуване. Разликата
     е важна за библиотекаря: спиране на тока, изваден USB или прекъснат мрежов
     дял насред записа оставяха отрязан .db файл с правилното име и правдоподобен
     размер — в списъка „Резервни копия“ той изглежда напълно нормален и си личи
     чак в деня, в който се възстановява. Сега и двата вида минават по един и същ
     път: пиши настрани → провери, че наистина е база и че проверката на базата
     казва „ok“ (verifyFreshBackup → quick_check, виж обяснението при нея) → чак
     тогава преименувай (атомарно, в същата папка). Провал на който и да е етап
     оставя предишното копие непокътнато. */
  /* УНИКАЛНО ИМЕ НА ВРЕМЕННИЯ ФАЙЛ (v2.4.71, кръг 45, находка С5).
     (а) КАКВО СТАВАШЕ ДОТУК. Временният файл беше винаги `<крайно име>.tmp`, а
     doBackupTo() започваше с „ако такъв файл има — изтрий го“. Две работни места
     върху една база в обща мрежова папка стигат до ЕДНО И СЪЩО крайно име
     (дневното `auto-ГГГГ-ММ-ДД.db` при сутрешното пускане, междинното
     `auto-ГГГГ-ММ-ДД-ЧЧММ.db` при затваряне в една и съща минута). Тогава всяко
     от тях триеше и презаписваше полузаписания файл на другото, проверката
     четеше смесица от двата записа и се проваляше. Измерено от тестера
     (s5b-trka.js, два процеса): 50 от 50 опита пропадат с „липсва заглавието“,
     „повредена страница“, „файлът не съществува“ — и в папката не остава НИТО
     ЕДНО копие от никого.
     (б) ЗАЩО Е ГРЕШНО. Точно в сценария „две места в обща папка“ (документиран в
     „Работа в мрежа“) библиотеката остава без копие за деня, а следата пише
     „ВНИМАНИЕ: копието не беше направено“ на двете места.
     (в) ЗАЩО ТОЧНО ТАКА. Всеки запис пише в СВОЙ временен файл — pid на процеса
     плюс случаен суфикс, — затова никой не пипа чужд полузаписан файл.
     Окончателното име се появява с преименуване (атомарно в същата папка);
     ако двама преименуват едновременно, остава по-късната снимка на ОБЩАТА база,
     която съдържа всичко от по-ранната. Разширението остава `.tmp`, за да
     разпознава всичко останало (почистването по-долу, тестовете) временния файл
     по същия признак. */
  function stagingPath(destPath) {
    return destPath + '.' + process.pid + '-' + crypto.randomBytes(4).toString('hex') + '.tmp';
  }
  /* Съпътстващите файлове на SQLite до временния файл (С16) — виж бележката при
     writeRawBackupTo. Премахват се само ако са на НАШИЯ временен файл (името му е
     уникално, тоест чужди не може да бъдат). */
  function removeSidecars(filePath) {
    for (const s of ['-wal', '-shm', '-journal']) {
      const f = filePath + s;
      try { if (fs.existsSync(f)) fs.unlinkSync(f); }
      catch (e) { console.error('Остатък от проверката на копието не можа да бъде изтрит:', f, e.message); }
    }
  }
  function doBackupTo(destPath, password, opts) {
    const staged = stagingPath(destPath);
    try {
      writeRawBackupTo(staged, password);
      const problem = verifyFreshBackup(staged, password);
      if (problem) throw new Error('новото копие не мина проверката — ' + problem);
      try {
        fs.renameSync(staged, destPath);
      } catch (renameErr) {
        /* ЗДРАВ КРАЕН ФАЙЛ = УСПЕХ (С5). Под Windows преименуване върху файл,
           който другото работно място държи отворен (току-що го е записало и го
           проверява), дава EPERM/EBUSY. Ако под крайното име вече стои копие,
           което минава същата проверка, денят ИМА здраво копие на общата база —
           това е успех, а не „копието НЕ беше направено“. Нашият временен файл
           тогава е излишен и се чисти по-долу. */
        /* САМО ЗА АВТОМАТИЧНИТЕ копия (opts.acceptExisting, v2.4.71 — преглед на
           кръга): там другото работно място пише СЪЩОТО копие на СЪЩАТА обща база.
           Ръчното копие е във файл по избор на човека — стар здрав файл там не е
           „денят има копие“, а е точно онова, което той иска да замени; тогава
           провалът се казва, а не се отчита успех с данни отпреди седмица. */
        if (opts && opts.acceptExisting && fs.existsSync(destPath) && !verifyFreshBackup(destPath, password)) {
          try { if (fs.existsSync(staged)) fs.unlinkSync(staged); }
          catch (e) { console.error('Излишен временен файл на копието остана:', staged, e.message); }
          return;
        }
        throw renameErr;
      }
    } catch (err) {
      try { if (fs.existsSync(staged)) fs.unlinkSync(staged); } catch (e) { console.error('Временен файл на копието остана:', staged, e.message); }
      throw err;
    } finally {
      removeSidecars(staged);
    }
  }

  /* Разчита име от вида auto-ГГГГ-ММ-ДД[-ЧЧММ].db|invbak. Междинните копия
     (с час) се различават от дневното, защото се пазят по друго правило. */
  function parseAutoName(name) {
    const m = /^auto-(\d{4}-\d{2}-\d{2})(?:-(\d{2})(\d{2}))?\.(db|invbak)$/.exec(name);
    if (!m) return null;
    return { date: m[1], intraday: !!m[2] };
  }
  /* Ключ на календарната седмица (четвъртъкът ѝ) — за да се пази ЕДНО копие на
     седмица, без да се разчита на подредбата на файловете. */
  function isoWeekKey(dateStr) {
    const d = new Date(dateStr + 'T00:00:00Z');
    const dow = (d.getUTCDay() + 6) % 7;        // понеделник = 0
    d.setUTCDate(d.getUTCDate() - dow + 3);     // четвъртъкът на същата седмица
    return d.toISOString().slice(0, 10);
  }
  /* Степенувано изтриване (виж константите най-горе). Възрастта на файла се
     смята по ПО-МЛАДОТО от двете доказателства — датата в името и mtime. Така
     папка, донесена от друг компютър или разархивирана (при което всички mtime
     стават „сега“), не се изчиства още при първото стартиране; правилото винаги
     клони към ПАЗЕНЕ, защото сгрешено изтриване на копие е необратимо, а едно
     излишно копие не вреди на никого. */
  function pruneOldAutoBackups() {
    const dir = backupsDir();
    let names = [];
    try { names = fs.readdirSync(dir); } catch (e) { return; }
    const now = Date.now();
    const items = [];
    const doomed = new Set();
    /* ОСТАТЪЦИТЕ ОТ ПО-СТАРИТЕ ВЕРСИИ (v2.4.71, кръг 45, С16). До v2.4.70 до всяко
       копие оставаха `*.tmp-shm`/`*.tmp-wal` от проверката (виж writeRawBackupTo).
       Те не са копия и никой не ги чете — махат се. Изоставен временен файл
       (`*.tmp` — спрян ток насред запис) се маха само ако е по-стар от ден: по-млад
       може да е чужд запис В МОМЕНТА (две работни места в обща папка, С5). */
    for (const f of names) {
      const full = path.join(dir, f);
      let stale = false;
      if (/\.tmp-(shm|wal)$/.test(f)) stale = true;
      else if (/\.tmp$/.test(f)) {
        try { stale = now - fs.statSync(full).mtimeMs > 86400000; } catch (e) { stale = false; }
      }
      if (!stale) continue;
      try { fs.unlinkSync(full); } catch (e) { console.error('Остатък в папката с копията не можа да бъде изтрит:', full, e.message); }
    }
    for (const f of names) {
      if (!f.startsWith('auto-')) continue;
      /* С2: копията отпреди „започни с празна база“ не се трият в същата сесия. */
      if (protectedFromPrune.has(f)) continue;
      const full = path.join(dir, f);
      let st;
      try { st = fs.statSync(full); } catch (e) { continue; }
      const meta = parseAutoName(f);
      if (!meta) {
        /* Непознато име auto-… (не е писано от тази програма). Не се пипа,
           докато не стане по-старо от целия прозорец на пазене — иначе
           степенуваното правило би изтрило чужд файл по чужда логика. */
        if (now - st.mtimeMs > AUTO_BACKUP_MONTHLY_DAYS * 86400000) doomed.add(full);
        continue;
      }
      const byName = Date.parse(meta.date + 'T23:59:59Z');
      const stamp = Math.max(Number.isFinite(byName) ? byName : 0, st.mtimeMs);
      items.push({ full, date: meta.date, intraday: meta.intraday, mtime: st.mtimeMs, ageDays: (now - stamp) / 86400000 });
    }
    // 1) В рамките на един ден: дневното копие остава, от междинните — последните няколко.
    const byDate = new Map();
    for (const it of items) {
      if (!byDate.has(it.date)) byDate.set(it.date, []);
      byDate.get(it.date).push(it);
    }
    for (const list of byDate.values()) {
      /* Подрежда се по mtime, а при равни времена — по ИМЕ (в него е часът).
         Файлове с еднакъв mtime (донесена/разархивирана папка) иначе се
         подреждат по реда на четене на папката, тоест кое копие оцелява би
         зависело от случайността. */
      const intras = list.filter(x => x.intraday)
        .sort((a, b) => (b.mtime - a.mtime) || (a.full < b.full ? 1 : a.full > b.full ? -1 : 0));
      intras.slice(AUTO_BACKUP_INTRADAY_KEEP).forEach(x => doomed.add(x.full));
    }
    // 2) Между дните: всекидневни → седмични → месечни.
    const dateAge = new Map();
    for (const it of items) {
      const cur = dateAge.get(it.date);
      if (cur === undefined || it.ageDays < cur) dateAge.set(it.date, it.ageDays);
    }
    const newestOfWeek = new Map(), newestOfMonth = new Map();
    for (const date of dateAge.keys()) {
      const wk = isoWeekKey(date), mo = date.slice(0, 7);
      if (!newestOfWeek.has(wk) || newestOfWeek.get(wk) < date) newestOfWeek.set(wk, date);
      if (!newestOfMonth.has(mo) || newestOfMonth.get(mo) < date) newestOfMonth.set(mo, date);
    }
    for (const [date, age] of dateAge) {
      let keep;
      if (age <= AUTO_BACKUP_KEEP_DAYS) keep = true;
      else if (age <= AUTO_BACKUP_WEEKLY_DAYS) keep = newestOfWeek.get(isoWeekKey(date)) === date;
      else if (age <= AUTO_BACKUP_MONTHLY_DAYS) keep = newestOfMonth.get(date.slice(0, 7)) === date;
      else keep = false;
      if (!keep) (byDate.get(date) || []).forEach(x => doomed.add(x.full));
    }
    for (const full of doomed) {
      try { fs.unlinkSync(full); } catch (e) { /* заключен от антивирусна — ще си иде следващия път */ }
    }
  }

  /* Паролата, с която да се криптира автоматичното копие — паролата на защитата
     на личните данни (pdp), АКО тя е зададена в тази база и отключена в текущата
     сесия. Програмата не може да измисли своя парола: копие, чиято парола никой
     не знае, е загубено копие. Затова:
       • зададена и отключена защита → същата парола криптира и авто-копието
         (библиотекарят вече я знае и ще може да възстанови копието);
       • иначе → копието остава НЕкриптирано, но това се вписва в одитната следа
         и се съобщава на интерфейса (backup:autoStatus).
     Умишлено НЕ се изисква парола за авто-копието: библиотека без включена защита
     трябва да продължи да има ежедневни резервни копия — липсата им е по-тежък
     риск от некриптираното копие. */
  function autoBackupPassword() {
    try {
      const db = getDb();
      if (!db) return '';
      const s = db.prepare('SELECT pdp_salt, pdp_verifier FROM settings WHERE id = 1').get() || {};
      if (!s.pdp_salt || !s.pdp_verifier) return ''; // защитата не е конфигурирана
      return pii.getSessionPassword() || '';         // конфигурирана, но заключена → празно
    } catch (e) {
      return ''; // стара база без колоните pdp_* — авто-копието пак трябва да стане
    }
  }
  // Последно състояние на автоматичното копие — интерфейсът го чете с
  // backup:autoStatus, за да покаже предупреждението (виж по-долу).
  let lastAutoBackup = null;
  /* Провален ОПИТ за криптиране на днешното копие. Дотук такъв провал отиваше
     само в console.error — тоест никъде: библиотекарят виждаше „🔒 копията се
     криптират“, докато на диска стои копие в чист текст. Пази се и денят, за да
     не се влачи вчерашният провал в днешното състояние. */
  let lastAutoBackupError = null;
  /* Отпечатък на паролата, с която ТОЗИ процес е записал днешното криптирано
     копие. Служи само за бърза пътека: съвпада ли — файлът със сигурност се
     отваря с текущата парола и няма нужда от проверка. Пази се отпечатък, а не
     самата парола, за да няма второ копие на паролата в паметта. */
  let todayEncryptedWith = null;
  const fingerprint = (password) => crypto.createHash('sha256').update(String(password)).digest('hex');

  // Местната дата (v2.4.67): копието след полунощ е на НОВИЯ ден, не на вчерашния.
  function todayStr() { return localDate(); }
  function todayPaths() {
    const today = todayStr();
    const dir = backupsDir();
    return {
      date: today,
      plainDest: path.join(dir, `auto-${today}.db`),
      encDest: path.join(dir, `auto-${today}.invbak`)
    };
  }
  /* ДНЕШНИТЕ МЕЖДИННИ КОПИЯ (v2.4.65, кръг 42, находка А10).
     `todayPaths()` знаеше само за ЕДИН файл на ден — `auto-ГГГГ-ММ-ДД`. Но
     програмата прави и междинни копия: таймерът на 3 часа и `backupBeforeQuit()`
     при всяко затваряне (виж intradayPath()). Точно те са най-новите файлове в
     папката — копието при затваряне носи целия последен работен ден. Щом
     „днешното копие“ означава само дневния файл, всяко правило, което се
     прилага „за днес“ (криптиране след отключване, прекриптиране след смяна на
     паролата), подминава именно най-прясното. Затова тук — вторият списък. */
  function todayIntradayBackups() {
    const today = todayStr();
    const re = new RegExp('^auto-' + today + '-\\d{4}\\.(db|invbak)$');
    try {
      return fs.readdirSync(backupsDir()).filter(f => re.test(f)).sort();
    } catch (e) {
      return []; // няма папка — няма и копия; същият избор като в newestAutoBackupAt()
    }
  }

  /* Отваря ли се даден .invbak с ТАЗИ парола. Форматът нарочно не носи нищо, по
     което паролата да се познае отвън, затова единствената честна проверка е
     опит за разкриптиране — прави се най-много веднъж на сесия (после отговорът
     се помни по отпечатъка по-горе). Пълното разкриптиране проверява и
     целостта (GCM етикета), тоест хваща и повредено копие, не само чужда
     парола. */
  function opensWith(filePath, password) {
    try {
      return decryptBackupBuffer(filePath, password).subarray(0, 15).toString('utf8') === 'SQLite format 3';
    } catch (e) {
      return false;
    }
  }

  /* Записва криптирано копие на мястото на encDest ПО БЕЗОПАСЕН НАЧИН — тук се
     пипат файлове с данни, затова редът е: пиши настрани → провери, че новият
     файл наистина се отваря с паролата → чак тогава преименувай (атомарно, в
     същата папка) → и чак накрая махни некриптирания близнак. При провал на
     който и да е етап старото копие си остава непокътнато: по-добре копие със
     стара парола (или в чист текст), отколкото никакво копие за деня. */
  function writeEncryptedDaily(encDest, plainDest, password) {
    /* Самото стажиране (encDest + '.tmp' → проверка → преименуване) вече живее в
       doBackupTo, защото ОТ ТАЗИ ВЕРСИЯ НАТАТЪК по същия път минава и
       некриптираното копие. Тук остава само това, което е специфично за
       дневното копие: некриптираният близнак пада чак след като криптираният е
       на място и е проверен. */
    doBackupTo(encDest, password, { acceptExisting: true }); // от живата база — тя е поне толкова нова
    // Некриптираният близнак пада чак сега — той съдържа личните данни на всички
    // читатели, но докато криптираният не е налице и проверен, е единственото копие.
    if (plainDest && fs.existsSync(plainDest)) {
      try { fs.unlinkSync(plainDest); } catch (e) { /* остава; одитът казва какво е станало */ }
    }
  }

  /* Известие към интерфейса, че състоянието на дневното копие се е променило —
     прекриптирано е (смяна на паролата) или опитът се е провалил. Без това
     провалът стигаше само до console.error. Прозорецът може още да не
     съществува (напр. копие, поискано от друг път преди старта на интерфейса) —
     тогава просто няма кого да известим, картата в „Настройки“ ще прочете
     състоянието при отваряне. От v2.4.64 дневното копие при стартиране тръгва
     СЛЕД като прозорецът е зареден (виж main.js), тоест известието обикновено
     стига дотам. */
  function notifyAutoBackup(level, message) {
    try {
      const win = getMainWindow();
      if (!win || !win.webContents || (win.isDestroyed && win.isDestroyed())) return;
      win.webContents.send('backup:autoStatusChanged', { level, message });
    } catch (e) { /* интерфейсът не е готов — не е причина да се проваля копието */ }
  }

  /* Изходът от ПОСЛЕДНИЯ опит за копие — успешен или не. Дотук в програмата се
     пазеше само провалът на КРИПТИРАНЕТО; провалът на самото писане (пълен диск,
     изключен мрежов дял, заключен от антивирусна файл) отиваше в console.error,
     тоест в нищото: библиотекарят не научаваше по никакъв път, че от вторник
     насам няма копие. Сега всеки опит се помни и се показва в „Настройки“. */
  let lastAutoAttempt = null;

  function recordAutoBackupFailure(date, message, detail, kind) {
    const at = new Date().toISOString();
    lastAutoBackupError = { date, message, at, kind: kind || 'encrypt' };
    lastAutoAttempt = { ok: false, at, date, kind: kind || 'encrypt', message };
    try { logAudit('Резервно копие', detail); } catch (e) { /* одитът не бива да проваля копието */ }
    notifyAutoBackup('err', kind === 'write'
      ? 'Резервното копие НЕ можа да бъде направено: ' + message
        + ' Вижте „Настройки“ → „Резервно копие“ — библиотеката остава без ново копие, докато това не се оправи.'
      : 'Днешното резервно копие НЕ можа да бъде криптирано: ' + message
        + ' Копието съдържа лични данни на читателите в чист текст — вижте „Настройки“ → „Резервно копие“.');
  }
  function recordAutoBackupSuccess(dest, encrypted, date) {
    lastAutoBackup = { path: dest, encrypted, date };
    lastAutoAttempt = { ok: true, at: new Date().toISOString(), date, path: dest, encrypted };
    /* markBackedUp() (С17) НЕ е тук, а в края на всеки от трите пътя (дневно,
       междинно, преправено криптирано дневно) — СЛЕД реда в одитната следа за
       самото копие. Иначе този ред (запис в базата!) се броеше за „работа след
       копието“ и всяко копие предизвикваше следващото. */
  }

  function autoBackupIfNeeded() {
    const { date: today, plainDest, encDest } = todayPaths();
    markSessionStart();
    try {
      if (fs.existsSync(plainDest) || fs.existsSync(encDest)) {
        /* Друг компютър вече е направил копието за деня — тук само се пази и локално (т. 1). */
        ensureLocalCopyOfToday(plainDest, encDest);
        return;
      }
      const password = autoBackupPassword();
      if (password) {
        /* Провалено криптиране не бива да остави деня БЕЗ копие: вписва се,
           съобщава се и се пада към некриптирано копие (по-долу). */
        try {
          writeEncryptedDaily(encDest, null, password);
          pruneOldAutoBackups();
          recordAutoBackupSuccess(encDest, true, today);
          lastAutoBackupError = null;
          todayEncryptedWith = { date: today, fp: fingerprint(password) };
          logAudit('Резервно копие', 'автоматично криптирано копие: ' + encDest
            + ' (с паролата за защита на личните данни)');
          console.log('Автоматично резервно копие:', encDest, '(криптирано)');
          mirrorToSecondFolder(encDest);
          mirrorToLocal(encDest);
          markBackedUp();
          return;
        } catch (err) {
          recordAutoBackupFailure(today, err.message,
            'ВНИМАНИЕ: криптирането на автоматичното копие за деня се провали (' + err.message
            + '). Прави се НЕкриптирано копие, за да не остане денят без резервно копие — то съдържа '
            + 'лични данни на читателите в чист текст.');
        }
      }
      doBackupTo(plainDest, '', { acceptExisting: true });
      pruneOldAutoBackups();
      recordAutoBackupSuccess(plainDest, false, today);
      /* Авто-копието съдържа ЦЕЛИЯ фонд от лични данни на читателите — адреси и
         телефони винаги в чист текст, ЕГН в чист текст, ако защитата не е
         включена — и стои 30 дни в папката на базата, която по документиран
         сценарий е споделен мрежов дял. Затова провалът да се криптира не минава
         тихо: вписва се в одитната следа и се показва в интерфейса. */
      logAudit('Резервно копие', 'ВНИМАНИЕ: автоматичното копие ' + plainDest
        + ' НЕ е криптирано и съдържа лични данни на читателите. Включете „Защита на лични данни“ '
        + 'в „Настройки“ и я дръжте отключена, за да се криптират и дневните копия.');
      console.log('Автоматично резервно копие:', plainDest, '(некриптирано)');
      mirrorToSecondFolder(plainDest);
      mirrorToLocal(plainDest);
      markBackedUp();
    } catch (err) {
      /* ДОТУК ТОЗИ КЛОН БЕШЕ САМО console.error — а през него минава провалът на
         САМОТО ПИСАНЕ на копието (пълен диск, изваден мрежов диск, файл, заключен
         от антивирусна). Тоест: най-тежкият случай — библиотеката изобщо остава
         без резервно копие — беше единственият, за който никой не научаваше.
         Картата в „Настройки“ говореше само за криптиране, а тя показваше
         спокойно „🔒“, докато нов файл не се е появявал с дни. */
      console.error('Автоматично резервно копие — грешка:', err.message);
      recordAutoBackupFailure(today, err.message,
        'ВНИМАНИЕ: автоматичното резервно копие за деня НЕ беше направено (' + err.message
        + '). Библиотеката остава без ново копие, докато причината не бъде отстранена — '
        + 'проверете свободното място на диска и дали мрежовата папка е достъпна.', 'write');
    }
  }

  /* Променяна ли е базата след последното копие. Сравнява се mtime, но НЕ само
     на library.db: при journal_mode = WAL (локална база) записите дълго стоят в
     library.db-wal и самият .db файл не се пипа с часове — по него програмата би
     решила „няма промяна“ точно в деня с най-много работа. Затова се взима
     по-късното от двете времена. */
  function dbTouchedAt() {
    const p = resolveDbPath();
    let best = 0;
    for (const f of [p, p + '-wal']) {
      try { best = Math.max(best, fs.statSync(f).mtimeMs); } catch (e) { /* -wal може и да няма */ }
    }
    return best;
  }
  function newestAutoBackupAt() {
    let best = 0;
    try {
      const dir = backupsDir();
      for (const f of fs.readdirSync(dir)) {
        if (!f.startsWith('auto-') || !/\.(db|invbak)$/.test(f)) continue;
        try { best = Math.max(best, fs.statSync(path.join(dir, f)).mtimeMs); } catch (e) { /* изтрит междувременно */ }
      }
    } catch (e) { /* няма папка — значи няма и копие */ }
    return best;
  }

  /* ПРОМЕНЯНА ЛИ Е БАЗАТА — ПО ЗАПИСИТЕ, НЕ ПО ЧАСА НА ФАЙЛА (v2.4.71, кръг 45,
     находки С17 и С9).
     (а) КАКВО СТАВАШЕ ДОТУК. Единственото мерило беше „часът на library.db или
     на -wal е по-нов от най-новото автоматично копие“. Две неща го лъжеха:
       • С17 — самото ПУСКАНЕ на програмата пише в базата (сервизната част на
         стартирането: засяването на видовете документи вдига sqlite_sequence,
         WAL създава -wal). Измерено (/tmp/r45/fix-sistema/c17.js): отваряне и
         затваряне без нито едно действие → нов -wal от 4 152 байта и ново
         междинно копие от ~20 МБ при ВСЯКО затваряне;
       • С9 — отключването на защитата ПРЕКРИПТИРА старо междинно копие и то
         получава свеж час на файла. Работата, свършена преди отключването,
         излизаше „по-стара от най-новото копие“ и при затваряне програмата
         решаваше „няма промени“ — тази работа не влизаше в НИТО ЕДНО копие.
     (б) ЗАЩО Е ГРЕШНО. С17 пълни мрежовата папка с еднакви 20-мегабайтови
     файлове и — по-лошо — изтласква по-старите междинни копия от прозореца от
     4 на ден. С9 е загуба на данни: денят изглежда покрит, а не е.
     (в) ЗАЩО ТОЧНО ТАКА. SQLite брои промените на връзката (total_changes():
     всеки INSERT/UPDATE/DELETE, който наистина е променил ред). Броячът се
     запомня в ДВА мига: след сервизната част на стартирането
     (markSessionStart — от startAutoBackupTimer() и autoBackupIfNeeded(), които
     main.js вика след initDb) и след всяко автоматично копие (markBackedUp).
     „Променена“ значи:
       1) броячът е мръднал от запомненото — работа в ТАЗИ сесия; или
       2) базата е била пипната ПРЕДИ отварянето и след последното копие
          (сесия, прекъсната от спрян ток, без копие при затваряне) — това се
          засича с часа на файла, взет от main.js ПРЕДИ отварянето на базата
          (noteDbStateBeforeOpen), тоест преди сервизните записи; или
       3) файлът е пипнат след запомнения миг от ДРУГ (второ работно място в
          обща папка, друга връзка) — пак по часа на файла, но сравнен с часа,
          запомнен след нашия последен запис, не с часа на копието.
     Без запомнен миг за текущата връзка (тестове на модула, база, отворена
     наново след неуспешно възстановяване) важи старото правило по часа. */
  let preOpenDirty = null;          // null = main.js не е казал какво е било преди отварянето
  const sessionMark = { db: null, changes: 0, touched: 0 };
  function totalChanges(db) {
    try { return Number(db.prepare('SELECT total_changes() AS n').get().n) || 0; }
    catch (e) { return null; } // затворена/повредена връзка — извикващият пада към часа на файла
  }
  function markBackedUp() {
    const db = getDb();
    sessionMark.db = db || null;
    sessionMark.changes = db ? (totalChanges(db) || 0) : 0;
    sessionMark.touched = dbTouchedAt();
    preOpenDirty = false;
  }
  function markSessionStart() {
    const db = getDb();
    if (!db || sessionMark.db === db) return;
    if (preOpenDirty === null) {
      /* main.js не е подал часа отпреди отварянето — най-близкото е старото
         правило, приложено веднъж, сега. */
      const t = dbTouchedAt();
      preOpenDirty = !!t && t > newestAutoBackupAt();
    }
    sessionMark.db = db;
    sessionMark.changes = totalChanges(db) || 0;
    sessionMark.touched = dbTouchedAt();
  }
  /* ЧИСТО ЗАТВАРЯНЕ (С17). Часът на файла сам не стига, за да се каже „базата е
     същата като при последното копие“: при затваряне SQLite прехвърля -wal в
     основния файл (нов час), а последното копие може да е отпреди часове, защото
     в сесията не е имало работа. Затова при затваряне — СЛЕД db.close() — се
     записва малко файлче до копията с отпечатъка на файла (час и размер) и дали
     всичко от сесията е влязло в копие. При следващото пускане: същият отпечатък
     и „чисто“ → нищо не е пипано отвън; различен (спрян ток, друго работно
     място) → старото правило по часа. */
  const STATE_FILE = '.invlib-backup-state.json';
  let closeClean = false;
  function dbFileStamp() {
    const p = resolveDbPath();
    const one = (f) => { try { const st = fs.statSync(f); return st.size + '@' + Math.round(st.mtimeMs); } catch (e) { return '-'; } };
    return { db: p, main: one(p), wal: one(p + '-wal') };
  }
  function noteCleanClose() {
    try {
      const stamp = dbFileStamp();
      fs.writeFileSync(path.join(backupsDir(), STATE_FILE), JSON.stringify(Object.assign(stamp, {
        clean: !!closeClean, at: new Date().toISOString()
      })));
    } catch (e) {
      console.error('Състоянието при затваряне не се записа — при следващото пускане важи часът на файла:', e.message);
    }
  }
  /* Вика се от main.js ПРЕДИ initDb(): какъв е бил файлът, преди програмата да е
     записала каквото и да е в него. */
  function noteDbStateBeforeOpen() {
    try {
      let saved = null;
      try { saved = JSON.parse(fs.readFileSync(path.join(backupsDir(), STATE_FILE), 'utf8')); }
      catch (e) { saved = null; } // първо пускане с тази версия или изтрит файл — старото правило
      const now = dbFileStamp();
      if (saved && saved.clean && saved.db === now.db && saved.main === now.main && saved.wal === now.wal) {
        preOpenDirty = false;
        return;
      }
      const t = dbTouchedAt();
      preOpenDirty = !!t && t > newestAutoBackupAt();
    } catch (e) {
      console.error('Състоянието на базата преди отварянето не се прочете — при затваряне ще се направи копие:', e.message);
      preOpenDirty = true; // в посоката „по-добре едно копие повече“
    }
  }
  function dbChangedSinceBackup() {
    const touched = dbTouchedAt();
    if (!touched) return false;
    const db = getDb();
    if (!db || sessionMark.db !== db) return touched > newestAutoBackupAt();
    if (preOpenDirty) return true;
    const n = totalChanges(db);
    if (n === null) return touched > newestAutoBackupAt();
    if (n > sessionMark.changes) return true;
    return touched > sessionMark.touched && touched > newestAutoBackupAt();
  }
  /* Име на МЕЖДИННО копие: auto-ГГГГ-ММ-ДД-ЧЧММ. Нарочно се различава от
     дневното (auto-ГГГГ-ММ-ДД), за да не се блъскат: дневното е онова, което
     autoBackupIfNeeded() търси при стартиране, и ако междинните носеха същото
     име, копието от 17:00 щеше да мине за „днешното“ и да бъде прекриптирано,
     изтрито или прескочено по чужди правила. Датата и часът са МЕСТНИТЕ (от
     v2.4.67; дотук — UTC) — точно както backupTimestamp() за ръчните копия. */
  function intradayPath(password) {
    /* Местни дата и час (v2.4.67), както todayStr(): иначе копието от 00:40
       българско време носеше вчерашната дата в Гринуич и todayIntradayBackups()
       не го намираше — оставаше некриптирано или със старата парола. */
    const d = new Date(), p = (n) => String(n).padStart(2, '0');
    const stamp = localDate(d) + '-' + p(d.getHours()) + p(d.getMinutes());
    return path.join(backupsDir(), 'auto-' + stamp + (password ? '.invbak' : '.db'));
  }

  /* Копие МЕЖДУ стартиранията — вика се от таймера (на 3 часа) и при затваряне
     на програмата. Прави се само ако базата наистина е променяна след последното
     копие: иначе компютър, оставен включен през уикенда, би трупал еднакви файлове. */
  function autoBackupTick(reason) {
    const today = todayStr();
    try {
      // Смяна на деня по време на работа — тогава дневното копие е по-важно.
      const { plainDest, encDest } = todayPaths();
      if (!fs.existsSync(plainDest) && !fs.existsSync(encDest)) { autoBackupIfNeeded(); return true; }
      // Нищо ново не е записвано (С17/С9 — виж dbChangedSinceBackup).
      if (!dbChangedSinceBackup()) return false;
      const password = autoBackupPassword();
      const dest = intradayPath(password);
      /* СЪЩАТА МИНУТА (С5). Дотук: „копие с това име вече има — излизам“. При две
         работни места в обща папка, затворени в една минута, второто излизаше и
         работата му от последните минути не влизаше в никое копие. Сега копието
         се ПРЕЗАПИСВА с по-новата снимка: базата е обща, тоест по-късната снимка
         съдържа всичко от по-ранната плюс новото; броят файлове не расте. */
      doBackupTo(dest, password, { acceptExisting: true });
      pruneOldAutoBackups();
      recordAutoBackupSuccess(dest, !!password, today);
      if (password) todayEncryptedWith = { date: today, fp: fingerprint(password) };
      logAudit('Резервно копие', 'автоматично междинно копие (' + reason + '): ' + dest
        + (password ? ' (криптирано)' : ' (НЕкриптирано — защитата на личните данни не е отключена)'));
      console.log('Автоматично междинно резервно копие:', dest, '(' + reason + ')');
      markBackedUp();
      return true;
    } catch (err) {
      recordAutoBackupFailure(today, err.message,
        'ВНИМАНИЕ: междинното автоматично копие (' + reason + ') НЕ беше направено (' + err.message
        + '). Последното налично копие остава предишното — проверете свободното място и достъпа до папката.',
        'write');
      return false;
    }
  }

  /* Таймерът се пуска от main.js след стартирането и се спира при затваряне.
     unref() е важен: така таймерът не държи процеса жив сам по себе си (и не
     задържа тестовата поредица), но работи, докато програмата работи. */
  let autoBackupTimer = null;
  function startAutoBackupTimer() {
    /* main.js вика това веднага след initDb() и проверката на целостта — тоест
       след сервизните записи на стартирането. Оттук броим „работа в сесията“ (С17). */
    markSessionStart();
    if (autoBackupTimer) return;
    autoBackupTimer = setInterval(() => {
      try { autoBackupTick('на всеки 3 часа'); }
      catch (err) { console.error('Автоматично междинно копие — грешка:', err.message); }
    }, AUTO_BACKUP_INTERVAL_MS);
    if (typeof autoBackupTimer.unref === 'function') autoBackupTimer.unref();
  }
  function stopAutoBackupTimer() {
    if (!autoBackupTimer) return;
    clearInterval(autoBackupTimer);
    autoBackupTimer = null;
  }
  /* Копие ПРИ ЗАТВАРЯНЕ: работният ден на библиотекаря приключва с натискане на
     хиксчето, а следващото копие дотук се правеше чак при следващото пускане —
     тоест ако компютърът се повреди през нощта, изгубена е цялата днешна работа.
     Вика се, докато базата още е отворена (виж реда в main.js). */
  function backupBeforeQuit() {
    closeClean = false;
    try {
      const made = autoBackupTick('при затваряне на програмата');
      /* С17: всичко от сесията е в копие (току-що направено или отпреди) —
         noteCleanClose() го записва за следващото пускане. */
      closeClean = !dbChangedSinceBackup();
      return made;
    } catch (err) { console.error('Резервно копие при затваряне — грешка:', err.message); return false; }
  }

  /* Авто-копието се прави при СТАРТИРАНЕ на програмата (main.js), а защитата на
     личните данни се отключва по-късно — с парола, въведена от библиотекаря.
     Без това дневното копие би оставало некриптирано винаги, а на следващия ден
     функцията вече го намира направено и не прави нищо. Затова, щом защитата бъде
     отключена, днешното копие се преправя криптирано и некриптираното се изтрива
     (то съдържа личните данни на всички читатели). */
  /* Второто, което тази функция трябва да улови, е СМЯНАТА на паролата: дотук
     проверката беше само „има ли вече .invbak за днес“ и при смяна функцията
     излизаше веднага. Копието от деня на смяната оставаше със СТАРАТА парола —
     тоест библиотекар, който е сменил временната парола с истинската (или е
     сменил компрометирана парола), държи копие, което не се отваря с паролата,
     която знае, но продължава да се отваря с онази, която е изоставил. Затова
     сега се проверява самият ФАЙЛ: отваря ли се с текущата парола. */
  /* ДНЕШНИТЕ МЕЖДИННИ КОПИЯ В ЧИСТ ТЕКСТ (v2.4.65, кръг 42, А10).
     Втората половина на същата находка. Докато защитата е заключена (или още не
     е отключена след стартирането), таймерът и затварянето на програмата пишат
     междинните копия НЕкриптирани — `auto-ГГГГ-ММ-ДД-ЧЧММ.db`. Дотук нищо
     никога не ги вдигаше: `upgradeTodayAutoBackup` знаеше само за дневния файл,
     а `reencryptOldBackups` гледа само вече криптирани файлове. Тоест след
     отключването екранът казваше „Днешното резервно копие вече е криптирано“, а
     до него в същата папка лежеше пълен регистър с имената, адресите и ЕГН на
     всички читатели — понякога по-нов от дневния.
     Редът е същият като навсякъде другаде в този файл: пиши настрани → провери,
     че новият файл наистина се отваря с паролата → преименувай → и чак накрая
     махни некриптирания. Провал на един файл не спира останалите. */
  function encryptTodayIntradayBackups(password) {
    const dir = backupsDir();
    let done = 0;
    const failed = [];
    for (const f of todayIntradayBackups()) {
      if (!f.endsWith('.db')) continue; // криптираните минават през reencryptOldBackups
      const full = path.join(dir, f);
      const encDest = full.slice(0, -'.db'.length) + '.invbak';
      if (fs.existsSync(encDest) && opensWith(encDest, password)) {
        // Криптираният близнак вече е налице и е четим — остава само да падне голият.
        try { fs.unlinkSync(full); done++; } catch (e) { failed.push(f); }
        continue;
      }
      const staged = stagingPath(encDest);
      try {
        /* ЧАСЪТ НА СНИМКАТА, НЕ НА ФАЙЛА (v2.4.71, кръг 45, С9). Прекриптирането
           не прави нова снимка — съдържанието е от часа на стария файл. Дотук
           новият файл получаваше СЕГАШНИЯ час, минаваше за „най-новото копие“ и
           работата отпреди отключването оставаше извън всяко копие (при
           затваряне: „няма промени“). Часът на оригинала се пренася върху
           криптирания близнак. */
        const snapTime = fs.statSync(full);
        encryptBackupFile(full, staged, password);
        const problem = verifyFreshBackup(staged, password);
        if (problem) throw new Error('новото копие не мина проверката — ' + problem);
        fs.renameSync(staged, encDest);
        try { fs.utimesSync(encDest, snapTime.atime, snapTime.mtime); }
        catch (e) { console.error('Часът на прекриптираното копие не можа да бъде пренесен:', encDest, e.message); }
        fs.unlinkSync(full); // чак сега: дотук криптираното още не беше на мястото си
        done++;
      } catch (err) {
        failed.push(f);
        try { if (fs.existsSync(staged)) fs.unlinkSync(staged); } catch (e2) { /* нищо за чистене */ }
      }
    }
    if (done || failed.length) {
      logAudit('Резервно копие', done + ' от днешните междинни копия бяха презаписани криптирани'
        + (failed.length ? '; ВНИМАНИЕ: ' + failed.length + ' останаха в ЧИСТ ТЕКСТ и съдържат личните '
          + 'данни на читателите: ' + failed.join(', ') : ''));
    }
    return { done, failed };
  }

  function upgradeTodayAutoBackup(meta) {
    const password = autoBackupPassword();
    if (!password) return;
    const { date: today, plainDest, encDest } = todayPaths();
    const fp = fingerprint(password);
    const changed = !!(meta && meta.reason === 'change');
    /* ПЪРВО междинните — и БЕЗУСЛОВНО, преди която и да е от ранните изходни
       точки по-долу. Точно те са най-прясното копие в папката (последното
       затваряне на програмата носи целия работен ден), а всяка от ранните
       „няма какво да се прави“ проверки долу пита само за ДНЕВНИЯ файл. */
    const intraday = encryptTodayIntradayBackups(password);
    if (intraday.failed.length) {
      notifyAutoBackup('err', intraday.failed.length + ' от днешните междинни резервни копия останаха в '
        + 'ЧИСТ ТЕКСТ и съдържат личните данни на читателите — вижте одитната следа и „Настройки“ → '
        + '„Резервно копие“.');
    }
    const intradayNote = intraday.done
      ? ' Криптирани са и ' + intraday.done + (intraday.done === 1 ? ' междинно копие' : ' междинни копия') + ' за днес.'
      : '';
    /* Ранните изходи по-долу означават „с ДНЕВНИЯ файл няма какво да се прави“ —
       но ако междинните току-що са били криптирани, това е новина за екрана и
       не бива да пропадне заедно с тях. */
    const doneWithIntradayOnly = () => {
      if (intraday.done) {
        notifyAutoBackup('ok', 'Днешните междинни резервни копия вече са криптирани с паролата за защита '
          + 'на личните данни (' + intraday.done + ').');
      }
    };
    let why = 'след отключване на защитата на личните данни';
    if (fs.existsSync(encDest)) {
      // Ние ли го записахме, и то със същата парола → няма какво да се прави.
      if (!changed && todayEncryptedWith && todayEncryptedWith.date === today && todayEncryptedWith.fp === fp) {
        doneWithIntradayOnly();
        return;
      }
      if (changed) {
        why = 'след смяна на паролата за защита на личните данни';
      } else if (opensWith(encDest, password)) {
        todayEncryptedWith = { date: today, fp }; // наред е — запомня се, за да не се проверява пак
        doneWithIntradayOnly();
        return;
      } else {
        // Копие от друг компютър/от преди смяна на паролата, или повредено.
        why = 'защото не се отваряше с текущата парола за защита на личните данни';
      }
    } else if (!fs.existsSync(plainDest)) {
      autoBackupIfNeeded(); // няма никакво копие за днес — направи го наготово криптирано
      doneWithIntradayOnly();
      return;
    }
    try {
      writeEncryptedDaily(encDest, plainDest, password);
    } catch (err) {
      /* Старото копие (криптирано със старата парола или некриптирано) е още на
         място — денят не остава без копие. Но библиотекарят трябва да научи, че
         то НЕ е това, което мисли: и в одита, и в картата в „Настройки“. */
      recordAutoBackupFailure(today, err.message,
        'ВНИМАНИЕ: днешното автоматично копие не можа да бъде прекриптирано ' + why
        + ' (' + err.message + '). На диска остава предишното копие — то НЕ се отваря с текущата парола '
        + 'или изобщо не е криптирано.');
      return;
    }
    recordAutoBackupSuccess(encDest, true, today);
    lastAutoBackupError = null;
    todayEncryptedWith = { date: today, fp };
    logAudit('Резервно копие', 'автоматичното копие за деня е презаписано криптирано '
      + why + ': ' + encDest);
    // Втората папка държи вече дублираното НЕкриптирано копие за днес — заменя се
    // с криптираното, иначе точно там (често USB, който се разнася) остава
    // единственият пълен регистър с лични данни в чист текст.
    mirrorToSecondFolder(encDest);
    mirrorToLocal(encDest); // и локалното копие при обща база (т. 1) — същата причина
    markBackedUp(); // С17 — снимката е от живата база, след реда в следата
    /* Съобщението назовава и междинните (А10): дотук зеленото „Днешното резервно
       копие беше прекриптирано“ се четеше като „всичко за днес е наред“, докато
       най-прясното копие — това от последното затваряне — стоеше със старата
       парола. Числото идва от свършеното, не от намерението. */
    notifyAutoBackup('ok', (changed
      ? 'Днешното резервно копие беше прекриптирано с новата парола.'
      : 'Днешното резервно копие вече е криптирано с паролата за защита на личните данни.') + intradayNote);
  }
  /* СМЯНА НА ПАРОЛАТА важи и за ВЕЧЕ НАПРАВЕНИТЕ копия, не само за днешното.
     Дотук се прекриптираше само файлът за текущия ден; останалите (до 30 назад,
     виж AUTO_BACKUP_KEEP_DAYS) оставаха заключени с изоставената парола, а
     списъкът в „Настройки“ ги показваше като изправни. Две последици: копие
     отпреди седмица не се отваря с паролата, която библиотекарят знае — тоест на
     практика е загубено; а ако паролата е сменена ЗАЩОТО е компрометирана, то
     продължава да се отваря с компрометираната.

     Всеки файл се проверява поотделно и се прекриптира само ако наистина не се
     отваря с текущата парола. Един провал не спира останалите — по-добре 29
     прекриптирани и един докладван, отколкото нито един. */
  function reencryptOldBackups(password, prevPassword) {
    const dir = backupsDir();
    const { date: today } = todayPaths();
    let files = [];
    try {
      /* И предпазните копия отпреди възстановяване (одит v2.4.24, преглед на
         поправките от същия кръг). Откакто те също се криптират, филтърът само за
         `auto-…` ги оставяше заключени със СТАРАТА парола завинаги: смяна на
         паролата след напускане на служител правеше единствената снимка отпреди
         едно възстановяване нечетима, а backup:list продължаваше да я показва. */
      /* И предпазното копие отпреди ИЗТРИВАНЕТО на всички данни (v2.4.64).
         Същият пропуск, същите последствия — само по-тежки: след „Започване на
         чисто“ това е ЕДИНСТВЕНОТО копие на цялата стара библиотека, защото
         базата вече е празна. Оставено извън филтъра, смяната на паролата (най-
         честият повод: напуснал служител) го заключва завинаги със старата
         парола, а backup:list продължава да го показва като наличен изход. */
      /* И МЕЖДИННИТЕ, И РЪЧНИТЕ КОПИЯ (v2.4.65, кръг 42, находка А10).
         (а) КАКВО СТАВАШЕ ДОТУК. Филтърът беше `^auto-ГГГГ-ММ-ДД\.invbak$` —
         тоест САМО дневното копие. Извън него оставаха точно двата вида, които
         на практика са най-НОВИТЕ файлове в папката:
           • МЕЖДИННИТЕ `auto-ГГГГ-ММ-ДД-ЧЧММ.invbak` — прави ги таймерът на
             всеки 3 часа И backupBeforeQuit() при всяко затваряне на програмата
             (intradayPath() по-горе). Копието при затваряне носи ЦЕЛИЯ последен
             работен ден. По AUTO_BACKUP_INTRADAY_KEEP = 4 на ден и 30 дни назад
             това са до ~120 файла.
           • РЪЧНИТЕ `Inventar-backup-….invbak` (backup:now, ред ~1081) — онова,
             което библиотекарката прави сама преди нещо страшно.
         (б) ЗАЩО Е ГРЕШНО. След смяна на паролата екранът показваше зелено
         „Днешното резервно копие беше прекриптирано с новата парола“, а
         най-прясното копие в папката се отваряше САМО със СТАРАТА. Двете
         последици са различни и двете са тежки: ако паролата се сменя, защото
         старата е компрометирана (най-честият повод — напуснал служител), тези
         файлове остават четими с компрометираната; а ако старата просто бъде
         забравена, последният работен ден става невъзстановим — докато екранът
         твърди обратното.
         (в) ЗАЩО ТОЧНО ТАКА. Приемат се и четирите семейства имена, които
         САМАТА програма пише криптирани, и нищо друго: чужд .invbak, донесен в
         папката отвън, нарочно не се пипа — за него няма стара парола и опитът
         би дал само излишен доклад за провал. Обработката по-долу не се мени:
         всеки файл се проверява поотделно (opensWith) и се прекриптира само
         ако наистина не се отваря с текущата парола. */
      files = fs.readdirSync(dir)
        .filter(f => /^auto-\d{4}-\d{2}-\d{2}(-\d{4})?\.invbak$/.test(f)
          || /^Inventar-backup-.+\.invbak$/.test(f)
          || /^before-restore-.+\.invbak$/.test(f)
          || /^before-reset-.+\.invbak$/.test(f));
    } catch (e) { return { done: 0, failed: [], ownPassword: [] }; }
    let done = 0;
    const failed = [];
    const ownPassword = []; // С14 — ръчни копия със собствена парола (виж по-долу)
    for (const f of files) {
      if (f === `auto-${today}.invbak`) continue; // за днешния се грижи upgradeTodayAutoBackup
      const full = path.join(dir, f);
      if (opensWith(full, password)) continue;   // вече е с текущата парола
      /* НЕ през writeEncryptedDaily: то снима ЖИВАТА база (doBackupTo) и изобщо
         не чете подадения му plainDest — писано е за днешното копие, където
         живата база наистина е поне толкова нова. За исторически файл това би
         означавало всичките 29 стари копия да бъдат презаписани със снимка на
         ДНЕШНАТА база: тридесетдневният прозорец за връщане назад изчезва
         безшумно, а одитът отгоре на всичкото рапортува успех.
         Затова тук: разкриптирай със старата парола в паметта → запиши
         криптирано настрани с новата → провери, че се отваря → чак тогава
         преименувай върху оригинала. Съдържанието на файла остава своето. */
      const staged = stagingPath(full); // уникално (С5) — две места могат да сменят паролата едновременно
      /* Разшифрованото копие отива в ЛОКАЛНАТА временна папка, не до самото копие:
         папката с резервните копия обикновено е споделена в мрежата, а този файл
         съдържа ЕГН и № на лична карта на всички читатели. Същият избор като при
         decryptBackupToTemp по-горе. Криптираният междинен файл (staged) може да
         остане до целта — той не е четим без паролата. */
      const plainTmp = path.join(app.getPath('temp'), 'inventar-reenc-' + Date.now() + '-' + f + '.db');
      try {
        /* РЪЧНО КОПИЕ СЪС СОБСТВЕНА ПАРОЛА (v2.4.71, кръг 45, С14).
           (а) „Направи резервно копие“ позволява СВОЯ парола, различна от
           паролата на защитата (копие за USB или за изпращане). Такъв файл не
           се отваря нито с новата, нито със старата парола на защитата — и дотук
           се броеше като провал: следата и тостът казваха „остана със СТАРАТА
           парола — пазете старата парола“, което е невярно.
           (б) Библиотекарката пази изоставената парола напразно, а истинското —
           „това копие се отваря със своята парола“ — не се казва никъде.
           (в) Ръчно копие, което не се отваря и със старата парола на защитата,
           се води отделно (ownPassword): не е провал и не се пипа. За
           автоматичните и предпазните копия правилото остава — те винаги се
           пишат с паролата на защитата, тоест неотваряне със старата е провал. */
        let buf = null;
        if (prevPassword) {
          try { buf = decryptBackupBuffer(full, prevPassword); }
          catch (e) {
            if (/^Inventar-backup-/.test(f)) { ownPassword.push(f); continue; }
            throw e;
          }
        }
        if (!buf || buf.subarray(0, 15).toString('utf8') !== 'SQLite format 3') { failed.push(f); continue; }
        const snapTime = fs.statSync(full); // С9: съдържанието е от часа на оригинала — и часът остава неговият
        fs.writeFileSync(plainTmp, buf);
        encryptBackupFile(plainTmp, staged, password);
        /* Прясно записан файл — значи и тук проверка, не само „отваря ли се“:
           verifyFreshBackup() хваща повредата, дошла от самото прекриптиране
           (прекъснат запис по мрежов дял), която иначе би се видяла чак в деня,
           в който точно това копие потрябва. Проверката е quick_check (виж
           обяснението при verifyFreshBackup): тя е точно срещу непълния запис, а
           съдържанието идва от decryptBackupBuffer, тоест е вече потвърдено
           байт по байт от етикета на AES-GCM. */
        const problem = verifyFreshBackup(staged, password);
        if (problem) throw new Error('новото копие не мина проверката — ' + problem);
        fs.renameSync(staged, full);
        try { fs.utimesSync(full, snapTime.atime, snapTime.mtime); }
        catch (e) { console.error('Часът на прекриптираното копие не можа да бъде пренесен:', full, e.message); }
        done++;
      } catch (err) {
        failed.push(f);
      } finally {
        /* Разшифрованият близнак съдържа личните данни на всички читатели, а
           папката с копията обикновено е споделена в мрежата — не бива да остава
           на диска по НИКОЙ път, включително при провал. */
        try { if (fs.existsSync(plainTmp)) fs.unlinkSync(plainTmp); } catch (e2) { console.error('Разшифрован временен файл остана:', plainTmp, e2.message); }
        try { if (fs.existsSync(staged)) fs.unlinkSync(staged); } catch (e2) { console.error('Временен файл остана:', staged, e2.message); }
      }
    }
    return { done, failed, ownPassword };
  }

  pii.onSession((meta) => {
    try { upgradeTodayAutoBackup(meta); }
    catch (err) { console.error('Криптиране на дневното копие след отключване — грешка:', err.message); }
    if (meta && meta.reason === 'change') {
      try {
        const password = autoBackupPassword();
        if (!password) return;
        const { done, failed, ownPassword } = reencryptOldBackups(password, meta.prevPassword);
        if (done) logAudit('Резервно копие', done + ' по-стари автоматични копия бяха прекриптирани с новата парола');
        /* С14: ръчните копия със своя парола се казват отделно и НЕ като провал. */
        if (ownPassword && ownPassword.length) {
          logAudit('Резервно копие', ownPassword.length + (ownPassword.length === 1
            ? ' ръчно копие е направено със СОБСТВЕНА парола (не с паролата на защитата) и не е прекриптирано — '
              + 'отваря се със своята парола, зададена при направата му: '
            : ' ръчни копия са направени със СОБСТВЕНА парола (не с паролата на защитата) и не са прекриптирани — '
              + 'отварят се със своята парола, зададена при направата им: ') + ownPassword.join(', '));
        }
        if (failed.length) {
          logAudit('Резервно копие', 'ВНИМАНИЕ: ' + failed.length + ' по-стари копия НЕ можаха да бъдат '
            + 'прекриптирани и остават със старата парола: ' + failed.join(', '));
          notifyAutoBackup('err', failed.length + ' по-стари резервни копия останаха със старата парола — '
            + 'вижте одитната следа. Пазете старата парола, докато не бъдат прекриптирани.');
        }
      } catch (err) {
        console.error('Прекриптиране на по-старите копия — грешка:', err.message);
      }
    }
  });

  /* Състояние на автоматичното копие, готово за показване в интерфейса: дали
     дневните копия се криптират и, ако не — защо, на човешки език.

     Дотук отговорът се смяташе САМО от настройките („защитата е конфигурирана и
     отключена → значи копията се криптират“) и картата в „Настройки“ показваше
     „🔒 копията се криптират“ дори когато точно днешното копие е в чист текст —
     провалено криптиране, копие, направено преди отключването, или копие от
     друга сесия. Затова сега водещо е СЪСТОЯНИЕТО НА ФАЙЛА за днес: кой файл
     реално стои на диска. Настройките остават в отговора, защото от тях зависи
     какво да предложим на библиотекаря (да включи защитата или да я отключи).

     state дава на изгледа четирите различими случая:
       'encrypted' — днешното копие е криптирано (или ще бъде, ако още не е правено);
       'failed'    — опитахме и не се получи (или файлът е в чист текст въпреки
                     отключената защита) — причината е в warning;
       'locked'    — защитата е включена, но заключена;
       'off'       — защитата изобщо не е включена. */
  ipcMain.handle('backup:autoStatus', /** @returns {IpcReply<'backup:autoStatus'>} */ () =>
    run(() => {
      let configured = false;
      try {
        const db = getDb();
        const s = db ? (db.prepare('SELECT pdp_salt, pdp_verifier FROM settings WHERE id = 1').get() || {}) : {};
        configured = !!(s.pdp_salt && s.pdp_verifier);
      } catch (e) { configured = false; }
      const unlocked = !!pii.getSessionPassword();

      const { date, plainDest, encDest } = todayPaths();
      let today = null;
      if (fs.existsSync(encDest) && isEncryptedBackup(encDest)) {
        today = { date, path: encDest, encrypted: true };
      } else if (fs.existsSync(plainDest)) {
        today = { date, path: plainDest, encrypted: false };
      }
      /* Вчерашен провал не описва днешното състояние. Провалът на САМОТО ПИСАНЕ
         (kind: 'write') нарочно НЕ влиза тук: полето `failure` и състоянието
         'failed' описват криптирането — „копието е в чист текст“. Непроведеното
         копие е друга беда и се показва отделно (lastAttempt/ageDays по-долу),
         за да не изглежда „липсва копие“ като „копието не е криптирано“. */
      const failure = lastAutoBackupError && lastAutoBackupError.date === date
        && lastAutoBackupError.kind !== 'write' ? lastAutoBackupError : null;
      // Ако за днес още няма файл (копието се прави при стартиране), се пада към
      // намерението — какво ЩЕ стане при следващото копие.
      /* СЛЕДВАЩОТО КОПИЕ, НЕ САМО ДНЕШНОТО (v2.4.71, кръг 45, С11).
         (а) Дотук състоянието следваше САМО днешния файл: щом той е криптиран,
         картата пишеше „🔒 копията се криптират“ — и след „Заключи“. А при
         заключена защита следващото копие (таймерът на 3 часа, затварянето на
         програмата) излиза в ЧИСТ ТЕКСТ.
         (б) Библиотекарката заключва защитата, преди да стане от компютъра, и
         чете, че копията са защитени; вечерното копие при затваряне е пълен
         регистър с ЕГН на споделения дял.
         (в) Днешният файл е криптиран И следващото копие ще бъде криптирано —
         чак тогава „encrypted“. Заключена защита дава „locked“ дори при
         криптиран днешен файл, а надписът казва и двете неща. */
      const nextEncrypted = configured && unlocked;
      const encrypted = today ? (today.encrypted && nextEncrypted) : nextEncrypted;

      /* Броят НЕкриптирани дневни копия се смята ПРЕДИ решението за състоянието
         (одит v2.4.24): включването на защитата криптира само ДНЕШНОТО копие
         (upgradeTodayAutoBackup) — вчерашните 29 остават в чист текст завинаги
         (reencryptOldBackups се вика само при СМЯНА на парола и хваща само
         auto-*.invbak). Дотук в този случай състоянието беше „encrypted“ с
         warning: null, екранът показваше само „🔒 копията се криптират“, а 29
         пълни регистъра с лични данни си стояха на споделения дял, без нищо на
         екрана да го каже. */
      /* И КОЛКО ОТ ТЯХ СА МЕЖДИННИ (v2.4.65, кръг 42, находка В11).
         `plainDailyCount` брои ВСИЧКИ `auto-*.db`, тоест и междинните
         `auto-ГГГГ-ММ-ДД-ЧЧММ.db` — до 4 на ден. Предупреждението обаче ги
         описваше като „некриптирани ДНЕВНИ копия ОТПРЕДИ ВКЛЮЧВАНЕТО на
         защитата“, а те са друго и често са отпреди минути: правят се от
         таймера на 3 часа и при всяко затваряне на програмата и са в чист
         текст винаги, когато защитата е заключена в момента на копието.
         Библиотекарка, включила защитата днес, четеше „копия отпреди
         включването“, брояше файловете с днешна дата и решаваше, че екранът
         бърка. Затова двете числа се броят отделно и надписът ги назовава
         поотделно; общият брой остава непроменен, защото по него се съди за
         експозицията. */
      let plainDailyCount = 0, plainIntradayCount = 0, plainRestoreCount = 0, plainManualCount = 0;
      try {
        const names = fs.readdirSync(backupsDir()).filter(f => f.endsWith('.db'));
        plainDailyCount = names.filter(f => f.startsWith('auto-')).length;
        plainIntradayCount = names.filter(f => /^auto-\d{4}-\d{2}-\d{2}-\d{4}\.db$/.test(f)).length;
        /* Предпазните копия отпреди необратимо действие са различен вид файл и НЕ
           бива да се съветва изтриването им: те са единственият изход от сгрешено
           възстановяване или от изтриване на всички данни. Броят се отделно точно
           за да не се слеят в един съвет.
           v2.4.64: тук влиза и `before-reset-…` — копието, което „Изтриване на
           всички данни“ прави ЗАДЪЛЖИТЕЛНО преди да изпразни базата
           (handlers/reset.js). То съдържа целия стар регистър с имената, адресите
           и ЕГН на читателите; ако защитата на личните данни е изключена или
           заключена, то лежи в чист текст като всяко друго. Дотук се броеше само
           `before-restore-` и точно това копие — най-пълното и най-прясното —
           оставаше извън предупреждението на екрана. */
        plainRestoreCount = names.filter(f => f.startsWith('before-restore-') || f.startsWith('before-reset-')).length;
        /* РЪЧНИТЕ НЕКРИПТИРАНИ КОПИЯ (v2.4.71, кръг 45, С11). „Направи резервно
           копие“ без парола пише `Inventar-backup-….db` в същата папка — пълен
           регистър в чист текст, както всяко друго. Дотук той не влизаше в нито
           едно от числата и картата пишеше „🔒“, докато до автоматичните стоят
           ръчни копия с ЕГН. Броят се отделно, защото съветът е различен: тях
           библиотекарката ги е направила сама и решава сама. */
        plainManualCount = names.filter(f => f.startsWith('Inventar-backup-')).length;
      } catch (e) { plainDailyCount = 0; plainIntradayCount = 0; plainRestoreCount = 0; plainManualCount = 0; }
      const manualNote = plainManualCount
        ? ' В папката има и ' + plainManualCount + (plainManualCount === 1 ? ' ръчно копие' : ' ръчни копия')
          + ' БЕЗ парола („Inventar-backup-….db“) — ' + (plainManualCount === 1 ? 'то съдържа' : 'те съдържат')
          + ' личните данни на читателите в чист текст.'
        : '';

      /** @type {IpcData<'backup:autoStatus'>['state']} */
      let state;
      let warning;
      if (encrypted) {
        state = 'encrypted';
        /* Надписът брои и двата вида поотделно (В11). „Дневни“ са
           `auto-ГГГГ-ММ-ДД.db` — по едно на ден; „междинни“ са
           `auto-ГГГГ-ММ-ДД-ЧЧММ.db` — от таймера на 3 часа и при затваряне на
           програмата. Причината за оставането им също е различна: дневното е
           отпреди включването на защитата, междинното — отпреди отключването ѝ
           в конкретната сесия. */
        const plainOnlyDaily = plainDailyCount - plainIntradayCount;
        warning = plainDailyCount
          ? 'В папката с резервните копия все още стоят некриптирани автоматични копия: '
            + (plainOnlyDaily ? plainOnlyDaily + (plainOnlyDaily === 1 ? ' дневно' : ' дневни') : '')
            + (plainOnlyDaily && plainIntradayCount ? ' и ' : '')
            + (plainIntradayCount ? plainIntradayCount + (plainIntradayCount === 1 ? ' междинно' : ' междинни')
              + ' (от таймера на всеки 3 часа и при затваряне на програмата)' : '')
            + '. Направени са, докато защитата на личните данни още не е била включена или отключена, '
            + 'и всяко от тях е пълен списък с имената, адресите, телефоните и ЕГН на читателите.' + manualNote
          : (manualNote ? manualNote.trim() : null);
      } else if (failure) {
        state = 'failed';
        warning = 'Опитът днешното копие да се криптира не се получи: ' + failure.message + '. '
          + (today && !today.encrypted
            ? 'На диска стои копие в ЧИСТ ТЕКСТ (' + today.path + ') с имената, адресите, телефоните и ЕГН '
              + 'на читателите. '
            : '')
          + 'Направете ръчно криптирано копие („Направи резервно копие“ с парола) и вижте одитната следа.';
      } else if (!configured) {
        state = 'off';
        warning = 'Автоматичните дневни копия НЕ са криптирани и съдържат личните данни на читателите '
          + '(имена, адреси, телефони, ЕГН). Включете „Защита на лични данни“ в „Настройки“, '
          + 'за да се криптират и те, особено ако папката с базата е в мрежа.';
      } else if (!unlocked) {
        state = 'locked';
        /* С11: криптиран днешен файл не значи криптирано СЛЕДВАЩО копие. */
        warning = (today && today.encrypted
          ? 'Днешното копие е криптирано, но защитата на личните данни в момента е ЗАКЛЮЧЕНА — следващото '
            + 'копие (на всеки 3 часа и при затваряне на програмата) ще бъде в ЧИСТ ТЕКСТ. '
          : 'Автоматичните дневни копия не се криптират, докато защитата на личните данни е заключена. ')
          + 'Отключете я от „Настройки“, за да се криптират с нейната парола.' + manualNote;
      } else {
        // Защитата е отключена, но днешният файл е в чист текст и няма записан
        // провал — например копие, направено от друга програма/сесия.
        state = 'failed';
        warning = 'Днешното автоматично копие е в ЧИСТ ТЕКСТ (' + (today ? today.path : '') + '), '
          + 'въпреки че защитата на личните данни е отключена. Заключете и отключете защитата, '
          + 'за да бъде презаписано криптирано.';
      }
      /* ВЪЗРАСТТА на най-новото копие — независимо дали е дневно, междинно или
         ръчно. Дотук картата в „Настройки“ отговаряше само на въпроса „криптират
         ли се копията“ и мълчеше по далеч по-важния: „ИМА ЛИ изобщо скорошно
         копие“. Компютър, който не е рестартиран от вторник, или папка, в която
         нищо не се е записало заради пълен диск, изглеждаха съвършено наред.
         Числото се смята тук, а изгледът само го показва в червено. */
      let newest = null;
      try {
        const dir = backupsDir();
        for (const f of fs.readdirSync(dir)) {
          if (!/\.(db|invbak)$/.test(f)) continue;
          let st;
          try { st = fs.statSync(path.join(dir, f)); } catch (e) { continue; }
          if (!newest || st.mtimeMs > newest.mtime) {
            newest = { name: f, path: path.join(dir, f), mtime: st.mtimeMs, size: st.size };
          }
        }
      } catch (e) { newest = null; }
      const ageDays = newest ? (Date.now() - newest.mtime) / 86400000 : null;
      // „По-старо от 2 дни“ е прагът от заданието: библиотека работи и събота,
      // тоест копие отпреди повече от два дни вече значи пропуснат работен ден.
      const stale = ageDays === null || ageDays > 2;   // ageDays е null точно когато няма копие

      /* Втората папка: има ли зададена, стигна ли дотам последното копие и ако
         не — защо. Ако не е зададена, това НЕ е грешка (програмата работи както
         досега), но се казва, за да не остане човек с впечатлението, че копията
         са на две места, когато са на едно. */
      const secondFolder = secondBackupFolder();
      let secondAvailable = null;
      if (secondFolder) {
        try { secondAvailable = fs.existsSync(secondFolder); } catch (e) { secondAvailable = false; }
      }
      const second = {
        folder: secondFolder,
        configured: !!secondFolder,
        available: secondAvailable,
        last: lastSecondCopy,
        canConfigure: typeof updateConfig === 'function'
      };
      /* Локалното копие при обща база (т. 1) — само когато базата е обща. */
      const local = sharedDb() ? { folder: localBackupsDir(), last: lastLocalCopy } : null;

      /* plainDailyCount и plainRestoreCount се смятат по-горе: едно число е
         по-разбираемо от общото „копията не са криптирани“ и не е поредното
         натрапчиво съобщение, което библиотекарят се научава да пропуска. Двата
         вида се броят ОТДЕЛНО — предпазното копие отпреди възстановяване не бива
         да се предлага за изтриване (виж performRestore). */
      return {
        encrypted,
        state,
        pdpConfigured: configured,
        pdpUnlocked: unlocked,
        today,
        plainDailyCount,
        plainIntradayCount,
        plainRestoreCount,
        plainManualCount,
        last: lastAutoBackup,
        failure,
        warning,
        newest,
        ageDays,
        stale,
        lastAttempt: lastAutoAttempt,
        keepPolicy: { dailyDays: AUTO_BACKUP_KEEP_DAYS, weeklyDays: AUTO_BACKUP_WEEKLY_DAYS, monthlyDays: AUTO_BACKUP_MONTHLY_DAYS },
        second,
        local
      };
    })
  );

  function backupTimestamp() {
    // Местното време (v2.4.67) — часът в името е онзи, който библиотекарят вижда на часовника.
    const d = new Date(), p = (n) => String(n).padStart(2, '0');
    return localDate(d) + '-' + p(d.getHours()) + '-' + p(d.getMinutes()) + '-' + p(d.getSeconds());
  }

  ipcMain.handle('backup:list', /** @returns {IpcReply<'backup:list'>} */ () =>
    run(() => {
      const dir = backupsDir();
      return fs.readdirSync(dir)
        .filter(f => f.endsWith('.db') || f.endsWith('.invbak'))
        .map(f => {
          const full = path.join(dir, f);
          const st = fs.statSync(full);
          return {
            name: f, path: full, size: st.size, mtime: st.mtimeMs,
            auto: f.startsWith('auto-'), encrypted: isEncryptedBackup(full)
          };
        })
        .sort((a, b) => b.mtime - a.mtime);
    })
  );

  ipcMain.handle('backup:now', /** @param {unknown} e @param {IpcArg<'backup:now'>} opts @returns {IpcAsyncReply<'backup:now'>} */ async (e, opts) => {
    try {
      const password = opts && opts.password ? String(opts.password) : '';
      /* ПАРОЛАТА НА РЪЧНОТО КОПИЕ — ПОНЕ 10 ЗНАКА (v2.4.71, кръг 45, С18).
         (а) Дотук ръчното криптирано копие приемаше каквато и да е парола —
         тестерът записа копие с парола от 6 знака, — докато защитата на личните
         данни (handlers/pdp.js, PDP_MIN_PASSWORD) иска поне 10.
         (б) Ръчното копие е точно файлът, който пътува на USB или по имейл, тоест
         най-изложеното копие на целия регистър с ЕГН; кратка парола там
         обезсмисля правилото за 10 знака другаде.
         (в) Същото число като при защитата и отказ ПРЕДИ диалога за запис — нищо
         не се записва и изречението казва какво да се направи. */
      if (password && password.length < MANUAL_BACKUP_MIN_PASSWORD) {
        return { ok: false, error: 'Паролата на копието трябва да е поне ' + MANUAL_BACKUP_MIN_PASSWORD
          + ' знака (както паролата за защита на личните данни) — въведената е ' + password.length
          + '. Копие НЕ е записано. Въведете по-дълга парола или махнете отметката за криптиране.' };
      }
      const ext = password ? 'invbak' : 'db';
      const defaultPath = path.join(backupsDir(), `Inventar-backup-${backupTimestamp()}.${ext}`);
      const { canceled, filePath } = await dialog.showSaveDialog(getMainWindow(), {
        title: 'Направи резервно копие (може да е и на USB/мрежов диск за пренасяне на друг компютър)',
        defaultPath,
        filters: password
          ? [{ name: 'Криптирано резервно копие', extensions: ['invbak'] }]
          : [{ name: 'SQLite база данни', extensions: ['db'] }]
      });
      if (canceled || !filePath) return { ok: false, error: 'Отказано от потребителя.' };
      doBackupTo(filePath, password);
      logAudit('Резервно копие', (password ? 'ръчно криптирано копие: ' : 'ръчно копие: ') + filePath);
      return { ok: true, data: filePath, encrypted: !!password };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  /* ПРОВЕРКИ ПРЕДИ ПОДМЯНАТА. Дотук тук лягаше какъвто и да е файл: нямаше нито
     проверка на заглавието „SQLite format 3“, нито пробно отваряне, нито поглед
     към версията на схемата — а диалогът „Избери файл“ отгоре на всичко
     предлагаше филтър „Всички файлове“ (махнат по-долу). Едно щракване върху
     съседния PDF, върху половин файл от прекъснато копиране по мрежата или върху
     копие от ПО-НОВА версия на програмата подменяше library.db и програмата
     спираше да тръгва — а екранът „Настройки“ → „Резервни копия“, откъдето се
     възстановява, живее ВЪТРЕ в програмата, тоест изходът се затваря заедно с
     нея. Затова тук: трите проверки стават ПРЕДИ да се пипне какъвто и да е
     файл, и при проблем не се променя нищо. */
  function assertRestorable(realSource) {
    const problem = sqliteProblem(realSource);
    if (problem) {
      throw new Error('Избраният файл не може да бъде възстановен: ' + problem
        + '. Базата данни на библиотеката НЕ е променяна. Изберете файл от списъка с резервните копия '
        + '(auto-… или Inventar-backup-…).');
    }
    /* Версията на схемата. Копие, направено от ПО-НОВА версия на InvLib (другото
       работно място вече е обновено), се отваря без грешка, но веднага след
       рестарта пазачът assertSchemaNotNewer() спира програмата — и то вече ВЪРХУ
       подменената база, тоест библиотекарят остава и без старите данни, и без
       работеща програма. По-добре откажи сега, докато всичко е на място. */
    const known = Number(typeof currentSchemaVersion === 'function' ? currentSchemaVersion() : currentSchemaVersion);
    if (!Number.isFinite(known)) return; // модулът е зареден без тази зависимост (тестове) — останалите проверки важат
    let ro = null, v = null;
    try {
      ro = new Database(realSource, { readonly: true, fileMustExist: true });
      v = ro.pragma('user_version', { simple: true });
    } catch (e) {
      return; // sqliteProblem() вече мина — ако версията не се чете, не спираме заради това
    } finally {
      if (ro) { try { ro.close(); } catch (e) { /* проверката приключи */ } }
    }
    if (Number.isFinite(v) && v > known) {
      throw new Error('Това резервно копие е направено с ПО-НОВА версия на програмата (версия на схемата '
        + v + ', а тази инсталация познава до ' + known + '). Възстановяването е спряно и базата данни '
        + 'НЕ е променяна — иначе програмата нямаше да тръгне след това. Обновете InvLib на този компютър '
        + 'и опитайте пак.');
    }
  }

  /* ОТВАРЯНЕ НАНОВО СЛЕД НЕУСПЕШНА ПОДМЯНА (С6). Ако main.js някой ден подаде
     собствена функция (deps.reopenDb — с всички настройки на връзката от
     initDb), се ползва тя. Дотогава — същите три настройки на връзката, от които
     зависи работата: busy_timeout (20 s — горната граница на initDb, безопасна и
     за локална база), foreign_keys (каскадите) и пробно четене, за да не се
     обяви успех на връзка, която гърми при първото докосване. journal_mode се
     пази във файла и не се пипа. */
  function reopenLiveDb(activePath) {
    try {
      if (typeof deps.reopenDb === 'function') {
        const d = deps.reopenDb();
        if (d) setDb(d);
        return { ok: !!getDb(), error: getDb() ? null : 'няма връзка' };
      }
      const d = new Database(activePath, { fileMustExist: true });
      try {
        d.pragma('busy_timeout = 20000');
        d.pragma('foreign_keys = ON');
        d.prepare('SELECT COUNT(*) AS n FROM sqlite_master').get();
      } catch (err) {
        try { d.close(); } catch (e) { console.error('Неуспешната връзка не се затвори:', e.message); }
        throw err;
      }
      setDb(d);
      return { ok: true, error: null };
    } catch (err) {
      console.error('Базата не можа да бъде отворена наново след неуспешното възстановяване:', err.message);
      return { ok: false, error: err.message };
    }
  }

  function performRestore(sourcePath, password, opts) {
    /* opts.liveIsEmpty (С2): живата база е създадена ПРАЗНА при този старт
       (файлът липсваше) — предпазно копие на празна база няма какво да пази, а
       щеше да стане НАЙ-НОВИЯТ файл в папката с копията. */
    const liveIsEmpty = !!(opts && opts.liveIsEmpty);
    let realSource = sourcePath;
    let tmpToClean = null;
    if (isEncryptedBackup(sourcePath)) {
      if (!password) throw new Error('Файлът е криптиран — необходима е парола.');
      realSource = decryptBackupToTemp(sourcePath, password);
      tmpToClean = realSource;
    }
    /* Проверките са ПЪРВОТО нещо — преди предпазното копие, преди затварянето на
       базата, преди какъвто и да е запис. Разшифрованият временен файл се чисти и
       при отказ, защото съдържа ЕГН-тата на всички читатели. */
    try {
      assertRestorable(realSource);
    } catch (err) {
      if (tmpToClean) { try { fs.unlinkSync(tmpToClean); } catch (e) { /* ще го изчисти системата */ } }
      throw err;
    }
    /* Предпазното копие се КРИПТИРА, когато паролата е налична (одит v2.4.24).
       Дотук тук се записваше пълна база в чист текст — трайно, в папката с копията,
       която по документиран сценарий е споделена в мрежата. Точно този файл
       противоречеше на цялото останало поведение на модула (виж местенето на
       временния plaintext извън папката по-горе и триенето на „голото“ копие след
       криптиране); при това не се чистеше от pruneOldAutoBackups, не се хващаше от
       reencryptOldBackups и не влизаше в plainDailyCount, тоест всяко възстановяване
       оставяше по още един невидим регистър с ЕГН-та. */
    const safetyPw = autoBackupPassword();
    // Криптирано ли се ОКАЗА предпазното копие — при резервната пътека по-долу не е.
    let safetyEncrypted = !!safetyPw;
    let safetyPath = path.join(backupsDir(),
      `before-restore-${backupTimestamp()}.` + (safetyPw ? 'invbak' : 'db'));
    /* ВЪЗСТАНОВЯВАНЕ ТОЧНО КОГАТО БАЗАТА НЕ СЕ ОТВАРЯ (v2.4.71, кръг 45, С1).
       (а) КАКВО СТАВАШЕ ДОТУК. Първият ред тук беше
       `db.pragma('wal_checkpoint(TRUNCATE)')` върху ЖИВАТА връзка. Когато
       програмата е стигнала до аварийния екран, защото базата е повредена,
       връзката съществува (main.js е направил `new Database(...)`), но всяко
       обръщение към файла гърми. Измерено (/tmp/r45/sistema/r1-avariyno.js):
       повредено заглавие → „file is not a database“, повредени страници →
       „database disk image is malformed“ — отговорът на „Възстанови това“, и
       нищо не е възстановено. При всяко следващо пускане — същият екран и същата
       грешка.
       (б) ЗАЩО Е ГРЕШНО. Аварийният екран съществува ЕДИНСТВЕНО за повредена
       база. Тоест точно единственият му случай беше единственият, в който не
       работеше: библиотеката остава без програма, а копията — недостижими.
       (в) ЗАЩО ТОЧНО ТАКА. checkpoint-ът е полезен за здрава база (записите от
       -wal влизат в предпазното копие), затова остава — но в try. Ако гърми,
       връзката се затваря и се забравя (setDb(null)): от този миг нататък всичко
       по-долу работи с ФАЙЛА — предпазното копие минава по суровата пътека
       („…-povredena.db“, байт по байт), а подмяната е същото атомарно
       преименуване. Причината остава в следата и в съобщението. */
    let liveBroken = null;
    const db = getDb();
    if (db) {
      try { db.pragma('wal_checkpoint(TRUNCATE)'); }
      catch (err) {
        liveBroken = err.message;
        try { db.close(); } catch (e) { console.error('Повредената връзка не се затвори чисто:', e.message); }
        setDb(null);
      }
    }
    const activePath = resolveDbPath();
    if (liveIsEmpty) safetyPath = null;
    if (!liveIsEmpty && fs.existsSync(activePath)) {
      try {
        if (safetyPw) doBackupTo(safetyPath, safetyPw);
        else fs.copyFileSync(activePath, safetyPath);
      } catch (err) {
        safetyEncrypted = false;
        /* ВНИМАНИЕ КЪМ РЕДА: doBackupTo вече проверява записаното с
           integrity_check — а предпазното копие се прави точно когато базата
           най-вероятно е ПОВРЕДЕНА (заради това се и възстановява). Проверката
           не бива да блокира спасяването: при отказ се пази суров байт по байт
           препис на текущия файл, колкото и да е повреден. По-добре половин база
           настрани, отколкото никаква — от повреден файл понякога се вадят данни,
           а от изтрит — никога. */
        try { if (fs.existsSync(safetyPath)) fs.unlinkSync(safetyPath); } catch (e) { /* нищо за чистене */ }
        safetyPath = path.join(backupsDir(), `before-restore-${backupTimestamp()}-povredena.db`);
        fs.copyFileSync(activePath, safetyPath);
        try {
          logAudit('Резервно копие', 'предпазното копие преди възстановяване не можа да бъде направено по обичайния '
            + 'начин (' + err.message + ') — текущият файл е запазен суров в „' + safetyPath + '“. '
            + 'Ако защитата на личните данни е включена, този файл НЕ е криптиран.');
        } catch (e) { /* одитът е в същата база — може и да не се запише */ }
      }
    }

    /* Редът тук е важен. Досега базата се затваряше ПРЕДИ копирането върху нея: ако
       копирането се провалеше (пълен диск, изчезнал файл, прекъснат мрежов дял),
       програмата оставаше с db === null и напълно неработеща, а активният файл — вероятно
       отрязан наполовина. Сега новото копие първо се записва настрани, докато базата още
       работи (провал на този етап не променя нищо), и чак след това се затваря и се прави
       преименуване — операция на едно и също устройство, която е атомарна. При провал се
       връща предпазното копие. */
    const stagedPath = activePath + '.restore-tmp';
    try {
      fs.copyFileSync(realSource, stagedPath);
    } catch (err) {
      try { fs.unlinkSync(stagedPath); } catch (e) { /* нищо за чистене */ }
      throw new Error('Копието не можа да бъде подготвено — базата не е променяна: ' + err.message);
    }
    /* Редът за самото възстановяване влиза ТУК — в копието, докато е още
       настрани. Виж дългата бележка при noteRestoreInRestoredDb() (Б21). */
    noteRestoreInRestoredDb(stagedPath, sourcePath, safetyPath, safetyEncrypted);
    const liveNow = getDb();
    if (liveNow) { liveNow.close(); setDb(null); }
    try {
      fs.renameSync(stagedPath, activePath);
    } catch (err) {
      /* НЕУСПЕШНО ВЪЗСТАНОВЯВАНЕ НЕ ОСТАВЯ ПРОГРАМАТА БЕЗ БАЗА (v2.4.71, кръг 45, С6).
         (а) КАКВО СТАВАШЕ ДОТУК. Връзката към базата вече е затворена (редът
         отгоре), преименуването гърми — под Windows това е EBUSY/EPERM, когато
         library.db е отворен от друго работно място или от антивирусна. Кодът
         копираше предпазното копие „обратно“ и хвърляше „предишната база беше
         върната на място“ — а програмата оставаше с db === null. Измерено
         (/tmp/r45/sistema/s12-zaet-fail.js): след съобщението ВСЕКИ екран дава
         „Cannot read properties of null (reading 'prepare')“, включително
         „Направи резервно копие“.
         (б) ЗАЩО Е ГРЕШНО. Съобщението обещава работеща база, а библиотекарката
         остава с програма, която не може нито да заеме книга, нито да направи
         копие, докато не я затвори — и не знае, че трябва.
         (в) ЗАЩО ТОЧНО ТАКА. Неуспешното преименуване е атомарно: library.db
         е НЕПОКЪТНАТ. Затова предпазното копие се връща САМО ако файла го няма
         или не е база (иначе копирането върху зает файл само би гръмнало
         второ); след това базата се ОТВАРЯ НАНОВО (reopenLiveDb) и съобщението
         казва точно какво е станало — включително ако повторното отваряне не
         успее и програмата трябва да се рестартира. */
      let putBack = '';
      try {
        if (!fs.existsSync(activePath) || !sqliteHeaderOk(activePath)) {
          if (fs.existsSync(safetyPath)) {
            if (safetyEncrypted) {
              const back = decryptBackupToTemp(safetyPath, safetyPw);
              fs.copyFileSync(back, activePath);
              try { fs.unlinkSync(back); } catch (e2) { console.error('Разшифрован временен файл остана:', back, e2.message); }
            } else {
              fs.copyFileSync(safetyPath, activePath);
            }
            putBack = ' Файлът на базата липсваше след опита и е върнат от предпазното копие.';
          }
        }
      } catch (e) {
        putBack = ' ВНИМАНИЕ: файлът на базата липсваше и предпазното копие НЕ можа да бъде върнато ('
          + e.message + ') — затворете програмата и я пуснете пак: при старта ще бъдат предложени копията.';
      }
      try { fs.unlinkSync(stagedPath); } catch (e) { console.error('Подготвеното копие остана:', stagedPath, e.message); }
      if (tmpToClean) { try { fs.unlinkSync(tmpToClean); } catch (e) { console.error('Разшифрован временен файл остана:', tmpToClean, e.message); } }
      const reopened = reopenLiveDb(activePath);
      throw new Error('Възстановяването НЕ беше извършено: файлът на базата не можа да бъде заменен ('
        + err.message + '). Най-честата причина е, че базата е отворена на друго работно място или е '
        + 'заключена от антивирусна програма.' + putBack + ' '
        + (reopened.ok
          ? 'Програмата продължава да работи със СЪЩАТА база като преди опита — нищо не е изгубено. '
            + 'Затворете програмата на другите компютри и опитайте пак.'
          : 'Базата НЕ можа да бъде отворена наново (' + reopened.error + ') — затворете програмата и я пуснете пак.')
        + (safetyPath
          ? ' Предпазното копие е запазено в „' + safetyPath + '“'
            + (safetyEncrypted ? ' и е КРИПТИРАНО с паролата за защита на личните данни.' : '.')
          : ''));
    }
    /* С1: остатъците -wal/-shm на ПОВРЕДЕНАТА база не бива да останат до новия
       файл — при следващото отваряне SQLite би „довършил“ възстановеното копие
       със страници от стария журнал. -wal се пази до предпазното копие (от него
       понякога се вадят данни), -shm е само индекс и се трие. При здрава база
       чистото затваряне отгоре вече ги е махнало. Прави се СЛЕД успешната
       подмяна: при провал старата база остава заедно със своя журнал. */
    if (liveBroken) {
      for (const s of ['-wal', '-shm']) {
        const f = activePath + s;
        try {
          if (!fs.existsSync(f)) continue;
          if (s === '-wal' && safetyPath) fs.copyFileSync(f, safetyPath + '-wal');
          fs.unlinkSync(f);
        } catch (e) {
          console.error('Остатък от повредената база не можа да бъде преместен:', f, e.message);
        }
      }
    }
    if (tmpToClean) { try { fs.unlinkSync(tmpToClean); } catch (e) { /* временният файл ще се изчисти от системата */ } }
    app.relaunch();
    app.exit(0);
  }

  /* УСПЕШНОТО ВЪЗСТАНОВЯВАНЕ ОСТАВЯ РЕД В СЛЕДАТА (v2.4.65, кръг 42, Б21)
     ==========================================================================
     (а) КАКВО СТАВАШЕ ДОТУК. `performRestore()` вписваше ред САМО при провал
     („предпазното копие не можа да бъде направено по обичайния начин…“).
     Успешното възстановяване — тоест действието, което ПОДМЕНЯ цялата база на
     библиотеката — не оставяше нито ред никъде. Библиотекарката отваря
     програмата след рестарта и намира базата от миналия вторник: липсват
     двайсет вписани документа и трийсет заемания, а нищо в програмата не казва
     нито че е било възстановявано, нито от кой файл, нито на коя дата.
     (б) ЗАЩО Е ГРЕШНО. По чл. 17, ал. 2 от Наредба № 3 одитната следа отговаря
     на въпроса „кой, кога, какво“ по вписванията в регистрите. Подмяната на
     ЦЕЛИЯ регистър е най-голямото възможно вписване и е единственото, за което
     следата мълчеше. Освен това точно този ред обяснява по-късно „изчезналите“
     документи — без него разликата изглежда като загуба на данни.
     (в) ЗАЩО ТОЧНО ТАКА — И КЪДЕ. Ред, вписан в ЖИВАТА база преди подмяната, е
     безсмислен: след секунда тази база е презаписана от копието и редът си
     отива заедно с нея. Затова редът се вписва в САМОТО КОПИЕ — във файла
     `*.restore-tmp`, докато той още е настрани, преди преименуването. След
     рестарта програмата отваря именно него и следата отваря с реда „на тази
     дата базата беше заменена с копие от …“. Записът е в отделна връзка към
     файла и се затваря веднага; провал тук НЕ отменя възстановяването —
     по-добре възстановена база без ред, отколкото отказано възстановяване
     заради невъзможно вписване (затова грешката се съобщава, а не се поглъща).
     Редът се пише като реда на logAudit() в main.js — същите колони, същият
     формат — но с изрична `ts`, защото връзката е нова. */
  function noteRestoreInRestoredDb(stagedPath, sourcePath, safetyPath, safetyEncrypted) {
    /* КОЙ. `getCurrentUser` НЕ е сред зависимостите, които main.js подава на
       ТОЗИ модул (подава го на handlers/reset.js — виж main.js:2153), а main.js
       е забранен за промяна в този кръг. Затова: ако някой ден бъде подаден, се
       ползва; дотогава името се взема от последния ред на СТАРАТА следа — това е
       служителят, който току-що е работил, тоест този, който възстановява. По-
       добре вероятно вярно име, отколкото празна колона „кой“ на най-голямото
       действие в програмата. (Нужната промяна в чужд файл е докладвана.) */
    let who = '';
    try {
      if (typeof deps.getCurrentUser === 'function') who = deps.getCurrentUser() || '';
      if (!who) {
        const live = getDb();
        const last = live && live.prepare('SELECT user FROM audit_log WHERE COALESCE(user, \'\') != \'\' '
          + 'ORDER BY id DESC LIMIT 1').get();
        who = (last && last.user) || '';
      }
    } catch (e) {
      who = ''; // следата ще каже „(без записан служител)“ — не е повод да се спира
    }
    let out = null;
    try {
      out = new Database(stagedPath);
      const has = out.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'audit_log'").get();
      if (!has) return; // копие от толкова стара схема, че таблицата я няма — няма къде да се впише
      out.prepare('INSERT INTO audit_log (ts, user, action, detail, diff) VALUES (?, ?, ?, ?, NULL)').run(
        new Date().toISOString().slice(0, 19).replace('T', ' '),
        who,
        'Възстановяване от резервно копие',
        'ЦЯЛАТА база данни на библиотеката беше заменена с резервното копие „' + sourcePath + '“. '
        + 'Всичко, вписано след датата на това копие, вече не е в базата. '
        + (safetyPath
          ? 'Базата отпреди възстановяването е запазена в „' + safetyPath + '“'
            + (safetyEncrypted ? ' и е КРИПТИРАНА с паролата за защита на личните данни' : '')
            + ' — ако възстановяването е било по грешка, върнете се от него. '
          : 'При старта на програмата файлът на базата липсваше (или беше празен) и беше създадена нова, '
            + 'празна база — предпазно копие от нея не е правено, защото в нея нямаше нищо. ')
        + 'Този ред е вписан в САМОТО копие, за да оцелее след подмяната: редовете над него са от '
        + 'деня, в който копието е направено.'
      );
    } catch (err) {
      /* Без празен catch: възстановяването продължава, но човекът трябва да
         знае, че следата няма да го обясни — иначе липсата на ред по-късно се
         чете като „не е било възстановявано“. */
      console.error('Редът за възстановяването не можа да се впише в копието:', err.message);
      try {
        logAudit('Възстановяване от резервно копие', 'ВНИМАНИЕ: редът за възстановяването не можа да бъде '
          + 'вписан във възстановената база (' + err.message + '). Възстановяването продължава. След '
          + 'рестарта в одитната следа няма да има запис, че на тази дата базата е заменена с копието „'
          + sourcePath + '“.');
      } catch (e2) { /* следата е в базата, която точно сега се подменя */ }
    } finally {
      if (out) { try { out.close(); } catch (e) { /* връзката и без това си отива */ } }
    }
  }

  ipcMain.handle('backup:restoreFromList', /** @param {unknown} e @param {IpcArg<'backup:restoreFromList'>} arg @returns {IpcReply<'backup:restoreFromList'>} */ (e, { path: sourcePath, password }) =>
    run(() => {
      // Пътят идва от renderer-а. Приема се само ако наистина е файл от папката с
      // резервните копия — тоест нещо, което backup:list е показал; всичко друго е
      // произволен файл, инсталиран като активна база.
      if (!isInBackupsDir(sourcePath)) {
        throw new Error('Може да се възстановява само резервно копие от папката с резервните копия на програмата. '
          + 'За файл от друго място (USB, мрежов диск) ползвайте „Избери файл“.');
      }
      if (!fs.existsSync(sourcePath)) throw new Error('Файлът с резервното копие не е намерен.');
      if (isEncryptedBackup(sourcePath) && !password) return { needsPassword: true, path: sourcePath };
      performRestore(sourcePath, password);
      return { needsPassword: false };
    })
  );

  ipcMain.handle('backup:restoreBrowse', /** @param {unknown} e @param {IpcArg<'backup:restoreBrowse'>} opts @returns {IpcAsyncReply<'backup:restoreBrowse'>} */ async (e, opts) => {
    try {
      let target = opts && opts.path;
      if (target) {
        /* Второ извикване на същия handler — интерфейсът връща пътя заедно с
           паролата за криптиран файл. Приема се само път, който main процесът вече
           е одобрил: избран със системния диалог в тази сесия или от папката с
           резервните копия. Иначе „избери файл“ би бил заобиколим с обикновен низ. */
        if (!isApprovedSource(target)) {
          throw new Error('Файлът трябва да бъде избран през диалога „Избери файл“ на програмата.');
        }
      } else {
        const { canceled, filePaths } = await dialog.showOpenDialog(getMainWindow(), {
          title: 'Изберете файл с резервно копие за възстановяване',
          properties: ['openFile'],
          /* „Всички файлове“ е МАХНАТО. Този диалог не отваря файл за четене — той
             избира какво да легне НА МЯСТОТО на базата на библиотеката. Свободният
             филтър превръщаше едно невнимателно щракване (съседният PDF, .zip,
             .xlsx) в неработеща програма. Проверките в performRestore ловят и
             преименуван файл, но по-добре изобщо да не се предлага. */
          filters: [
            { name: 'Резервни копия (.db, .invbak)', extensions: ['db', 'invbak'] }
          ]
        });
        if (canceled || !filePaths[0]) return { ok: false, error: 'Отказано от потребителя.' };
        // Диалогът е нетипизиран (any); празен избор вече е върнат по-горе, тук пътят е непразен низ.
        target = /** @type {string} */ (filePaths[0]);
        dialogApprovedPaths.add(normPath(target)); // одобрено от самия потребител през диалога
      }
      const password = opts && opts.password ? String(opts.password) : '';
      if (isEncryptedBackup(target) && !password) {
        return { ok: true, data: { needsPassword: true, path: target } };
      }
      performRestore(target, password);
      return { ok: true, data: { needsPassword: false } };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  /* ---------------- Втора папка за копие (незадължителна) ----------------
     Три канала, а не едно поле в „Настройки“: пътят се избира със системния
     диалог, за да няма сгрешено написан път, който мълчаливо не работи. */
  ipcMain.handle('backup:secondFolder', /** @returns {IpcReply<'backup:secondFolder'>} */ () =>
    run(() => {
      const folder = secondBackupFolder();
      let available = null;
      if (folder) { try { available = fs.existsSync(folder); } catch (e) { available = false; } }
      return { folder, configured: !!folder, available, last: lastSecondCopy, canConfigure: typeof updateConfig === 'function' };
    })
  );
  ipcMain.handle('backup:chooseSecondFolder', /** @returns {IpcAsyncReply<'backup:chooseSecondFolder'>} */ async () => {
    try {
      if (typeof updateConfig !== 'function') {
        throw new Error('Тази версия на програмата не може да запише настройката за втора папка.');
      }
      const { canceled, filePaths } = await dialog.showOpenDialog(getMainWindow(), {
        title: 'Изберете втора папка за резервните копия (USB, външен диск или мрежов дял)',
        properties: ['openDirectory', 'createDirectory']
      });
      if (canceled || !filePaths[0]) return { ok: false, error: 'Отказано от потребителя.' };
      const folder = filePaths[0];
      /* Втората папка ВЪТРЕ в първата не пази от нищо — целият смисъл е копието
         да оцелее, когато дискът с базата си отиде. */
      if (normPath(folder) === normPath(backupsDir()) || normPath(folder) === normPath(resolveDbDir())) {
        return { ok: false, error: 'Изберете папка на ДРУГ диск (USB, външен диск, мрежов дял). '
          + 'Втора папка до самата база не пази от нищо — един повреден диск отнася и базата, и копията.' };
      }
      if (!updateConfig((cfg) => { cfg.backupFolder2 = folder; })) {
        return { ok: false, error: 'Настройките (config.json) не можаха да бъдат записани, затова втората папка '
          + 'НЕ беше запомнена. Копията продължават да се правят в папката до базата.' };
      }
      logAudit('Резервно копие', 'зададена е втора папка за резервните копия: ' + folder);
      // Веднага дублира последното копие, за да не се чака до утре сутринта.
      const last = lastAutoBackup && lastAutoBackup.path && fs.existsSync(lastAutoBackup.path)
        ? lastAutoBackup.path : null;
      if (last) mirrorToSecondFolder(last);
      return { ok: true, data: { folder, copied: last ? !!(lastSecondCopy && lastSecondCopy.ok) : false } };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });
  ipcMain.handle('backup:clearSecondFolder', /** @returns {IpcReply<'backup:clearSecondFolder'>} */ () =>
    run(() => {
      if (typeof updateConfig !== 'function') {
        throw new Error('Тази версия на програмата не може да промени настройката за втора папка.');
      }
      if (!updateConfig((cfg) => { delete cfg.backupFolder2; })) {
        throw new Error('Настройките (config.json) не можаха да бъдат записани — втората папка остава зададена.');
      }
      lastSecondCopy = null;
      logAudit('Резервно копие', 'втората папка за резервните копия е премахната');
      return true;
    })
  );

  /* doBackupTo СЕ ИЗНАСЯ (v2.4.64).
     =====================================================================
     Редът „запиши настрани (.tmp) → провери копието → преименувай“ е една от
     малкото последователности в програмата, които НЕ бива да съществуват на две
     места: при прекъсване по средата разликата между правилния и „почти
     правилния“ ред е файл с име на редовно копие и съдържание на половин база.
     „Изтриване на всички данни“ (handlers/reset.js) прави задължително копие,
     преди да изпразни базата, и дотук трябваше да преписва тази
     последователност у себе си. Оттук нататък я ВИКА — същата функция, същата
     проверка, същото атомарно преименуване. */
  /* ИЗЧЕЗНАЛА ИЛИ ПРАЗНА БАЗА ПРИ НАЛИЧНИ КОПИЯ (v2.4.71, кръг 45, С2) — двете
     функции, с които main.js пита при старта. Правилото „кое копие е здраво“
     остава тук (sqliteProblem), а main.js само показва въпроса.
     findStartupBackups() — колко копия има и кое е НАЙ-НОВОТО ЗДРАВО. Проверяват
     се отгоре надолу само докато се намери здраво (дълбоката проверка е ~0,1 s
     на файл — не си струва да се пуска на всичките 60). Криптираното не може да
     се провери без парола: ако то е най-новото, се казва, и възстановяването
     минава през аварийния екран, където има поле за паролата. */
  function findStartupBackups() {
    let dir;
    try { dir = backupsDir(); } catch (e) { return { count: 0, newest: null, newestHealthy: null, dir: null }; }
    let files = [];
    try {
      files = fs.readdirSync(dir).filter(f => /\.(db|invbak)$/.test(f)).map(f => {
        const full = path.join(dir, f);
        let st = null;
        try { st = fs.statSync(full); } catch (e) { st = null; }
        return st ? { name: f, path: full, mtime: st.mtimeMs, size: st.size, encrypted: isEncryptedBackup(full) } : null;
      }).filter(Boolean).sort((a, b) => b.mtime - a.mtime);
    } catch (e) {
      console.error('Папката с копията не се прочете при старта:', e.message);
      files = [];
    }
    let newestHealthy = null;
    const skipped = [];
    for (const b of files) {
      if (b.size === 0) { skipped.push(b.name + ' (празен файл)'); continue; }
      if (b.encrypted) { newestHealthy = b; break; } // проверява се при възстановяването, с паролата
      const problem = sqliteProblem(b.path, { quick: true });
      if (!problem) { newestHealthy = b; break; }
      skipped.push(b.name + ' (' + problem + ')');
    }
    return { count: files.length, newest: files[0] || null, newestHealthy, skipped, dir };
  }
  /* „Започни с празна база“ е казано изрично — копията, които са в папката в
     този миг, се пазят от изчистването до края на сесията (виж protectedFromPrune). */
  function confirmEmptyStart() {
    try {
      for (const f of fs.readdirSync(backupsDir())) if (f.startsWith('auto-')) protectedFromPrune.add(f);
    } catch (e) { console.error('Списъкът с копията за пазене не се прочете:', e.message); }
    return protectedFromPrune.size;
  }
  /* Възстановяване на избрано копие от папката — същият път като
     backup:restoreFromList (проверки, предпазно копие, подмяна, рестарт). */
  function restoreFromBackupsDir(sourcePath, password, opts) {
    if (!isInBackupsDir(sourcePath)) throw new Error('Копието трябва да е в папката с резервните копия.');
    performRestore(sourcePath, password || '', opts);
  }

  return { autoBackupIfNeeded, startAutoBackupTimer, stopAutoBackupTimer, backupBeforeQuit,
    checkDbFile: sqliteProblem, doBackupTo,
    // v2.4.71 (кръг 45): С17 — състоянието отпреди отварянето; С2 — изчезнала база при налични копия.
    noteDbStateBeforeOpen, noteCleanClose, findStartupBackups, confirmEmptyStart, restoreFromBackupsDir };
};
