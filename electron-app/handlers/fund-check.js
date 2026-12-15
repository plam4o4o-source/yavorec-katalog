'use strict';
/* СЪГЛАСУВАНЕ НА ФОНДОВИТЕ ЧИСЛА (v2.4.57).
   =====================================================================
   Одитът намери дванайсет места, които показват число за фонда, с осем
   различни условия за броене — и нито едно място, което да сравнява две от тях
   и да каже на библиотекаря, когато се разминат. Разликите не са хипотетични,
   измерени са върху истински данни:

     • „Наличност към 01.01.Y“ в КДБФ Част № 2 се извежда като
       31.12 − постъпили + отчислени, а двете събираеми идват от НЕСЪВМЕСТИМИ
       източници: наличността се чете ЖИВО от books+inventory, а отчисленото —
       от СНИМКАТА в акта. Поправка на „Налични бройки“ на вече отчислен
       документ мени затворена, вече отпечатана година със задна дата. Измерено:
       31.12.2024 = 3, а 01.01.2025 = 5 — две разпечатки в една папка, които не
       се връзват, и нищо, което да го каже.

     • „Библиотечен фонд“ на таблото и „Библиотечен фонд“ в годишния отчет са
       два различни ключа (виж db/fund-sql.js). Три случая ги разминават:
       документ без дата на вписване, документ, отчислен без акт, и документ с
       бъдеща дата на вписване.

     • Документ с НЕРАЗПОЗНАВАЕМА дата на вписване изчезва от регистъра и не се
       брои дори от предупреждението за недатирани — вписването вече го отказва
       (handlers/books.js), но вече създадените редове трябва да се намерят.

   Проверките тук не „поправят“ нищо сами: те СРАВНЯВАТ и ОБЯСНЯВАТ. Числата в
   един официален регистър не се пипат автоматично — това е работа на човека,
   който подписва. Затова всяка находка носи: двете числа, разликата, точната
   причина на човешки език и какво да се направи.

   Пуска се при отваряне на „Проверка на данните“, показва се на таблото, когато
   има разминаване, и се вписва в одитната следа, когато проверката се прави. */
const F = require('../db/fund-sql');
const { localDate } = require('../local-date');

/* БЕЛЕЖКИ ЗА КАЧЕСТВОТО НА ЕДИН ЗАПИС (v2.4.96, Н9 — идеята е от Koha 26.11,
   bug 43025: предупреждения за качеството на записа направо в него).
   =====================================================================
   (а) КАКВО СТАВАШЕ ДОТУК. „Проверка на данните“ гледаше ЦЕЛИЯ фонд и казваше
       числа („3 документа са вписани без партида“); картонът на самата книга
       мълчеше. Библиотекарката отваря инв. № 412, за да поправи заглавието, и
       не научава, че същият запис е без УДК, с цена 0 и с латинско „B“ в
       авторския знак — макар програмата да го „знае“. Научава го месеци
       по-късно, от общото число, и трябва да търси кой точно е.
   (б) ЗАЩО Е ЛОШО. Инвентарната книга е официалният регистър по Наредба № 3
       (чл. 16, ал. 1 — цена и сигнатура са реквизити на вписването): празната
       цена изпада от стойността на фонда в КДБФ, книга без партида е в Част № 2
       и я няма в Част № 1 (чл. 14), бъдеща дата на вписване вади документа от
       годишния отчет, а латинско „В“ в сигнатурата нарежда книгата на друго
       място на рафта и я крие от търсенето — на вид е същата буква. Най-евтиният
       момент да се поправи всичко това е, когато записът и така е отворен.
   (в) ЗАЩО ТОЧНО ТАКА. Правилата живеят ТУК, в една функция за един запис, и
       общата проверка („Проверка на данните“ → находките „nobatch“ и
       „records“ по-долу) вика СЪЩАТА функция за всеки ред, вместо да пази свое
       копие на условията — точно разпадането, срещу което е писан целият този
       модул (виж заглавната бележка и db/fund-sql.js). Картонът получава
       бележките през канала fund:recordNotes; нищо не се поправя само.
   Правилата (key → кога):
     udk      — няма УДК;
     price    — цената е 0 или празна, ОСВЕН ако документът е от партида
                „дарение“ с ИЗРИЧНО обявена стойност 0 (acquisitions.sum = 0;
                NULL значи „не е обявена“ — миграцията, която ги различи, е
                описана в db/schema.sql). Изричната нула е решение на дарителя
                и на комисията, не пропуск;
     mark     — има автор и УДК, а авторският знак е празен (тогава сигнатурата
                по общото правило effectiveCallNumber е непълна);
     latin_cn / latin_mark — латинска буква в сигнатурата / авторския знак,
                когато полето смесва кирилица и латиница или записът е на
                кирилица (фамилията/заглавието започват с кирилска буква). Книга
                на английски със знак „T 93“ НЕ е грешка — затова не е „всяка
                латинска буква“;
     baddate  — датата на вписване не се разпознава (същото условие BAD_DATE
                от db/fund-sql.js, изчислено в заявката — не второ копие тук);
     future   — датата на вписване е след днешната (местна дата, не UTC);
     nobatch  — без партида в КДБФ.
   ОТЧИСЛЕНИТЕ получават само baddate, future и nobatch. Отчисленият документ е
   извън рафта и извън стойността на фонда — неговите цена, УДК и сигнатура вече
   са СНИМАНИ в акта (deaccession_items, чл. 35, ал. 2) и поправка в картона не
   променя нищо в подписаното; да се иска „впишете УДК“ за книга, предадена за
   вторични суровини, е шум. Но датата на вписване и партидата остават в КДБФ за
   годината на постъпването (Част № 1 и Част № 2 се печатат и за минали години),
   тоест там грешката е жива и след отчисляването. */
