// Читатели — извадени от main.js в отделен модул (Фаза 4, стъпка 17 от
// разбиването на монолита на модули по домейн). maskReaderRow/maskReaderRows/
// preparePiiForWrite/diffFields/checkRecordLimit/ftsQuery/today/logAudit се
// подават по референция — всички са function declarations (hoisted) или
// стабилен модулен export в main.js, затворени над реалните мутируеми
// състояния там (PDP_KEY, db) — работят коректно и извикани оттук.
const { ANON_READER_NAME, rowFingerprint, assertUnchanged, isValidIsoDate } = require('../security-utils');
const { isEncryptedField } = require('../pii-crypto');

/* Категорията на читателите под 14 години — дословно както я пише формата (KATEG
   в src/views/core.js), както я разпознава дневникът (a_age_u14 в
   handlers/dnevnik.js) и както я ползва гишето (CHILD_CATEGORY в
   handlers/loans.js). По нея се иска съгласие на родител/настойник. */
const CHILD_CATEGORY = 'дете до 14 г.';
/* Видът на промяната за онлайн каталога — стойността е същата като
   CATALOG_WRITE_CIRCULATION в main.js (бавният срок на гишето); виж
   test/katalog-v2464.test.js, който пази всички повиквания. */
const CIRCULATION = 'circulation';

/* УСЛОВИЕТО „БЕЗ ОТБЕЛЯЗАНО СЪГЛАСИЕ“ — НА ЕДНО МЯСТО (v2.4.65).
   =====================================================================
   „Без съгласие“ покрива ДВЕ различни липси, които спират гишето по един и същ
   начин (виж checkReaderMayBorrow в handlers/loans.js): липсващото съгласие по
   чл. 47, ал. 2 и — за читател под 14 години — липсващото съгласие на
   родител/настойник. Филтърът в „Читатели“, броячът над списъка и етикетът на
   реда питат ЕДНО И СЪЩО, иначе библиотекарката ще прочете „120 без съгласие“,
   ще отвори филтъра и ще види 118. */
/* СЛУЖЕБНИЯТ ЗАПИС НЕ Е ЧИТАТЕЛ БЕЗ СЪГЛАСИЕ (v2.4.65). „— анонимизирани
   заемания —“ се създава с gdpr_consent = 0 (handlers/gdpr.js) и никога не може
   да получи съгласие — зад него няма човек. Без това изключение, веднага щом
   анонимизирането е минало веднъж, библиотека, в която ВСЕКИ истински читател
   има съгласие, вижда „1 читател без отбелязано съгласие“, а филтърът ѝ
   предлага служебния запис като нещо за оправяне. Името се вгражда като
   CHILD_CATEGORY по-долу — константа от кода, не вход от потребител; кавичките
   се удвояват за всеки случай. */
