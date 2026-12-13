// Справки и статистика + Готови справки — извадени от main.js в отделен
/* Условията за броене на фонда идват от db/fund-sql.js (v2.4.57) — едно място
   за всички. Дотук всяко от дванайсетте места, които показват фондово число, ги
   пишеше наново; две от тях бяха забравили NULL-безопасността на статуса, а
   „Библиотечен фонд“ на таблото и „Библиотечен фонд“ в отчета се оказаха два
   различни ключа под едно име. Виж дългата бележка там кой ключ на какъв въпрос
   отговаря и защо са два. */
const FUND = require('../db/fund-sql');
// модул (Фаза 4, стъпка 29). Koha предлага споделена библиотека от стотици
// готови отчети; тукашният аналог (reports:run) е малък и фиксиран набор от
// справки, всяка от които съответства на нещо, което читалищна библиотека
// реално подава към регионалната библиотека/Министерството на културата.
// Зависи от value/dnevnikSumRow (стабилни function declarations в main.js,
// hoisted — dnevnikSumRow е от все още неизвадения домейн "Дневник на
// библиотеката") и getDb/run/yearOf.
const { ANON_READER_NAME, isValidIsoDate } = require('../security-utils');
/* Касовият отчет (v2.4.96, Н5) разнася плащанията по видове по ЕДНОТО правило
   на сметката (allocateAccountLines в handlers/account.js) и чете белега за
   служителя в следата на анулираното плащане оттам. */
const { allocateAccountLines, ANNUL_ACCEPTED_BY, LOST_CHARGE_TYPE, LATE_FEE_CHARGE_TYPE } = require('./account');
const { localDate } = require('../local-date');

/* ВИДОВЕТЕ В КАСОВИЯ ОТЧЕТ — ЗА КАКВО СА ПЛАТЕНИ ПАРИТЕ (v2.4.96, Н5).
   Редът е фиксиран и всички видове се показват, и с нула: касиерът сверява
   лист с лист, а ред, който „изчезва“ в ден без забави, се търси. „Аванс“ е
   платеното, което към днес не покрива нито едно задължение (надплатено). */
const CASH_TYPES = [
  [LATE_FEE_CHARGE_TYPE, 'забава (просрочие)'],
  [LOST_CHARGE_TYPE, 'обезщетение за изгубен документ'],
  ['обезщетение', 'обезщетение (повреда и др.)'],
  ['годишна такса', 'годишна такса'],
  ['друго', 'друго'],
  ['аванс', 'аванс (надплатено — още не покрива задължение)']
];
/* Заварен ред без служител (отпреди v2.4.96) или ред, записан при празна
   лента „Служител“ — базата не знае кой е приел парите и отчетът го казва. */
const CASH_UNKNOWN_EMPLOYEE = 'неизвестен служител (записано преди v2.4.96 или без избран служител)';

/* АНУЛИРАНОТО ПЛАЩАНЕ — ОТ ОДИТНАТА СЛЕДА (v2.4.96, Н5).
   Анулираното плащане е ИЗТРИТО от account_lines (виж account:deleteLine —
   сторниращ ред нарочно няма), тоест единствената му следа е редът „Изтрит ред
   от сметката“ в audit_log, във вида:
     „Иван Петров — 2026-12-10, плащане 1.25 € (бележка); анулирана квитанция
      № 42; причина: сгрешена сума[; прието от: Мария]“
   От v2.4.71 причината и номерът са задължителни; по-старо изтриване на
   плащане няма нито едно от двете — и се показва с „(без причина — изтрито
   преди v2.4.71)“, вместо да изчезне. Името може да е обезличено по ОРЗД
   („[анонимизиран читател] — …“) — тогава то се показва така. Връща null за
   изтрит ред, който не е плащане (начисление, забава). */
function parseAnnulledPayment(detail) {
  const s = String(detail || '');
  const dash = s.indexOf(' — ');
  if (dash < 0) return null;
  const rest = s.slice(dash + 3);
  const m = /^(\d{4}-\d{2}-\d{2}), плащане (\d+(?:\.\d+)?) €/.exec(rest);
  if (!m) return null;
  const RECEIPT = '; анулирана квитанция № ';
  const REASON = '; причина: ';
  let receipt = null, reason = null, acceptedBy = null;
  const ri = rest.lastIndexOf(RECEIPT);
  if (ri >= 0) {
    const after = rest.slice(ri + RECEIPT.length);
    const n = /^\d+/.exec(after);
    receipt = n ? Number(n[0]) : null;
    const pi = after.indexOf(REASON);
    if (pi >= 0) {
      let tail = after.slice(pi + REASON.length);
      const ai = tail.lastIndexOf(ANNUL_ACCEPTED_BY);
      if (ai >= 0) { acceptedBy = tail.slice(ai + ANNUL_ACCEPTED_BY.length).trim() || null; tail = tail.slice(0, ai); }
      reason = tail.trim() || null;
    }
  }
  return { reader: s.slice(0, dash), date: m[1], amount: Number(m[2]), receipt, reason, acceptedBy };
}

/* „РЕГИСТРИРАНИ ЧИТАТЕЛИ ПРЕЗ ГОДИНАТА“ — ОТ ИСТОРИЯТА НА ЗАПИСВАНИЯТА (v2.4.71, находка Д3).
   ===========================================================================
   (а) ДОТУК числото се броеше от картона: регистриран или ПРЕрегистриран през
   годината по `registered_at` / `re_registered_at`. Картонът обаче пази само
   ПОСЛЕДНАТА пререгистрация. Тестерът (a5b-chitateli.js): Иван Иванов,
   пререгистриран на 10.02.2025 — „Статистика 2025“ дава 1; на 12.02.2026 той се
   пререгистрира отново — и „Статистика 2025“ вече дава 0. Числото за минала
   година се променяше със задна дата при всяка пререгистрация.
   (б) Годишният отчет за 2025 г. е подписан и подаден; програма, която след
   година показва друго число под същото заглавие, прави отчета непроверим.
   (в) Броят се РАЗЛИЧНИТЕ читатели с ред в историята `reader_registrations`
   (миграция 19: всяко записване и пререгистрация, с датата си, нищо не се
   презаписва) през годината. Към тях се добавят и читателите с ДАТА НА
   ЗАПИСВАНЕ (`registered_at`) в годината — тя е първият ред от същата история
   и не се мести с пререгистрацията; така читател, влязъл по път, който още не
   пише в историята (внос от стара база), не изпада. `re_registered_at` НЕ се
   чете — точно той беше причината. Служебният запис на ОРЗД („— анонимизирани
   заемания —“) не е читател и не се брои (виж ANON_READER_NAME). Ако таблицата
   липсва (база отпреди миграция 19 при изолиран тест), се пада на старото
   броене, вместо отчетът да гърми. Ползва се и от таблото (handlers/dashboard.js),
   за да казват двата екрана едно и също число. */