const RECORD_NOTE_COLS = `b.id, b.inv_number, b.title, b.author, b.udk, b.call_number, b.author_mark,
  b.price, b.register_date, b.status, b.acquisition_id, a.how AS acq_how, a.sum AS acq_sum,
  CASE WHEN ${F.BAD_DATE} THEN 1 ELSE 0 END AS bad_date`;
const RECORD_NOTE_FROM = 'FROM books b LEFT JOIN acquisitions a ON a.id = b.acquisition_id';
const CYR = /[Ѐ-ӿ]/;
const LAT = /[A-Za-z]/;
const bgDay = (iso) => String(iso).slice(0, 10).split('-').reverse().join('.');
/** @param {any} b ред с колоните RECORD_NOTE_COLS @param {string} today ISO дата (местна)
    @returns {RecordQualityNote[]} */
function recordQualityNotes(b, today) {
  /** @type {RecordQualityNote[]} */
  const out = [];
  const s = (x) => String(x == null ? '' : x).trim();
  const deacc = b.status === 'отчислен';
  if (!deacc) {
    if (!s(b.udk)) {
      out.push({ key: 'udk', level: 'бележка', field: 'udk', text: 'Няма УДК.',
        todo: 'Впишете УДК (бутонът „Избери…“ до полето) — без него документът не влиза в разпределението '
          + 'по отрасли и сигнатурата на рафта остава непълна.' });
    }
    const price = Number(b.price);
    const declaredZeroGift = b.acq_how === 'дарение' && b.acq_sum != null && Number(b.acq_sum) === 0;
    if ((b.price == null || !Number.isFinite(price) || price === 0) && !declaredZeroGift) {
      out.push({ key: 'price', level: 'бележка', field: 'price', text: 'Няма цена (0,00 €).',
        todo: b.acq_how === 'дарение'
          ? 'Документът е от дарение, за което не е обявена стойност 0. Впишете стойността от дарителския акт; '
            + 'ако дарителят не е обявил стойност, комисията я оценява (чл. 3, ал. 2). Ако дарението наистина е '
            + 'с обявена стойност 0, впишете 0 в „Обявена стойност“ на партидата — тогава бележката отпада.'
          : 'Впишете цената от първичния документ (фактура, акт). Без нея документът не носи стойност в КДБФ '
            + 'и в инвентарната книга, а при изгубване няма от какво да се изчисли обезщетението.' });
    }
    if (s(b.author) && s(b.udk) && !s(b.author_mark)) {
      out.push({ key: 'mark', level: 'бележка', field: 'author_mark', text: 'Няма авторски знак.',
        todo: 'Натиснете „Предложи“ до полето „Авторски знак“ — знакът се взима по фамилията от таблицата. '
          + 'Без него сигнатурата е само УДК и книгата няма точно място на рафта.' });
    }
    const basis = s(b.author) || s(b.title);
    const cyrRecord = CYR.test(basis.replace(/^[^\p{L}]+/u, '').charAt(0));
    for (const [key, field, label] of /** @type {Array<['latin_cn' | 'latin_mark', string, string]>} */ (
      [['latin_cn', 'call_number', 'сигнатурата'], ['latin_mark', 'author_mark', 'авторския знак']])) {
      const v = s(b[field]);
      if (!v || !LAT.test(v) || !(CYR.test(v) || cyrRecord)) continue;
      const letters = Array.from(new Set(v.match(/[A-Za-z]/g) || [])).join(', ');
      out.push({ key, level: 'бележка', field, text: 'Буква на латиница в ' + label + ' „' + v + '“: ' + letters + '.',
        todo: 'Изтрийте ' + (letters.length > 1 ? 'буквите' : 'буквата') + ' и ' + (letters.length > 1 ? 'ги' : 'я')
          + ' напишете отново на кирилица (клавиатурата на БГ). На вид са еднакви, но подредбата на рафта '
          + 'и търсенето различават латинско „B“ от кирилско „В“.' });
    }
  }
  if (Number(b.bad_date)) {
    out.push({ key: 'baddate', level: 'важно', field: 'register_date',
      text: 'Датата на вписване не се разпознава' + (s(b.register_date) ? ' („' + s(b.register_date) + '“)' : ' (празна)') + '.',
      todo: 'Впишете датата, на която документът е вписан в инвентарната книга. Без нея той не съществува '
        + 'в Книгата за движение на фонда и в годишния отчет (чл. 16, ал. 2).' });
  } else if (s(b.register_date).slice(0, 10) > today) {
    out.push({ key: 'future', level: 'важно', field: 'register_date',
      text: 'Датата на вписване (' + bgDay(b.register_date) + ') е в бъдещето.',
      todo: 'Най-често е сгрешена година. Поправете „Дата на вписване“ — до тази дата документът не влиза '
        + 'в КДБФ и в годишния отчет.' });
  }
  if (b.acquisition_id == null) {
    out.push({ key: 'nobatch', level: 'бележка', field: 'acquisition_id', text: 'Без партида в КДБФ.',
      todo: 'Изберете партидата в „Партида в КДБФ“ (или я заведете от „Постъпления“). Без нея документът е '
        + 'в Част № 2, а липсва от Част № 1 (чл. 14) — двете части се разминават точно с него.' });
  }
  return out;
}