const ANON_NAME_SQL = String(ANON_READER_NAME).replace(/'/g, "''");
const NO_CONSENT_SQL = `(r.name IS NOT '${ANON_NAME_SQL}' AND (COALESCE(r.gdpr_consent, 0) = 0
  OR (COALESCE(r.category, '') = '${CHILD_CATEGORY}' AND COALESCE(r.parent_consent, 0) = 0)))`;

/* ДЪЛЖИМА ПРЕРЕГИСТРАЦИЯ — същото условие като „Дължими пререгистрации (до
   14 дни)“ на таблото (handlers/dashboard.js): активен читател, чиято последна
   регистрация (пререгистрация или записване) навършва година до 14 дни напред
   или вече е навършила. Служебният запис на анонимизацията не е читател. */
const REREG_DUE_SQL = `(r.status = 'активен' AND r.name != '${ANON_NAME_SQL}'
  AND date(COALESCE(r.re_registered_at, r.registered_at), '+1 year') <= date('now', 'localtime', '+14 days'))`;

/* ДЕТЕ, НАВЪРШИЛО 14 ГОДИНИ (v2.4.96, Н2).
   =====================================================================
   (а) КАКВО СТАВАШЕ ДОТУК. Категорията „дете до 14 г.“ се слага при
       записването и после остава завинаги — програмата знае датата на
       раждане, но никъде не я сверява с днешната. Петнайсетгодишен читател
       продължава да се води „дете“: гишето иска съгласие на родител, писмото
       по чл. 43 отива до родителя, дневникът го брои „до 14 г.“, а правилата
       за обслужване (circulation_rules) са детските.
   (б) ЗАЩО Е ЛОШО ЗА БИБЛИОТЕКАТА. От 14 години съгласието за обработване на
       личните данни се дава от самия човек (ЗЗЛД, чл. 25в — под 14 г. то е
       на родителя), тоест картонът вече казва нещо невярно за това кой се е
       подписал и кой отговаря. Отчетът по възраст (дневникът, годишната
       справка) е изкривен, а напомнянето за пари отива до човек, който вече
       не е отговорен за заетото.
   (в) ЗАЩО ТОЧНО ТАКА. Идеята е от Koha 26.05 (bug 41814, PatronAgeRestriction
       — списък на читателите, излезли от възрастовите граници на категорията
       си) и 26.11 (bug 42112 — смяната на категория е изрично решение,
       при което се казва какво става с изтичането и известията). Затова:
       • ПРОГРАМАТА САМО ПОКАЗВА — таблото и филтър в „Читатели“; категорията не
         се сменя сама, защото смяната носи решения, които са на човек
         (съгласието, онлайн достъпът, гарантът);
       • смяната е отделен канал (readers:changeCategory), който иска изрично
         потвърждение и казва всяко последствие;
       • ДЕТЕ БЕЗ (ГОДНА) ДАТА НА РАЖДАНЕ НЕ СЕ БРОИ за навършило — не може да
         се знае; брои се отделно, за да се види колко картона да се допълнят.
   ДАТАТА Е МЕСТНАТА (`today()` от main.js), не UTC: в 01:30 на рождения ден
   UTC е още вчера. НАВЪРШВАНЕТО НА 29 ФЕВРУАРИ: роденият на 29.02 в
   невисокосна година навършва на 28.02 — „срокът, броен по години, изтича в
   съответния ден на последната година, а ако последният месец няма
   съответно число — в последния ден на месеца“ (ЗЗД, чл. 60, ал. 2). SQLite
   (`date(x, '+14 years')`) би дал 1 март, затова границата се смята тук, в
   JavaScript, и се подава като параметър: „роден на или преди <граница>“. */
const CHILD_AGE_LIMIT = 14;
const isLeapYear = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
/** Най-късната дата на раждане, при която човекът е навършил 14 г. към `todayIso`.
    @param {string} todayIso @returns {string} */
function turned14Cutoff(todayIso) {
  const [y, m, d] = String(todayIso).slice(0, 10).split('-');
  const by = Number(y) - CHILD_AGE_LIMIT;
  /* На 28.02 в невисокосна година навършват и родените на 29.02 (ЗЗД, чл. 60,
     ал. 2). Низът „<година>-02-29“ работи като граница и когато годината на
     раждането не е високосна: там просто няма такива дати. */
  const md = (m + '-' + d === '02-28' && !isLeapYear(Number(y))) ? '02-29' : m + '-' + d;
  return String(by).padStart(4, '0') + '-' + md;
}
/** Денят, в който роденият на `birthIso` навършва 14 г. (29.02 → 28.02 в
    невисокосна година). @param {string} birthIso @returns {string} */
function turns14On(birthIso) {
  const [y, m, d] = String(birthIso).slice(0, 10).split('-');
  const ty = Number(y) + CHILD_AGE_LIMIT;
  const md = (m + '-' + d === '02-29' && !isLeapYear(ty)) ? '02-28' : m + '-' + d;
  return String(ty).padStart(4, '0') + '-' + md;
}
/* Кои читатели се гледат: в детската категория, с непрекратена регистрация,
   без служебния запис на анонимизацията. Категорията се сравнява без крайни
   интервали — както я сравнява гишето (checkReaderMayBorrow в handlers/loans.js).
   ГОДНА дата на раждане = истинска дата във вида ГГГГ-ММ-ДД (`date(x) IS x`
   отхвърля „12.03.2010“ от стар внос, само година, 30.02 и празно). */
const CHILD_ACTIVE_SQL = `(TRIM(COALESCE(r.category, '')) = '${CHILD_CATEGORY}'
  AND COALESCE(r.status, '') != 'прекратен' AND r.name IS NOT '${ANON_NAME_SQL}')`;
const BIRTH_VALID_SQL = '(r.birth_date IS NOT NULL AND date(r.birth_date) IS r.birth_date)';
/** Един параметър `?` — границата от turned14Cutoff(today()). */
const TURNED14_SQL = `(${CHILD_ACTIVE_SQL} AND ${BIRTH_VALID_SQL} AND r.birth_date <= ?)`;
const CHILD_NO_BIRTH_SQL = `(${CHILD_ACTIVE_SQL} AND NOT ${BIRTH_VALID_SQL})`;
/** Огледалото на двете условия за един ред (етикетът в списъка, картонът):
    'turned' — навършил 14 г.; 'nobirth' — дете без годна дата на раждане;
    'under' — още няма 14 г.; null — не е в детската категория (или е
    прекратен/служебният запис). @param {any} r @param {string} todayIso
    @returns {'turned' | 'nobirth' | 'under' | null} */
function readerAge14(r, todayIso) {
  if (!r || String(r.category || '').trim() !== CHILD_CATEGORY) return null;
  if (String(r.status || '') === 'прекратен' || r.name === ANON_READER_NAME) return null;
  const b = r.birth_date == null ? '' : String(r.birth_date);
  if (!isValidIsoDate(b)) return 'nobirth';
  return b <= turned14Cutoff(todayIso) ? 'turned' : 'under';
}
/* Колко са навършилите и колко деца са без дата — едно място за списъка
   „Читатели“ и за таблото (handlers/dashboard.js), за да казват едно число. */
function countAge14(db, todayIso) {
  return {
    turned14: db.prepare(`SELECT COUNT(*) AS n FROM readers r WHERE ${TURNED14_SQL}`).get(turned14Cutoff(todayIso)).n,
    childNoBirth: db.prepare(`SELECT COUNT(*) AS n FROM readers r WHERE ${CHILD_NO_BIRTH_SQL}`).get().n
  };
}
/* Категориите, към които може да се премести навършилият — същите като във
   формата (KATEG в src/views/core.js, пази го test/chitateli-v2496.test.js),
   без детската, плюс категориите с отделно правило за обслужване. */
const READER_CATEGORIES = ['дете до 14 г.', 'ученик', 'студент', 'възрастен', 'пенсионер', 'специалист'];

/* ЕГН — ФОРМАТ И КОНТРОЛНА ЦИФРА (v2.4.71, находка Ч11).
   =====================================================================
   (а) КАКВО СТАВАШЕ ДОТУК. Полето се записваше каквото е: тестерът (den45,
       kanali) записа „12345“ и „abcdefghij“ като ЕГН на читател, без дума.
   (б) ЗАЩО Е ГРЕШНО. ЕГН-то се събира по чл. 42, ал. 3 от Наредба № 3, за да се
       установи самоличността на ползвателя; по ОРЗД (чл. 5, т. 1, буква „г“)
       събраните лични данни трябва да са точни. „12345“ не идентифицира никого,
       а е лично поле, което после се криптира, изнася и показва в картона като
       истинско.
   (в) ЗАЩО ТОЧНО ТАКА. Две нива:
       • ФОРМАТЪТ (точно 10 цифри; интервали и тирета от преписване се махат) е
         ПРАВИЛО — обработчикът отказва друго, по всеки път към таблицата;
       • КОНТРОЛНАТА ЦИФРА и датата в ЕГН-то (месец 1–12, 21–32 или 41–52) са
         ПРЕДУПРЕЖДЕНИЕ: в полето понякога се вписва ЛНЧ на чужденец (10 цифри, друга
         контролна сума), а и стари картони носят ЕГН, преписано отнякъде. Екранът
         пита преди записа (src/views/readers.js), а следата казва, че е записано
         ЕГН с неверна контролна цифра — нищо не минава мълчаливо.
       При редакция се проверява само ПРОМЕНЕНОТО ЕГН: заварен читател с
       неправилно ЕГН от внос не бива да спира смяната на телефона му. */
const EGN_WEIGHTS = [2, 4, 8, 5, 10, 9, 7, 3, 6];
function normalizeEgn(v) {
  if (v === undefined || v === null) return v;
  const s = String(v).trim();
  return /^[\d\s-]+$/.test(s) ? s.replace(/[\s-]/g, '') : s;
}
/* Връща '' за изправно ЕГН, иначе изречение какво не е наред с контролата. */
function egnCheckProblem(egn) {
  const d = String(egn).split('').map(Number);
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += d[i] * EGN_WEIGHTS[i];
  const ctrl = (sum % 11) % 10;
  const mm = d[2] * 10 + d[3], dd = d[4] * 10 + d[5];
  const monthOk = (mm >= 1 && mm <= 12) || (mm >= 21 && mm <= 32) || (mm >= 41 && mm <= 52);
  if (!monthOk || dd < 1 || dd > 31) return 'цифрите за месец и ден не са възможна дата на раждане';
  if (ctrl !== d[9]) return 'контролната цифра не съвпада (очаква се ' + ctrl + ')';
  return '';
}
function isPiiPlaceholderOrCipher(v) {
  const s = String(v == null ? '' : v).trim();
  // Плейсхолдърите на защитата („Защитени данни…“) и шифротекстът не са въведено ЕГН.
  return !s || /^Защитени данни/.test(s) || isEncryptedField(s);
}

/** @param {any} ipcMain @param {HandlerDeps} deps */
module.exports = function registerReadersHandlers(ipcMain, deps) {
  const {
    getDb, run, logAudit, today, ftsQuery,
    maskReaderRow, maskReaderRows, preparePiiForWrite, diffFields, checkRecordLimit,
    dialog, getMainWindow, fs, csvCell, normalizeScanCode
  } = deps;

  /* Одит v2.4.24: `alert_note` липсваше в този списък, а и INSERT-ът, и UPDATE-ът
     се строят ИЗЦЯЛО от него — тоест „Бележка при заемане“ никога не е стигала до
     базата. Полето го има във формуляра (src/views/readers.js), колоната я има в
     схемата и в миграцията, и ДВА екрана я четат: 📌 в списъка на читателите и
     открояващата се кутия на гишето (src/views/loans.js). Библиотекарят пишеше
     „Носи още старата книга на брат си“, получаваше зеленото „Читателят е
     обновен.“ — и на гишето предупреждение не се появяваше никога. */
  const READER_FIELDS = ['name', 'phone', 'address', 'address2', 'email', 'card_no', 'egn',
    'id_card_no', 'id_card_date', 'id_card_issuer', 'birth_date', 'category', 'registered_at',
    're_registered_at', 'status', 'gdpr_consent', 'gdpr_consent_date', 'parent_consent',
    'parent_consent_date', 'guarantor_name', 'guarantor_relation', 'guarantor_phone', 'note',
    'alert_note'];

  /* Датата на подписа, както идва отвън — виж дългата бележка в readerPayload.
     Празно значи „не е подадена“ (пада се към досегашната или към днешната);
     невалидна или бъдеща се ОТКАЗВА с обяснение, вместо да се подмени тихо. */
  function consentDate(v, what) {
    if (v === undefined || v === null || v === '') return null;
    const s = String(v).trim();
    if (!s) return null;
    if (!isValidIsoDate(s)) {
      throw new Error('Датата на ' + what + ' („' + v + '“) не е валидна дата. '
        + 'Въведете деня, на който ползвателят се е подписал на читателския си картон, '
        + 'или оставете полето празно, ако се подписва днес.');
    }
    if (s > today()) {
      throw new Error('Датата на ' + what + ' (' + s.split('-').reverse().join('.') + ' г.) е в бъдещето — '
        + 'днес е ' + today().split('-').reverse().join('.') + ' г. Впишете деня, на който ползвателят '
        + 'наистина се е подписал на читателския си картон.');
    }
    return s;
  }

  /* prev — досегашният ред (при редакция). Датата на съгласието се записва в момента
     на отбелязване и се пази при следващи записи; голият флаг 0/1 без дата е слаба
     защита при проверка по ЗЗЛД/GDPR. Сваленото съгласие сваля и датата. */
  function readerPayload(r, prev) {
    const out = {};
    READER_FIELDS.forEach(f => { out[f] = r[f] === undefined || r[f] === '' ? null : r[f]; });
    out.gdpr_consent = r.gdpr_consent ? 1 : 0;
    out.parent_consent = r.parent_consent ? 1 : 0;
    /* ДАТАТА НА ПОДПИСА СЕ ПРИЕМА, КОГАТО Е ПОДАДЕНА (v2.4.65).
       =================================================================
       КАКВО СТАВАШЕ ДОТУК. Датата се пишеше автоматично — днешната — и подадена
       отвън стойност се изхвърляше безмълвно. За НОВ читател това е вярно:
       човекът се подписва днес, пред библиотекарката. За ЗАВАРЕНИТЕ е грешно, а
       те са мнозинството: в проба със заварена база 120 от 125 читатели са без
       отбелязано съгласие (вписани преди версията, в която то стана
       задължително, или внесени от стара програма). Библиотекарката вади
       читателския картон, подписан през 2019 г., отбелязва съгласието — и
       програмата записва 2026 г.
       ЗАЩО Е ВАЖНО. Отметката без вярна дата не е доказателство: при проверка по
       ЗЗЛД/ОРЗД датата на съгласието е това, което се сверява с подписания
       картон, а разминаване от седем години прави записа по-лош от липсващ.
       Затова и МИГРАЦИЯ, която мълчаливо вдига съгласието на заварените, НЕ се
       прави никъде в програмата: съгласието е подпис на човек, не настройка.
       ЗАЩО ТУК, А НЕ НА ЕКРАНА. Формата е един от пътищата; вносът от стара база
       и второто работно място минават право оттук. Датата се проверява и се
       ОТКАЗВА, ако е невалидна или в бъдещето — подпис с утрешна дата не
       съществува, а тиха подмяна с днешната би върнала същия дефект. */
    /* ДНЕШНА ДАТА САМО ЗА СЪГЛАСИЕ, ОТБЕЛЯЗАНО ДНЕС (v2.4.69, находка Г3).
       (а) КАКВО СТАВАШЕ ДОТУК. `|| today()` важеше и при РЕДАКЦИЯ: заварен
           читател със съгласие БЕЗ дата (отбелязано преди v2.4.65, когато
           датата не се пазеше) получаваше днешна дата при всяко записване на
           картона — възпроизведено: смяна САМО на телефона → съгласието
           „отбелязано на 26.09.2026“, а подписът на картона е от 2018 г.
           Същото и за съгласието на родител/настойник.
       (б) ЗАЩО Е ГРЕШНО. Датата на съгласието се сверява при проверка по
           ЗЗЛД/ОРЗД с подписания картон; програмата не бива да измисля дата,
           която никой не е вписал — празната дата е честно „не е известна“, а
           измислената е невярно доказателство.
       (в) ЗАЩО ТОЧНО ТАКА. Днешната дата остава за съгласие, отметнато СЕГА
           (нов читател или отметка, която досега я е нямало) — тогава човекът
           се подписва пред библиотекарката, както казва и подсказката „празно
           = днес“. Вече отбелязаното съгласие пази датата си, КАКВАТО Е —
           включително празна. Същото правило, по което registered_at не се
           измисля при редакция (виж по-долу). */
    const keepOrToday = (field, flag) => (prev && prev[flag] ? (prev[field] || null) : today());
    out.gdpr_consent_date = out.gdpr_consent
      ? (consentDate(r.gdpr_consent_date, 'съгласието по чл. 47, ал. 2')
        || keepOrToday('gdpr_consent_date', 'gdpr_consent'))
      : null;
    out.parent_consent_date = out.parent_consent
      ? (consentDate(r.parent_consent_date, 'съгласието на родител/настойник')
        || keepOrToday('parent_consent_date', 'parent_consent'))
      : null;
    /* При РЕДАКЦИЯ празното поле пази досегашната стойност (одит v2.4.25). Дотук
       `|| today()` важеше и за редакция: читател от внесена стара база без дата на
       регистрация (точно случаят, който „Читатели по категории“ обявява отделно)
       получаваше днешната дата само защото му е поправен телефонът — и ставаше
       „новорегистриран през 2026“ в годишния отчет, на таблото и в справката, а
       пререгистрацията тръгваше от измислена дата. Днешната дата е за НОВ читател. */
    out.category = r.category || (prev && prev.category) || 'възрастен';
    out.status = r.status || (prev && prev.status) || 'активен';
    out.registered_at = r.registered_at || (prev ? prev.registered_at : today());
    return out;
  }

  /* `limit` е незадължителен и се подава САМО от подсказващите полета (заемане,
     предложения за покупка, резервации), които така или иначе показват първите
     шест реда. Дотук те получаваха ЦЕЛИЯ резултат — при 4000 читатели това е
     стотици килобайта, пренесени през IPC и изхвърлени веднага, при всеки
     натиснат клавиш. Екранът „Читатели“ нарочно не подава limit: там търсенето
     трябва да върне всички съвпадения, защото списъкът се странира отсам. */
  /* v2.4.29: списъкът показва и колко документа държи читателят в момента и
     дали има просрочие — дотук се разбираше само с отваряне на гишето за всеки.
     Двата брояча са корелирани подзаявки по idx_loans_reader — при 3 000 читатели
     и 100 000 заемания са милисекунди. */
  /* v2.4.31 (производителност): двете корелирани подзаявки на ред обикаляха
     idx_loans_reader за ВСЕКИ читател (3 000 читатели × ~33 заемания × 2 = 200 000
     стъпки, измерено 112 ms); един агрегат по отворените заемания (idx_loans_open,
     ~1 000 реда) и LEFT JOIN дават същите числа за под 20 ms. */
  const READER_LIST_SELECT = `
    SELECT r.*, COALESCE(o.open_loans, 0) AS open_loans, COALESCE(o.overdue_loans, 0) AS overdue_loans
    FROM readers r
    LEFT JOIN (
      SELECT reader_id, COUNT(*) AS open_loans,
             SUM(CASE WHEN date_due IS NOT NULL AND date_due < date('now', 'localtime') THEN 1 ELSE 0 END) AS overdue_loans
      FROM loans WHERE date_in IS NULL GROUP BY reader_id
    ) o ON o.reader_id = r.id`;
  /* readers:list(query, limit) — масив (както досега: гише, предложения, етикети).
     readers:list(query, limit, page) — прозорец (v2.4.31): page = { offset, limit,
     cat, status } връща { rows, total } — списъкът „Читатели“ при 3 000 читатели
     теглеше 2 МБ с всички лични данни при всяко отваряне и търсене. */
  ipcMain.handle('readers:list', /** @param {unknown} e @param {IpcArg<'readers:list'>} query @param {IpcArg<'readers:list', 1>} [limit] @param {IpcArg<'readers:list', 2>} [page] @returns {IpcReply<'readers:list'>} */ (e, query, limit, page) =>
    run(() => {
      const db = getDb();
      // Името минава през FTS5 (виж books:list за обяснението); телефон и
      // карта остават LIKE — цифри, без проблем с регистъра, а "съдържа навсякъде"
      // помага при търсене по част от номера.
      const conds = [], params = [];
      if (query && query.trim()) {
        const q = `%${query.trim()}%`;
        conds.push('(r.id IN (SELECT rowid FROM readers_fts WHERE readers_fts MATCH ?) OR r.phone LIKE ? OR r.card_no LIKE ?)');
        params.push(ftsQuery(query), q, q);
      }
      if (!page || typeof page !== 'object') {
        const cap = limit != null && Number.isFinite(limit) && limit > 0 ? ' LIMIT ' + Math.min(Math.floor(limit), 500) : '';
        const W = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
        const all = maskReaderRows(db.prepare(`${READER_LIST_SELECT} ${W} ORDER BY r.name, r.id${cap}`).all(...params));
        const t0 = today();
        for (const row of all) row.age14 = readerAge14(row, t0);   // Н2 (v2.4.96) — и в масива
        return all;
      }
      if (page.cat) { conds.push("COALESCE(r.category, '') = ?"); params.push(String(page.cat)); }
      if (page.status) { conds.push("COALESCE(r.status, '') = ?"); params.push(String(page.status)); }
      /* ФИЛТЪР „БЕЗ ОТБЕЛЯЗАНО СЪГЛАСИЕ“ (v2.4.65).
         =================================================================
         КАКВО СТАВАШЕ ДОТУК. От v2.4.61 гишето отказва заемане на читател без
         отбелязано съгласие по чл. 47, ал. 2 — правилно, но заварената база е
         пълна с такива: в проба със заварена база 120 от 125 читатели. Нито
         една миграция не ги отбелязва (и не бива — съгласието е подпис, не
         настройка), а „Читатели“ приемаше филтри само по категория и състояние.
         Тоест библиотекарката научаваше за всеки от тези 120 читатели поотделно,
         на гишето, с читателя пред нея, от червена кутия с бутон „Отвори
         картона“ — по един. Начин да ги ВИДИ заедно и да ги подкара един по един
         с картоните в ръка нямаше.
         КАКВО ПРАВИ ПОПРАВКАТА. Филтърът е в ОБРАТОРА, а не на екрана, по две
         причини: списъкът е прозоречен (екранът вижда само изтеглената порция и
         не може да филтрира достоверно) и броят „колко са общо“ трябва да е
         верен, за да значи нещо. `noConsent` по-долу върви с всяка страница —
         той е числото в предупреждението над списъка. */
      if (page.consent === 'no') conds.push(NO_CONSENT_SQL);
      else if (page.consent === 'yes') conds.push('NOT ' + NO_CONSENT_SQL);
      /* ФИЛТЪР „ДЪЛЖИМА ПРЕРЕГИСТРАЦИЯ“ (v2.4.69, находка Г10).
         Таблото казва „Дължими пререгистрации (до 14 дни): N“ и числото води
         тук — а тук такъв филтър нямаше: библиотекарката виждаше целия списък
         и нямаше как да разбере кои са тези N. Условието е ДОСЛОВНО това на
         таблото (REREG_DUE_SQL горе), за да съвпадат числата. */
      if (page.rereg === 'due') conds.push(REREG_DUE_SQL);
      /* ФИЛТЪР „НАВЪРШИЛИ 14 Г.“ / „ДЕЦА БЕЗ ДАТА НА РАЖДАНЕ“ (v2.4.96, Н2) — по
         образеца на „дължима пререгистрация“: условието е ДОСЛОВНО това на
         таблото (TURNED14_SQL / CHILD_NO_BIRTH_SQL горе), за да съвпадат
         числата. Виж дългата бележка при turned14Cutoff. */
      const t = today();
      if (page.age14 === 'turned') { conds.push(TURNED14_SQL); params.push(turned14Cutoff(t)); }
      else if (page.age14 === 'nobirth') conds.push(CHILD_NO_BIRTH_SQL);
      const W = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
      const lim = Math.min(Math.max(parseInt(page.limit, 10) || 300, 1), 2000);
      const offset = Math.max(parseInt(page.offset, 10) || 0, 0);
      const rows = maskReaderRows(db.prepare(`${READER_LIST_SELECT} ${W} ORDER BY r.name, r.id LIMIT ? OFFSET ?`).all(...params, lim, offset));
      // Етикетът „навършил 14 г.“ на реда — същото правило, огледано за един ред.
      for (const row of rows) row.age14 = readerAge14(row, t);
      const total = db.prepare(`SELECT COUNT(*) AS n FROM readers r ${W}`).get(...params).n;
      /* Броят на ВСИЧКИ без съгласие — независимо от търсенето и останалите
         филтри: предупреждението над списъка казва колко читатели не могат да
         заемат, а не колко от намерените в момента. Един COUNT по таблица от
         3 000 реда е под милисекунда. */
      const noConsent = db.prepare(`SELECT COUNT(*) AS n FROM readers r WHERE ${NO_CONSENT_SQL}`).get().n;
      const reregDue = db.prepare(`SELECT COUNT(*) AS n FROM readers r WHERE ${REREG_DUE_SQL}`).get().n;
      const { turned14, childNoBirth } = countAge14(db, t);   // Н2 (v2.4.96)
      return { rows, total, offset, limit: lim, noConsent, reregDue, turned14, childNoBirth };
    })
  );
  /* `_rev` — отпечатък на реда към момента на отварянето (v2.4.56); формата го
     връща при записа и readers:update отказва, ако междувременно друго работно
     място е пипнало същия читател. Смята се ПРЕДИ маскирането: маскираният ред
     не носи истинските стойности и отпечатъкът му би се сменял според това дали
     защитата на личните данни е отключена, тоест би отказвал редакция без
     никаква чужда промяна. Виж rowFingerprint в security-utils.js. */
  ipcMain.handle('readers:get', /** @param {unknown} e @param {IpcArg<'readers:get'>} id @returns {IpcReply<'readers:get'>} */ (e, id) => run(() => {
    const raw = getDb().prepare('SELECT * FROM readers WHERE id = ?').get(id);
    if (!raw) return raw;
    const rev = rowFingerprint(raw, READER_FIELDS);
    const out = maskReaderRow(raw);
    if (out) {
      out._rev = rev;
      /* Н2 (v2.4.96): картонът казва „навършил 14 г. на …“ и предлага смяна на
         категорията — по същото правило като таблото и филтъра. */
      out.age14 = readerAge14(raw, today());
      out.turned14On = out.age14 === 'turned' || out.age14 === 'under' ? turns14On(String(raw.birth_date)) : null;
    }
    return out;
  }));
  // normalizeScanCode() (v1.70.1, security-utils.js): баркод четецът въвежда
  // текста буква по буква като клавиатура, а активна кирилска (фонетична)
  // разредба на Windows превръща букви от Code 39 картата (напр. B) в
  // кирилски еквивалент (Б) — картата не се намираше, макар да е сканирана
  // правилно. Виж и books:byBarcode за същия дефект/поправка.
  ipcMain.handle('readers:byCard', /** @param {unknown} e @param {IpcArg<'readers:byCard'>} card @returns {IpcReply<'readers:byCard'>} */ (e, card) => run(() => maskReaderRow(getDb().prepare('SELECT * FROM readers WHERE card_no = ?').get(normalizeScanCode(card)))));
  /* НОВ ЧИТАТЕЛ БЕЗ ОТБЕЛЯЗАНО СЪГЛАСИЕ НЕ СЕ ЗАПИСВА (v2.4.61).
     =====================================================================
     КАКВО СТАВАШЕ ДОТУК. Формата за читател отказва запис без отметнато съгласие
     още от v2.2.0 („Отбележете съгласието по чл. 47 и ОРЗД.“ — saveReader в
     src/views/readers.js), но обработчикът приемаше всичко. А формата е само
     ЕДИН от пътищата към тази таблица: вносът от стара база, мобилният път,
     второто работно място и всяко повикване по API минават право оттук. Тоест
     правилото, което библиотекарката вижда на екрана, не важеше за нито един от
     останалите пътища — и в картотеката се появяваха читатели без съгласие,
     които после спокойно заемаха документи (виж checkReaderMayBorrow в
     handlers/loans.js — другата половина на същата поправка).
     ЗАЩО Е ВАЖНО. Читателската регистрация по чл. 42, ал. 3 събира име, ЕГН,
     адрес и данни от личната карта, а заемането добавя към тях кой какво чете —
     чувствителни лични данни. Основанието да се обработват е съгласието, което
     ползвателят дава при записването си, заедно със запознаването с Правилата за
     обслужване (чл. 47, ал. 2). Записът в програмата е вътрешното доказателство
     за него; при проверка по ЗЗЛД/ОРЗД читател без отбелязано съгласие е ред,
     който библиотеката не може да обясни.
     ЗАЩО САМО ПРИ СЪЗДАВАНЕ. readers:update нарочно НЕ отказва: оттеглянето на
     съгласието е право на гражданина („мога да оттегля съгласието си по всяко
     време“ — текстът, който стои и на подписвания картон), тоест библиотекарката
     трябва да може да свали отметката. Свалянето спира по-нататъшното заемане
     (пак checkReaderMayBorrow), но не заличава миналото — за заличаването има
     „Анонимизиране“. */
  /* СЪГЛАСИЕТО НА РОДИТЕЛ/НАСТОЙНИК ЗА ДЕТЕ ДО 14 Г. (v2.4.65).
     =====================================================================
     КАКВО СТАВАШЕ ДОТУК. Полето `parent_consent` съществува в схемата, формата
     има отметка за него и дори показва датата, на която е дадено — а НИКОЙ не го
     четеше: нито този проверяващ, нито checkReaderMayBorrow на гишето. Дете на
     7 години се записваше и заемаше с `parent_consent = 0`, тоест отметката във
     формата беше украса. Това е буквално същият дефект, който v2.4.61 затвори за
     `gdpr_consent` — само че за другото поле.
     ЗАЩО Е ВАЖНО ЗА БИБЛИОТЕКАТА. Съгласието за обработване на личните данни на
     дете под 14 г. се дава от носещия родителска отговорност, не от детето
     (чл. 47, ал. 2 от Наредба № 3 стъпва върху същото правило, върху което
     стъпва и гарантът в самата форма: „отговорността за връщане на заетите
     документи и контактът при просрочие са на родителя/настойника, не на
     детето“). Регистрация на дете без него е ред, който библиотеката не може да
     обясни при проверка — и по който после се праща напомнително писмо по чл. 43
     с искане за пари.
     ЗАЩО САМО ПРИ СЪЗДАВАНЕ. Точно както при gdpr_consent по-горе: оттеглянето е
     право на родителя и readers:update трябва да може да свали отметката.
     Свалянето спира по-нататъшното заемане (checkReaderMayBorrow), но не
     заличава миналото.
     ЗАВАРЕНИТЕ ДЕЦА НЕ СЕ ЗАКЛЮЧВАТ БЕЗ ПЪТ НАПРЕД — те са в същото положение
     като заварените читатели без съгласие по чл. 47 (виж филтъра „без съгласие“
     в readers:list): намират се от „Читатели“ → филтър „без съгласие“ и се
     отбелязват с датата на подписа на родителя. */
  /* Проверката на ЕГН — виж дългата бележка при egnCheckProblem горе. Връща
     предупреждението (или '') за следата. `prev` — досегашният ред при
     редакция: непромененото ЕГН не се проверява. */
  function checkEgn(r, prev) {
    if (!r || r.egn === undefined || r.egn === null || r.egn === '') return '';
    r.egn = normalizeEgn(r.egn);
    if (isPiiPlaceholderOrCipher(r.egn)) return '';
    if (prev && prev.egn) {
      let prevPlain = prev.egn;
      if (isPiiPlaceholderOrCipher(prevPlain) && typeof maskReaderRow === 'function') {
        const m = maskReaderRow({ egn: prev.egn, id_card_no: null });
        prevPlain = m ? m.egn : prevPlain;
      }
      if (String(prevPlain).replace(/[\s-]/g, '') === r.egn) return '';
    }
    if (!/^\d{10}$/.test(r.egn)) {
      throw new Error('ЕГН „' + r.egn + '“ не е ЕГН — трябва да е точно 10 цифри. Проверете го в личната карта '
        + 'на читателя или оставете полето празно. Читателят НЕ е записан.');
    }
    return egnCheckProblem(r.egn);
  }
  function assertConsent(r) {
    if (!r || !r.gdpr_consent) {
      throw new Error('Читателят не може да бъде записан без отбелязано съгласие по чл. 47, ал. 2 '
        + 'и за обработване на личните данни. Отбележете го в картона на читателя (ползвателят се '
        + 'подписва на читателския си картон) и запишете отново.');
    }
    if (String(r.category || '').trim() === CHILD_CATEGORY && !r.parent_consent) {
      throw new Error('За читател от категория „' + CHILD_CATEGORY + '“ се иска и отбелязано съгласие на '
        + 'родител/настойник — съгласието за обработване на лични данни на дете под 14 години се дава от '
        + 'родителя/настойника, не от детето. Отбележете го в картона на читателя (родителят се подписва '
        + 'на читателския картон, с неговата дата) и запишете отново.');
    }
  }
  /* ИСТОРИЯТА НА ЗАПИСВАНИЯТА (v2.4.71, находка Д3 — частта на гишето).
     =====================================================================
     (а) КАКВО СТАВАШЕ ДОТУК. Картонът пази само ПОСЛЕДНАТА пререгистрация
         (re_registered_at). „Регистрирани читатели през 2025 г.“ се броеше по
         нея — и когато читателят се пререгистрира през 2026, той изчезваше от
         вече подадения отчет за 2025 г.
     (б) ЗАЩО Е ГРЕШНО. Годишният отчет е подписан документ; число за минала
         година не бива да се сменя със задна дата от днешна работа на гишето.
     (в) ЗАЩО ТОЧНО ТАКА. Всяко записване и всяка нова дата на пререгистрация
         оставя ред в `reader_registrations` (миграция 19) — в СЪЩАТА транзакция
         като картона. `INSERT OR IGNORE`, защото (reader_key, date) е уникално:
         повторно записване на картона със същата дата не дублира реда, а
         заварените редове (попълнени от миграцията) не се пипат. Броенето по
         години е в handlers/stats.js. Таблицата се проверява веднъж на база —
         изолиран тест със стара схема не бива да гърми при запис на читател. */
  let regTableDb = null, regTableOk = false;
  function regTableReady(db) {
    if (regTableDb !== db) {
      regTableOk = !!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'reader_registrations'").get();
      regTableDb = db;
    }
    return regTableOk;
  }
  function noteRegistration(db, readerId, date, kind) {
    if (!readerId || !date || !isValidIsoDate(String(date).slice(0, 10))) return;
    if (!regTableReady(db)) return;
    /* reader_key = 'r' + id — остава и след изтриване/заличаване на картона,
       за да не падне броят за вече отчетена година (виж db/schema.sql). */
    db.prepare('INSERT OR IGNORE INTO reader_registrations (reader_id, reader_key, date, kind) VALUES (?, ?, ?, ?)')
      .run(readerId, 'r' + readerId, String(date).slice(0, 10), kind);
  }

  /* Премества реда „записване“ от старата на новата дата. Връща true, ако е
     имало такъв ред (виж readers:update). */
  function moveRegistration(db, readerId, fromDate, toDate) {
    if (!fromDate || !toDate || !isValidIsoDate(String(toDate).slice(0, 10)) || !regTableReady(db)) return false;
    const key = 'r' + readerId, to = String(toDate).slice(0, 10), from = String(fromDate).slice(0, 10);
    if (db.prepare('SELECT 1 FROM reader_registrations WHERE reader_key = ? AND date = ?').get(key, to)) {
      return db.prepare("DELETE FROM reader_registrations WHERE reader_key = ? AND date = ? AND kind = 'записване'")
        .run(key, from).changes > 0;
    }
    return db.prepare("UPDATE reader_registrations SET date = ? WHERE reader_key = ? AND date = ? AND kind = 'записване'")
      .run(to, key, from).changes > 0;
  }

  /* ЧУЖДА КНИГА ПО МЗС У ЧИТАТЕЛЯ — ЗА ГИШЕТО (v2.4.71, находка М8).
     (а) Изходяща заявка по МЗС в състояние „получено“ с читател значи, че
         книгата на ДРУГА библиотека е у него. Таблото и регистърът я показват,
         а гишето — „заети: 0 / 5“, дори когато срокът ѝ е изтекъл.
     (б) Библиотекарката стои с читателя пред себе си точно на гишето — там е
         моментът да я поиска обратно; чуждата книга е задължение на
         библиотеката към партньора.
     (в) Отделен канал (а не поле в readers:get, който пълни и формата за
         редакция): връща заявките с `overdue`, за да ги оцвети екранът. */
  ipcMain.handle('readers:mzsHeld', /** @param {unknown} e @param {IpcArg<'readers:mzsHeld'>} readerId @returns {IpcReply<'readers:mzsHeld'>} */ (e, readerId) =>
    run(() => {
      const db = getDb();
      const cols = db.prepare('PRAGMA table_info(mzs_requests)').all().map(c => c.name);
      if (!cols.includes('reader_id')) return [];
      const t = today();
      return db.prepare(`SELECT id, no, year, partner, author, title, due_date, date_received
          FROM mzs_requests WHERE reader_id = ? AND direction = 'изходящо' AND status = 'получено'
          ORDER BY COALESCE(due_date, '9999-12-31'), year, no`).all(readerId)
        .map(m => Object.assign(m, { overdue: !!(m.due_date && m.due_date < t) }));
    })
  );

  /* ---------------- Н2 (v2.4.96): дете, навършило 14 години ----------------
     Двата канала по-долу са единственият път, по който програмата ПРЕДЛАГА
     смяна на детската категория. Дълга бележка защо — при turned14Cutoff горе.
     readers:ageCheck казва на екрана всичко, което ще се промени, ПРЕДИ
     библиотекарката да потвърди; readers:changeCategory е правилото —
     проверява наново всяко условие и не разчита на екрана. */

  /* ПРАВИЛАТА ЗА ОБСЛУЖВАНЕ ПРЕДИ И СЛЕД. Ефективното правило е circRule от
     handlers/circ-rules.js — ако main.js го подава (deps.circRule). Модулът
     „Читатели“ се регистрира ПРЕДИ правилата и днес main.js не го подава
     (виж доклада за v2.4.96); дотогава тук стои огледало на същата сметка:
     полето на категорията, иначе общата настройка, а сроковете — 30 дни при
     празно или нулево (withDefaults там). */
  function effectiveRule(db, category) {
    if (typeof deps.circRule === 'function') return deps.circRule(category);
    const g = db.prepare(`SELECT loan_days, max_books, extensions_count, extension_days,
      suspend_per_day, suspend_max FROM settings WHERE id = 1`).get() || {};
    const r = category ? db.prepare('SELECT * FROM circulation_rules WHERE category = ?').get(category) : null;
    const pick = (k) => (r && r[k] != null ? r[k] : g[k]);
    const o = {
      loan_days: pick('loan_days'), max_books: pick('max_books'), extensions_count: pick('extensions_count'),
      extension_days: pick('extension_days'), suspend_per_day: pick('suspend_per_day'), suspend_max: pick('suspend_max')
    };
    const days = (v) => (v == null || v === '' || Number(v) <= 0 ? 30 : v);
    o.loan_days = days(o.loan_days);
    o.extension_days = days(o.extension_days);
    return o;
  }
  /* Как се чете всяко поле — със същите думи и тълкуване като екрана
     „Правила за обслужване“ (src/views/settings.js) и гишето (handlers/loans.js):
     max_books 0/празно = без ограничение; extensions_count празно = 2, 0 = без
     ограничение; наказанието 0/празно = изключено. */
  /** @type {Array<[string, string, (v: any) => string]>} */
  const RULE_TEXT = [
    ['loan_days', 'срок за заемане', (v) => v + ' дни'],
    ['max_books', 'най-много документа наведнъж', (v) => (Number(v) > 0 ? String(v) : 'без ограничение')],
    ['extensions_count', 'продължавания', (v) => (v == null || v === '' ? '2' : Number(v) === 0 ? 'без ограничение' : String(v))],
    ['extension_days', 'продължаване с', (v) => v + ' дни'],
    ['suspend_per_day', 'наказание (дни без заемане за ден забава)', (v) => (Number(v) > 0 ? String(v) : 'изключено')]
  ];
  /** Разликите между две правила — по едно изречение за поле. */
  function ruleChanges(a, b) {
    const out = [];
    for (const [k, label, fmt] of RULE_TEXT) {
      const x = fmt(a[k]), y = fmt(b[k]);
      if (x !== y) out.push(label + ': ' + x + ' → ' + y);
    }
    return out;
  }
  function adultCategories(db) {
    const set = new Set(READER_CATEGORIES);
    db.prepare("SELECT category FROM circulation_rules WHERE TRIM(COALESCE(category, '')) <> ''").all()
      .forEach(x => set.add(String(x.category).trim()));
    set.delete(CHILD_CATEGORY);
    return [...set];
  }
  const bgD = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('.') : '');
  /* Последствията извън картона — едни и същи думи в прозореца и в отговора.
     Писмото по чл. 43 (handlers/notices.js → noticeAddressee, и
     loans:overdueByReader в handlers/loans.js) се адресира до гаранта САМО при
     категория „дете до 14 г.“; дневникът (handlers/dnevnik.js) брои по
     категорията, записана в събитието в момента на посещението. */
  function age14Effects(raw) {
    const out = ['Напомнителните писма по чл. 43 вече ще се адресират до самия читател — на неговото име, телефон и '
      + 'имейл, а не до родителя/настойника' + (raw.guarantor_name ? ', дори той да остане вписан в картона' : '') + '.',
      'Дневникът на библиотеката ще брои новите му посещения и заемания по новата категория; вече вписаните '
      + 'остават с категорията, която са имали в деня си.'];
    if (raw.parent_consent) {
      out.push('Отметката „съгласие на родител/настойник“' + (raw.parent_consent_date ? ' (' + bgD(raw.parent_consent_date) + ')' : '')
        + ' остава в картона като история — за новата категория тя вече не се изисква.');
    }
    return out;
  }

  ipcMain.handle('readers:ageCheck', /** @param {unknown} e @param {IpcArg<'readers:ageCheck'>} id @returns {IpcReply<'readers:ageCheck'>} */ (e, id) =>
    run(() => {
      const db = getDb();
      const raw = db.prepare('SELECT * FROM readers WHERE id = ?').get(id);
      if (!raw) throw new Error('Читателят не е намерен — вероятно е изтрит от друго работно място.');
      const t = today();
      const age14 = readerAge14(raw, t);
      const currentRule = effectiveRule(db, raw.category);
      const openLoans = db.prepare('SELECT COUNT(*) AS n FROM loans WHERE reader_id = ? AND date_in IS NULL').get(id).n;
      const options = adultCategories(db).map(category => {
        const rule = effectiveRule(db, category);
        return { category, rule, changes: ruleChanges(currentRule, rule),
          overLimit: Number(rule.max_books) > 0 && openLoans > Number(rule.max_books) };
      });
      return {
        id: raw.id, name: raw.name, card_no: raw.card_no ?? null, category: raw.category ?? null,
        birth_date: raw.birth_date ?? null, age14,
        turned14On: age14 === 'turned' || age14 === 'under' ? turns14On(String(raw.birth_date)) : null,
        gdpr_consent: raw.gdpr_consent ? 1 : 0, gdpr_consent_date: raw.gdpr_consent_date ?? null,
        parent_consent: raw.parent_consent ? 1 : 0, parent_consent_date: raw.parent_consent_date ?? null,
        online_consent: raw.online_consent ? 1 : 0, online_consent_date: raw.online_consent_date ?? null,
        guarantor: raw.guarantor_name ? { name: raw.guarantor_name, relation: raw.guarantor_relation ?? null,
          phone: raw.guarantor_phone ?? null } : null,
        openLoans, currentRule, options, effects: age14Effects(raw), _rev: rowFingerprint(raw, READER_FIELDS)
      };
    })
  );

  /* СМЯНАТА НА КАТЕГОРИЯТА — ПРАВИЛОТО Е ТУК (v2.4.96, Н2; Koha 26.11, bug 42112).
     (а) Досега единственият път беше формата: падащото меню „Категория“ и
         „Запиши“. Той сменяше категорията мълчаливо — без дума, че съгласието
         вече трябва да е на самия читател, че онлайн достъпът му стои по подпис
         на родителя, че писмата по чл. 43 вече отиват до него и че правилата за
         обслужване стават други.
     (б) Всяко от тези неща е последица с правно значение (ЗЗЛД/ОРЗД, чл. 47,
         ал. 2 от Наредба № 3, чл. 43) и библиотекарката трябва да я ЧУЕ, преди
         да се случи, а не да я открие на гишето или от оплакване.
     (в) Затова каналът:
         • иска `confirm: true` — нищо не се сменя без изрично потвърждение;
         • сменя САМО категория на читател от детската категория, който по
           датата на раждане вече е навършил 14 г. (иначе би бил път за
           заобикаляне на съгласието на родителя);
         • при онлайн достъп ИСКА решение (`online: 'keep' | 'revoke'`) — не го
           отменя мълчаливо и не го оставя мълчаливо;
         • съгласието по чл. 47, ал. 2 НЕ го отбелязва сам: отбелязва го само
           при `gdprConsentNow` (читателят се е подписал), с проверена дата;
         • гарантът остава, освен при `clearGuarantor`;
         • пише ЕДИН ред в одитната следа с „преди → след“ на всяко пипнато
           поле, и връща изреченията за всичко, което се е променило. */
  ipcMain.handle('readers:changeCategory', /** @param {unknown} e @param {IpcArg<'readers:changeCategory'>} arg @returns {IpcReply<'readers:changeCategory'>} */ (e, arg) =>
    run(() => {
      const db = getDb();
      const a = arg || /** @type {any} */ ({});
      const prev = db.prepare('SELECT * FROM readers WHERE id = ?').get(a.id);
      if (!prev) throw new Error('Читателят не е намерен — вероятно е изтрит от друго работно място.');
      assertUnchanged(prev, a._rev, READER_FIELDS, 'Читателят е променен');
      if (String(prev.category || '').trim() !== CHILD_CATEGORY) {
        throw new Error(prev.name + ' не е в категория „' + CHILD_CATEGORY + '“ (сега: „' + (prev.category || '—')
          + '“). Тази смяна е само за дете, навършило 14 години; друга категория се сменя от картона („Редакция“).');
      }
      const t = today();
      const age = readerAge14(prev, t);
      if (age === 'nobirth') {
        throw new Error('В картона на ' + prev.name + ' няма (годна) дата на раждане — не може да се провери дали е навършил '
          + CHILD_AGE_LIMIT + ' години. Впишете датата на раждане в картона („Редакция“) и опитайте отново. Категорията НЕ е сменена.');
      }
      if (age !== 'turned') {
        throw new Error(prev.name + ' навършва ' + CHILD_AGE_LIMIT + ' години на ' + bgD(turns14On(String(prev.birth_date)))
          + ' г. — дотогава съгласието за обработване на личните му данни се дава от родителя/настойника и категорията остава '
          + '„' + CHILD_CATEGORY + '“. Категорията НЕ е сменена.');
      }
      const category = String(a.category || '').trim();
      const allowed = adultCategories(db);
      if (!category || !allowed.includes(category)) {
        throw new Error('Изберете новата категория измежду: ' + allowed.map(c => '„' + c + '“').join(', ') + '. Категорията НЕ е сменена.');
      }
      if (a.confirm !== true) {
        throw new Error('Смяната на категорията иска изрично потвърждение — нищо не е сменено.');
      }
      const hasOnline = !!prev.online_consent;
      if (hasOnline && a.online !== 'keep' && a.online !== 'revoke') {
        throw new Error(prev.name + ' има онлайн достъп (мобилното приложение) по съгласие, дадено от родителя'
          + (prev.online_consent_date ? ' на ' + bgD(prev.online_consent_date) + ' г.' : '') + '. Изберете изрично дали остава '
          + 'или се отменя — от 14 г. съгласието за него се дава от самия читател. Категорията НЕ е сменена.');
      }
      // Датата на подписа — по правилото на readerPayload (невалидна или бъдеща се отказва).
      const gdprDate = a.gdprConsentNow ? (consentDate(a.gdprConsentDate, 'съгласието по чл. 47, ал. 2') || t) : null;

      const after = Object.assign({}, prev, { category });
      if (a.gdprConsentNow) { after.gdpr_consent = 1; after.gdpr_consent_date = gdprDate; }
      if (hasOnline && a.online === 'revoke') { after.online_consent = 0; after.online_consent_date = null; }
      if (a.clearGuarantor) { after.guarantor_name = null; after.guarantor_relation = null; after.guarantor_phone = null; }
      const FIELDS = ['category', 'gdpr_consent', 'gdpr_consent_date', 'online_consent', 'online_consent_date',
        'guarantor_name', 'guarantor_relation', 'guarantor_phone'];
      const diff = diffFields(prev, after, FIELDS);
      db.transaction(() => {
        db.prepare(`UPDATE readers SET category = @category, gdpr_consent = @gdpr_consent, gdpr_consent_date = @gdpr_consent_date,
            guarantor_name = @guarantor_name, guarantor_relation = @guarantor_relation, guarantor_phone = @guarantor_phone
          WHERE id = @id`).run({ id: prev.id, category, gdpr_consent: after.gdpr_consent ? 1 : 0,
          gdpr_consent_date: after.gdpr_consent_date ?? null, guarantor_name: after.guarantor_name ?? null,
          guarantor_relation: after.guarantor_relation ?? null, guarantor_phone: after.guarantor_phone ?? null });
        if (hasOnline && a.online === 'revoke') {
          db.prepare('UPDATE readers SET online_consent = 0, online_consent_date = NULL WHERE id = ?').run(prev.id);
        }
      }).immediate();

      /* Какво се е случило — по едно изречение; същите изречения влизат и в
         одитната следа, за да може после да се разбере какво е казано. */
      const msgs = ['Категорията е сменена: „' + prev.category + '“ → „' + category + '“ (навършил '
        + CHILD_AGE_LIMIT + ' г. на ' + bgD(turns14On(String(prev.birth_date))) + ' г.).'];
      let borrowBlocked = false;
      if (a.gdprConsentNow) {
        msgs.push('Съгласието по чл. 47, ал. 2 и за обработване на личните данни е отбелязано като дадено от самия читател на '
          + bgD(gdprDate) + ' г.');
      } else if (!prev.gdpr_consent) {
        borrowBlocked = true;
        msgs.push('ВНИМАНИЕ: в картона няма отбелязано съгласие по чл. 47, ал. 2 — гишето ще откаже заемане, докато '
          + 'читателят не се подпише сам на картона и съгласието не бъде отбелязано („Редакция“).');
      } else {
        msgs.push('Съгласието по чл. 47, ал. 2 остава с досегашната дата' + (prev.gdpr_consent_date ? ' (' + bgD(prev.gdpr_consent_date) + ')' : '')
          + ' — дадено, докато читателят е бил под ' + CHILD_AGE_LIMIT + ' г., тоест от родителя. От ' + CHILD_AGE_LIMIT
          + ' г. съгласието се дава от самия читател — помолете го да се подпише на картона и отбележете датата.');
      }
      if (hasOnline) {
        msgs.push(a.online === 'revoke'
          ? 'Онлайн достъпът е отменен — читателят влиза в приложението отново, след като сам даде съгласие (картон → „Онлайн достъп“).'
          : 'Онлайн достъпът остава по решение на библиотекаря; съгласието за него е дадено от родителя'
            + (prev.online_consent_date ? ' на ' + bgD(prev.online_consent_date) + ' г.' : '') + '.');
      }
      if (prev.guarantor_name) {
        msgs.push(a.clearGuarantor
          ? 'Родителят/настойникът (' + prev.guarantor_name + ') е махнат от картона.'
          : 'Родителят/настойникът (' + prev.guarantor_name + ') остава в картона като информация.');
      }
      const r0 = effectiveRule(db, prev.category), r1 = effectiveRule(db, category);
      const ch = ruleChanges(r0, r1);
      msgs.push(ch.length
        ? 'Правилата за обслужване се сменят: ' + ch.join('; ') + '. Вече заетите документи пазят срока си; новите заемания и продълженията са по новите правила.'
        : 'Правилата за обслужване остават същите.');
      const openLoans = db.prepare('SELECT COUNT(*) AS n FROM loans WHERE reader_id = ? AND date_in IS NULL').get(prev.id).n;
      if (Number(r1.max_books) > 0 && openLoans > Number(r1.max_books)) {
        msgs.push('Читателят държи ' + openLoans + ' документа — повече от ' + r1.max_books + ', колкото позволява „' + category
          + '“; нови заемания няма да се допускат, докато не върне част от тях.');
      }
      msgs.push(...age14Effects(prev).slice(0, 1));
      logAudit('Смяна на категория (навършени ' + CHILD_AGE_LIMIT + ' г.)',
        'карта ' + (prev.card_no || '') + ' — ' + prev.name + ': ' + msgs.join(' '), diff);
      // Категорията е в снимката за мобилното приложение (v2.4.76).
      if (typeof deps.scheduleOnlineSync === 'function') deps.scheduleOnlineSync();
      return { before: String(prev.category), category, messages: msgs, borrowBlocked };
    })
  );
  ipcMain.handle('readers:create', /** @param {unknown} e @param {IpcArg<'readers:create'>} r @returns {IpcReply<'readers:create'>} */ (e, r) =>
    run(() => {
      const db = getDb();
      /* Редът е нарочен: първо техническата граница на записите, после правилото
         за съдържанието. Библиотека, опряла в лимита, трябва да чуе точно това —
         съобщението за съгласието би я пратило да поправя нещо, което няма да
         помогне. */
      checkRecordLimit('readers');
      assertConsent(r);
      const egnWarn = checkEgn(r, null);   // Ч11 (v2.4.71)
      const payload = readerPayload(r);
      preparePiiForWrite(payload, null);
      const id = db.transaction(() => {
        const info = db.prepare(`
          INSERT INTO readers (${READER_FIELDS.join(',')}) VALUES (${READER_FIELDS.map(f => '@' + f).join(',')})
        `).run(payload);
        // Историята на записванията (Д3, v2.4.71) — виж noteRegistration.
        noteRegistration(db, info.lastInsertRowid, payload.registered_at, 'записване');
        if (payload.re_registered_at && payload.re_registered_at !== payload.registered_at) {
          noteRegistration(db, info.lastInsertRowid, payload.re_registered_at, 'пререгистрация');
        }
        return info.lastInsertRowid;
      }).immediate();
      logAudit('Нов читател', 'карта ' + (r.card_no || '') + ' — ' + r.name
        + (egnWarn ? '; ВНИМАНИЕ: ЕГН с ' + egnWarn + ' — записано по потвърждение на библиотекаря' : ''));
      return id;
    })
  );
  /* ПАДАЩОТО МЕНЮ „КАТЕГОРИЯ“ НЕ ЗАОБИКАЛЯ „СМЕНИ КАТЕГОРИЯТА“ (v2.4.96).
     (а) КАКВО СТАВАШЕ ДОТУК. Бутонът „Смени категорията“ (readers:changeCategory)
         проверява възрастта, иска решение за онлайн достъпа и гаранта и казва
         всяко последствие — а падащото меню в картона и „Запиши“ сменяха
         категорията без нищо от това: дете на 9 години ставаше „възрастен“ (и
         съгласието на родителя оставаше единственото, макар вече да не се
         иска), а възрастен ставаше „дете до 14 г.“ без гарант и без съгласие на
         родител.
     (б) ЗАЩО Е ГРЕШНО. Детската категория решава кой дава съгласието за личните
         данни (ЗЗЛД/ОРЗД — родителят до 14 г.), до кого отиват писмата по чл. 43
         и за кого са правилата за обслужване. Тази граница не бива да се
         прескача с едно падащо меню.
     (в) ЗАЩО ТОЧНО ТАКА. Правилото е тук, за всеки път към readers:update:
         • ОТ „дете до 14 г.“ — само през „Смени категорията“ (там са проверките);
         • КЪМ „дете до 14 г.“ — само при дата на раждане, по която читателят
           още няма 14 г., отбелязано съгласие на родител/настойник и вписан
           гарант;
         • между другите категории — свободно, но разликата в правилата влиза в
           реда на одитната следа, а екранът я показва преди записа
           (readers:categoryPreview). */
  function checkCategoryChange(db, prev, payload) {
    const before = String(prev.category || '').trim();
    const after = String(payload.category || '').trim();
    if (before === after) return null;
    if (before === CHILD_CATEGORY) {
      throw new Error('Категорията „' + CHILD_CATEGORY + '“ не се сменя от падащото меню. Ползвайте бутона „Смени '
        + 'категорията“ в картона — той проверява датата на раждане и казва какво става със съгласието, онлайн '
        + 'достъпа, гаранта и писмата. Нищо не е записано.');
    }
    if (after === CHILD_CATEGORY) {
      const age = readerAge14(Object.assign({}, payload, { category: CHILD_CATEGORY, status: '', name: '' }), today());
      if (age === 'nobirth') {
        throw new Error('За категория „' + CHILD_CATEGORY + '“ впишете датата на раждане — по нея се вижда, че читателят '
          + 'наистина е под 14 години. Нищо не е записано.');
      }
      if (age === 'turned') {
        throw new Error('По датата на раждане читателят вече е навършил 14 години — категория „' + CHILD_CATEGORY
          + '“ не е за него. Проверете датата. Нищо не е записано.');
      }
      if (!payload.parent_consent) {
        throw new Error('За категория „' + CHILD_CATEGORY + '“ отбележете съгласието на родител/настойник — за дете под '
          + '14 години то се дава от родителя. Нищо не е записано.');
      }
      if (!String(payload.guarantor_name || '').trim()) {
        throw new Error('За категория „' + CHILD_CATEGORY + '“ впишете родител/настойник (гарант). Нищо не е записано.');
      }
    }
    return { before, after, changes: ruleChanges(effectiveRule(db, before || null), effectiveRule(db, after || null)) };
  }
  /* Какво ще стане при смяна на категорията от падащото меню — преди записа (екранът го пита). */
  ipcMain.handle('readers:categoryPreview', /** @param {unknown} e @param {IpcArg<'readers:categoryPreview'>} arg @returns {IpcReply<'readers:categoryPreview'>} */ (e, arg) =>
    run(() => {
      const db = getDb();
      const a = arg || /** @type {any} */ ({});
      const prev = db.prepare('SELECT * FROM readers WHERE id = ?').get(a.id);
      if (!prev) throw new Error('Читателят не е намерен — вероятно е изтрит от друго работно място.');
      const before = String(prev.category || '').trim();
      const after = String(a.category || '').trim();
      const rule = effectiveRule(db, after || null);
      const openLoans = db.prepare('SELECT COUNT(*) AS n FROM loans WHERE reader_id = ? AND date_in IS NULL').get(prev.id).n;
      const max = Number(rule.max_books) > 0 ? Number(rule.max_books) : null;
      return { before, after, changes: ruleChanges(effectiveRule(db, before || null), rule), openLoans, max,
        overLimit: max != null && openLoans > max };
    })
  );
  ipcMain.handle('readers:update', /** @param {unknown} e @param {IpcArg<'readers:update'>} r @returns {IpcReply<'readers:update'>} */ (e, r) =>
    run(() => {
      const db = getDb();
      const prev = db.prepare('SELECT * FROM readers WHERE id = ?').get(r.id);
      /* Липсващият ред е ОТКАЗ, а не тиха успешна редакция. Дотук UPDATE-ът
         просто не намираше какво да промени, повикването връщаше „ok“, а в
         одитната следа влизаше „Редакция на читател“, каквато не се е случвала.
         Режимът с две работни места към обща мрежова база е изрично поддържан,
         тоест изтрит от другаде читател е нормален случай, не хипотеза. Същата
         проверка пази и books:update. */
      if (!prev) throw new Error('Читателят не е намерен — вероятно е изтрит от друго работно място.');
      /* И обратният случай на същия режим: редът е ТУК, но е сменен, откакто
         формата е отворена. Дотук записът минаваше мълчаливо и заличаваше
         чуждата промяна — телефонът, добавен от другото работно място преди
         минута, изчезваше без нищо на екрана. */
      assertUnchanged(prev, r._rev, READER_FIELDS, 'Читателят е променен');
      const egnWarn = checkEgn(r, prev);   // Ч11 (v2.4.71) — само промененото ЕГН
      const payload = readerPayload(r, prev);
      const catChange = checkCategoryChange(db, prev, payload);   // v2.4.96 — виж бележката горе
      preparePiiForWrite(payload, prev);
      db.transaction(() => {
        db.prepare(`UPDATE readers SET ${READER_FIELDS.map(f => f + '=@' + f).join(',')} WHERE id=@id`)
          .run(Object.assign({ id: r.id }, payload));
        /* Нова пререгистрация (или поправена дата на записване) влиза в историята
           (Д3, v2.4.71). Старият ред НЕ се трие: пререгистрацията през 2026 не
           отменя тази през 2025 — точно това правеше броенето по картона. */
        if (payload.re_registered_at && payload.re_registered_at !== prev.re_registered_at) {
          noteRegistration(db, r.id, payload.re_registered_at, 'пререгистрация');
        }
        /* ПОПРАВЕНАТА дата на записване е поправка, не второ записване (преглед на
           кръга, v2.4.71): редът се МЕСТИ, иначе сгрешено 10.01.2025 и поправено
           10.01.2026 броеше читателя и в двете години. */
        if (payload.registered_at && payload.registered_at !== prev.registered_at) {
          if (!moveRegistration(db, r.id, prev.registered_at, payload.registered_at)) {
            noteRegistration(db, r.id, payload.registered_at, 'записване');
          }
        }
      }).immediate();
      // ЕГН и номер на документ за самоличност не влизат в диференца на одитната следа —
      // тя се пази с експорт в CSV и не бива да удвоява най-чувствителните лични данни.
      const diff = diffFields(prev, payload, READER_FIELDS.filter(f => f !== 'egn' && f !== 'id_card_no'));
      logAudit('Редакция на читател', 'карта ' + (r.card_no || '') + ' — ' + r.name
        + (catChange ? '; категория „' + (catChange.before || '—') + '“ → „' + (catChange.after || '—') + '“'
          + (catChange.changes.length ? ' (правила: ' + catChange.changes.join('; ') + ')' : ' (правилата остават същите)') : '')
        + (egnWarn ? '; ВНИМАНИЕ: ЕГН с ' + egnWarn + ' — записано по потвърждение на библиотекаря' : ''), diff);
      /* v2.4.76: името, картата, категорията или състоянието влизат в снимката
         за мобилното приложение — само при активиран онлайн достъп (main.js). */
      if (typeof deps.scheduleOnlineSync === 'function') deps.scheduleOnlineSync();
    })
  );
  // Сваля наказанието „преустановено заемане" предсрочно — решение на библиотекаря.
  ipcMain.handle('readers:clearSuspension', /** @param {unknown} e @param {IpcArg<'readers:clearSuspension'>} id @returns {IpcReply<'readers:clearSuspension'>} */ (e, id) =>
    run(() => {
      const db = getDb();
      /* Липсващият ред е ОТКАЗ, не тиха успешна операция (v2.4.61). Дотук
         UPDATE-ът просто не намираше какво да промени, повикването се връщаше с
         ok:true, прозорецът обявяваше „Наказанието е снето.“, а в одитната следа
         лягаше „Снето наказание: читател № 99999“ — запис за действие, което не се
         е случило, при това върху несъществуващ човек. Тъкмо следата на снетите
         наказания е мястото, където се проверява дали някой не е свалял наказания
         произволно; редове за несъществуващи читатели я правят безполезна.
         Случаят е и напълно реален: при две работни места към обща база другото
         място може да е изтрило читателя, докато този екран още го показва.
         Същата проверка вече пазят readers:update и holds:cancel — тук беше
         пропусната. `changes` брои РЕДОВЕТЕ, обходени от UPDATE-а, а не промяната
         на стойността: повторно снемане на вече снето наказание си остава успешно
         (то е безобидно и библиотекарят не бива да получава грешка за него). */
      const info = db.prepare('UPDATE readers SET suspended_until = NULL WHERE id = ?').run(id);
      if (info.changes === 0) throw new Error('Читателят не е намерен — вероятно е изтрит от друго работно място.');
      const r = db.prepare('SELECT name FROM readers WHERE id = ?').get(id);
      logAudit('Снето наказание', r ? r.name : ('читател № ' + id));
    })
  );
  /* loans.reader_id е с ON DELETE CASCADE (db/schema.sql): досега изтриването на
     читател мълчаливо триеше и заеманията му. Реалният случай: библиотекарят
     „чисти“ стар читател, който в момента държи 3 книги — следата изчезва, а
     книгите се водят налични, макар да са у него. Отказваме по същия модел като
     acquisitions:delete/periodicals:delete, като разделяме двата случая:
       • отворени заемания — казваме колко са и че първо се приемат обратно;
       • само затворена история — изтриването би заличило и минали заемания
         (годишната статистика за минали години ще се промени), затова сочим
         правилния път: състояние „прекратен“ и/или „Анонимизиране“ (Настройки →
         Лични данни), което къса връзката с името, но пази статистиката. Така
         правото „да ме забравите“ остава изпълнимо, без да се губят числата.

     И тук отказът при само затворена история не бива да е окончателен: в цялата
     програма няма път за изтриване на заемане, затова погрешно създаден читател
     (сгрешена карта, дубликат), на когото е било записано и веднага прието едно
     заемане, оставаше неизтриваем завинаги. Затова първото натискане отказва и
     обяснява (правилният път за истински читател си остава „прекратен“ +
     анонимизиране), а повторно натискане до 2 минути изтрива записа заедно с
     историята му — със запис в одитната следа. Виж същия похват в books:delete
     (handlers/books.js). Отказът при НЕВЪРНАТИ документи остава безусловен. */
  const FORCE_DELETE_MS = 2 * 60 * 1000;
  const pendingReaderDelete = new Map(); // id → кога е отказано първия път
  function askedTwice(pending, id) {
    const now = Date.now();
    for (const [k, t] of pending) if (now - t > FORCE_DELETE_MS) pending.delete(k);
    if (pending.has(id)) { pending.delete(id); return true; }
    pending.set(id, now);
    return false;
  }
  ipcMain.handle('readers:delete', /** @param {unknown} e @param {IpcArg<'readers:delete'>} id @returns {IpcReply<'readers:delete'>} */ (e, id) =>
    run(() => {
      const db = getDb();
      const open = db.prepare('SELECT COUNT(*) AS n FROM loans WHERE reader_id = ? AND date_in IS NULL').get(id).n;
      if (open > 0) {
        throw new Error('Читателят държи в момента ' +
          (open === 1 ? '1 незавърнат документ' : open + ' незавърнати документа') +
          ' и не може да бъде изтрит. Първо приемете върнатите документи от „Заемане и връщане“.');
      }
      /* Чужда книга, получена по изходяща МЗС заявка за този читател (v2.4.69,
         преглед на кръга). Тя не минава през „Заемания“, тоест проверката горе не
         я вижда, а mzs_requests.reader_id е ON DELETE SET NULL — изтриването
         оставяше книгата на ДРУГА библиотека без човек, у когото е. Същото
         правило като при заличаването по чл. 17 (handlers/gdpr.js). */
      const mzsHeld = db.prepare(`SELECT no, year, title, partner FROM mzs_requests
           WHERE reader_id = ? AND direction = 'изходящо' AND status = 'получено'`).all(id);
      if (mzsHeld.length) {
        throw new Error('Читателят държи ' + (mzsHeld.length === 1 ? 'чужда книга, получена' : mzsHeld.length + ' чужди книги, получени')
          + ' по междубиблиотечно заемане (' + mzsHeld.map(x => '„' + x.title + '“ от ' + x.partner + ', МЗС № '
            + x.no + '/' + x.year).join('; ') + ') и не може да бъде изтрит. Приемете книгата от читателя, '
          + 'отбележете заявката „върнато“ в „МЗС“ и повторете изтриването.');
      }
      /* Одит v2.4.14: проверката пазеше внимателно заеманията и мълчеше за
         всичко останало, което виси на този читател с ON DELETE CASCADE.
         account_lines е касовият дневник — включително плащания от ПРИКЛЮЧЕНИ
         години: читател без нито едно заемане, но с движения по сметката, се
         триеше на един клик и справката „Приходи от такси и обезщетения“ за
         минала, вече подадена година започваше да показва друго число.
         Неплатеният баланс спира изтриването така, както го спира незавърнат
         документ — това е задължение към библиотеката, не бележка. */
      // Балансът е просто SUM(amount): плащанията се вписват с отрицателна
      // стойност (виж account:pay в handlers/account.js).
      const acc = db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(amount), 0) AS balance
        FROM account_lines WHERE reader_id = ?`).get(id);
      // Допуск от половин стотинка: SUM() върху REAL колони оставя остатък
      // (три начисления по 0.10 и плащане 0.30 дават 2.8e-17), а иначе читателят
      // става вечно неизтриваем със съобщение „дължи 0.00 лв.“.
      if (Number(acc.balance) > 0.005) {
        throw new Error('Читателят дължи ' + Number(acc.balance).toFixed(2) + ' € по сметката си и не може да бъде изтрит. '
          + 'Първо отчетете плащането или отпишете задължението от „Сметка“ в картона на читателя.');
      }
      /* Одит v2.4.24: служебният ред „— анонимизирани заемания —“ (handlers/gdpr.js)
         е обикновен ред в readers, вижда се в списъка като всеки друг читател и си
         има бутон „Изтрий“. Всичките му заемания са затворени и балансът му е нула,
         тоест двете спирачки по-горе не го хващат, а loans.reader_id е ON DELETE
         CASCADE — два клика заличаваха ЦЯЛАТА анонимизирана история, тоест точно
         статистиката, която анонимизирането съществува да запази. Отгоре на това
         съобщението съветваше „ползвайте Анонимизиране“ за записа, който Е
         резултатът от анонимизирането. */
      const r0 = db.prepare('SELECT name, card_no FROM readers WHERE id = ?').get(id);
      if (r0 && r0.name === ANON_READER_NAME) {
        throw new Error('Това не е читател, а служебният запис, под който се пазят анонимизираните заемания. '
          + 'Изтриването му би заличило цялата анонимизирана история и статистиката за минали години. '
          + 'Записът е нужен на програмата и остава.');
      }
      const past = db.prepare('SELECT COUNT(*) AS n FROM loans WHERE reader_id = ?').get(id).n;
      const holds = db.prepare("SELECT COUNT(*) AS n FROM holds WHERE reader_id = ?").get(id).n;
      const visits = db.prepare('SELECT COUNT(*) AS n FROM housebound_visits WHERE reader_id = ?').get(id).n;
      // Съгласуване в единствено число (одит v2.4.24): изтриването на сгрешен
      // дубликат с едно заемане е НАЙ-ЧЕСТИЯТ случай тук, а текстът се вписва
      // дословно и в одитната следа, която чете проверяващият.
      const pl = (n, one, many) => n + ' ' + (n === 1 ? one : many);
      const attached = [
        past ? pl(past, 'запис в историята на заеманията', 'записа в историята на заеманията') : '',
        acc.n ? pl(acc.n, 'движение по сметката (включително от минали години)',
          'движения по сметката (включително от минали години)') : '',
        holds ? pl(holds, 'резервация', 'резервации') : '',
        visits ? pl(visits, 'посещение по домовете', 'посещения по домовете') : ''
      ].filter(Boolean);
      if (attached.length && !askedTwice(pendingReaderDelete, id)) {
        throw new Error('Изтриването на този читател ще заличи заедно с него и: ' + attached.join(', ')
          + ' (статистиката за минали години ще се промени). Задайте състояние „прекратен“, а за заличаване на личните '
          + 'данни ползвайте „Анонимизиране“ в „Настройки“ → „Лични данни“. Ако записът е сгрешен и изобщо не е трябвало '
          + 'да съществува, натиснете „Изтрий“ още веднъж до 2 минути.');
      }
      const r = r0;
      /* ЗАДЕЛЕНАТА КНИГА ОТИВА ПРИ СЛЕДВАЩИЯ В ОПАШКАТА (v2.4.69, находка Г5).
         (а) КАКВО СТАВАШЕ ДОТУК. Резервациите на читателя падаха заедно с него
             (holds.reader_id е ON DELETE CASCADE), но никой не повикваше
             следващия: документ, ЗАДЕЛЕН за изтрития читател, стоеше на рафта
             за заделени, чакащият зад него оставаше „чака“ завинаги, а всеки
             друг читател на гишето чуваше „Книгата е резервирана за …“
             (тестер № 2, сценарий 9). v2.4.67 го поправи само за заличаването
             по чл. 17 (handlers/gdpr.js).
         (б) ЗАЩО Е ГРЕШНО. Документът е свободен, а програмата го пази за човек,
             когото вече няма, и не казва на библиотекарката кого да извика.
         (в) ЗАЩО ТОЧНО ТАКА. Същото, което прави заличаването по чл. 17 и
             всяко връщане: activateHoldOnReturn() от handlers/holds.js е
             единственият път, по който „чака“ става „заделена“. Изтриването и
             повикването са в ЕДНА транзакция — или минават двете, или нито
             едно. Повиканите се връщат на екрана, за да каже кого да извика.
             Функцията идва през deps, ако main.js я подава; иначе — от
             handlers/loans.js, на който main.js я подава (readers.js се
             регистрира по-рано, а deps тук още не я носи — виж доклада). */
      const setAside = db.prepare(`SELECT DISTINCT book_id FROM holds
           WHERE reader_id = ? AND status = 'заделена'`).all(id).map(h => h.book_id);
      const activate = typeof deps.activateHoldOnReturn === 'function'
        ? deps.activateHoldOnReturn
        : require('./loans').activateHoldOnReturn;
      const holdsActivated = [];
      db.transaction(() => {
        /* Личните съобщения до читателя (v2.4.82) си отиват с него — изрично,
           а не само по каскадата от readers. */
        db.prepare('DELETE FROM reader_messages WHERE reader_id = ?').run(id);
        /* Регистърът на напомнянията (v2.4.96, Н7) пази ТЕКСТА на писмото —
           „Уважаем(а) Иван Петров…“, заглавията и сумата. notice_log няма
           външен ключ към readers (колоната е от преди каскадите), тоест без
           този ред изтритият читател оставаше с писмата си в базата —
           точно името, което „Изтрий“ трябва да махне. Заличаването по ОРЗД
           ги трие по същия начин (handlers/gdpr.js). */
        db.prepare('DELETE FROM notice_log WHERE reader_id = ?').run(id);
        db.prepare('DELETE FROM readers WHERE id = ?').run(id);
        if (typeof activate === 'function') {
          for (const bookId of setAside) {
            const next = activate(bookId);
            if (next && next.justActivated && next.reader_id !== id) {
              holdsActivated.push({ name: next.reader_name, card_no: next.card_no || null, phone: next.phone || null,
                title: next.title, inv_number: next.inv_number });
            }
          }
        }
      }).immediate();
      /* ОНЛАЙН КАТАЛОГЪТ СЛЕД ОСВОБОДЕНА ЗАДЕЛЕНА КНИГА (v2.4.71, находка М4).
         (а) Изтриването освобождаваше заделената книга (или я заделяше за
             следващия), а katalog.json не се пишеше: сайтът я показваше „заета“
             до следващата случайна промяна.
         (б) Читателят проверява сайта, преди да тръгне към библиотеката.
         (в) Насрочва се запис като промяна на гишето („circulation“ — бавният
             таймер), само когато наистина е имало заделена книга. Зависимостта
             идва от main.js (`scheduleCatalogWrite`); проверява се с typeof,
             защото по-стар main.js не я подава. Извън транзакцията — пише файл. */
      if (setAside.length && typeof deps.scheduleCatalogWrite === 'function') deps.scheduleCatalogWrite(CIRCULATION);
      if (typeof deps.scheduleOnlineSync === 'function') deps.scheduleOnlineSync();   // v2.4.76: отпада от снимката за приложението
      /* ВПИСВАНЕТО Е БЕЗУСЛОВНО (v2.4.65).
         =================================================================
         КАКВО СТАВАШЕ ДОТУК. Този logAudit стоеше ВЪТРЕ в `if (attached.length)`,
         тоест следа оставяше само изтриването на читател С история — онова,
         което и без това иска второ натискане и предупреждение. Читателят БЕЗ
         история — най-лесният за изтриване, с едно натискане и без нито един
         въпрос — изчезваше безследно: заедно с него и вписаните по чл. 42, ал. 3
         име, ЕГН, адрес, телефон и данни от личната карта.
         ЗАЩО Е ГРЕШНО ЗА БИБЛИОТЕКАТА. Одитната следа е документът, по който се
         проверява какво е станало с личните данни — точно въпросът, който при
         проверка по ЗЗЛД/ОРЗД се задава за изтрити записи. Ред, изчезнал без
         следа, не може да бъде нито обяснен, нито оборен; а „няма история“
         съвсем не значи „няма лични данни“ — напротив, там са всички.
         КАКВО ВЛИЗА В РЕДА. Името и номерът на картата — толкова, колкото е нужно
         да се разбере КОЙ запис е изчезнал; ЕГН, телефон и адрес НЕ влизат, по
         същото правило, по което не влизат и в диференца на readers:update
         (следата се изнася в CSV и не бива да удвоява най-чувствителните данни).
         Двата случая остават различни в текста на действието, защото са различни
         по тежест: „с история“ заличава и минала статистика. */
      logAudit(attached.length ? 'Изтрит читател с история' : 'Изтрит читател',
        ((r && r.name) || ('читател № ' + id)) +
        ((r && r.card_no) ? ' (карта ' + r.card_no + ')' : '') +
        (attached.length ? ' — заедно с ' + attached.join(', ') : ' — без история на заемания и движения по сметката')
        + (holdsActivated.length ? '; заделената книга е повикана за: '
          + holdsActivated.map(h => h.name + ' (инв. № ' + (h.inv_number ?? '—') + ')').join(', ') : ''));
      return { holdsActivated };
    })
  );

  // Извеждане на списъка читатели в CSV (v1.70.0). Нарочно БЕЗ ЕГН/№ на лична карта —
  // това е справочен документ, не заместител на защитата на личните данни; ЕГН/№ ЛК
  // и без друго излизат маскирани от readers:list, ако защитата е заключена.
  ipcMain.handle('readers:exportCsv', /** @returns {IpcAsyncReply<'readers:exportCsv'>} */ async () => {
    try {
      const { canceled, filePath } = await dialog.showSaveDialog(getMainWindow(), {
        title: 'Извеждане на читателите (CSV)',
        defaultPath: 'chitateli.csv',
        filters: [{ name: 'CSV', extensions: ['csv'] }]
      });
      if (canceled || !filePath) return { ok: false, error: 'Отказано от потребителя.' };
      const rows = getDb().prepare('SELECT * FROM readers ORDER BY name').all();
      const h = ['Читателска карта', 'Име', 'Телефон', 'Адрес', 'Имейл', 'Категория',
        'Състояние', 'Дата на регистрация', 'Дата на пререгистрация', 'Забележка'];
      const csv = [h.join(';')].concat(rows.map(r => [
        r.card_no, r.name, r.phone, [r.address, r.address2].filter(Boolean).join(', '), r.email,
        r.category, r.status, r.registered_at, r.re_registered_at, r.note
      ].map(csvCell).join(';'))).join('\r\n');
      fs.writeFileSync(filePath, '﻿' + csv, 'utf8');
      logAudit('Извеждане на читатели (CSV)', filePath + ' — ' + rows.length + ' записа');
      return { ok: true, data: filePath };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });
};
/* Н2 (v2.4.96): правилото „навършил 14 г.“ — за таблото (handlers/dashboard.js),
   за да казва дословно същото число като филтъра в „Читатели“, и за тестовете. */
module.exports.CHILD_CATEGORY = CHILD_CATEGORY;
module.exports.READER_CATEGORIES = READER_CATEGORIES;
module.exports.turned14Cutoff = turned14Cutoff;
module.exports.turns14On = turns14On;
module.exports.readerAge14 = readerAge14;
module.exports.countAge14 = countAge14;
module.exports.TURNED14_SQL = TURNED14_SQL;
module.exports.CHILD_NO_BIRTH_SQL = CHILD_NO_BIRTH_SQL;