function readersRegisteredIn(db, year) {
  const y = String(year);
  const hasHistory = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'reader_registrations'").get();
  if (!hasHistory) {
    return db.prepare(`SELECT COUNT(*) AS n FROM readers WHERE (substr(registered_at,1,4) = ? OR substr(re_registered_at,1,4) = ?)
      AND name != ?`).get(y, y, ANON_READER_NAME).n;
  }
  /* Броят се различните КЛЮЧОВЕ ('r' + номер на картона), не редовете от
     `readers`: изтрит или заличен по ОРЗД читател е изчезнал от `readers`, но
     редът му в историята остава (reader_id = NULL, ключът — същият) и числото
     за отчетената година не пада. Служебният запис на ОРЗД се изключва по
     номера си. Виж бележката при таблицата в db/schema.sql. */
  return db.prepare(`
    SELECT COUNT(*) AS n FROM (
      SELECT rr.reader_key AS k FROM reader_registrations rr
      WHERE rr.date >= @from AND rr.date < @next
        AND (rr.reader_id IS NULL OR rr.reader_id NOT IN (SELECT id FROM readers WHERE name = @anon))
      UNION
      SELECT 'r' || r.id FROM readers r WHERE substr(r.registered_at, 1, 4) = @y AND r.name != @anon
    )
  `).get({ from: y + '-01-01', next: (parseInt(y, 10) + 1) + '-01-01', y, anon: ANON_READER_NAME }).n;
}