/** @param {any} ipcMain @param {HandlerDeps} deps */
module.exports = function registerFundCheckHandlers(ipcMain, deps) {
  const { getDb, run, logAudit, yearOf } = deps;
  /* „Днес“ — местната дата. main.js не подава today() на този модул (досега не
     му трябваше), затова се пада на local-date.js; тестовете подават свой. */
  const todayIso = () => (typeof deps.today === 'function' ? String(deps.today()) : localDate());

  const money = require('../db/fund-sql').toCents; // едно закръгляне (v2.4.67)

  /* Фондът по ключа „регистър“ към дадена дата — същият, който ползват КДБФ
     Част № 2 и годишният отчет. */
  function stockAt(db, d) {
    return db.prepare(`SELECT COALESCE(SUM(${F.QTY_JOIN}),0) AS n,
      COALESCE(SUM(b.price * ${F.QTY_JOIN}),0) AS v ${F.FROM_BOOKS_INV}
      WHERE ${F.fundByDate('?')}`).get(d, d);
  }
  /* Фондът по ключа „налично днес“ — същият, който ползват таблото и
     инвентарната книга. */
  function stockNow(db) {
    return db.prepare(`SELECT COALESCE(SUM(${F.QTY_JOIN}),0) AS n,
      COALESCE(SUM(b.price * ${F.QTY_JOIN}),0) AS v ${F.FROM_BOOKS_INV}
      WHERE ${F.fundByStatus}`).get();
  }
  function acquiredIn(db, y) {
    return db.prepare(`SELECT COALESCE(SUM(${F.QTY_JOIN}),0) AS n,
      COALESCE(SUM(b.price * ${F.QTY_JOIN}),0) AS v ${F.FROM_BOOKS_INV}
      WHERE b.register_date BETWEEN ? AND ?`).get(y + '-01-01', y + '-12-31');
  }
  function deaccessionedIn(db, y) {
    return db.prepare(`SELECT COALESCE(SUM(${F.DEACC_QTY}),0) AS n,
      COALESCE(SUM(i.price * ${F.DEACC_QTY}),0) AS v
      FROM deaccession_items i JOIN deaccession_acts d ON d.id = i.act_id
      WHERE d.year = ? AND ${F.ACT_LIVE}`).get(String(y));
  }

  /** @param {any} db @param {unknown} year @param {{ records?: boolean }} [opts] */
  function runChecks(db, year, opts) {
    const y = Number(year || yearOf());
    const out = [];
    const add = (o) => out.push(o);

    /* --- 1. Веригата между годините ------------------------------------
       Наличността към 31.12 на една година ТРЯБВА да е равна на наличността
       към 01.01 на следващата. Това е първото, което проверяващият сравнява,
       защото двете числа стоят на два съседни подписани листа. */
    const endPrev = stockAt(db, (y - 1) + '-12-31');
    const startY = endPrev;   // 01.01.Y е състоянието в края на 31.12.(Y-1) — същото число, не ново броене
    const endY = stockAt(db, y + '-12-31');
    const acquired = acquiredIn(db, y);
    const deaccessioned = deaccessionedIn(db, y);
    const derived = {
      n: endY.n - acquired.n + deaccessioned.n,
      v: money(endY.v - acquired.v + deaccessioned.v)
    };
    if (derived.n !== startY.n || Math.abs(derived.v - money(startY.v)) > 0.005) {
      add({
        key: 'chain',
        level: 'важно',
        title: 'Наличността към 01.01.' + y + ' не се връзва с 31.12.' + (y - 1),
        a: { label: 'изведена в Част № 2 (31.12 − постъпили + отчислени)', n: derived.n, v: derived.v },
        b: { label: 'пряко преброена към 31.12.' + (y - 1), n: endPrev.n, v: money(endPrev.v) },
        why: 'Двете числа идват от различни източници: наличността се брои ЖИВО от документите, '
          + 'а отчисленото — от СНИМКАТА в акта (чл. 35, ал. 2), която нарочно не се променя. '
          + 'Най-честата причина е поправка на „Налични бройки“ на документ, който вече е отчислен, '
          + 'или анулиран акт от минала година.',
        todo: 'Отпечатаната Част № 2 за ' + (y - 1) + ' г. остава вярна за деня, в който е подписана. '
          + 'Проверете дали наскоро сте поправяли бройки на отчислен документ.'
      });
    }

    /* --- 2. Двата ключа за „фонд“ -------------------------------------- */
    const byDate = endY;   // същото число като горе — фондът по регистъра към 31.12.Y
    const byStatus = stockNow(db);
    /* Кръг 45, Ф4 — сравнява се и СТОЙНОСТТА, не само броят.
       (а) Какво ставаше: условието беше само byDate.n !== byStatus.n. Пример на
       тестера: КДБФ 2 документа / 5 €, табло 2 документа / 12 € (един документ,
       отчислен без акт, на 0 €, и един с бъдеща дата на вписване, на 7 €) — броят
       съвпада, находка няма и „Проверка на данните“ казва „Числата се връзват“.
       (б) Защо е грешно: по Наредба № 3 КДБФ и годишният отчет носят и броя, И
       стойността на фонда; подписаният отчет с 7 € по-малко от таблото е точно
       разминаването, което тази проверка съществува да хване. Две противоположни
       грешки, които се компенсират по брой, не се компенсират по стойност.
       (в) Защо точно така: същият праг като при веригата по-горе (|Δ| > 0,005 €,
       след toCents от двете страни), а изречението казва разликата в документи И
       в евро, и всяка причина — с нейната стойност, за да се види, че причините
       обясняват точно тази разлика. */
    const eur = (x) => money(x).toFixed(2).replace('.', ',') + ' €';
    const diffN = byStatus.n - byDate.n;
    const diffV = money(money(byStatus.v) - money(byDate.v));
    if (diffN !== 0 || Math.abs(diffV) > 0.005) {
      const bad = db.prepare(`SELECT COUNT(*) AS rows, COALESCE(SUM(${F.QTY_JOIN}),0) AS n,
        COALESCE(SUM(b.price * ${F.QTY_JOIN}),0) AS v
        ${F.FROM_BOOKS_INV} WHERE ${F.BAD_DATE} AND ${F.fundByStatus}`).get();
      /* NOT (BAD_DATE) е задължително тук: SQLite сравнява текст побайтово, а
         кирилски низ като „НЕВАЛИДНА-99-99“ е ПО-ГОЛЯМ от всяка чисто цифрова
         дата (Н е след 0-9 в байтовете) — тоест без този филтър един-единствен
         документ с нечетима дата се брои ДВА пъти: веднъж в bad.n, веднъж тук
         в future.n, а обяснението за разлика от 1 документ сочи towards „2“. */
      const future = db.prepare(`SELECT COALESCE(SUM(${F.QTY_JOIN}),0) AS n,
        COALESCE(SUM(b.price * ${F.QTY_JOIN}),0) AS v
        ${F.FROM_BOOKS_INV} WHERE b.register_date > ? AND NOT (${F.BAD_DATE}) AND ${F.fundByStatus}`).get(y + '-12-31');
      const orphan = db.prepare(`SELECT COALESCE(SUM(${F.QTY_JOIN}),0) AS n,
        COALESCE(SUM(b.price * ${F.QTY_JOIN}),0) AS v
        ${F.FROM_BOOKS_INV} WHERE b.status = 'отчислен'
          AND b.deaccession_act_id IS NULL AND b.deaccession_date IS NULL`).get();
      /* ЧЕТВЪРТАТА ПРИЧИНА: ОТЧИСЛЕН С АКТ, НО „НАЛИЧЕН“ ПО СТАТУС (v2.4.61).
         Огледалният случай на orphan по-горе и също толкова възможен: редът има
         дата на отчисляване (и акт), но статусът му е „наличен“ / „липсващ“ /
         „изгубен“. Ключът „регистър“ НЕ го брои (гледа deaccession_date), ключът
         „налично днес“ ГО брои (гледа статуса) — тоест таблото показва един
         документ повече от КДБФ, при това документ, който вече е отчислен с
         подписан акт и стои в Приложение № 3.
         Дотук проверката не познаваше този случай и когато той беше ЕДИНСТВЕНАТА
         причина за разликата, находката излизаше като „бележка“ с обяснението
         „Разлика се появява при документи, вписани след 31.12.Y“ — изречение,
         което е просто НЕВЯРНО за този ред и праща библиотекаря да търси дати,
         вместо да анулира или да довърши акта. Затова причината се брои поименно
         и находката става „важно“: подписаният акт и живият фонд си противоречат.
         Самото създаване на такъв ред вече е затворено (books:update отказва да
         върне отчислен документ във фонда от картона — handlers/books.js), но
         редовете, вече създадени от по-стара версия или от внос, трябва да се
         намерят. */
      const backInFund = db.prepare(`SELECT COALESCE(SUM(${F.QTY_JOIN}),0) AS n,
        COALESCE(SUM(b.price * ${F.QTY_JOIN}),0) AS v
        ${F.FROM_BOOKS_INV} WHERE COALESCE(b.status, '') != 'отчислен'
          AND b.deaccession_date IS NOT NULL`).get();
      const causes = [];
      if (bad.n) causes.push(bad.n + ' без разпознаваема дата на вписване (' + eur(bad.v) + ')');
      if (future.n) causes.push(future.n + ' с дата на вписване след 31.12.' + y + ' (' + eur(future.v) + ')');
      if (orphan.n) causes.push(orphan.n + ' отчислени без акт (' + eur(orphan.v) + ')');
      if (backInFund.n) causes.push(backInFund.n + ' с дата на отчисляване, но със състояние във фонда ('
        + eur(backInFund.v) + ')');
      const diffText = 'Разлика (табло − отчет): ' + (diffN > 0 ? '+' : '') + diffN
        + (Math.abs(diffN) === 1 ? ' документ' : ' документа') + ', ' + (diffV > 0 ? '+' : '') + eur(diffV) + '. ';
      add({
        key: 'keys',
        level: causes.length || diffN === 0 ? 'важно' : 'бележка',
        title: diffN === 0
          ? 'Таблото и годишният отчет броят еднакъв брой документи, но различна стойност на фонда ('
            + (diffV > 0 ? '+' : '') + eur(diffV) + ')'
          : 'Таблото и годишният отчет броят различен фонд',
        a: { label: 'годишен отчет и КДБФ (по датите в регистъра)', n: byDate.n, v: money(byDate.v) },
        b: { label: 'табло и инвентарна книга (по състоянието днес)', n: byStatus.n, v: money(byStatus.v) },
        diff: { n: diffN, v: diffV },
        why: diffText + (causes.length
          ? 'Разликата се обяснява с: ' + causes.join('; ') + '.'
          : 'Двата ключа отговарят на два различни въпроса — „какво пише в регистъра към 31.12“ '
            + 'и „какво стои на рафта днес“. Разлика се появява при документи, вписани след 31.12.' + y + '.'),
        todo: bad.n
          ? 'Поправете датата на вписване на документите без разпознаваема дата — те не съществуват '
            + 'в Книгата за движение на фонда, макар да се броят на таблото.'
          : (orphan.n ? 'Съставете акт за отчислените без акт („Проверка на данните“).'
            : (backInFund.n
              ? 'Документ с дата на отчисляване, но с обратно върнато състояние, се среща само след ръчна '
                + 'намеса или внос. Ако документът наистина се връща във фонда, анулирайте акта от '
                + '„Отчисляване“ — тогава отпадат и датата, и редът в Приложение № 3. Ако актът е верен, '
                + 'върнете състоянието „отчислен“.'
              : ''))
      });
    }

    /* --- 3. Документи, които изобщо ги няма в регистъра ------------------ */
    const bad = db.prepare(`SELECT COUNT(*) AS rows, COALESCE(SUM(${F.QTY_JOIN}),0) AS n,
      COALESCE(SUM(b.price * ${F.QTY_JOIN}),0) AS v
      ${F.FROM_BOOKS_INV} WHERE ${F.BAD_DATE} AND ${F.fundByStatus}`).get();
    if (bad.rows) {
      add({
        key: 'baddate',
        level: 'тежко',
        title: bad.rows + (bad.rows === 1 ? ' документ е без' : ' документа са без') + ' валидна дата на вписване',
        a: { label: 'стойност, която липсва от регистъра', n: bad.n, v: money(bad.v) },
        why: 'Датата на вписване решава в коя година се брои постъплението (чл. 16, ал. 2). '
          + 'Без нея документът се брои на таблото и може да се заема, но НЕ СЪЩЕСТВУВА в Книгата '
          + 'за движение на фонда и в годишния отчет.',
        todo: 'Отворете всеки от тях в „Книги“ и въведете датата, на която е вписан в инвентарната книга.',
        list: db.prepare(`SELECT b.id, b.inv_number, b.title, b.register_date
          ${F.FROM_BOOKS_INV} WHERE ${F.BAD_DATE} AND ${F.fundByStatus}
          ORDER BY b.inv_number LIMIT 200`).all()
      });
    }

    /* --- 4. Част № 1 срещу Част № 2 -------------------------------------
       От v2.4.96 (Н9) „без партида“ се решава от recordQualityNotes() — СЪЩОТО
       правило, което картонът показва за един запис; тук само се събират
       бройките на документите, вписани през годината. Дотук условието беше
       отделно копие в SQL — второ място, на което то можеше да се размине с
       картона. */
    const today = todayIso();
    const noBatch = { n: 0 };
    for (const r of db.prepare(`SELECT ${RECORD_NOTE_COLS}, ${F.QTY_JOIN} AS qty ${RECORD_NOTE_FROM}
        LEFT JOIN inventory inv ON inv.book_id = b.id
        WHERE b.register_date BETWEEN ? AND ?`).all(y + '-01-01', y + '-12-31')) {
      if (recordQualityNotes(r, today).some(n => n.key === 'nobatch')) noBatch.n += Number(r.qty) || 0;
    }
    if (noBatch.n) {
      add({
        key: 'nobatch',
        level: 'бележка',
        title: noBatch.n + (noBatch.n === 1 ? ' документ е вписан' : ' документа са вписани') + ' без партида',
        why: 'Част № 1 регистрира ПАРТИДИТЕ на постъпване (чл. 14), а Част № 2 брои вписаните документи. '
          + 'Документ без партида влиза във втората и липсва в първата — двете части се разминават точно '
          + 'с тази бройка.',
        todo: 'Ако документите са постъпили с първичен документ, заведете партида и ги свържете с нея.'
      });
    }

    /* --- 5. Бележките за качеството на записите (v2.4.96, Н9) -------------
       Същата функция като в картона на книгата, пусната за всеки запис. Само
       когато се иска изрично (fund:checkLogged — екранът „Проверка на
       данните“): таблото вика fund:check при всяко отваряне и показва само
       находките над „бележка“, тоест обхождането на целия фонд там би било
       платено и изхвърлено. Нивото е „бележка“ — това са пропуски в описанието,
       не разминаване в числата, и не бива да вдигат тревога на таблото. */
    if (opts && opts.records) {
      const LABEL = { udk: 'без УДК', price: 'без цена', mark: 'без авторски знак',
        latin_cn: 'с латиница в сигнатурата', latin_mark: 'с латиница в авторския знак',
        baddate: 'с неразпозната дата на вписване', future: 'с дата на вписване в бъдещето', nobatch: 'без партида' };
      /** @type {Record<string, Array<number | string>>} */
      const by = {};
      let rows = 0;
      for (const r of db.prepare(`SELECT ${RECORD_NOTE_COLS} ${RECORD_NOTE_FROM} ORDER BY b.inv_number, b.id`).all()) {
        const notes = recordQualityNotes(r, today);
        if (!notes.length) continue;
        rows++;
        for (const n of notes) (by[n.key] = by[n.key] || []).push(r.inv_number ?? ('id ' + r.id));
      }
      if (rows) {
        const parts = Object.keys(LABEL).filter(k => by[k]).map(k => {
          const list = by[k] || [];
          return LABEL[k] + ' — ' + list.length + ' (инв. № ' + list.slice(0, 8).join(', ')
            + (list.length > 8 ? ' и още ' + (list.length - 8) : '') + ')';
        });
        add({
          key: 'records',
          level: 'бележка',
          title: rows + (rows === 1 ? ' запис има бележки' : ' записа имат бележки') + ' за качеството на описанието',
          why: 'Записи ' + parts.join('; ') + '. Това са същите бележки, които стоят най-отгоре в картона на всяка книга.',
          todo: 'Отворете документа от „Книги“ или „Инвентарна книга“ — в картона отгоре пише какво точно липсва '
            + 'и какво да се направи. Нищо не се поправя само.'
        });
      }
    }

    return { year: y, findings: out, ok: out.every(f => f.level === 'бележка') };
  }

  /* Бележките за един запис — за лентата най-отгоре в картона (Н9). Непознат
     id → празен списък и `found: false`: картонът тогава просто не показва лента. */
  function recordNotes(db, id) {
    const r = db.prepare(`SELECT ${RECORD_NOTE_COLS} ${RECORD_NOTE_FROM} WHERE b.id = ?`).get(id);
    if (!r) return { id: Number(id), found: false, deaccessioned: false, notes: [] };
    return { id: r.id, found: true, deaccessioned: r.status === 'отчислен', notes: recordQualityNotes(r, todayIso()) };
  }
  ipcMain.handle('fund:recordNotes', /** @param {unknown} e @param {IpcArg<'fund:recordNotes'>} id @returns {IpcReply<'fund:recordNotes'>} */ (e, id) =>
    run(() => recordNotes(getDb(), id)));

  ipcMain.handle('fund:check', /** @param {unknown} e @param {IpcArg<'fund:check'>} year @returns {IpcReply<'fund:check'>} */ (e, year) => run(() => runChecks(getDb(), year)));
  /* Отделен канал за вписване в дневника: самата проверка се вика и при всяко
     отваряне на екрана и не бива да пълни следата с еднакви редове. */
  ipcMain.handle('fund:checkLogged', /** @param {unknown} e @param {IpcArg<'fund:checkLogged'>} year @returns {IpcReply<'fund:checkLogged'>} */ (e, year) =>
    run(() => {
      const r = runChecks(getDb(), year, { records: true });
      const heavy = r.findings.filter(f => f.level !== 'бележка');
      logAudit('Съгласуване на фонда', 'проверка за ' + r.year + ' г. — '
        + (heavy.length ? heavy.map(f => f.title).join('; ') : 'числата се връзват'));
      return r;
    })
  );

  return { runChecks, recordNotes };
};
/* Изнесено за тестовете и за всеки бъдещ модул, който иска същите правила
   (едно място — виж бележката при recordQualityNotes). */
module.exports.recordQualityNotes = recordQualityNotes;
module.exports.RECORD_NOTE_COLS = RECORD_NOTE_COLS;
module.exports.RECORD_NOTE_FROM = RECORD_NOTE_FROM;
