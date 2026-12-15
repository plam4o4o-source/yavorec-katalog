// Периодика — извадени от main.js в отделен модул (Фаза 4, стъпка 26).
// Зависи само от getDb, run, logAudit, today. countOverduePeriodicals се връща
// обратно към main.js, за да го подаде на handlers/dashboard.js — виж коментара
// там (Koha: serials — prediction pattern, силно облекчен за мащаба на една
// читалищна библиотека: само следващата очаквана дата, без пълен календар от
// предвидени броеве и без рекламации).
const { isValidIsoDate, rowFingerprint, assertUnchanged } = require('../security-utils');
/* Т. 6 (v2.4.96): отпечатък на картона на изданието — виж periodicals:update. */
const periodicalRev = (row) => rowFingerprint(row, Object.keys(row).sort());
// Ключовете на фонда се пишат на едно място — виж db/fund-sql.js.
const F = require('../db/fund-sql');

/* КИРИЛИЦАТА В SQL (v2.4.65, находка А12) — същият регистър, който краеведските
   модули вече имат (handlers/chronicle.js, persons.js, analytics.js, links.js).
   ПЪЛНАТА бележка защо е нужен изобщо стои в handlers/chronicle.js; накратко:
   SQLite сгъва регистъра САМО за латиница, затова „ТРУД“ = „труд“ не важи в
   базата, а важи в главата на всеки, който гледа картотеката.
   `bgsqueeze` е второто, което тук трябва: свиване на вътрешните интервали и
   отрязване на крайните. „Труд  вестник“ (два интервала, от копиране) и „Труд
   вестник“ са едно заглавие за библиотекаря, а за базата не са.
   Двете се регистрират на СЪЩАТА връзка, на която ги регистрират и краеведските
   модули — better-sqlite3 приема повторното определяне със същото тяло, а
   WeakSet-ът пази от излишната работа при всяко отваряне на картотеката. */
const PER_FN_READY = new WeakSet();
function ensurePeriodicalFunctions(db) {
  if (PER_FN_READY.has(db)) return db;
  db.function('bglower', (s) => (s == null ? null : String(s).toLowerCase()));
  db.function('bgsqueeze', (s) => (s == null ? null : String(s).trim().replace(/\s+/g, ' ')));
  PER_FN_READY.add(db);
  return db;
}
/* Ключът на заглавието — едно и също изражение и от двете страни на сравнението:
   в JavaScript за входа, през SQL функциите за вече записаното. */
function titleKey(s) {
  return String(s == null ? '' : s).trim().replace(/\s+/g, ' ').toLowerCase();
}