/** @param {any} ipcMain @param {HandlerDeps} deps */
module.exports = function registerStatsHandlers(ipcMain, deps) {
  const { getDb, run, yearOf, dnevnikSumRow } = deps;

  ipcMain.handle('stats:report', /** @param {unknown} e @param {IpcArg<'stats:report'>} year @returns {IpcReply<'stats:report'>} */ (e, year) =>
    run(() => {
      const db = getDb();
      const y = year || yearOf();
      const end = y + '-12-31';
      /* Всеки ред носи и бройката си екземпляри (`qty`), защото отчетът брои
         БИБЛИОТЕЧНИ ДОКУМЕНТИ, не заглавия — виж дългата бележка при QTY в
         handlers/kdbf.js. COALESCE(...,1): ред без запис в inventory (стара или
         внесена база) е поне един документ. */
      /* v2.4.31 (производителност): дотук фондът се теглеше като 15 000 реда `b.*`
         (измерено 182 ms), само за да бъдат събрани в JavaScript. Същите сборове —
         брой, стойност и разбивки по език/отдел — се смятат от SQLite за ~25 ms.
         Формулите са същите: COALESCE(quantity, 1) е един документ при липсващ
         ред в inventory, изрична нула си остава нула. */
      const FUND_WHERE = FUND.fundByDate('?');
      const fundAgg = db.prepare(`
        SELECT COALESCE(SUM(COALESCE(i.quantity, 1)), 0) AS n,
               COALESCE(SUM(COALESCE(b.price, 0) * COALESCE(i.quantity, 1)), 0) AS v
        FROM books b LEFT JOIN inventory i ON i.book_id = b.id WHERE ${FUND_WHERE}
      `).get(end, end);
      const fundGroups = (field) => db.prepare(`
        SELECT COALESCE(NULLIF(b.${field}, ''), '—') AS k, COALESCE(SUM(COALESCE(i.quantity, 1)), 0) AS n
        FROM books b LEFT JOIN inventory i ON i.book_id = b.id WHERE ${FUND_WHERE}
        GROUP BY k ORDER BY n DESC, k
      `).all(end, end).map(r => [r.k, r.n]);
      const acquiredAgg = db.prepare(`
        SELECT COALESCE(SUM(COALESCE(i.quantity, 1)), 0) AS n,
               COALESCE(SUM(COALESCE(b.price, 0) * COALESCE(i.quantity, 1)), 0) AS v
        FROM books b LEFT JOIN inventory i ON i.book_id = b.id
        WHERE b.register_date BETWEEN ? AND ?
      `).get(y + '-01-01', end);
      // Снимката в самия акт, не живото inventory — виж бележката в handlers/kdbf.js.
      /* Анулираните актове НЕ се броят никъде (v2.4.56). Редът им остава в
         базата завинаги — актът е документ по чл. 39 и вече не се трие — но
         документите по него са върнати във фонда, тоест отчисляване не е имало.
         Без този филтър анулирането щеше да краде от фонда на хартия. */
      const deaccessioned = db.prepare(`
        SELECT i.*, COALESCE(i.quantity, 1) AS qty FROM deaccession_items i
        JOIN deaccession_acts d ON d.id = i.act_id
        WHERE d.year = ? AND d.revoked_at IS NULL
      `).all(y);
      /* Локални заместители на споделените value()/COUNT: претеглят по бройки.
         Споделеният value() в main.js нарочно НЕ се пипа — ползва се и от места,
         които наистина броят редове (напр. липсите при инвентаризация). */
      /* `qty == null ? 1 : Number(qty)`, а НЕ `Number(qty) || 1`: второто превръща
         изричната нула в единица и тогава JS страната (fundCount) и SQL страната
         (fundByCategory) дават различни числа в един и същи отговор. Липсващият
         ред в inventory е 1 документ; изрично въведени 0 бройки са 0. */
      const qtyOf = (r) => (r.qty == null ? 1 : Number(r.qty) || 0);
      const copies = (rows) => rows.reduce((s, r) => s + qtyOf(r), 0);
      const valueCopies = (rows) => rows.reduce((s, r) => s + (Number(r.price) || 0) * qtyOf(r), 0);
      // BETWEEN вместо substr(…,1,4) — ползва idx_loans_date_out (v2.4.31).
      const loansYearCount = db.prepare('SELECT COUNT(*) AS n FROM loans WHERE date_out BETWEEN ? AND ?').get(y + '-01-01', end).n;
      /* Върнатите ПРЕЗ тази година — независимо кога са заети (виж returnedOnTime).
         `deaccession_act_id IS NULL` е задължително: актът за отчисляване затваря
         откритите заемания на отчислената книга с датата на акта
         (handlers/deaccession-acts.js), за да не увисне бройката. Тези заемания
         обаче НЕ са връщания — книгата никога не се е върнала, отписана е тъкмо
         защото е изгубена. Без филтъра всяко такова заемане влиза в
         `returnedLate` и сваля показателя „спазени срокове“ без причина. */
      /* Едно минаване по върнатите през годината (idx_loans_open): в срок / със
         забава. (Начислените обезщетения вече не се четат оттук, а от сметката —
         виж бележката за Ч3, v2.4.71, по-долу.) */
      /* COALESCE(lost,0) = 0 (v2.4.56) — точно същата мярка като при
         deaccession_act_id: заемане, приключено като ИЗГУБЕНО, се затваря с
         date_in (иначе документът виси зает завинаги), но книгата никога не се е
         върнала. Без този филтър показателят „спазени срокове“ броеше като
         върната в срок книга, която библиотеката вече няма. */
      /* НАМЕРЕНАТА КНИГА (loans:found) — БРОИ СЕ, И ТОВА Е НАРОЧНО (v2.4.69, Г11).
         От v2.4.69 „Документът се намери“ пише date_in = деня на намирането и
         събитие „връщане“ със същата дата (handlers/loans.js), а белегът lost се
         сваля. Така заемането влиза тук ВЕДНЪЖ — в годината, в която документът
         наистина се е върнал във фонда, — и почти винаги като „със забава“:
         документът е бил вън от библиотеката след срока си, докато се намери.
         Това е истината за показателя „спазени срокове“, затова отделен филтър
         няма. Грешното беше друго и е поправено в loans.js: дотук date_in
         оставаше датата на ИЗГУБВАНЕТО и връщането се броеше в чужда година,
         без нито едно събитие „връщане“ в регистъра. */
      const returned = db.prepare(`
        SELECT SUM(CASE WHEN deaccession_act_id IS NULL AND COALESCE(lost,0) = 0
                         AND date_due IS NOT NULL AND date_in <= date_due THEN 1 ELSE 0 END) AS onTime,
               SUM(CASE WHEN deaccession_act_id IS NULL AND COALESCE(lost,0) = 0
                         AND date_due IS NOT NULL AND date_in > date_due THEN 1 ELSE 0 END) AS late
        FROM loans WHERE date_in BETWEEN ? AND ?
      `).get(y + '-01-01', end);
      /* Служебният запис на GDPR се вписва с ДНЕШНА дата на регистрация и без
         него годишните броячи го включват в „нови читатели“ — виж бележката при
         ANON_READER_NAME в security-utils.js. */
      const readersYearCount = readersRegisteredIn(db, y); // Д3 — виж readersRegisteredIn() горе
      const visitsYear = db.prepare(`SELECT COALESCE(SUM(count),0) AS n FROM visits WHERE substr(date,1,4) = ?`).get(y).n;
      /* СЪГЛАСУВАНЕ НА ДВЕТЕ МЕСТА ЗА ПОСЕЩЕНИЯ (одит v2.4.65, находка Б18).
         =====================================================================
         Посещенията се водят на ДВЕ несвързани места и двете влизат в
         отчетността: таблицата `visits` („Статистика → Впиши посещения“) и
         Раздел А на Дневника (`dnevnik_days.a_visit_*`, официалният формуляр).
         Вписаното в едното не стига до другото и нищо не ги сравнява. Измерено:
         показателят „Посещения“ на „Статистика“ показваше 40, а годишният отчет
         А/Б — 52 „в заемна за дома“ за същата година; надписът „не са вписвани
         посещения“ излизаше и когато Дневникът е воден изрядно цяла година,
         защото гледаше само таблицата `visits`.
         ДВЕТЕ НЕ СЕ СЛИВАТ — автоматичното попълване на Дневника от посещенията
         и заеманията е отложено решение и остава отложено. Тук се прави онова,
         което handlers/fund-check.js прави за фонда: двете числа се СРАВНЯВАТ и
         се ОБЯСНЯВАТ, а екранът казва честно кое число откъде идва. Числата в
         официален формуляр не се пипат автоматично — това е работа на човека,
         който подписва.
         По формуляра „деца до 14 г.“ е ПОДМНОЖЕСТВО на „в заемна за дома“ и
         затова НЕ се събира отделно — иначе сборът би броил детето два пъти. */
      const dnv = db.prepare(`
        SELECT COALESCE(SUM(a_visit_home),0) AS home, COALESCE(SUM(a_visit_child),0) AS child,
               COALESCE(SUM(a_visit_reading),0) AS reading, COALESCE(SUM(a_visit_internet),0) AS internet
        FROM dnevnik_days WHERE date BETWEEN ? AND ?
      `).get(y + '-01-01', end);
      const dnevnikVisits = {
        home: dnv.home, child: dnv.child, reading: dnv.reading, internet: dnv.internet,
        total: dnv.home + dnv.reading + dnv.internet
      };
      const visitsCheck = {
        a: { label: 'Статистика → „Впиши посещения“ (дневник на посещенията по БДС ISO 2789)', n: visitsYear },
        b: { label: 'Дневник на библиотеката, Раздел А (в заемна за дома + в читалня + интернет)', n: dnevnikVisits.total },
        diff: visitsYear - dnevnikVisits.total,
        why: 'Двете се водят на различни места и нито едното не попълва другото: „Впиши посещения“ пише в '
          + 'дневника на посещенията, а Раздел А на Дневника се попълва от формуляра за деня. '
          + 'Годишният отчет към регионалната библиотека взима числата от Дневника.',
        todo: dnevnikVisits.total > visitsYear
          ? 'Дневникът е воден, а дневникът на посещенията изостава — впишете посещенията и в него или се позовавайте на Дневника.'
          : (visitsYear > dnevnikVisits.total
            ? 'Посещенията са вписани в „Впиши посещения“, но не са пренесени в Раздел А на Дневника — '
              + 'формулярът, който подписвате, брои Дневника.'
            : '')
      };
      /* Разбивките („Фонд по езици“, „по отдели“) също броят екземпляри, за да
         се събират до fundCount — иначе лентите щяха да сочат едно, а показателят
         над тях — друго. Редовете, които нямат `qty` (напр. читатели), се броят по
         едно, както преди. */
      // „Най-търсени документи“ стои в справка за отчетен период 01.01–31.12, а
      // дотук се броеше за ЦЯЛАТА история на базата — заглавие, търсено само през
      // 2019 г., излизаше начело в отчета за 2026 г. Филтрира се по годината на
      // заемане, както всичко останало в тази справка.
      // Първо по екземпляр (цяло число, idx_loans_date_out), после по заглавие — по-евтино от групиране по текст върху всички заемания.
      const topLoans = db.prepare(`
        SELECT b.title, COALESCE(b.author, '') AS author, SUM(l.n) AS n
        FROM (SELECT book_id, COUNT(*) AS n FROM loans WHERE date_out BETWEEN ? AND ? GROUP BY book_id) l
        JOIN books b ON b.id = l.book_id
        GROUP BY b.title, COALESCE(b.author, '') ORDER BY n DESC, b.title LIMIT 10
      `).all(y + '-01-01', end);
      /* „Събрани обезщетения“ (така пише в интерфейса) сумираше loans.fine —
         НАЧИСЛЕНИ глоби, и то по годината на ЗАЕМАНЕ: глоба за книга, заета през
         декември и върната през февруари, влизаше в миналата година, а пари, които
         никой не е плащал, се водеха „събрани“.
         Реалните пари са в account_lines (единственото място, където се записва
         плащане) — точно както ги смята справката „Приходи от такси“ по-долу.
         Плащанията в програмата не носят вид (account:pay записва type='плащане'),
         затова към обезщетения се отнася платеното до размера на начислените
         обезщетения на същия читател за същата година — предпазливо отчитане,
         което никога не приписва на глобите пари, платени за годишна такса.
         Начисленото не се губи — излиза като finesCharged, вече по годината на
         ВРЪЩАНЕ (тогава се начислява глобата). */
      /* v2.3.0 — предишната сметка (SUM(MIN(платено, начислено)) за годината) беше
         грешна в двете посоки, проверено с изпълнение:
           • читател дължи 12 лв. такса и 2 лв. обезщетение, плаща само таксата →
             отчетът показваше 2,00 лв. „събрани обезщетения", които никой не е плащал
             (p.paid сумира ВСИЧКИ плащания, а плащанията не носят вид);
           • обезщетение, начислено през декември и платено през януари, изчезваше и
             от двете години (вътрешно съединение).
         Плащанията наистина не носят вид, затова се разнасят по начисленията по реда
         на възникването им — както се води всяка сметка: най-старото задължение се
         покрива първо. Така парите попадат в годината, в която реално са платени, и
         никога не се приписват на обезщетение, докато има по-старо задължение. */
      /* В рамките на ЕДИН ДЕН начисленията се подреждат преди плащанията. На гишето
         редът на вписване е произволен — библиотекарят често взима парите и записва
         плащането първо, а начислението веднага след него. При подреждане само по
         `id` тези пари увисваха като „аванс" и не влизаха в отчета. Между различните
         дни редът си остава хронологичен, а вътре в деня — по id. */
      const lines = db.prepare(`
        SELECT reader_id, date, kind, type, amount FROM account_lines
        ORDER BY reader_id, date, (CASE kind WHEN 'начисление' THEN 0 ELSE 1 END), id
      `).all();
      /* НАЧИСЛЕНИ И СЪБРАНИ — ОТ ЕДНО МЯСТО, ПО ЕДНИ И СЪЩИ ВИДОВЕ (v2.4.71, находка Ч3 от кръг 45).
         =====================================================================
         (а) ДОТУК „Начислени обезщетения“ идваше от loans.fine на върнатите през
         годината заемания (само ЗАБАВИТЕ, заедно с опростените), а „Събрани
         обезщетения“ — от сметката, по ТРИТЕ вида: забава, обезщетение (повреда)
         и обезщетение за изгубен документ. Тестерът на гишето (den45.test.js,
         сценарий 8): начислени 4,30 €, събрани 5,50 € — събраното по-голямо от
         начисленото, защото 1,20 € са за изгубена книга, която изобщо не е в
         първото число.
         (б) Два реда един под друг в годишния отчет, от които вторият е по-голям
         от първия, четат се като грешка в касата — проверяващият пита къде са
         парите, а отговорът е „числата мерят различни неща“.
         (в) И двете числа вече идват от ЧИТАТЕЛСКАТА СМЕТКА (account_lines) и по
         ЕДНИТЕ И СЪЩИ видове, в две групи, всяка с начислено и събрано:
           • забави по чл. 43 — вид „забава“;
           • за изгубени и повредени документи — „обезщетение за изгубен документ“
             и „обезщетение“ (повредена корица, изгубен картон…).
         „Начислено през Y“ — редовете „начисление“ с дата в Y. Опростената с „✕“
         забава е изтрита от сметката и вече не се брои (след поправката на Ч2 тя
         намалява и loans.fine — но отчетът не разчита на loans.fine изобщо,
         защото там няма дата на начисляване и няма вид). „Събрано през Y“ —
         плащанията с дата в Y, разнесени по реда на задълженията (както досега —
         виж по-долу). Събраното може законно да надхвърли начисленото САМО когато
         се плаща стар дълг (начислен в друга година) — затова тази част се брои
         отделно (`otherYears`) и екранът я назовава. Годишните такси не влизат
         нито в едното, нито в другото. */
      const FINE_GROUP = { 'забава': 'late', 'обезщетение за изгубен документ': 'loss', 'обезщетение': 'loss' };
      const isFine = (t) => Object.prototype.hasOwnProperty.call(FINE_GROUP, t);
      const fines = {
        late: { charged: 0, collected: 0, otherYears: 0 },
        loss: { charged: 0, collected: 0, otherYears: 0 }
      };
      for (const r of db.prepare(`SELECT type, COALESCE(SUM(amount), 0) AS v FROM account_lines
          WHERE kind = 'начисление' AND date >= ? AND date < ? GROUP BY type`).all(y + '-01-01', (parseInt(y, 10) + 1) + '-01-01')) {
        if (isFine(r.type)) fines[FINE_GROUP[r.type]].charged += Number(r.v) || 0;
      }
      /* Събраното по вид: `used` пари, платени през годината, отиват към
         задължение от вид `type`, начислено през `chargeYear`. */
      const collect = (type, chargeYear, used) => {
        const g = fines[FINE_GROUP[type]];
        g.collected += used;
        if (String(chargeYear) !== String(y)) g.otherYears += used;
      };
      const outstanding = new Map(); // reader_id → [{type, left}] по реда на възникване
      /* Заварената забава (само в loans.fine, отпреди v2.4.61) НЕ се засява тук,
         макар писмото по чл. 43 да я засява (handlers/loans.js). Тя няма дата и се
         познава само по днешните отворени заемания — засята тук, тя би направила
         „Събрани обезщетения“ за вече подписана минала година зависими от това
         кои книги са върнати ДНЕС (преглед на кръга v2.4.67). Отчетът брои само
         това, което сметката доказва с дата. */
      /* АВАНСЪТ (v2.4.67) — надплатеното остава кредит и покрива следващото
         начисление. Кредитът помни ГОДИНАТА НА ПЛАЩАНЕТО: „Събрани обезщетения
         за Y“ са парите, получени през Y, дори начислението да е вписано по-късно. */
      const credits = new Map(); // reader_id → [{left, inYear}]
      for (const l of lines) {
        if (!outstanding.has(l.reader_id)) outstanding.set(l.reader_id, []);
        const q = outstanding.get(l.reader_id);
        if (l.kind === 'начисление') {
          const item = { type: l.type || 'друго', left: Number(l.amount) || 0, year: String(l.date || '').slice(0, 4) };
          const cr = credits.get(l.reader_id) || [];
          while (item.left > 0.0001 && cr.length) {
            const c = cr[0];
            const used = Math.min(c.left, item.left);
            if (c.inYear && isFine(item.type)) collect(item.type, item.year, used);
            c.left -= used; item.left -= used;
            if (c.left <= 0.0001) cr.shift();
          }
          credits.set(l.reader_id, cr);
          if (item.left > 0.0001) q.push(item);
        } else if (l.kind === 'плащане') {
          let money = Math.abs(Number(l.amount) || 0);
          const inYear = String(l.date || '').slice(0, 4) === String(y);
          while (money > 0.0001 && q.length) {
            const head = q[0];
            const used = Math.min(money, head.left);
            /* И новият вид начисление „обезщетение за изгубен документ“ (v2.4.56):
               то също е обезщетение по чл. 43 и събраното по него е приход на
               библиотеката. Дотук сравнението беше буквално с една стойност и
               новият вид просто нямаше да се появи в „Събрани обезщетения“. */
            if (inYear && isFine(head.type)) collect(head.type, head.year, used);
            head.left -= used;
            money -= used;
            if (head.left <= 0.0001) q.shift();
          }
          if (money > 0.0001) {
            const cr = credits.get(l.reader_id) || [];
            cr.push({ left: money, inYear });
            credits.set(l.reader_id, cr);
          }
        }
      }
      for (const g of Object.values(fines)) {
        g.charged = FUND.toCents(g.charged); g.collected = FUND.toCents(g.collected); g.otherYears = FUND.toCents(g.otherYears);
      }
      const finesCollected = FUND.toCents(fines.late.collected + fines.loss.collected);
      const finesCharged = FUND.toCents(fines.late.charged + fines.loss.charged);
      /* Начислено по ОЩЕ НЕВЪРНАТИ заемания (v2.4.24). От този кръг loans:extend
         начислява при продължение на просрочено заемане, тоест сумата стои върху
         отворен ред, а finesCharged по построение брои затворените (годината се
         взима от date_in — датата на връщане). Такова начисление нямаше как да се
         види никъде: показва се отделно, вместо да се приписва на година, за която
         базата не пази дата на начисляване. Числото е КЪМ ДНЕС, не за годината —
         затова и се връща само за текущата година. */
      /* САМО ЗАБАВАТА, КОЯТО НЕ Е В СМЕТКАТА (преглед на кръга, v2.4.71). От
         v2.4.61 всяко начисление по отворено заемане (при продължение) влиза и в
         сметката — тоест вече е в „Начислени“ по датата си. Сборът на loans.fine
         по отворените го показваше ВТОРИ път на отделен ред. Остава заварената
         част отпреди v2.4.61, която сметката не познава — по читател, като долна
         граница (loans.fine по отворените минус начисленото в сметката като
         „забава“), същото правило като в писмото по чл. 43. */
      const finesOpen = String(y) === String(new Date().getFullYear())
        ? FUND.toCents(db.prepare(`
            SELECT COALESCE(SUM(MAX(0, o.s - COALESCE(c.s, 0))), 0) AS val
            FROM (SELECT reader_id, SUM(fine) AS s FROM loans
                  WHERE date_in IS NULL AND COALESCE(fine, 0) > 0 GROUP BY reader_id) o
            LEFT JOIN (SELECT reader_id, SUM(amount) AS s FROM account_lines
                  WHERE kind = 'начисление' AND type = 'забава' GROUP BY reader_id) c ON c.reader_id = o.reader_id`).get().val)
        : 0;
      /* Одит v2.4.29: „Спазване на сроковете“ броеше само ВЪРНАТИТЕ — библиотека с
         десетки книги, просрочени от месеци, четеше „100 % в срок“, докато „Просрочени“
         на таблото ги брои. Просрочените в момента са КЪМ ДНЕС (както finesOpen), затова
         се връщат само за текущата година, и се показват отделно от процента. */
      const openOverdue = String(y) === String(new Date().getFullYear())
        ? db.prepare(`SELECT COUNT(*) AS n FROM loans WHERE date_in IS NULL AND date_due IS NOT NULL AND date_due < date('now', 'localtime')`).get().n
        : 0;
      const fundByCategory = db.prepare(`
        SELECT COALESCE(c.name,'—') AS k,
               COALESCE(SUM(COALESCE(i.quantity, 1)),0) AS n
        FROM books b
        LEFT JOIN categories c ON c.id=b.category_id
        LEFT JOIN inventory i ON i.book_id = b.id
        WHERE ${FUND.fundByDate('?')}
        GROUP BY k ORDER BY n DESC
      `).all(end, end).map(r => [r.k, r.n]);
      return {
        year: y,
        fundCount: fundAgg.n, fundValue: fundAgg.v,
        acquiredCount: acquiredAgg.n, acquiredValue: acquiredAgg.v,
        deaccessionedCount: copies(deaccessioned), deaccessionedValue: valueCopies(deaccessioned),
        loansCount: loansYearCount,
        readersCount: readersYearCount,
        /* Посещенията са показател по БДС ISO 2789 и се вписват в „Статистика →
           Посещения“. Дотук стоеше `visitsYear || loansYear.length` — при невписани
           посещения отчетът тихо показваше БРОЯ ЗАЕМАНИЯ на тяхно място. Числото не
           е дори приблизително: читател, взел три книги наведнъж, е едно посещение,
           не три. Нищо на екрана не подсказваше, че стойността е подменена, а
           отчетът отива към регионалната библиотека. Сега се връща действителната
           стойност, а `visitsRecorded` казва дали изобщо са вписвани, за да може
           изгледът да покаже „не са вписвани“ вместо подведено число. */
        visits: visitsYear,
        /* „Вписвани ли са изобщо“ вече брои И ДВЕТЕ места (находка Б18): дотук
           библиотека, водила Дневника изрядно цяла година, четеше „не са
           вписвани посещения“ под число 0. */
        visitsRecorded: visitsYear > 0,
        dnevnikVisits, visitsCheck,
        visitsAnyRecorded: visitsYear > 0 || dnevnikVisits.total > 0,
        /* „Спазване на сроковете" се брои по годината на ВРЪЩАНЕ, не на заемане —
           същата поправка като при глобите (finesCharged) в v2.2.0. Книга, заета
           през декември и върната със забава през февруари, е събитие от новата
           година: показателят за миналата вече е отпечатан в годишния отчет и не
           бива да се променя със задна дата. Дотогава `loansYear` (филтриран по
           date_out) означаваше точно това. */
        returnedOnTime: returned.onTime || 0,
        returnedLate: returned.late || 0,
        finesCollected, finesCharged, finesOpen, openOverdue,
        fines, // Ч3 (v2.4.71): { late, loss } — { charged, collected, otherYears }
        fundByLanguage: fundGroups('language'),
        fundByDepartment: fundGroups('department'),
        fundByCategory,
        topLoans
      };
    })
  );

  const REPORTS_CATALOG = [
    { id: 'annual_ab', title: 'Годишен статистически отчет — Раздел А и Б', needsYear: true,
      hint: 'Обобщение на дневника на библиотеката за цялата година — по образеца, подаван към регионалната библиотека.' },
    { id: 'fund_breakdown', title: 'Библиотечен фонд по отдели, категории и езици', needsYear: true,
      hint: 'Състояние на фонда към 31.12. на избраната година — таблици вместо диаграми, за прилагане към отчета.' },
    { id: 'readers_by_category', title: 'Читатели по възрастови категории', needsYear: true,
      hint: 'Брой активни читатели по категория и новорегистрирани през годината.' },
    { id: 'fund_movement', title: 'Движение на фонда — постъпления и отчисления', needsYear: true,
      /* Изрично уточнение (v2.3.0): тази справка чете ДЕКЛАРИРАНОТО в партидите
         (acquisitions.total_count / sum) — колона „Общо" на КДБФ Част № 1. КДБФ Част
         № 2 брои реално инвентираните книги. Двете законно се разминават, докато
         партида не е инвентирана докрай, и двете се прилагат към годишния отчет —
         затова разликата трябва да е написана, а не да изглежда като грешка. */
      /* v2.4.69 (Л4): подсказката твърдеше „както Част № 1 на КДБФ“, а стойността
         тук беше сумата ПО ДОКУМЕНТА, докато Част № 1 печата ВПИСАНАТА стойност
         на инвентираните документи — виж бележката при fund_movement по-долу. */
      hint: 'По начин на придобиване/причина за отчисляване. За постъпленията се показват две стойности: по първичния документ (фактура, акт за дарение) и вписаната в инвентарната книга стойност на инвентираните документи — втората е числото „ОБЩО“ в КДБФ Част № 1. Двете законно се различават при отстъпка по фактурата или неинвентирана докрай партида.' },
    { id: 'mzs_annual', title: 'Междубиблиотечно заемане (МЗС) — обобщение', needsYear: true,
      hint: 'Брой заявки по посока и състояние през годината.' },
    { id: 'fees_income', title: 'Приходи от такси и обезщетения', needsYear: true,
      hint: 'Начислено и събрано по вид (годишна такса, обезщетения) от читателската сметка през годината.' },
    /* КАСОВ ОТЧЕТ ЗА ПЕРИОД (v2.4.96, Н5; идеята — Koha 26.11, cash-up, bugs
       33501 и 40445).
       (а) ДОТУК единствената справка за пари беше „Приходи от такси и
           обезщетения“ — за ЦЯЛА година и само с общата сума на плащанията.
           Колко пари са приети ДНЕС, от кого и за какво, програмата не
           казваше: вечер библиотекарката събираше квитанциите на ръка.
       (б) Касата се сверява всеки ден (или при предаване на парите на
           счетоводството на читалището): прието по документи срещу преброено,
           по служител — кой е приел, за това се и подписва, — и по вид, защото
           годишните такси и обезщетенията по чл. 43 се осчетоводяват различно.
           Анулираната квитанция е изтрита от сметката, но е била у читателя —
           без нея в отчета разликата в касата е необяснима.
       (в) Отчетът е за ПЕРИОД от–до (по подразбиране днес) — първата справка
           с период, затова описанието носи `needsPeriod` вместо `needsYear`;
           шестте годишни справки не се пипат. Подробно — при reports:run. */
    { id: 'cash_report', title: 'Касов отчет за период', needsYear: false, needsPeriod: true,
      hint: 'Приетите плащания за деня или периода — по служител и по вид (за какво са платени парите), анулираните '
        + 'квитанции отделно, с място за преброеното в касата и подписи. Видът се определя по правилото на сметката: '
        + 'плащането покрива най-старото задължение на читателя първо; надплатеното е аванс.' }
  ];
  ipcMain.handle('reports:list', /** @returns {IpcReply<'reports:list'>} */ () => run(() => REPORTS_CATALOG));
  ipcMain.handle('reports:run', /** @param {unknown} e @param {IpcArg<'reports:run'>} arg @returns {IpcReply<'reports:run'>} */ (e, { id, year, from, to }) =>
    run(() => {
      const db = getDb();
      if (id === 'cash_report') return cashReport(db, from, to);
      const y = String(year || yearOf());
      if (id === 'annual_ab') {
        const rows = db.prepare('SELECT * FROM dnevnik_days WHERE date BETWEEN ? AND ?').all(`${y}-01-01`, `${y}-12-31`);
        /* „ВПИСАН РАБОТЕН ДЕН“ ЗНАЧИ ДЕН С НЕЩО В НЕГО (одит v2.4.65, В1 и В3).
           =====================================================================
           ДОТУК `daysRecorded: rows.length` броеше РЕДОВЕТЕ в dnevnik_days. Ред
           обаче се създава и от едно натискане на „Запиши деня“ върху празния
           формуляр: всичките 66 колони нули, а отчетът към регионалната
           библиотека твърдеше „Справката обхваща 1 вписан работен ден“ и
           числата под надписа бяха нули. Покритието на официална справка не бива
           да се мери по това дали някой е натискал бутон.
           Сега се броят дните с поне една ненулева колона или с бележка — същото
           правило като на таблото („Дневникът за днес е попълнен“), за да не
           твърдят двата екрана различни неща за един и същ ден.
           Отделно се връща и колко от вписаните дни падат в ден, който
           КАЛЕНДАРЪТ обявява за затворен: дотук такъв ден се броеше за работен
           без дума, а разликата между „264 работни дни“ и „264 работни дни, от
           които 3 в затворени дни“ е точно това, което проверяващият сверява с
           заповедта за работното време. Правилото е дословно същото като
           isWorkDay() в handlers/calendar.js — ден от седмицата извън
           settings.work_days или дата в calendar_closed; в доклада е записано, че
           правилното място е main.js да подаде isWorkDay и на този модул. */
        const filled = rows.filter(r => {
          if (String(r.note || '').trim()) return true;
          return Object.keys(r).some(k => k !== 'id' && k !== 'date' && k !== 'note' && (Number(r[k]) || 0) !== 0);
        });
        const sett = db.prepare('SELECT work_days FROM settings WHERE id = 1').get() || {};
        const rawWd = sett.work_days == null ? '0,1,2,3,4,5,6' : sett.work_days;
        const wdSet = new Set(String(rawWd).split(',').map(x => parseInt(x, 10)).filter(n => !isNaN(n)));
        const wd = wdSet.size ? wdSet : new Set([0, 1, 2, 3, 4, 5, 6]);
        const closedSet = new Set(db.prepare('SELECT date FROM calendar_closed WHERE date BETWEEN ? AND ?')
          .all(`${y}-01-01`, `${y}-12-31`).map(r => r.date));
        const daysOnClosed = filled.filter(r =>
          closedSet.has(r.date) || !wd.has(new Date(r.date + 'T00:00:00Z').getUTCDay())).length;
        return { id, year: y, totals: dnevnikSumRow(rows), daysRecorded: filled.length,
          daysWithRow: rows.length, daysOnClosed };
      }
      if (id === 'fund_breakdown') {
        const end = y + '-12-31';
        // Същото броене по екземпляри като в stats:report — двете справки показват
        // едно и също число за фонда и не бива да се разминават.
        // v2.4.31: сборовете в SQL (виж stats:report) — без 15 000 реда `b.*` в паметта.
        const FUND_WHERE = FUND.fundByDate('?');
        const agg = db.prepare(`
          SELECT COALESCE(SUM(COALESCE(i.quantity, 1)), 0) AS n,
                 COALESCE(SUM(COALESCE(b.price, 0) * COALESCE(i.quantity, 1)), 0) AS v
          FROM books b LEFT JOIN inventory i ON i.book_id = b.id WHERE ${FUND_WHERE}
        `).get(end, end);
        const byGroup = (field) => db.prepare(`
          SELECT COALESCE(NULLIF(b.${field}, ''), '—') AS k, COALESCE(SUM(COALESCE(i.quantity, 1)), 0) AS n
          FROM books b LEFT JOIN inventory i ON i.book_id = b.id WHERE ${FUND_WHERE}
          GROUP BY k ORDER BY n DESC, k
        `).all(end, end).map(r => [r.k, r.n]);
        const byCategory = db.prepare(`
          SELECT COALESCE(c.name,'—') AS k, COALESCE(SUM(COALESCE(i.quantity, 1)),0) AS n
          FROM books b
          LEFT JOIN categories c ON c.id=b.category_id
          LEFT JOIN inventory i ON i.book_id = b.id
          WHERE ${FUND.fundByDate('?')}
          GROUP BY k ORDER BY n DESC
        `).all(end, end).map(r => [r.k, r.n]);
        return {
          id, year: y,
          fundCount: agg.n, fundValue: agg.v,
          byDepartment: byGroup('department'), byLanguage: byGroup('language'), byCategory
        };
      }
      if (id === 'readers_by_category') {
        /* Снимка КЪМ КРАЯ НА ИЗБРАНАТА ГОДИНА (одит v2.4.24). Справката е обявена с
           needsYear и се печата със заглавие „… — 2024“ и подписи, но и таблицата, и
           общият брой се четяха НАЖИВО: препечатана през 2026 г. справка за 2024 г.
           показваше 312 читатели под заглавие „2024“, където истината е 180. Съседната
           справка (fund_breakdown) отдавна се води „към 31.12.Y“. */
        const asOf = y + '-12-31';
        /* Границата е ДАТАТА НА РЕГИСТРАЦИЯ, не пререгистрацията (преглед на
           поправките от този кръг). re_registered_at е ГОДИШНАТА пререгистрация —
           тоест носи скорошна дата точно за читателите, които СА били активни през
           стара година; COALESCE(re_registered_at, registered_at) <= 31.12.2024
           изхвърляше именно тях и справката за 2024 г. отчиташе 1 вместо 3. Ред без
           дата на регистрация (внесена стара база) се БРОИ, вместо да отпада тихо.
           Състоянието „прекратен“ се чете живо: програмата не пази история на
           състоянията, затова числото е „регистрирани до 31.12.Y, активни днес“ —
           и екранът и разпечатката го казват точно така, вместо да обещават снимка,
           каквато базата не може да даде. */
        const byCategory = db.prepare(`
          SELECT COALESCE(category,'—') AS k, COUNT(*) AS n FROM readers
          WHERE status != 'прекратен' AND name != ?
            AND (registered_at IS NULL OR registered_at = '' OR registered_at <= ?)
          GROUP BY k ORDER BY n DESC
        `).all(ANON_READER_NAME, asOf).map(r => [r.k, r.n]);
        /* Читателите БЕЗ вписана дата на регистрация (внесена стара база) се броят
           — иначе цял внесен фонд от читатели изчезва от справката — но се и
           ОБЯВЯВАТ, защото за тях годината не значи нищо: същите 180 души излизат
           под заглавие 2019, 2020 и 2021. Същият подход като „undated“ в КДБФ. */
        const undated = db.prepare(`SELECT COUNT(*) AS n FROM readers
          WHERE status != 'прекратен' AND name != ? AND (registered_at IS NULL OR registered_at = '')`)
          .get(ANON_READER_NAME).n;
        const total = byCategory.reduce((s, [, n]) => s + n, 0);
        /* Същият филтър за състояние като при общия брой — иначе „новорегистрирани
           през Y“ надхвърляше „активни читатели“ и справката излизаше аритметично
           невъзможна (20 нови срещу 12 активни). */
        const newThisYear = db.prepare(`SELECT COUNT(*) AS n FROM readers
          WHERE substr(registered_at,1,4) = ? AND name != ? AND status != 'прекратен'`).get(y, ANON_READER_NAME).n;
        return { id, year: y, total, byCategory, newThisYear, asOf, undated };
      }
      if (id === 'fund_movement') {
        /* Стойността пада обратно към ВПИСАНАТА, когато документът не обявява
           стойност (одит v2.4.24). acquisitions.sum е нарочно nullable — NULL значи
           „стойност не е обявена в първичния документ“, а самият формуляр подканя да
           се остави празно. SUM() прескача NULL, тоест дарение от 30 книги по 8 лв.
           се отпечатваше като „30 бр., 0,00 лв.“ — в справка, чиято подсказка твърди,
           че чете „както Част № 1 на КДБФ“, а Част № 1 печата точно вписаната
           стойност (registered_value в handlers/kdbf.js), не a.sum. */
        /* ДВЕ СТОЙНОСТИ, НАЗОВАНИ, ВМЕСТО ЕДНА, КОЯТО „ПРИЛИЧА“ НА КДБФ (v2.4.69, Л4).
           =====================================================================
           ДОТУК `val` беше сумата ПО ДОКУМЕНТА (acquisitions.sum), а подсказката
           на справката твърдеше „както Част № 1 на КДБФ“. Част № 1 обаче печата
           в колона „Стойност“ ВПИСАНАТА стойност на инвентираните документи
           (registered_value в handlers/kdbf.js — сборът от цените им в
           инвентарната книга). Измерено (тестер № 6, s5-svarka.js): фактура за
           100 € с три книги по 40 € — справката 100,00 €, Част № 1 — 120,00 €;
           във фикстурата за 2025 г. — 3 028,16 € срещу 6 417,43 €. Двата листа
           се прилагат към един годишен отчет и проверяващият ги слага един до
           друг.
           И двете числа са законни: фактурата е първичният документ (с отстъпка,
           с пощенски разходи), а инвентарната книга по чл. 16 води цената на
           всеки документ. Затова справката вече връща и ДВЕТЕ, с имена:
           `val` — по документа (както досега, падане към вписаната, ако
           документът не обявява стойност — одит v2.4.24), и `regN`/`regV` —
           инвентираните бройки и вписаната им стойност, изчислени ДОСЛОВНО
           като в kdbf:report (същото количество от inventory, същата цена), тоест
           сборът им е числото „ОБЩО“ на Част № 1. Екранът и разпечатката ги
           показват една до друга и казват разликата с думи. */
        const REG_QTY = "COALESCE((SELECT inv.quantity FROM inventory inv WHERE inv.book_id = b.id), 1)";
        const acquired = db.prepare(`
          SELECT COALESCE(a.how,'—') AS k, COUNT(*) AS n, COALESCE(SUM(a.total_count),0) AS cnt,
                 COALESCE(SUM(COALESCE(a.sum, (
                   SELECT COALESCE(SUM(b.price * COALESCE(i.quantity, 1)), 0)
                   FROM books b LEFT JOIN inventory i ON i.book_id = b.id
                   WHERE b.acquisition_id = a.id
                 ))), 0) AS val,
                 COALESCE(SUM((SELECT COALESCE(SUM(${REG_QTY}), 0) FROM books b WHERE b.acquisition_id = a.id)), 0) AS regN,
                 COALESCE(SUM((SELECT COALESCE(SUM(b.price * ${REG_QTY}), 0) FROM books b WHERE b.acquisition_id = a.id)), 0) AS regV
          FROM acquisitions a WHERE a.year = ? GROUP BY k ORDER BY cnt DESC
        `).all(y);
        // Бройки, за да се събира до deaccessionedCount в stats:report — двете
        // числа влизат в един и същи годишен отчет.
        const deaccessioned = db.prepare(`
          SELECT COALESCE(d.reason_text,'—') AS k,
                 COALESCE(SUM(COALESCE(i.quantity,1)),0) AS cnt,
                 COALESCE(SUM(i.price * COALESCE(i.quantity,1)),0) AS val
          FROM deaccession_items i JOIN deaccession_acts d ON d.id = i.act_id
          WHERE d.year = ? AND d.revoked_at IS NULL GROUP BY k ORDER BY cnt DESC
        `).all(y);
        return {
          id, year: y,
          acquired: acquired.map(r => [r.k, r.cnt, r.val]),
          acquiredTotal: acquired.reduce((s, r) => s + r.cnt, 0),
          acquiredValue: acquired.reduce((s, r) => s + r.val, 0),
          // = „ОБЩО“ на КДБФ Част № 1 (бройки „Инвентирани“ и „Стойност“) — Л4, v2.4.69.
          acquiredRegistered: acquired.map(r => [r.k, r.regN, r.regV]),
          acquiredRegisteredCount: acquired.reduce((s, r) => s + r.regN, 0),
          acquiredRegisteredValue: FUND.toCents(acquired.reduce((s, r) => s + r.regV, 0)),
          deaccessioned: deaccessioned.map(r => [r.k, r.cnt, r.val]),
          deaccessionedTotal: deaccessioned.reduce((s, r) => s + r.cnt, 0),
          deaccessionedValue: deaccessioned.reduce((s, r) => s + r.val, 0)
        };
      }
      if (id === 'mzs_annual') {
        const byDirection = db.prepare(`
          SELECT direction AS k, COUNT(*) AS n FROM mzs_requests WHERE year = ? GROUP BY direction ORDER BY k
        `).all(y).map(r => [r.k, r.n]);
        const byStatus = db.prepare(`
          SELECT COALESCE(status,'—') AS k, COUNT(*) AS n FROM mzs_requests WHERE year = ? GROUP BY k ORDER BY n DESC
        `).all(y).map(r => [r.k, r.n]);
        const total = byDirection.reduce((s, [, n]) => s + n, 0);
        return { id, year: y, total, byDirection, byStatus };
      }
      if (id === 'fees_income') {
        const charged = db.prepare(`
          SELECT COALESCE(type,'друго') AS k, COUNT(*) AS n, COALESCE(SUM(amount),0) AS val
          FROM account_lines WHERE kind = 'начисление' AND substr(date,1,4) = ? GROUP BY k ORDER BY val DESC
        `).all(y);
        const paid = db.prepare(`
          SELECT COALESCE(SUM(-amount),0) AS val, COUNT(*) AS n FROM account_lines
          WHERE kind = 'плащане' AND substr(date,1,4) = ?
        `).get(y);
        return {
          id, year: y,
          charged: charged.map(r => [r.k, r.n, r.val]),
          chargedTotal: charged.reduce((s, r) => s + r.n, 0),
          chargedValue: charged.reduce((s, r) => s + r.val, 0),
          paidCount: paid.n, paidValue: paid.val
        };
      }
      throw new Error('Непозната справка.');
    })
  );

  /* КАСОВИЯТ ОТЧЕТ ЗА ПЕРИОД (v2.4.96, Н5) — виж бележката в REPORTS_CATALOG.
     ПЕРИОДЪТ е по ДАТАТА НА ПЛАЩАНЕТО (account_lines.date) — същата дата, по
     която „Приходи от такси“ брои годината и квитанцията носи; сборът на отчета
     е точно сборът на плащанията в account_lines с дата в периода. Часът „на
     записа“ е местното време на created_at (базата го пази в UTC).
     ПО ВИД — по ЕДНОТО правило на сметката (allocateAccountLines в
     handlers/account.js; chargeCoverage и актът по чл. 30, т. 5 ползват
     същото): плащането покрива най-старото задължение на читателя първо,
     надплатеното е аванс, докато ново начисление не го „изяде“. Затова се
     четат ВСИЧКИ редове на читателите с плащане в периода — и по-ранните
     (задължението може да е отпреди), и по-късните (авансът може да е покрил
     начисление след периода).
     ВСИЧКО В ЦЕЛИ СТОТИНКИ: сборът по видове = сборът по служители = общото,
     до стотинка, по построение — всяко плащане е разнесено докрай (видове +
     аванс). Ако някога не е така, отчетът НЕ се връща: подписан касов лист със
     сборове, които не се събират, е по-лош от липсващ.
     АНУЛИРАНИТЕ — от одитната следа (виж parseAnnulledPayment) по местната
     дата на анулирането: това е денят, в който парите са излезли от касата. */
  /** @param {any} db @param {unknown} fromArg @param {unknown} toArg
      @returns {Extract<ReportResult, { id: 'cash_report' }>} */
  function cashReport(db, fromArg, toArg) {
    const today = typeof deps.today === 'function' ? String(deps.today()) : localDate();
    const from = fromArg == null || fromArg === '' ? today : String(fromArg);
    const to = toArg == null || toArg === '' ? from : String(toArg);
    for (const [d, what] of [[from, 'Началната'], [to, 'Крайната']]) {
      if (!isValidIsoDate(d)) throw new Error(what + ' дата (' + d + ') е невалидна — очаква се ГГГГ-ММ-ДД. Отчетът не е изготвен.');
    }
    if (from > to) throw new Error('Началната дата (' + from + ') е след крайната (' + to + ') — разменете ги. Отчетът не е изготвен.');
    const payments = db.prepare(`
      SELECT a.id, a.reader_id, a.date, a.amount, a.note, a.employee,
             strftime('%Y-%m-%d', a.created_at, 'localtime') AS cdate,
             strftime('%H:%M', a.created_at, 'localtime') AS ctime,
             r.name AS reader, r.card_no
      FROM account_lines a LEFT JOIN readers r ON r.id = a.reader_id
      WHERE a.kind = 'плащане' AND a.date BETWEEN ? AND ?
      ORDER BY a.date, a.created_at, a.id
    `).all(from, to);
    const alloc = allocateAccountLines(db.prepare(`
      SELECT id, reader_id, date, kind, type, amount FROM account_lines
      WHERE reader_id IN (SELECT DISTINCT reader_id FROM account_lines WHERE kind = 'плащане' AND date BETWEEN ? AND ?)
    `).all(from, to));
    const known = new Set(CASH_TYPES.map(([k]) => k));
    const typeCents = new Map(CASH_TYPES.map(([k]) => [k, 0]));
    const empCents = new Map(); // служител (или '' за неизвестен) → { count, cents }
    let totalCents = 0, unknownCount = 0;
    const rows = payments.map(p => {
      const a = alloc.payments.get(p.id) || { cents: Math.round(Math.abs(Number(p.amount) || 0) * 100), byType: new Map(), advance: 0 };
      totalCents += a.cents;
      const paid = new Map(); // вид → стотинки от ТОВА плащане
      for (const [t, c] of a.byType) {
        const k = known.has(t) ? t : 'друго'; // вид извън набора (стара база) — „друго“, не изчезва
        paid.set(k, (paid.get(k) || 0) + c);
      }
      if (a.advance > 0) paid.set('аванс', a.advance);
      for (const [k, c] of paid) typeCents.set(k, (typeCents.get(k) || 0) + c);
      const emp = p.employee ? String(p.employee) : '';
      if (!emp) unknownCount++;
      const e = empCents.get(emp) || { count: 0, cents: 0 };
      e.count++; e.cents += a.cents;
      empCents.set(emp, e);
      return {
        id: p.id, date: p.date, time: p.ctime || null,
        // Записано в друг ден (с минала дата) — часът е от онзи ден; екранът го казва.
        enteredOn: p.cdate && p.cdate !== p.date ? p.cdate : null,
        reader: p.reader || ('читател № ' + p.reader_id), card_no: p.card_no || null,
        amount: a.cents / 100, employee: emp || null, note: p.note || null,
        // за какво са платени ТЕЗИ пари — за реда в списъка
        types: CASH_TYPES.filter(([k]) => (paid.get(k) || 0) > 0).map(([k]) => k)
      };
    });
    const byType = CASH_TYPES.map(([type, label]) => ({ type, label, sum: (typeCents.get(type) || 0) / 100 }));
    const byEmployee = [...empCents.entries()]
      .sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'bg')))
      .map(([emp, v]) => ({ employee: emp || null, label: emp || CASH_UNKNOWN_EMPLOYEE, count: v.count, sum: v.cents / 100 }));
    const typeTotal = [...typeCents.values()].reduce((s, c) => s + c, 0);
    const empTotal = [...empCents.values()].reduce((s, v) => s + v.cents, 0);
    if (typeTotal !== totalCents || empTotal !== totalCents) {
      throw new Error('Касовият отчет не се събира (общо ' + (totalCents / 100).toFixed(2) + ' €, по видове '
        + (typeTotal / 100).toFixed(2) + ' €, по служители ' + (empTotal / 100).toFixed(2) + ' €) — съобщете на поддръжката. '
        + 'Отчетът не е изготвен, за да не се подпише лист с грешни сборове.');
    }
    /* Предварителният филтър по ts (UTC) с ден резерв от двете страни ползва
       индекса; точната граница е местната дата на анулирането. */
    const annulled = [];
    for (const a of db.prepare(`
      SELECT id, user, detail,
             strftime('%Y-%m-%d', ts, 'localtime') AS d, strftime('%H:%M', ts, 'localtime') AS t
      FROM audit_log
      WHERE action = 'Изтрит ред от сметката' AND ts >= date(?, '-1 day') AND ts < date(?, '+2 day')
      ORDER BY ts, id
    `).all(from, to)) {
      if (a.d < from || a.d > to) continue;
      const p = parseAnnulledPayment(a.detail);
      if (!p) continue;
      annulled.push(Object.assign(p, { annulledOn: a.d, time: a.t, annulledBy: a.user || null }));
    }
    const annulledCents = annulled.reduce((s, a) => s + Math.round(a.amount * 100), 0);
    return {
      id: 'cash_report', year: from.slice(0, 4), from, to,
      payments: rows, count: rows.length, total: totalCents / 100,
      byEmployee, byType, unknownCount, unknownLabel: CASH_UNKNOWN_EMPLOYEE,
      annulled, annulledCount: annulled.length, annulledTotal: annulledCents / 100
    };
  }
};
module.exports.readersRegisteredIn = readersRegisteredIn;
module.exports.parseAnnulledPayment = parseAnnulledPayment;