/** @param {any} ipcMain @param {HandlerDeps} deps */
module.exports = function registerPeriodicalsHandlers(ipcMain, deps) {
  const { getDb, run, logAudit, today } = deps;

  /* Три зависимости, които main.js подава на този модул от v2.4.56 нататък.
     Домейнът дотук нямаше нужда от тях — беше затворен свят без нито един ред
     във фонда. Инвентирането на годишен комплект създава ИСТИНСКИ ред в `books`
     и оттам нататък има:
       • yearOf — за проверката „годината не е от бъдещето“;
       • checkRecordLimit — лимитът на записите от „Настройки“ → „Ограничения“;
         без него точно този път щеше да е единствената врата във фонда, която
         лимитът не пази;
       • scheduleCatalogWrite — новият документ е видим в публичния онлайн
         каталог и katalog.json трябва да се пренапише.
     Всяка от трите се взима от deps, ако е подадена, и иначе пада към
     равностоен местен заместител, за да работи модулът и самостоятелно (както
     в тестовете). Резервният вариант на checkRecordLimit повтаря правилото от
     handlers/books.js нарочно и с ясно съзнание: по-добре повторена проверка,
     отколкото заобиколен лимит. Правилното решение е main.js да подаде и трите
     — описано е в доклада, защото main.js се пипа от друг в момента. */
  const yearOf = deps.yearOf || ((d) => String(d || today()).slice(0, 4));
  const scheduleCatalogWrite = deps.scheduleCatalogWrite || (() => {});
  const checkRecordLimit = deps.checkRecordLimit || ((kind) => {
    if (kind !== 'books') return;
    const s = getDb().prepare('SELECT limit_books FROM settings WHERE id = 1').get() || {};
    const limit = parseInt(s.limit_books, 10) || 0;
    if (limit <= 0) return;
    const n = getDb().prepare('SELECT COUNT(*) AS n FROM books').get().n;
    if (n >= limit) {
      throw new Error('Достигнат е зададеният лимит от ' + limit + ' документи във фонда. '
        + 'Увеличете или премахнете лимита в „Настройки“ → „Ограничения“, за да добавяте нови записи.');
    }
  });

  /* Одит v2.4.29: създаването нормализираше празните полета до NULL, а редакцията
     подаваше формата сурова — издание с периодичност „—“ (freq = NULL) не можеше
     да се редактира изобщо: селектът праща '', тригерът за номенклатурата го отказва
     („Непозната стойност за periodicals.freq“) дори при поправка само на заглавието.
     Един и същ вид запис по двата пътя. */
  function periodicalPayload(p) {
    const title = String(p.title || '').trim();
    if (!title) throw new Error('Заглавието на изданието е задължително.');
    const nz = (v) => (v == null || String(v).trim() === '' ? null : String(v).trim());
    return { title, freq: nz(p.freq), publisher: nz(p.publisher), issn: normalizeIssn(nz(p.issn)), department: nz(p.department), note: nz(p.note),
      language: languageOf(p) };
  }
  /* ЕЗИКЪТ НА ИЗДАНИЕТО (v2.4.71, находка Д2 от кръг 45).
     =====================================================================
     (а) ДОТУК картонът на изданието нямаше поле „Език“, а годишният комплект се
     вписваше в `books` без език (виж INSERT-а в periodicalVolumes:register).
     Дневникът, Раздел Б, разпределя всяко заемане по език — и заетият „Труд,
     2025“ отиваше в колона „Език — други“ (тестер, a1-periodika.js: 1 заемане на
     български вестник → b_lang_bg 0, b_lang_other 1).
     (б) Раздел Б е официалният месечен формуляр, от който се сглобява годишният
     отчет към регионалната библиотека: всеки абонамент за български вестник
     излизаше като чуждоезично заемане, всеки месец.
     (в) Езикът се пази в картона на изданието (колона от миграция 19) и се
     ПРЕНАСЯ в реда на комплекта при инвентирането — така Дневникът, КДБФ
     („Фонд по езици“) и справките го четат оттам, откъдето четат всеки документ,
     без нито един от тях да се пипа. По подразбиране е „български“: така е
     почти всеки абонамент на читалище, а формата го показва избран, тоест
     изборът е видим, не скрит. `undefined` (стар екран или внос, който не знае за
     полето) при РЕДАКЦИЯ значи „не пипай“, не „изтрий“. */
  function languageOf(p) {
    if (p.language === undefined) return undefined;
    const v = p.language == null ? '' : String(p.language).trim();
    return v || 'български';
  }

  /* ISSN СЕ ПРОВЕРЯВА НА ВХОДА (одит v2.4.61, находка 3).
     =====================================================================
     ДОТУК полето влизаше каквото е написано: „12345“, „1313-771“, „ISSN
     1313-7719“ — всичко се записваше. Полето обаче не е украса: по ISSN се
     разпознава изданието в заявката към доставчика на абонамента, в
     аналитичното описание на статия и при всяко сверяване със списъка на
     регионалната библиотека. Сгрешен ISSN значи заявка за друго издание или
     „няма такова“ — а в картона на читалището грешката остава години.
     ISO 3297 определя ЕДИН формат: осем знака NNNN-NNNC, където последният е
     контролна цифра (може да е „X“ = 10), сметната по тегла 8…2 по модул 11.
     Тоест почти всяка печатна грешка се улавя още при въвеждането — затова се
     проверява ТУК, в обработчика: през него минават и формата, и вносът, и
     второто работно място.
     Разделителното тире се ДОБАВЯ, ако липсва („13137719“ → „1313-7719“), и
     интервалите/представката „ISSN“ се махат: библиотекарката преписва от
     главата на вестника, а не от каталожен запис. Празно поле остава празно —
     ISSN не е задължителен (много читалищни бюлетини нямат). */
  function issnCheckDigit(first7) {
    let sum = 0;
    for (let i = 0; i < 7; i++) sum += parseInt(first7[i], 10) * (8 - i);
    const rest = sum % 11;
    const c = (11 - rest) % 11;
    return c === 10 ? 'X' : String(c);
  }
  function normalizeIssn(raw) {
    if (raw == null) return null;
    const cleaned = String(raw).trim()
      .replace(/^ISSN[\s:]*/i, '')      // преписано от главата на изданието заедно с думата
      .replace(/[‐-―]/g, '-') // тирета от текстообработка (‐ – —) вместо обикновено
      .replace(/\s+/g, '');
    if (!cleaned) return null;
    const compact = cleaned.replace(/-/g, '').toUpperCase();
    if (!/^\d{7}[\dX]$/.test(compact)) {
      throw new Error('ISSN „' + String(raw).trim() + '“ не е във формат по ISO 3297 — очакват се осем знака '
        + '(четири цифри, тире, три цифри и контролен знак), напр. 1313-7719. Ако изданието няма ISSN, оставете полето празно.');
    }
    const expected = issnCheckDigit(compact);
    if (compact[7] !== expected) {
      throw new Error('ISSN „' + compact.slice(0, 4) + '-' + compact.slice(4) + '“ има грешен контролен знак '
        + '(по ISO 3297 последният знак трябва да е „' + expected + '“). Сверете го с главата на изданието — '
        + 'най-често е разменена цифра.');
    }
    return compact.slice(0, 4) + '-' + compact.slice(4);
  }

  /* ЕДНО ИЗДАНИЕ — ЕДИН КАРТОН (одит v2.4.61, находка 2).
     =====================================================================
     ДОТУК periodicals:create вмъкваше безусловно. Второ натискане на „Запиши“,
     второ работно място или просто забравено заглавие даваха ВТОРИ картон
     „Труд“ — и оттам нататък броевете се разпръсват между двата: кардексът на
     единия показва 120 броя, на другия 180, сборът за годината и на двата е
     грешен, а годишният комплект се инвентира по погрешния. За проверката това
     е неразрешимо: няма по какво да се познае кой картон е „истинският“.
     Затова повторението се отказва — и по ЗАГЛАВИЕ (без значение на главни и
     малки букви), и по ISSN, който е международният идентификатор на изданието
     и по определение е уникален.
     ПОПРАВКА v2.4.65 (находка А12): дотук сравнението беше
     `trim(title) = ? COLLATE NOCASE` и СГЪВАШЕ РЕГИСТЪРА САМО ЗА ЛАТИНИЦА —
     това е документирано поведение на SQLite (вграденото NOCASE знае единствено
     ASCII). Тоест латиницата се пазеше правилно („Trud“ отказваше „TRUD“), а
     кирилицата — не: „Труд“, „ТРУД“ и „труд“ влизаха като ТРИ отделни картона в
     една и съща картотека. Точно случаят, срещу който е писана цялата проверка,
     минаваше през нея, защото е на български.
     Свиването на интервалите, което коментарът обещаваше дословно, също липсваше
     в кода: `trim()` маха само крайните интервали, а „Труд  вестник“ (два
     интервала — от копиране от сайт или от двойно натиснат клавиш) оставаше
     различно заглавие от „Труд вестник“.
     ПОСЛЕДИЦАТА ЗА БИБЛИОТЕКАТА: броевете се разпръсват между картоните и сборът
     на цените за годината става грешен — а именно той се предлага (и почти
     винаги се приема) за цена на годишния комплект в инвентарната книга по
     чл. 16. Тоест кирилското име на вестника водеше до сгрешена стойност на
     документ в официален регистър.
     Оттук нататък и двете страни минават през един и същ ключ: свити интервали
     (bgsqueeze) и малки букви през JavaScript-ското toLowerCase (bglower), което
     знае кирилицата. Ключът се пресмята в SQL, а не се пази в колона — при
     десетки заглавия в една читалищна картотека пълният обход е под милисекунда,
     а нова колона значи миграция на схемата.
     Съзнателно НЕ се отказва издание със същото заглавие, но различен ISSN
     („Труд“ в-к и сп. „Труд и право“ са различни заглавия; два различни в-ка с
     едно име обаче са рядкост, за която остава забележката) — отказът казва кой
     е заварените запис, за да може библиотекарят да отиде при него. */
  function assertNoDuplicate(db, row, selfId) {
    const id = selfId == null ? -1 : selfId;
    /* Ключът се смята и от двете страни: входът вече е изчистен от
       periodicalPayload(), но в базата може да има заварено заглавие с интервали
       отпред, отзад или удвоени по средата (внос от стар файл) — за библиотекаря
       „Труд “, „труд“ и „Труд  вестник“ не са нови издания. */
    ensurePeriodicalFunctions(db);
    const same = db.prepare('SELECT id, title, issn FROM periodicals WHERE id <> ? AND bglower(bgsqueeze(title)) = ?')
      .get(id, titleKey(row.title));
    if (same) {
      throw new Error('Издание със заглавие „' + same.title + '“ вече е заведено в картотеката'
        + (same.issn ? ' (ISSN ' + same.issn + ')' : '') + '. Два картона за едно издание разпръсват броевете '
        + 'между тях и сборът за годината става грешен. Отворете съществуващия картон или сменете заглавието '
        + '(напр. с годината или с изданието: „Труд (в-к)“).');
    }
    if (row.issn) {
      const byIssn = db.prepare('SELECT id, title FROM periodicals WHERE id <> ? AND issn = ?').get(id, row.issn);
      if (byIssn) {
        throw new Error('ISSN ' + row.issn + ' вече е записан на „' + byIssn.title + '“. ISSN е международният номер '
          + 'на изданието и е един — ако това е същото издание, вписвайте броевете в неговия картон; '
          + 'ако е друго издание, проверете ISSN-а.');
      }
    }
  }

  // Периодичност → SQLite модификатор на date(), за да се пресметне следващият
  // очакван брой от датата на последния постъпил. Стойностите съвпадат с
  // PER_FREQ в src/views/core.js. „нередовно“ (и всяка непозната стойност,
  // напр. празно поле) умишлено остават без предвиждане — за издание с
  // непостоянна периодичност изчислена „закъснялост“ би била само шум.
  /* „ЕЖЕДНЕВНО“ (одит v2.4.61, находка 1).
     =====================================================================
     ДОТУК най-често срещаната периодика в едно читалище — ежедневният вестник
     („Труд“, „24 часа“, „Телеграф“) — нямаше своя стойност: списъкът започваше
     от „седмично“. Библиотекарката имаше два избора и двата грешни:
       • „нередовно“ — предвиждане изобщо не се прави, тоест таблото НИКОГА не
         казва, че липсва брой. А точно при ежедневника това е най-важно: един
         пропуснат ден се забелязва само ако някой го каже, и се рекламира в
         дните, докато доставчикът още може да го достави;
       • „седмично“ — предвиждането е винаги с шест дни назад, тоест всеки
         нормално доставен вестник свети като „закъснял“ и предупреждението
         бързо спира да се чете.
     Стойността се добавя на ТРИТЕ места, които трябва да си съвпадат: тук
     (изчислението), PER_FREQ в src/views/core.js (изборът във формата) и
     тригера за номенклатурата в db/enum-triggers.js (базата). Тригерите се
     пресъздават от миграция в main.js — иначе вече работеща база продължава да
     отказва новата стойност със „Непозната стойност за periodicals.freq“. */
  const FREQ_INTERVAL = {
    'ежедневно': { days: 1 },
    'седмично': { days: 7 },
    'двуседмично': { days: 14 },
    'месечно': { months: 1 },
    'тримесечно': { months: 3 },
    'полугодишно': { months: 6 },
    'годишно': { months: 12 }
  };

  /* Прибавя месеци към дата, като ПРИТИСКА резултата към последния ден на
     целевия месец. Иначе SQLite прелива: date('2026-01-31','+1 month') връща
     '2026-03-03', а не 28 февруари — за месечно списание с брой от 31-ви
     февруари просто изчезва от предвиждането и закъснението се отчита с три
     дни закъснение. Проверено в самия SQLite:
       31.01 + 1 месец  → 2026-03-03 (вярно: 2026-02-28)
       31.03 + 1 месец  → 2026-05-01 (вярно: 2026-04-30)
       29.02 + 1 година → 2025-03-01 (вярно: 2025-02-28)
     Затова се взема по-ранната от двете: „наивното“ събиране и последния ден
     на целевия месец. */
  function addMonths(db, dateStr, n) {
    // Датата се подава два пъти с обикновени „?“ — better-sqlite3 не приема
    // повторно ползван номериран параметър (?1) заедно с позиционно подаване.
    return db.prepare(`SELECT MIN(date(?, ?), date(?, 'start of month', ?, '-1 day')) AS d`)
      .get(dateStr, '+' + n + ' months', dateStr, '+' + (n + 1) + ' months').d;
  }

  // p = { freq, last_issue_date }. Връща следващата очаквана дата (или null,
  // ако freq не е предвидим или изданието още няма нито един вписан брой) и
  // броя дни закъснение (0, ако не е закъсняло или не е предвидимо). Датата
  // на „днес“ идва от инжектираното today() (никога date('now') пряко тук),
  // за да е резултатът тестваем с фиксирана дата — виж правилото в
  // docs/ARCHITECTURE.md.
  function periodicalPrediction(p) {
    const iv = FREQ_INTERVAL[p.freq];
    if (!iv || !p.last_issue_date) return { next_expected: null, issue_overdue_days: 0 };
    const db = getDb();
    const expected = iv.days
      ? db.prepare('SELECT date(?, ?) AS d').get(p.last_issue_date, '+' + iv.days + ' days').d
      : addMonths(db, p.last_issue_date, iv.months);
    // Повредена/непразна, но невалидна дата в базата → date() връща NULL; тогава
    // няма предвиждане, вместо да се смята закъснение спрямо нищо.
    if (!expected) return { next_expected: null, issue_overdue_days: 0 };
    const diff = db.prepare('SELECT CAST(julianday(?) - julianday(?) AS INTEGER) AS d').get(today(), expected).d;
    return { next_expected: expected, issue_overdue_days: Math.max(0, diff || 0) };
  }

  // Брой издания, за които е минал повече от очаквания интервал без нов
  // постъпил брой — за таблото ("За днес"). Само предвидимите (freq в
  // FREQ_INTERVAL) с поне един вписан брой участват.
  function countOverduePeriodicals() {
    const rows = getDb().prepare(`
      SELECT p.freq, (SELECT MAX(date) FROM periodical_issues i WHERE i.periodical_id = p.id) AS last_issue_date
      FROM periodicals p WHERE p.freq IS NOT NULL
    `).all();
    let n = 0;
    for (const p of rows) if (periodicalPrediction(p).issue_overdue_days > 0) n++;
    return n;
  }

  /* ---------------- Годишни комплекти (инвентиране на периодиката) ----------------
     Миграцията стои ТУК, а не в ensureColumns() на main.js, по вече установения в
     проекта образец (виж ensureLoanActColumn в handlers/deaccession-acts.js):
     модулът трябва да работи и зареден самостоятелно (тестове, бъдещо второ
     работно място), а `CREATE TABLE IF NOT EXISTS` + `CREATE UNIQUE INDEX IF NOT
     EXISTS` са идемпотентни по конструкция — база, която вече работи, не се пипа
     и нито един съществуващ ред не се променя.
     ВАЖНО за вече работещите бази: тази миграция НЕ инвентира нищо със задна дата.
     Изкушението е голямо („нека програмата навакса пропуснатото“), но резултатът
     би бил хиляди нови реда в `books` с днешна дата на вписване — тоест хиляди
     ФАЛШИВИ постъпления в КДБФ Част № 1 за текущата година и годишен отчет, който
     не отговаря на нито един първичен документ. Инвентирането е изрично действие
     на библиотекаря, за изрично избрана година, с изрична партида.
     Проверката се помни за връзката (както в deaccession-acts.js), за да не се
     плаща PRAGMA/DDL при всяко отваряне на кардекс. */
  let volumesTableChecked = null;
  function ensureVolumesTable(db) {
    if (volumesTableChecked === db) return;
    db.exec(`
      CREATE TABLE IF NOT EXISTS periodical_volumes (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        periodical_id INTEGER NOT NULL REFERENCES periodicals(id) ON DELETE CASCADE,
        year          TEXT NOT NULL,
        book_id       INTEGER REFERENCES books(id) ON DELETE SET NULL,
        issue_count   INTEGER,
        issue_sum     REAL,
        created_at    TEXT DEFAULT (datetime('now'))
      );
      CREATE UNIQUE INDEX IF NOT EXISTS idx_per_vol_year ON periodical_volumes(periodical_id, year);
      CREATE INDEX IF NOT EXISTS idx_per_vol_book ON periodical_volumes(book_id);
    `);
    volumesTableChecked = db;
  }

  /* Годините на едно издание, така както ги вижда библиотекарят в кардекса:
     всяка година, за която има поне един вписан брой, ПЛЮС всяка вече инвентирана
     година (втората половина не е излишна — броевете на стар комплект може по-късно
     да бъдат изтрити или изданието да е инвентирано за година, чиито броеве идват
     по-късно; годината не бива да изчезва от картона само защото кардексът е празен).
     `substr(i.date,1,4)` е същото четене на година, което ползва и handlers/kdbf.js
     върху register_date — един и същ речник за едни и същи данни.
     Редът с book_id IS NULL (изтрит картон — ON DELETE SET NULL) СЕ ВРЪЩА, но без
     инвентарен номер: за интерфейса той е „неинвентирана година“ и бутонът отново
     работи. Виж дългата бележка в db/schema.sql защо връзката е SET NULL. */
  /* ГОДИНАТА НА КОМПЛЕКТА, НЕ ГОДИНАТА НА ПОСТЪПВАНЕ (v2.4.69, Л2).
     =====================================================================
     ДОТУК всеки брой се слагаше в годишния комплект по `substr(i.date, 1, 4)`,
     а `date` е ДАТАТА НА ПОСТЪПВАНЕ. Измерено (тестер № 6, s3-periodika.js):
     бр. 250 на „Труд“ от 31.12.2025, получен на 03.01.2026, влизаше в
     комплекта за 2026 г. — с цената си, — а комплектът за 2025 г. оставаше с
     един брой по-малко. При ежедневник това става ВСЕКИ януари, а сборът на
     годината е цената на комплекта в инвентарната книга (чл. 16) и в КДБФ.
     Физически броят е подвързан с 2025 г. — регистърът трябва да казва същото.
     Миграция 18 (main.js) добави `volume_year` и попълни заварените с годината
     на датата — тоест за старите данни нищо не се мести. Новите броеве носят
     годината, избрана във формата (по подразбиране — годината на датата).
     COALESCE пази реда, ако някой ред все пак е без `volume_year` (внос от стар
     файл, второ работно място на стара версия): тогава важи старото четене.
     Изразът е ЕДИН и се ползва навсякъде, където броеве се групират по година:
     годишните комплекти, изборът на година в кардекса, инвентирането, триенето. */
  const VOL_YEAR = "COALESCE(CAST(i.volume_year AS TEXT), substr(i.date, 1, 4))";
  function volumeRows(db, periodicalId, title) {
    ensureVolumesTable(db);
    /* ПРИЗРАЧНАТА ГОДИНА СЕ ЧИСТИ (одит v2.4.61, находка 8).
       =====================================================================
       ДОТУК: комплект, инвентиран по погрешка и после изтрит от „Фонд“,
       оставяше зад себе си ред в periodical_volumes с book_id IS NULL (връзката
       е ON DELETE SET NULL). Заявката отдолу връща и такива редове — и годината
       оставаше в кардекса ЗАВИНАГИ като „не е инвентиран“ с нула броя, без нито
       един брой зад себе си и без начин да бъде махната от интерфейса.
       Библиотекарката вижда година, която не съществува, до края на живота на
       базата, и при всяко отваряне се чуди какво не е довършила.
       ЗАЩО ИЗТРИВАНЕТО Е БЕЗОПАСНО: ред с book_id IS NULL не носи НИЩО — снимките
       issue_count/issue_sum описват документ, който вече не е във фонда, самата
       година, ако има броеве, идва от `periodical_issues`, а следата от
       създаването и изтриването на документа стои в одитния дневник. Тоест
       редът не е данни, а остатък.
       Чисти се при ЧЕТЕНЕ на кардекса (тоест лениво, когато някой все пак
       погледне), със запис в следата — за да не изглежда като че годината е
       изчезнала сама. */
    const ghosts = db.prepare('SELECT id, year FROM periodical_volumes WHERE periodical_id = ? AND book_id IS NULL')
      .all(periodicalId);
    if (ghosts.length) {
      const del = db.prepare('DELETE FROM periodical_volumes WHERE id = ?');
      for (const g of ghosts) {
        del.run(g.id);
        logAudit('Изчистена връзка към изтрит годишен комплект',
          '„' + (title || '—') + '“ за ' + g.year + ' г. — документът във фонда е изтрит, '
          + 'затова годината вече не се води инвентирана и може да бъде инвентирана отново');
      }
    }
    return db.prepare(`
      SELECT y.year AS year,
             (SELECT COUNT(*) FROM periodical_issues i
               WHERE i.periodical_id = @pid AND ${VOL_YEAR} = y.year) AS issue_count,
             (SELECT COALESCE(SUM(i.price), 0) FROM periodical_issues i
               WHERE i.periodical_id = @pid AND ${VOL_YEAR} = y.year) AS issue_sum,
             v.id AS volume_id, v.book_id, v.issue_count AS registered_issue_count,
             b.inv_number, b.register_date, b.price AS volume_price, b.status,
             b.deaccession_date, a.no AS acq_no, a.year AS acq_year
      FROM (
        SELECT DISTINCT ${VOL_YEAR} AS year FROM periodical_issues i
          WHERE i.periodical_id = @pid AND (i.volume_year IS NOT NULL OR (i.date IS NOT NULL AND i.date <> ''))
        UNION
        SELECT year FROM periodical_volumes WHERE periodical_id = @pid
      ) y
      LEFT JOIN periodical_volumes v ON v.periodical_id = @pid AND v.year = y.year
      LEFT JOIN books b ON b.id = v.book_id
      LEFT JOIN acquisitions a ON a.id = b.acquisition_id
      WHERE y.year IS NOT NULL AND y.year <> ''
      ORDER BY y.year DESC
    `).all({ pid: periodicalId });
  }

  ipcMain.handle('periodicals:list', /** @returns {IpcReply<'periodicals:list'>} */ () =>
    run(() => {
      const db = getDb();
      ensureVolumesTable(db);
      /* `volume_count` е новата колона „Инвентирани комплекти“ в списъка. Не е
         украса: тя е единственото място, където библиотекарят вижда с един поглед
         кои заглавия влизат в отчета за фонда и кои още не — а именно това
         разминаване се оказа системната грешка. Брои се само комплект с ЖИВ картон
         (b.id IS NOT NULL), защото ред с book_id IS NULL значи изтрит документ, а
         той не е във фонда и не бива да се показва като инвентиран. */
      /* ОТЧИСЛЕНИТЕ НЕ СЕ БРОЯТ (одит v2.4.61, находка 15).
         Дотук условие за състоянието нямаше, тоест комплект, отчислен с акт по
         чл. 35, продължаваше да се брои в колоната „Инвентирани комплекти“ —
         а подсказката на нулата в същата колона гласи дословно „това издание не
         влиза в КДБФ и в отчета за фонда“. Тоест колоната се чете като „във
         фонда“ и точно това твърдеше за заглавие, чийто ЕДИНСТВЕН комплект вече
         е излязъл от фонда: 1 вместо предупредителната нула. Библиотекарката
         вижда „отчетено“ там, където няма нищо.
         Сверява се и по status, и по deaccession_date: първото е състоянието на
         картона, второто е фактът на акта, а анулирането на акт (revokeAct в
         handlers/deaccession-acts.js) връща и двете — така редът се брои отново,
         щом документът се върне във фонда.
         Състоянието се пита през ОБЩИЯ ключ fundByStatus от db/fund-sql.js
         (поправка след прегледа на кръга). Първият вариант написа условието
         наново като `b.status <> 'отчислен'`, а то е NULL-небезопасно: за ред с
         NULL състояние (внесени данни, никога отваряни) сравнението дава NULL,
         редът изпада и колоната показва предупредителната нула — „това издание не
         влиза в КДБФ“ — за комплект, който си е във фонда и влиза. Точно този
         капан е описан в db/fund-sql.js и заради него двата ключа се пишат на
         едно място. */
      const rows = db.prepare(`
        SELECT p.*, (SELECT COUNT(*) FROM periodical_issues i WHERE i.periodical_id = p.id) AS issue_count,
               (SELECT MAX(date) FROM periodical_issues i WHERE i.periodical_id = p.id) AS last_issue_date,
               (SELECT COUNT(*) FROM periodical_volumes v JOIN books b ON b.id = v.book_id
                 WHERE v.periodical_id = p.id AND ${F.fundByStatus} AND b.deaccession_date IS NULL) AS volume_count
        FROM periodicals p ORDER BY p.title
      `).all();
      for (const p of rows) Object.assign(p, periodicalPrediction(p));
      return rows;
    })
  );
  /* КАРДЕКСЪТ СЕ ОТВАРЯ ПО ГОДИНА (одит v2.4.61, находка 6).
     =====================================================================
     ДОТУК periodicals:get връщаше ВСИЧКИ броеве на изданието наведнъж, а
     прозорецът ги чертаеше до един — в кутия с превъртане 240 px, и наново след
     ВСЯКО „Добави брой“ и всяко „×“. За ежедневник това са 300 реда след първата
     година, 900 след третата, 3000 след десетата: всяко вписване на днешния
     вестник пречертава цялата история на изданието. Измерено в сценария:
     302 реда се чертаят за секунди, но растежът е линеен и няма таван.
     По-лошото е работното: за да се намери „бр. 117“, няма нито страници, нито
     филтър, нито търсене — само превъртане.
     ЗАЩО ИМЕННО ПО ГОДИНА: кардексът на хартия Е по година (един картон на
     година), комплектът се подвързва по година, и точно година се пита при
     всяка проверка („има ли пълен комплект за 2025 г.“). Годината е и единственият
     разрез, който не изисква от библиотекаря да знае нищо предварително.
     По подразбиране се отваря ТЕКУЩАТА година — в нея се работи всеки ден. Ако
     в нея още няма нито един брой, а по-стари има (издание, чийто абонамент е
     прекратен), се отваря последната година с броеве: празен кардекс при налична
     история изглежда като изгубени данни.
     `issue_total`/`issue_years` се връщат винаги, за да може прозорецът да каже
     „показани N от M“ — числото М е това, което дотук се чертаеше. */
  const YEAR_ALL = 'всички';
  // Годината на КОМПЛЕКТА (v2.4.69, Л2 — виж VOL_YEAR по-горе), не на постъпването.
  const issueYearExpr = "COALESCE(CAST(i.volume_year AS TEXT), NULLIF(substr(i.date, 1, 4), ''), '—')";
  function resolveIssueYear(db, id, asked) {
    const years = db.prepare(`SELECT ${issueYearExpr} AS year, COUNT(*) AS n
      FROM periodical_issues i WHERE i.periodical_id = ? GROUP BY 1 ORDER BY 1 DESC`).all(id);
    const want = asked == null ? '' : String(asked).trim();
    if (want === YEAR_ALL) return { year: YEAR_ALL, years };
    if (/^\d{4}$/.test(want) || (want === '—' && years.some(y => y.year === '—'))) return { year: want, years };
    const cur = String(yearOf());
    if (!years.length || years.some(y => y.year === cur)) return { year: cur, years };
    /* Издание без броеве в текущата година се отваря на последната, в която има —
       празен картон при налична история изглежда като изгубени данни. Броевете без
       дата (внесени от стар файл) стоят в кошчето „—“ и НЕ стават подразбиращ се
       изглед: то е за поправяне, не за ежедневна работа. */
    const dated = years.filter(y => /^\d{4}$/.test(y.year));
    return { year: (dated[0] || years[0]).year, years };
  }
  ipcMain.handle('periodicals:get', /** @param {unknown} e @param {IpcArg<'periodicals:get'>} id @param {IpcArg<'periodicals:get', 1>} [opts] @returns {IpcReply<'periodicals:get'>} */ (e, id, opts) =>
    run(() => {
      const db = getDb();
      const p = db.prepare('SELECT * FROM periodicals WHERE id = ?').get(id);
      if (!p) return null;
      p._rev = periodicalRev(p);
      const { year, years } = resolveIssueYear(db, id, opts && opts.year);
      p.issue_years = years;
      p.issue_year = year;
      p.issue_total = years.reduce((s, y) => s + y.n, 0);
      p.issues = year === YEAR_ALL
        ? db.prepare('SELECT * FROM periodical_issues i WHERE i.periodical_id = ? ORDER BY i.date DESC, i.id DESC').all(id)
        : db.prepare(`SELECT * FROM periodical_issues i WHERE i.periodical_id = ? AND ${issueYearExpr} = ?
            ORDER BY i.date DESC, i.id DESC`).all(id, year);
      /* Картонът на изданието вече носи и годишните комплекти. Това е ПОЛОВИНАТА
         от „вижда се и от двете страни“: в инвентарната книга комплектът е
         най-обикновен ред (той Е ред в `books`), а тук, в кардекса, до годината
         пише „инвентиран като инв. № N“. Дотук двата свята не знаеха един за друг
         и точно затова периодиката изпадаше от фонда, без никой да го забележи. */
      p.volumes = volumeRows(db, id, p.title);
      return p;
    })
  );
  ipcMain.handle('periodicals:create', /** @param {unknown} e @param {IpcArg<'periodicals:create'>} p @returns {IpcReply<'periodicals:create'>} */ (e, p) =>
    run(() => {
      const db = getDb();
      const row = periodicalPayload(p);
      /* Д2: подразбирането (виж languageOf()). Формата винаги праща езика — видимо
         избран; когато го НЕ праща извикващият (внос, второ работно място по
         API), подразбирането се казва в следата — нищо не се слага мълчаливо. */
      const langDefaulted = row.language === undefined;
      if (langDefaulted) row.language = 'български';
      assertNoDuplicate(db, row, null);
      const info = db.prepare(`
        INSERT INTO periodicals (title, freq, publisher, issn, department, note, language)
        VALUES (@title, @freq, @publisher, @issn, @department, @note, @language)
      `).run(row);
      logAudit('Ново периодично издание', row.title + (langDefaulted ? ' (език по подразбиране: български)' : ''));
      return info.lastInsertRowid;
    })
  );
  ipcMain.handle('periodicals:update', /** @param {unknown} e @param {IpcArg<'periodicals:update'>} p @returns {IpcReply<'periodicals:update'>} */ (e, p) =>
    run(() => {
      const db = getDb();
      const row = periodicalPayload(p);
      /* ПРОВЕРКА ЗА ДУБЛИКАТ САМО ПРИ СМЕНЕНО ЗАГЛАВИЕ (v2.4.65).
         Дотук се правеше при ВСЕКИ запис. Заварените „Труд“ и „ТРУД“ обаче са
         създадени точно докато NOCASE не сгъваше кирилица — тоест точно
         случаят, който тази поправка описва — и с новата проверка ВСЯКА редакция
         на кое да е от двете се отказваше, включително смяна само на
         периодичността или бележката. Двата картона ставаха нередактируеми.
         Правилото е: не може да се ПРЕИМЕНУВА в съществуващо заглавие; заварен
         дубликат, чието заглавие не се пипа, продължава да се води. */
      /* Т. 6 (v2.4.96): двама редактират един картон — вторият не заличава първия. */
      if (p && p._rev) {
        const cur = db.prepare('SELECT * FROM periodicals WHERE id = ?').get(p.id);
        if (cur && periodicalRev(cur) !== p._rev) assertUnchanged(cur, p._rev, Object.keys(cur).sort(), 'Изданието е променено');
      }
      const prevTitle = db.prepare('SELECT title FROM periodicals WHERE id = ?').get(p.id);
      if (!prevTitle || titleKey(prevTitle.title) !== titleKey(row.title)) assertNoDuplicate(db, row, p.id);
      /* ПРЕИМЕНУВАНЕТО НОСИ СЛЕДА ЗА ДОКУМЕНТИТЕ ВЪВ ФОНДА (одит v2.4.61, находка 21).
         Дотук следата гласеше само „Редакция на периодично издание — <новото име>“.
         Но заглавието на изданието се ПРЕПИСВА в документа при инвентирането
         („Труд, 2024“ в books.title и books.series) и оттам влиза в инвентарната
         книга, в акта за отчисляване и в публичния онлайн каталог — а те не се
         преименуват със задна дата и НЕ БИВА да се преименуват: инвентарната книга
         е първичен регистър и редът в нея е този, който е подписан.
         Затова поправката на печатна грешка („Трд“ → „Труд“) оставя фонда с
         документи под старото име, и единственото честно нещо е това да се КАЖЕ —
         тук, в следата, с инвентарните номера, за да се знае кои картони трябва да
         се поправят на ръка във „Фонд“, ако библиотекарят иска пълно съвпадение. */
      const before = db.prepare('SELECT title, language FROM periodicals WHERE id = ?').get(p.id);
      ensureVolumesTable(db);
      const vols = db.prepare(`SELECT b.inv_number AS inv, v.year FROM periodical_volumes v
        JOIN books b ON b.id = v.book_id WHERE v.periodical_id = ? ORDER BY v.year`).all(p.id);
      const langNext = row.language === undefined ? (before ? before.language : null) : row.language;
      const upd = db.prepare(`
        UPDATE periodicals SET title=@title, freq=@freq, publisher=@publisher, issn=@issn, department=@department, note=@note,
          language=@language
        WHERE id=@id
      `).run({ ...row, language: langNext, id: p.id });
      if (!upd.changes) throw new Error('Изданието не е намерено — вероятно е изтрито от друго работно място.');
      /* СМЕНЕНИЯТ ЕЗИК СТИГА И ДО ВЕЧЕ ИНВЕНТИРАНИТЕ КОМПЛЕКТИ (v2.4.71, Д2).
         =================================================================
         Обновяването до v2.4.71 попълни езика на заварените издания като
         „български“ и в одитната следа каза: „Ако някое списание е на друг език —
         сменете го в картона на изданието.“ Ако смяната тук не стигаше до
         комплектите, този съвет щеше да е празен: годишният комплект на руското
         списание щеше да остане „български“ в Дневника и във „Фонд по езици“.
         За разлика от заглавието (по-горе — то е в инвентарната книга по чл. 16 и
         не се пренаписва със задна дата), езикът НЕ е реквизит на инвентарната
         книга, а сведение за разпределението в статистиката — затова се пренася.
         Казва се в следата и в отговора (екранът го показва) — нищо не мърда
         мълчаливо. Отчислените комплекти не се пипат: те са вече в акт. */
      let langVolumes = 0;
      if (before && langNext && langNext !== before.language) {
        langVolumes = db.prepare(`UPDATE books SET language = ? WHERE id IN (
            SELECT v.book_id FROM periodical_volumes v WHERE v.periodical_id = ? AND v.book_id IS NOT NULL)
          AND ${F.fundByStatusPlain} AND COALESCE(language, '') <> ?`).run(langNext, p.id, langNext).changes;
      }
      /* Допълнението се пише САМО когато преименуването наистина засяга фонда
         (сменено заглавие + вече инвентирани комплекти). Обикновената поправка на
         издател или забележка оставя следата такава, каквато е била от години —
         един ред с заглавието, — за да не се наводни дневникът с текст, който
         нищо не значи. */
      const renamed = before && before.title !== row.title && vols.length > 0;
      logAudit('Редакция на периодично издание', row.title
        + (renamed
          ? ' (преименувано от „' + before.title + '“); ВНИМАНИЕ: '
            + vols.length + (vols.length === 1 ? ' инвентиран годишен комплект остава' : ' инвентирани годишни комплекта остават')
            + ' във фонда със старото заглавие — инв. № '
            + vols.map(v => (v.inv == null ? '—' : v.inv) + ' за ' + v.year + ' г.').join(', ')
            + '; инвентарната книга не се преименува със задна дата'
          : '')
        + (before && langNext !== before.language
          ? '; език: „' + (before.language || '—') + '“ → „' + langNext + '“'
            + (langVolumes ? ' (сменен и в ' + langVolumes + (langVolumes === 1 ? ' инвентиран годишен комплект' : ' инвентирани годишни комплекта') + ')' : '')
          : ''));
      return { languageVolumes: langVolumes };
    })
  );
  ipcMain.handle('periodicals:delete', /** @param {unknown} e @param {IpcArg<'periodicals:delete'>} id @returns {IpcReply<'periodicals:delete'>} */ (e, id) =>
    run(() => {
      const db = getDb();
      const cnt = db.prepare('SELECT COUNT(*) AS n FROM periodical_issues WHERE periodical_id = ?').get(id).n;
      if (cnt > 0) throw new Error('Изданието има вписани броеве и не може да бъде изтрито.');
      /* Второто дете на изданието — аналитичните описания (одит v2.4.24). Там
         връзката е ON DELETE SET NULL (db/schema.sql), а не CASCADE, тоест
         изтриването не се проваля: то тихо ЗАЛИЧАВА ИЗТОЧНИКА на всяка статия.
         Читалище, което описва статии от вестник, без да води самия вестник брой
         по брой, има празен кардекс — проверката по-горе минава — и след един клик
         всичките му краеведски описания печатат източник „—“, безвъзвратно.
         Изтриването се и вписва в следата: това е последният от трите пътя тук,
         който мълчеше, докато създаването и редакцията вписват. */
      const anl = db.prepare('SELECT COUNT(*) AS n FROM analytics WHERE periodical_id = ?').get(id).n;
      if (anl > 0) {
        throw new Error('Към изданието има ' + anl + (anl === 1 ? ' аналитично описание' : ' аналитични описания')
          + ' и то не може да бъде изтрито — източникът им ще изчезне. Първо пренасочете или изтрийте статиите.');
      }
      /* ТРЕТОТО дете на изданието (v2.4.56) — инвентираните годишни комплекти.
         `periodical_volumes.periodical_id` е ON DELETE CASCADE, тоест изтриването
         на изданието мълчаливо би отнесло ВРЪЗКАТА, но НЕ и самите документи:
         редовете в `books` остават във фонда, в инвентарната книга и в КДБФ — с
         инвентарен номер, който вече не сочи наникъде. Картонът на инв. № 4312
         продължава да гласи „Труд, 2024“, но програмата вече не знае от кое
         издание е, кардексът го няма и никой не може да проследи откъде е дошъл.
         Затова изтриването се отказва по същия образец като горните две проверки:
         документът във фонда се маха с АКТ за отчисляване (чл. 35), не с изтриване
         на кардекса. */
      ensureVolumesTable(db);
      const vols = db.prepare(`SELECT b.inv_number AS inv, v.year FROM periodical_volumes v
        JOIN books b ON b.id = v.book_id WHERE v.periodical_id = ? ORDER BY v.year`).all(id);
      if (vols.length) {
        throw new Error('Изданието има ' + vols.length + (vols.length === 1 ? ' инвентиран годишен комплект' : ' инвентирани годишни комплекта')
          + ' във фонда (инв. № ' + vols.map(v => (v.inv == null ? '—' : v.inv) + ' за ' + v.year + ' г.').join(', ')
          + ') и не може да бъде изтрито. Тези документи са вписани в инвентарната книга и в КДБФ — от фонда се '
          + 'махат само с акт за отчисляване (чл. 35), не с изтриване на картотеката.');
      }
      const p0 = db.prepare('SELECT title, issn, freq FROM periodicals WHERE id = ?').get(id);
      if (!p0) throw new Error('Изданието не е намерено.');
      db.transaction(() => {
        db.prepare('DELETE FROM periodicals WHERE id = ?').run(id);
        // Краеведските връзки към изданието (v2.4.29) — иначе „Персоналии“/„Летопис“
        // показват „(изтрит запис)“ и броят мъртви връзки.
        db.prepare("DELETE FROM links WHERE (from_kind = 'периодика' AND from_id = ?) OR (to_kind = 'периодика' AND to_id = ?)").run(id, id);
      })();
      /* Следата назовава изданието така, както се разпознава в документите —
         със ISSN и периодичност, а не само със заглавие. „Изтрито периодично
         издание — Труд“ не стига, когато в картотеката е имало и „Труд“ (в-к), и
         „Труд и право“ (сп.): след изтриването не остава нищо, по което да се
         познае кое от двете е изчезнало и какво да се възстанови от копието. */
      logAudit('Изтрито периодично издание', '„' + p0.title + '“'
        + (p0.issn ? ', ISSN ' + p0.issn : '') + (p0.freq ? ', ' + p0.freq : '')
        + ' — без вписани броеве и без инвентирани годишни комплекти');
    })
  );
  ipcMain.handle('periodicalIssues:add', /** @param {unknown} e @param {IpcArg<'periodicalIssues:add'>} issue @returns {IpcReply<'periodicalIssues:add'>} */ (e, issue) =>
    run(() => {
      /* Одит v2.4.29: без проверки „2026-02-30“ влизаше както е — а прогнозата за
         следващия брой взима MAX(date), date() на невалидна дата е NULL и
         предупреждението „закъснял брой“ угасваше мълчаливо за това издание;
         празен № на брой и цена „abc“ (NaN → NULL) също минаваха. */
      const db = getDb();
      const issueNo = String(issue.issue_no || '').trim();
      if (!issueNo) throw new Error('Номерът на броя е задължителен.');
      const date = issue.date || today();
      if (!isValidIsoDate(date)) throw new Error('Датата на броя (' + issue.date + ') е невалидна.');
      /* ДАТА ОТ БЪДЕЩЕТО СЕ ОТКАЗВА (одит v2.4.61, находка 5).
         =====================================================================
         ДОТУК се проверяваше само дали датата е дата. „Дата на постъпване“ обаче
         значи „в този ден броят е ДОШЪЛ в библиотеката“ — бъдеща дата е физически
         невъзможна и на практика е сгрешена година при писане (2027 вместо 2026 в
         първите дни на януари е класиката).
         ЗАЩО Е ВАЖНО ЗА БИБЛИОТЕКАТА: предвиждането на следващия брой стъпва на
         MAX(date) — един брой с дата от бъдещето избутва next_expected напред и
         изданието ИЗЧЕЗВА от „Периодични издания — закъснял/липсващ брой“ на
         таблото. Тоест единственото предупреждение, че вестникът не идва, угасва
         тихо, и то точно за изданието, за което е сгрешено. Отгоре на това в
         кардекса се появява цяла бъдеща година за инвентиране.
         Отказва се на входа (правилото от брифа: дата, която не е дата — а тази не
         е — се спира на вратата, не се поправя после). */
      if (date > today()) {
        throw new Error('Датата на постъпване (' + date + ') е в бъдещето. Брой не може да е постъпил след днес ('
          + today() + ') — проверете годината. Ако вписвате брой, обявен за следващ месец, датата пак е тази, '
          + 'на която сте го получили.');
      }
      const price = issue.price == null || String(issue.price).trim() === '' ? 0 : Number(String(issue.price).replace(',', '.'));
      if (!Number.isFinite(price) || price < 0) throw new Error('Цената на броя трябва да е число (€).');
      const per = db.prepare('SELECT title FROM periodicals WHERE id = ?').get(issue.periodical_id);
      if (!per) throw new Error('Изданието не е намерено.');
      /* ЕДИН БРОЙ СЕ ВПИСВА ВЕДНЪЖ (одит v2.4.61, находка 4).
         =====================================================================
         ДОТУК нямаше нито проверка тук, нито UNIQUE в схемата: второ натискане на
         „Добави брой“, два пъти сканиран бар код или второ работно място вписваха
         същия брой отново. Последствието не е козметично — сборът на цените за
         годината расте с всеки дубликат, а точно ТОЗИ сбор се предлага (и почти
         винаги се приема) като ЦЕНА НА ГОДИШНИЯ КОМПЛЕКТ при инвентирането. Тоест
         дубликатът влиза в инвентарната книга по чл. 16 и в КДБФ като стойност на
         документ — по-висока от платената по фактурата. При проверка това е
         разминаване между регистъра и първичния документ.
         Проверката е по (издание, № на брой, дата) — същата тройка, която пази и
         UNIQUE индексът в db/schema.sql. Тук е, защото само тук може да се каже на
         човешки език какво е станало; индексът е, защото двете работни места не се
         виждат едно друго. Двоен брой с РАЗЛИЧНА дата (притурка, второ издание на
         същия номер) минава — той наистина е друг физически брой. */
      /* ГОДИНАТА НА КОМПЛЕКТА (v2.4.69, Л2 — виж VOL_YEAR по-горе).
         По подразбиране — годината на датата на постъпване. Формата предлага и
         предходната (брой от края на декември, получен през януари) и следващата
         (януарският брой на месечник, получен през декември). По-далеч от това
         е печатна грешка, а не случай от практиката — и би сложила броя и цената
         му в чужд годишен комплект в инвентарната книга. */
      const dateYear = parseInt(date.slice(0, 4), 10);
      const vyRaw = issue.volume_year == null ? '' : String(issue.volume_year).trim();
      let volumeYear = dateYear;
      if (vyRaw !== '') {
        if (!/^\d{4}$/.test(vyRaw)) {
          throw new Error('Годината на комплекта („' + vyRaw + '“) трябва да е четирицифрена година, напр. ' + dateYear + '.');
        }
        volumeYear = parseInt(vyRaw, 10);
        if (Math.abs(volumeYear - dateYear) > 1) {
          throw new Error('Брой, постъпил на ' + date + ', не може да е от комплекта за ' + volumeYear + ' г. — '
            + 'допустими са ' + (dateYear - 1) + ', ' + dateYear + ' и ' + (dateYear + 1) + ' г. '
            + 'Проверете годината на комплекта или датата на постъпване.');
        }
      }
      const dup = db.prepare('SELECT id FROM periodical_issues WHERE periodical_id = ? AND issue_no = ? AND date = ?')
        .get(issue.periodical_id, issueNo, date);
      if (dup) {
        throw new Error('Брой ' + issueNo + ' от ' + date + ' вече е вписан в кардекса на „' + per.title + '“. '
          + 'Ако наистина са постъпили два екземпляра, отбележете го в забележката на вписания брой — '
          + 'втори ред би завишил сбора за годината, а той става цена на годишния комплект в инвентарната книга.');
      }
      /* БРОЙ В ВЕЧЕ ИНВЕНТИРАН КОМПЛЕКТ (v2.4.71, находка Д4 от кръг 45).
         =====================================================================
         (а) ДОТУК броят се вписваше в годината на комплекта без поглед дали тази
         година вече е подвързана и вписана в инвентарната книга. Тестерът
         (a1-periodika.js): комплектът „Труд, 2025“ е инвентиран с 4 бр. за
         4,80 €; после е вписан още един брой за 2025 г. Той не влиза в никой
         документ — комплектът за 2025 г. е вписан със снимката към
         инвентирането и не се пренаписва, а в комплекта за 2026 г. броят не
         влиза, защото е отбелязан за 2025. Значката на реда обаче казваше „новите
         броеве влизат в следващия комплект“, а абонаментният списък показваше
         6,00 € срещу инвентирани 4,80 € без дума.
         (б) Цената на такъв брой е платена, но липсва от фонда (КДБФ, чл. 16);
         при проверка разминаването между кардекса и документа на рафта няма с
         какво да се обясни.
         (в) Затова вписването в инвентиран (жив) комплект се ОТКАЗВА с
         обяснение и с предложение: следващата година, ако е в допустимия
         диапазон спрямо датата (тогава броят влиза в следващия комплект —
         онова, което значката досега само обещаваше). Истински закъснял брой от
         вече подвързан том може все пак да се впише — само в кардекса, — но с
         изрично `outside_volume: true`; тогава следата казва, че е извън
         комплекта и цената му не е във фонда. Екранът задава точно този въпрос
         (src/views/periodicals.js, addIssue). Отчисленият комплект не пречи —
         годината може да получи заместващ том. */
      const boundVol = db.prepare(`SELECT b.inv_number, b.price, v.issue_count FROM periodical_volumes v
        JOIN books b ON b.id = v.book_id
        WHERE v.periodical_id = ? AND v.year = ? AND ${F.fundByStatus} AND b.deaccession_date IS NULL`)
        .get(issue.periodical_id, String(volumeYear));
      if (boundVol && issue.outside_volume !== true) {
        const next = volumeYear + 1;
        const nextOk = Math.abs(next - dateYear) <= 1;
        throw new Error('Комплектът на „' + per.title + '“ за ' + volumeYear + ' г. вече е подвързан и вписан в '
          + 'инвентарната книга като инв. № ' + (boundVol.inv_number == null ? '—' : boundVol.inv_number)
          + ' (' + (boundVol.issue_count == null ? '?' : boundVol.issue_count) + ' бр., '
          + (Number(boundVol.price) || 0).toFixed(2) + ' €). Брой, вписан в него сега, не влиза в нито един '
          + 'документ във фонда и цената му остава извън КДБФ. '
          + (nextOk
            ? 'Изберете „' + next + ' г.“ в „Годишен комплект“ — тогава броят влиза в следващия комплект.'
            : 'Проверете годината на комплекта и датата на постъпване.')
          + ' Ако това е закъснял брой от вече подвързания том, впишете го само в кардекса (екранът пита за това изрично).');
      }
      const info = db.prepare(`
        INSERT INTO periodical_issues (periodical_id, issue_no, date, price, note, volume_year)
        VALUES (@periodical_id, @issue_no, @date, @price, @note, @volume_year)
      `).run({ periodical_id: issue.periodical_id, issue_no: issueNo, date, price, note: issue.note || null,
        volume_year: volumeYear });
      logAudit('Постъпил брой', per.title + ' — бр. ' + issueNo
        + (volumeYear !== dateYear ? ' (постъпил на ' + date + ', за комплекта за ' + volumeYear + ' г.)' : '')
        + (boundVol ? '; ВНИМАНИЕ: комплектът за ' + volumeYear + ' г. вече е инвентиран като инв. № '
          + (boundVol.inv_number == null ? '—' : boundVol.inv_number) + ' — броят е вписан само в кардекса, '
          + 'извън подвързания том, и цената му (' + price.toFixed(2) + ' €) не е във фонда' : ''));
      return info.lastInsertRowid;
    })
  );
  ipcMain.handle('periodicalIssues:delete', /** @param {unknown} e @param {IpcArg<'periodicalIssues:delete'>} id @returns {IpcReply<'periodicalIssues:delete'>} */ (e, id) =>
    run(() => {
      const db = getDb();
      ensureVolumesTable(db);
      const row = db.prepare(`SELECT i.issue_no, i.date, i.price, i.periodical_id, p.title, ${VOL_YEAR} AS vol_year
        FROM periodical_issues i LEFT JOIN periodicals p ON p.id = i.periodical_id WHERE i.id = ?`).get(id);
      if (!row) throw new Error('Броят вече не съществува — вероятно е изтрит от друго работно място.');
      /* Годината на броя се чете ПРЕДИ триенето и влиза в следата отделно от
         датата. Дотук следата пишеше само „бр. 5 от 2025-03-14“ — при проверка
         въпросът обаче е ЗА КОЯ ГОДИШНИНА липсва брой, защото по година се
         подвързва комплектът и по година се отчита фондът; а след триенето реда го
         няма и годината не може да се извади отникъде. */
      // Годината на КОМПЛЕКТА на броя (v2.4.69, Л2), не на постъпването му.
      const year = row.vol_year ? String(row.vol_year) : null;
      /* И най-важното: ако годината вече е ИНВЕНТИРАНА, този брой е физическа част
         от подвързан библиотечен документ с инвентарен номер. Триенето му не се
         отказва — сгрешено вписване трябва да може да се поправи, — но следата
         казва точно кой документ от фонда вече не отговаря на кардекса си, за да
         има какво да се обясни при проверка. Без това изречение разминаването
         между инвентарната книга и картотеката би останало неоткриваемо. */
      const vol = year ? db.prepare(`SELECT b.inv_number AS inv FROM periodical_volumes v
        JOIN books b ON b.id = v.book_id WHERE v.periodical_id = ? AND v.year = ?`).get(row.periodical_id, year) : null;
      db.prepare('DELETE FROM periodical_issues WHERE id = ?').run(id);
      logAudit('Изтрит брой', '„' + (row.title || '—') + '“ — бр. ' + row.issue_no
        + ' от ' + (row.date || '—') + (year ? ' (' + year + ' г.)' : '')
        + ', цена ' + (Number(row.price) || 0).toFixed(2) + ' €'
        + (vol ? '; ВНИМАНИЕ: годината вече е инвентирана като инв. № ' + (vol.inv == null ? '—' : vol.inv)
          + ' — кардексът вече не отговаря на подвързания комплект' : ''));
    })
  );

  /* ============================================================================
     ИНВЕНТИРАНЕ НА ГОДИШЕН КОМПЛЕКТ (v2.4.56)
     ============================================================================
     ДОТУК периодиката беше изцяло извън фонда: нито инвентарен номер, нито
     партида, нито ред в `inventory`. КДБФ Част № 1 се печаташе със заглавие
     „Регистриране на постъпили книги, периодични издания и други материали“ и
     нито едно периодично издание в него; Дневникът, Раздел Б, имаше ред
     „Периодични издания“, който винаги беше нула. А Наредба № 3 (чл. 13, ал. 3,
     т. 1; чл. 14; чл. 16) брои периодичните издания за библиотечни документи и
     изисква същата регистрация като за книгите. Тоест постъпленията и стойността
     на фонда бяха системно занижени — не веднъж, а всяка година.

     ЗАЩО ЕДИН НОМЕР ЗА ЦЯЛАТА ГОДИНА, а не по номер на всеки брой: така се води
     периодиката в библиотечната практика — броевете за една година се подвързват
     и се инвентират като ЕДИН библиотечен документ. Така го брои и статистиката.
     Обратното (52 инвентарни номера за един годишен абонамент за седмичник) би
     надуло фонда и би направило инвентаризацията невъзможна: 52 „екземпляра“,
     които физически са една подвързана книга на рафта.

     ЗАЩО Е ИЗРИЧНО ДЕЙСТВИЕ, а не автоматика: инвентирането е вписване в
     инвентарната книга и в КДБФ — официални регистри. Програмата няма право да
     вписва в тях сама, нито да „навакса“ пропуснатите години със задна дата.
     Библиотекарят избира годината, партидата, цената и датата на вписване, точно
     както при книга.

     ЗАЩО СЪЗДАВА РЕД В `books`, а не отделен вид регистрация: защото „библиотечен
     документ“ е едно понятие и в програмата има едно място — `books` + `inventory`.
     Оттам го четат ВСИЧКИ: инвентарната книга (handlers/inv-book.js), КДБФ
     (handlers/kdbf.js — Част № 1 през `acquisition_id`, Приложение № 2 през
     `categories.name`), статистиката, справките, отчисляването с акт. Тоест
     комплектът влиза във фонда веднага и навсякъде, без нито един от тези
     модули да се пипа. Видът е „продължаващо издание“ — наличната категория,
     която и handlers/dnevnik.js вече преобразува в ред „Периодични издания“
     (b_type_period) на Раздел Б.

     ПОВТОРНО ИНВЕНТИРАНЕ на същата година се отказва — веднъж на две места:
     тук, с обяснение кое е правилното действие, и в самата база с
     UNIQUE(periodical_id, year), която държи и когато две работни места пишат
     едновременно в обща мрежова база. */
  ipcMain.handle('periodicalVolumes:register', /** @param {unknown} e @param {IpcArg<'periodicalVolumes:register'>} v0 @returns {IpcReply<'periodicalVolumes:register'>} */ (e, v0) =>
    run(() => {
      const db = getDb();
      ensureVolumesTable(db);
      const v = v0 || /** @type {Partial<IpcArg<'periodicalVolumes:register'>>} */ ({});
      /* Транзакцията е .immediate() по същата причина като в books:splitCopies и
         acquisitions:create: инвентарният номер се взима от settings.next_inv_number,
         а правото на запис трябва да се вземе ПРЕДИ четенето му — иначе двете
         работни места към една мрежова база получават един и същ номер и вторият
         запис пада върху UNIQUE(books.inv_number) СЛЕД като е създал партида. */
      const out = db.transaction(() => {
        const p = db.prepare('SELECT * FROM periodicals WHERE id = ?').get(v.periodical_id);
        if (!p) throw new Error('Изданието не е намерено — вероятно е изтрито от друго работно място.');

        // --- Година ---
        const year = String(v.year == null ? '' : v.year).trim();
        if (!/^\d{4}$/.test(year)) throw new Error('Годината на комплекта трябва да е четирицифрена (напр. 2025).');
        /* Горната граница е „следващата календарна година“, а не текущата: абонамент
           за идната година се плаща и получава през декември и комплектът му
           законно се завежда тогава. По-нагоре от това е печатна грешка (2205),
           която иначе би влязла в инвентарната книга завинаги. */
        const maxYear = parseInt(yearOf(), 10) + 1;
        if (parseInt(year, 10) < 1800 || parseInt(year, 10) > maxYear) {
          throw new Error('Годината ' + year + ' не изглежда вярна — допустимо е от 1800 до ' + maxYear + ' г.');
        }

        // --- Повторно инвентиране ---
        /* ЗАМЕСТВАЩ КОМПЛЕКТ СЛЕД ОТЧИСЛЯВАНЕ (одит v2.4.61, находка 16).
           =====================================================================
           ДОТУК условието беше само „има ли ред с book_id“ — тоест веднъж
           инвентирана година се заключваше ЗАВИНАГИ. А отказът съветваше:
           „ако комплектът е излязъл от фонда, отчислете го с акт“ — съвет да се
           направи точно това, което вече е направено. Читалище, чийто комплект е
           отчислен като физически изхабен и после е получило заместващ (дарен или
           купен) том за същата година, няма как да го вкара във фонда: годината е
           затворена, а UNIQUE(periodical_id, year) не допуска втори ред.
           ЗАЩО ПОПРАВКАТА Е ТАКАВА: отчисленият документ НЕ изчезва — той остава в
           books със състояние „отчислен“, в акта по чл. 35 и в КДБФ Част № 3, тоест
           историята е запазена там, където по Наредбата ѝ е мястото. Кардексът
           обаче показва СЕГАШНОТО състояние на фонда, затова редът за годината се
           пренасочва към новия документ, а следата казва кой кого замества.
           Оставащ капан, нарочно само описан: ако актът по-късно бъде АНУЛИРАН,
           във фонда ще стоят два живи комплекта за една година. Затова следата
           назовава и двата инвентарни номера — при анулиране библиотекарят вижда
           от нея кой е бил заместен. */
        const prev = db.prepare(`SELECT v.id, v.book_id, b.inv_number, b.register_date, b.status, b.deaccession_date
          FROM periodical_volumes v LEFT JOIN books b ON b.id = v.book_id
          WHERE v.periodical_id = ? AND v.year = ?`).get(p.id, year);
        const prevGone = prev && prev.book_id != null
          && (prev.status === 'отчислен' || prev.deaccession_date != null);
        if (prev && prev.book_id != null && !prevGone) {
          throw new Error('Годишният комплект на „' + p.title + '“ за ' + year + ' г. вече е инвентиран като инв. № '
            + (prev.inv_number == null ? '—' : prev.inv_number)
            + (prev.register_date ? ' (вписан на ' + prev.register_date + ')' : '')
            + '. Един комплект се вписва в инвентарната книга веднъж. Ако описанието или цената са сгрешени, '
            + 'поправете картона на документа във „Фонд“; ако комплектът е излязъл от фонда, отчислете го с акт.');
        }

        // --- Цена ---
        // Броевете на КОМПЛЕКТА за годината (v2.4.69, Л2 — виж VOL_YEAR), не постъпилите през нея.
        const agg = db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(i.price), 0) AS s
          FROM periodical_issues i WHERE i.periodical_id = ? AND ${VOL_YEAR} = ?`).get(p.id, year);
        /* Празно поле → сборът от цените на вписаните броеве. Това е обичайният
           случай и е и най-верният: стойността на комплекта Е сборът на платените
           броеве. Ръчната стойност остава възможна, защото фактурата за абонамент
           често обявява една обща сума (с отстъпка или с пощенски разходи), а в
           КДБФ влиза сумата ПО ДОКУМЕНТА, не пресметнатата от нас. Изрична нула се
           пази като нула — дарен комплект е законен случай (чл. 6). */
        const raw = v.price == null || String(v.price).trim() === '' ? agg.s : String(v.price).replace(',', '.');
        const rawPrice = Number(raw);
        if (!Number.isFinite(rawPrice) || rawPrice < 0) throw new Error('Цената на годишния комплект трябва да е число (€).');
        /* ЗАКРЪГЛЯНЕ ДО ЦЕНТ (одит v2.4.61, находка 11).
           Сборът идва от SUM() върху REAL: 301 броя по 0.85 € дават
           255.85000000000005, и точно това число дотук влизаше в books.price —
           тоест в инвентарната книга по чл. 16, в стойността на фонда и в КДБФ.
           Стойност на документ се води в пари, а пари имат две знака; всяка
           следваща сметка (сбор по партида, обща стойност на фонда, акт за
           отчисляване) влачи опашката нататък и сборовете спират да се събират с
           отпечатаните. Правилото на проекта е изрично: закръгляне до цент навсякъде,
           където сума се ЗАПИСВА или ПЕЧАТА. */
        const cents = require('../db/fund-sql').toCents; // едно закръгляне (v2.4.67)
        const price = cents(rawPrice);
        const issueSum = cents(agg.s);

        /* ГОДИНА БЕЗ НИТО ЕДИН БРОЙ (одит v2.4.61, находка 7).
           =====================================================================
           ДОТУК формата предлагаше само годините с броеве, но обработчикът приемаше
           коя да е година между 1800 и следващата — а през него минават и вносът, и
           второто работно място, и всяко бъдещо екранче. Резултатът беше документ
           „Наука, 2023“ с 0 броя и цена 0,00 €, вписан в инвентарната книга и в
           КДБФ: библиотечен документ, който не съществува нито физически, нито в
           кардекса. При инвентаризация по чл. 40 за него няма какво да се намери, а
           числото „наличност“ вече е с едно по-голямо от истината.
           ЗАЩО НЕ ПРОСТО ЗАБРАНА: комплект, получен ВЕЧЕ ПОДВЪРЗАН (дарение на
           стар том, откупен комплект), е напълно законно постъпление по чл. 6 и
           няма как да има броеве в кардекса — той никога не е минавал брой по брой
           през библиотеката. Такъв комплект обаче ВИНАГИ има стойност по документа
           (оценка при дарение или цена по фактура), затова изрично въведената цена
           е достатъчното доказателство, че документът съществува.
           Останалите два изхода: изрично потвърждение (confirm_empty) — за дарен
           том с нулева оценка, — и годината, която още не е започнала: абонаментът
           за идната година се завежда през декември и по определение няма броеве
           (виж и горната граница на годината по-горе, поставена за същия случай). */
        const futureYear = parseInt(year, 10) > parseInt(yearOf(), 10);
        if (agg.n === 0 && price === 0 && !futureYear && v.confirm_empty !== true) {
          throw new Error('В кардекса на „' + p.title + '“ няма нито един вписан брой за ' + year + ' г., '
            + 'а цена не е въведена. Такъв ред би влязъл в инвентарната книга и в КДБФ като документ за 0,00 € — '
            + 'документ, който не съществува. Впишете първо броевете за годината; ако комплектът е получен вече '
            + 'подвързан (дарение или откупен том), въведете стойността му по документа.');
        }

        // --- Дата на вписване ---
        const registerDate = v.register_date || today();
        if (!isValidIsoDate(registerDate)) throw new Error('Датата на вписване (' + v.register_date + ') е невалидна.');
        /* ДАТАТА НА ВПИСВАНЕ НЕ МОЖЕ ДА Е ПРЕДИ ГОДИНАТА НА КОМПЛЕКТА (одит v2.4.61, находка 9).
           =====================================================================
           ДОТУК се проверяваше само дали датата е дата. Комплект за 2026 г. можеше
           да бъде вписан на 01.06.2025 — и това не е дребна грешка в поле:
             • books.register_date е ДАТАТА НА ПОСТЪПЛЕНИЕ. Документът влиза в КДБФ
               Част № 1 и Част № 2 за 2025 г., тоест в регистър, който в момента на
               грешката вече е приключен, отпечатан и подписан;
             • наличността към 31.12.2025 г. се променя със задна дата, а с нея и
               веригата между годините (наличност в началото = наличност в края на
               предходната), която fund-check сверява — тя се къса и остава скъсана;
             • самият документ е невъзможен: комплектът за 2026 г. се подвързва,
               след като годината мине, а броевете му още не са излизали.
           ДОЛНАТА ГРАНИЦА е 1 декември на ПРЕДХОДНАТА година, а не 1 януари на
           самата — по същата причина, по която горната граница на годината е
           „следващата календарна“: абонаментът за идната година се плаща и получава
           през декември и комплектът му законно се завежда тогава, с декемврийска
           дата. По-рано от това не е ранно завеждане, а сгрешена година. */
        const minRegister = (parseInt(year, 10) - 1) + '-12-01';
        /* ТЕКУЩАТА ГОДИНА НЕ Е „ПРИКЛЮЧЕН РЕГИСТЪР“ (v2.4.71, находка Д18).
           ДОТУК съобщението казваше за всяка по-ранна година „регистър, който вече
           е приключен“ — и за ТЕКУЩАТА: комплект за 2027 г., вписван на
           29.09.2026, получаваше „КДБФ за 2026 г. — регистър, който вече е
           приключен“. Регистърът за 2026 г. е отворен и тече; съобщението
           твърдеше неистина за официален документ и библиотекарката можеше да
           реши, че нещо в КДБФ за годината е заключено. Отказът си остава същият
           (комплектът за 2027 г. още не съществува) — само причината се казва
           вярно: приключен е само регистър за МИНАЛА година. */
        if (registerDate < minRegister) {
          const regYear = registerDate.slice(0, 4);
          const closedReg = parseInt(regYear, 10) < parseInt(yearOf(), 10);
          throw new Error('Датата на вписване ' + registerDate + ' е преди годината на комплекта (' + year + ' г.). '
            + 'Документът би влязъл като постъпление в КДБФ за ' + regYear + ' г.'
            + (closedReg ? ' — регистър, който вече е приключен, —' : ',')
            + ' а комплектът за ' + year + ' г. още не е съществувал. '
            + 'Допустимо е от ' + minRegister + ' нататък (абонаментът за идната година се завежда през декември).');
        }

        // --- Партида в КДБФ Част № 1 ---
        /* Абонаментът е постъпление и се вписва в партида точно както книгите
           (чл. 14). Партидата може да е съществуваща или новосъздадена — новата се
           създава през СЪЩИЯ канал acquisitions:create, който ползва и екранът
           „Постъпления“ (виж src/views/periodicals.js), за да няма втора, различна
           бройна логика за номерата на партидите. Тук се приема само готово id и
           се проверява, че съществува: подадена, но несъществуваща партида би
           влязла като NULL заради ON DELETE SET NULL и документът тихо би изпаднал
           от Част № 1 — точно грешката, която поправяме. */
        let acquisitionId = null;
        if (v.acquisition_id != null && String(v.acquisition_id).trim() !== '') {
          acquisitionId = parseInt(v.acquisition_id, 10);
          if (!Number.isFinite(acquisitionId)) throw new Error('Номерът на партидата е невалиден.');
          const acq = db.prepare('SELECT id FROM acquisitions WHERE id = ?').get(acquisitionId);
          if (!acq) throw new Error('Избраната партида не съществува — вероятно е изтрита от друго работно място.');
        }

        // --- Вид документ ---
        /* ВИДЪТ СЕ НАМИРА ПО КОД, НЕ ПО ИМЕ (одит v2.4.61, находки 19 и 20).
           =====================================================================
           ДОТУК видът се търсеше по БУКВАЛНОТО име „продължаващо издание“ и, ако
           не се намереше, се създаваше наново с INSERT OR IGNORE — мълчаливо.
           Библиотекарят има пълно право да преименува вида от „Категории“
           (наредбата не предписва етикетите), и точно това чупеше две неща
           наведнъж:
             • инвентирането спираше да намира преименувания вид и СЪЗДАВАШЕ ВТОРИ
               със старото име. Оттам нататък фондът има два вида за една и съща
               периодика: КДБФ Приложение № 2 и годишният отчет ги показват на два
               реда, а събирането им е ръчна работа на човека, който чете справката;
             • Дневникът (Раздел Б) познаваше периодиката по същото буквално име и
               след преименуването броеше заетия годишен комплект в „Книги“.
           ЗАЩО ПОПРАВКАТА Е ИМЕННО ТАКАВА: на categories се добавя колона `code` —
           непроменлив вътрешен ключ на началните видове (виж db/schema.sql и
           миграцията в main.js). Името остава на библиотекаря, кодът остава на
           програмата. Тук и в handlers/dnevnik.js се търси по кода, тоест
           преименуването вече не значи нищо за нито едно число.
           Създаването наново остава само за случая, в който видът наистина е
           изтрит — но вече СЪС следа (находка 20): дотук фондът получаваше нов вид
           документ без нито един ред в дневника, а това е промяна в номенклатурата,
           по която се отчита фондът. */
        const KIND = 'продължаващо издание';
        const KIND_CODE = 'periodical';
        const hasCode = db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('categories') WHERE name = 'code'").get().n > 0;
        let cat = hasCode ? db.prepare('SELECT id, name FROM categories WHERE code = ?').get(KIND_CODE) : null;
        if (!cat) cat = db.prepare('SELECT id, name FROM categories WHERE name = ?').get(KIND);
        if (!cat) {
          if (hasCode) db.prepare('INSERT OR IGNORE INTO categories (name, code) VALUES (?, ?)').run(KIND, KIND_CODE);
          else db.prepare('INSERT OR IGNORE INTO categories (name) VALUES (?)').run(KIND);
          cat = db.prepare('SELECT id, name FROM categories WHERE name = ?').get(KIND);
          logAudit('Възстановен вид документ', 'видът „' + KIND + '“ липсваше в „Категории“ и беше създаден наново '
            + 'при инвентирането на годишен комплект — без него периодиката няма как да влезе във фонда '
            + '(Дневникът, Раздел Б, брои по този вид)');
        } else if (hasCode && cat.name !== KIND) {
          /* Видът е преименуван от библиотекаря — това е позволено и документът
             влиза под НОВОТО име. Записва се, за да не изглежда като грешка, че в
             инвентарната книга стои етикет, различен от очаквания. */
          logAudit('Инвентиране на периодика', 'видът документ се води „' + cat.name + '“ (преименуван от „'
            + KIND + '“) — комплектът влиза под него');
        }

        // --- Инвентарен номер ---
        /* От СЪЩАТА поредица като книгите (settings.next_inv_number) — инвентарната
           книга е една и номерацията ѝ е непрекъсната (чл. 16, ал. 2). Отделна
           поредица за периодиката би дала два документа с един и същ номер.
           Зает номер се прескача (същата защита като в books:splitCopies): стара
           внесена база може да има номера над next_inv_number. */
        const taken = db.prepare('SELECT 1 FROM books WHERE inv_number = ?');
        const nextBefore = parseInt((db.prepare('SELECT next_inv_number FROM settings WHERE id = 1').get() || {}).next_inv_number, 10);
        let invNumber;
        let manualInv = false;
        if (v.inv_number != null && String(v.inv_number).trim() !== '') {
          invNumber = parseInt(v.inv_number, 10);
          if (!Number.isFinite(invNumber) || invNumber <= 0) throw new Error('Инвентарният номер трябва да е цяло положително число.');
          if (taken.get(invNumber)) throw new Error('Инв. № ' + invNumber + ' вече е зает от друг документ.');
          manualInv = true;
        } else {
          invNumber = Number.isFinite(nextBefore) ? nextBefore : 1;
          if (invNumber <= 0) invNumber = 1;
          while (taken.get(invNumber)) invNumber++;
        }
        /* ПРЕСКОЧЕНИТЕ НОМЕРА ОСТАВЯТ СЛЕДА И ТУК (одит v2.4.61, находка 10).
           =====================================================================
           books:create вписва „Прескочени инвентарни номера“ в дневника и връща
           invGap към прозореца от v2.4.57 — с довода, че инвентарната книга е
           НЕПРЕКЪСНАТА поредица (чл. 16, ал. 2) и при проверка по чл. 17, ал. 2 за
           всеки номер трябва да има отговор. Тази врата към фонда обаче мълчеше:
           ръчно въведен инв. № 40 при следващ по ред № 2 оставяше 38 номера без
           документ, без ред в дневника и без дума на екрана.
           Логиката е ПРЕПИСАНА от invGapNotice() в handlers/books.js нарочно и с
           ясно съзнание: извличането ѝ в общ модул минава през файл, който в този
           кръг се пипа от друг, а мълчанието е по-скъпо от повторените петнайсет
           реда. Ако някой обединява двете — оригиналът е там и е водещият. */
        let invGap = null;
        if (manualInv && Number.isFinite(nextBefore) && nextBefore > 0 && invNumber > nextBefore) {
          const skipped = invNumber - nextBefore;
          invGap = {
            inv_number: invNumber, from: nextBefore, to: invNumber - 1, skipped,
            message: 'Инв. № ' + invNumber + ' е въведен на ръка, а по ред следваше № ' + nextBefore + '. '
              + (skipped === 1
                ? 'Номер ' + nextBefore + ' остава празен в инвентарната книга'
                : 'Номерата от ' + nextBefore + ' до ' + (invNumber - 1) + ' (' + skipped + ' на брой) остават празни в инвентарната книга')
              + ' и при проверка по чл. 17, ал. 2 няма с какво да се обяснят. '
              + 'Ако това е нарочно (нова поредица, продължение на стара книга), няма какво да се прави — '
              + 'записът вече е отбелязан в дневника. Ако номерът е сгрешен, поправете го сега, докато документът е сам в поредицата.'
          };
        }

        checkRecordLimit('books');

        /* Заглавието е „<издание>, <година>“ — така го изписва и инвентарната
           книга, и така го търси библиотекарят („Труд, 2024“). `volume` носи
           „годишен комплект“, за да се вижда в колона „Том“, че редът не е една
           книга; `series`/`series_no` връзват комплекта към поредицата, от която
           е част, за да се подреждат годините една до друга в списъка на фонда.
           ISSN не се записва: `books` няма колона за него (описано е в доклада). */
        const title = p.title + ', ' + year;
        const info = db.prepare(`
          INSERT INTO books (inv_number, register_date, title, author, category_id, year, volume,
                             publisher, series, series_no, department, status, status_date,
                             price, description, acquisition_id, language)
          VALUES (@inv_number, @register_date, @title, NULL, @category_id, @year, 'годишен комплект',
                  @publisher, @series, @series_no, @department, 'наличен', @status_date,
                  @price, @description, @acquisition_id, @language)
        `).run({
          /* Езикът идва от картона на изданието (v2.4.71, Д2 — виж languageOf()).
             Дотук тази колона изобщо не се пишеше и Дневникът броеше всяко
             заемане на комплекта в „Език — други“. Празният език на заварено
             издание (ако миграцията е минала преди картонът да бъде създаден по
             друг път) пада на същото подразбиране — „български“. */
          language: String(p.language || '').trim() || 'български',
          inv_number: invNumber, register_date: registerDate, title,
          category_id: cat ? cat.id : null, year,
          publisher: p.publisher || null, series: p.title, series_no: year + ' г.',
          department: p.department || 'периодика', status_date: today(),
          price, acquisition_id: acquisitionId,
          description: String(v.note || '').trim() || null
        });
        const bookId = info.lastInsertRowid;
        // ЕДИН ИНВЕНТАРЕН НОМЕР = ЕДИН ЕКЗЕМПЛЯР — същото правило като при книгите
        // (виж normalizeQuantity в handlers/books.js). Подвързаният комплект е един том.
        db.prepare('INSERT INTO inventory (book_id, quantity) VALUES (?, 1)').run(bookId);
        if (invNumber >= (parseInt((db.prepare('SELECT next_inv_number FROM settings WHERE id = 1').get() || {}).next_inv_number, 10) || 1)) {
          db.prepare('UPDATE settings SET next_inv_number = ? WHERE id = 1').run(invNumber + 1);
        }

        /* Връзката. Ред със същата година вече може да съществува с book_id IS NULL
           (картонът е бил изтрит) — тогава се ОБНОВЯВА, а не се вмъква нов: иначе
           UNIQUE(periodical_id, year) би отказал записа и годината би останала
           заключена завинаги заради една поправена грешка. */
        /* Ред за същата година вече може да съществува — в два случая: с book_id
           IS NULL (изтрит картон; редът се изчиства при четене на кардекса, но
           инвентирането може да дойде и преди това) и с ОТЧИСЛЕН документ
           (заместващ комплект, находка 16). И в двата случая редът се ОБНОВЯВА, а
           не се вмъква нов: UNIQUE(periodical_id, year) би отказал записа и
           годината би останала заключена завинаги. `issue_sum` влиза закръглен —
           снимката трябва да е същото число, което стои и в цената на документа. */
        if (prev) {
          db.prepare('UPDATE periodical_volumes SET book_id = ?, issue_count = ?, issue_sum = ? WHERE id = ?')
            .run(bookId, agg.n, issueSum, prev.id);
        } else {
          db.prepare('INSERT INTO periodical_volumes (periodical_id, year, book_id, issue_count, issue_sum) VALUES (?, ?, ?, ?, ?)')
            .run(p.id, year, bookId, agg.n, issueSum);
        }

        const acqRow = acquisitionId
          ? db.prepare('SELECT no, year FROM acquisitions WHERE id = ?').get(acquisitionId) : null;
        logAudit('Инвентиран годишен комплект',
          'инв. № ' + invNumber + ' — „' + title + '“ (' + agg.n + ' бр. в кардекса), '
          + price.toFixed(2) + ' €, вписан на ' + registerDate
          + (acqRow ? ', партида № ' + acqRow.no + '/' + acqRow.year : ', без партида')
          + (prevGone ? '; замества отчисления комплект инв. № ' + (prev.inv_number == null ? '—' : prev.inv_number)
            + ' за същата година (ако актът бъде анулиран, двата документа ще са налични едновременно)' : ''));
        /* Следата за прескочените номера се пише СЛЕД самото вписване по същата
           подредба като в books:create — последният ред в дневника остава самото
           постъпление, а предупреждението стои до него. */
        if (invGap) {
          logAudit('Прескочени инвентарни номера',
            'при вписване на инв. № ' + invGap.inv_number + ' („' + title + '“, годишен комплект) '
            + 'остават неизползвани ' + (invGap.skipped === 1
              ? 'инв. № ' + invGap.from
              : invGap.skipped + ' номера: от ' + invGap.from + ' до ' + invGap.to)
            + ' — въведени на ръка, без документ по тях');
        }
        return { book_id: bookId, inv_number: invNumber, year, title, price, issue_count: agg.n, invGap };
      }).immediate();
      // Новият документ е част от фонда и се вижда в публичния онлайн каталог.
      scheduleCatalogWrite();
      return out;
    })
  );

  return { countOverduePeriodicals };
};
