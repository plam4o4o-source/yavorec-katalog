// Табло — извадени от main.js в отделен модул (Фаза 4, стъпка 23). Чисто
/* Условията за броене на фонда идват от db/fund-sql.js (v2.4.57) — едно място
   за всички. Дотук всяко от дванайсетте места, които показват фондово число, ги
   пишеше наново; две от тях бяха забравили NULL-безопасността на статуса, а
   „Библиотечен фонд“ на таблото и „Библиотечен фонд“ в отчета се оказаха два
   различни ключа под едно име. Виж дългата бележка там кой ключ на какъв въпрос
   отговаря и защо са два. */
const FUND = require('../db/fund-sql');
// справочен домейн (2 read-only IPC канала), но чете от почти всяка
// таблица във фонда — затова зависи от LOAN_SELECT (връщано от
// handlers/loans.js), isWorkDay (връщано от handlers/calendar.js),
// pctRequired/yearOf (стабилни функции/консти в main.js), today и
// countOverduePeriodicals (връщано от handlers/periodicals.js, регистриран
// преди Табло именно заради тази зависимост — виж main.js).
// countOverduePeriodicals е undefined-safe (== null проверка по-долу), за да
// не се чупят по-стари/директни извиквания на регистратора без тази зависимост
// (напр. по-стари тестове, извикващи регистратора без нея).
const { ANON_READER_NAME } = require('../security-utils');
const { readersRegisteredIn } = require('./stats'); // Д3 (v2.4.71) — едно броене за таблото и „Статистика“
const { countAge14 } = require('./readers');          // Н2 (v2.4.96) — същото броене като филтъра в „Читатели“

/** @param {any} ipcMain @param {HandlerDeps} deps */
module.exports = function registerDashboardHandlers(ipcMain, deps) {
  const { getDb, run, today, yearOf, pctRequired, isWorkDay, LOAN_SELECT, countOverduePeriodicals,
    effectiveDaysLate } = deps;

  // Бройки екземпляри, не заглавия — виж дългата бележка при QTY в handlers/kdbf.js.
  const QTY = "COALESCE((SELECT i.quantity FROM inventory i WHERE i.book_id = b.id), 1)";
  /* v2.4.31 (производителност): същата бройка през LEFT JOIN — корелираната
     подзаявка се изпълняваше ДВА пъти на ред (в SUM(QTY) и в SUM(price*QTY)),
     30 000 търсения в inventory при 15 000 книги; съединението минава веднъж.
     Измерено: 16,6 ms → ~7 ms за фонда на таблото. */
  const QTYJ = "COALESCE(inv.quantity, 1)";
  const BOOKS_INV = "FROM books b LEFT JOIN inventory inv ON inv.book_id = b.id";

  ipcMain.handle('dashboard:stats', /** @returns {IpcReply<'dashboard:stats'>} */ () =>
    run(() => {
      const db = getDb();
      return {
        // Бройки, не заглавия — виж бележката при QTY в handlers/kdbf.js.
        books: db.prepare(`SELECT COALESCE(SUM(${QTY}),0) AS n FROM books b WHERE ${FUND.fundByStatus}`).get().n,
        readers: db.prepare("SELECT COUNT(*) AS n FROM readers WHERE status != 'прекратен'").get().n,
        loansOpen: db.prepare('SELECT COUNT(*) AS n FROM loans WHERE date_in IS NULL').get().n,
        overdue: db.prepare(`
          SELECT COUNT(*) AS n FROM loans
          WHERE date_in IS NULL AND date_due IS NOT NULL AND date_due < date('now', 'localtime')
        `).get().n
      };
    })
  );
  ipcMain.handle('dashboard:full', /** @returns {IpcReply<'dashboard:full'>} */ () =>
    run(() => {
      const db = getDb();
      const y = yearOf();
      const fund = db.prepare(
        `SELECT COALESCE(SUM(${QTYJ}),0) AS n, COALESCE(SUM(b.price * ${QTYJ}),0) AS v
         ${BOOKS_INV} WHERE ${FUND.fundByStatus}`
      ).get();
      const activeReaders = db.prepare("SELECT COUNT(*) AS n FROM readers WHERE status != 'прекратен'").get().n;
      const loansOpen = db.prepare('SELECT COUNT(*) AS n FROM loans WHERE date_in IS NULL').get().n;
      const overdueRows = db.prepare(`${LOAN_SELECT} WHERE l.date_in IS NULL AND l.date_due IS NOT NULL AND l.date_due < date('now', 'localtime') ORDER BY l.date_due LIMIT 7`).all();
      /* Дните забава се смятат тук, със същата функция както в „Просрочени" и на
         гишето (v2.3.0). Дотогава таблото ги смяташе в изгледа по сурови календарни
         дни — и след като „Просрочени" мина на ефективните дни, едно и също заемане
         показваше различен брой дни на двата екрана (проверено: 30 срещу 22). */
      overdueRows.forEach(r => {
        r.daysLate = effectiveDaysLate ? effectiveDaysLate(r.date_due, today()) : null;
      });
      const overdueCount = db.prepare(`SELECT COUNT(*) AS n FROM loans WHERE date_in IS NULL AND date_due IS NOT NULL AND date_due < date('now', 'localtime')`).get().n;
      // Бройки, не заглавия — на едно и също табло „Библиотечен фонд" по-горе вече
      // брои документи; ако тези два реда останеха на заглавия, Таблото щеше да си
      // противоречи само със себе си.
      const acquiredYear = db.prepare(
        `SELECT COALESCE(SUM(${QTYJ}),0) AS n ${BOOKS_INV} WHERE b.register_date BETWEEN ? AND ?`
      ).get(y + '-01-01', y + '-12-31').n;
      /* Анулираните актове НЕ се броят никъде (v2.4.56). Редът им остава в
         базата завинаги — актът е документ по чл. 39 и вече не се трие — но
         документите по него са върнати във фонда, тоест отчисляване не е имало.
         Без този филтър анулирането щеше да краде от фонда на хартия. */
      const deaccessionedYear = db.prepare(`
        SELECT COALESCE(SUM(COALESCE(i.quantity,1)),0) AS n
        FROM deaccession_items i JOIN deaccession_acts d ON d.id = i.act_id
        WHERE d.year = ? AND d.revoked_at IS NULL
      `).get(y).n;
      // BETWEEN по idx_loans_date_out вместо substr() — пълно сканиране на 100 000 реда при всяко отваряне на таблото (v2.4.31).
      const loansYear = db.prepare('SELECT COUNT(*) AS n FROM loans WHERE date_out BETWEEN ? AND ?').get(y + '-01-01', y + '-12-31').n;
      /* v2.4.71 (Д3): от историята на записванията — същото число като
         „Статистика“, и то не се мени със задна дата при следваща пререгистрация.
         Дълга бележка — при readersRegisteredIn в handlers/stats.js. */
      const readersYear = readersRegisteredIn(db, y);
      /* Целта по чл. 40 се смята от ЗАГЛАВИЯТА (редовете), не от бройките — умишлено
         различно от `fund.n` точно над него. Инвентаризацията се проверява чрез
         сканиране, а инвентарният номер в тази схема е един на ред в books; затова
         пулът, който handlers/inventory-sessions.js съставя, също са редове. Ако тук
         се ползваше `fund.n` (вече бройки), Таблото щеше да показва една цел, а
         екранът „Инвентаризация“ — друга. Условието е дословно същото като там,
         включително NULL-безопасната проверка на статуса. */
      const active = db.prepare(`SELECT COUNT(*) AS n FROM books WHERE ${FUND.fundByStatusPlain}`).get().n;
      const pct = pctRequired(active);
      const target = Math.ceil(active * pct / 100);
      /* COUNT(DISTINCT sc.book_id), не COUNT(*). Одит v2.4.14: нормата по
         чл. 40, т. 2 е дял от ФОНДА, тоест брои различни документи. Един и същ
         документ, сканиран в пролетна и в есенна проверка през една календарна
         година, се броеше два пъти — таблото рапортуваше 200% изпълнение при
         100% неизпълнение. `target` по-горе се смята от броя активни книги,
         тоест другата страна на дробта винаги е броила различни документи. */
      const scannedYear = db.prepare(`
        SELECT COUNT(DISTINCT sc.book_id) AS n FROM inventory_session_scans sc
        JOIN inventory_sessions s ON s.id = sc.session_id
        WHERE substr(s.date,1,4) = ?
      `).get(y).n;
      /* ПРОЗОРЕЦ, а не целият списък (v2.4.52). Дотук тук нямаше лимит — за разлика
         от `overdueRows` точно отгоре, което си има LIMIT 7 — и таблото рисуваше по
         един ред на всяко предстоящо връщане. Измерено при истински фонд със 160
         предстоящи: таблото ставаше 9 830 px високо при екран от 768, тоест над
         девет екрана превъртане, а картата с връщанията сама разтягаше съседките си
         в същия ред. Изгледът показва първите няколко, групирани по ден; общият брой
         идва отделно, за да не лъже нито показателят горе, нито бутонът „Всички“. */
      const UPCOMING_WINDOW = 40;
      const upcomingWhere = `l.date_in IS NULL AND l.date_due IS NOT NULL
        AND l.date_due >= date('now', 'localtime') AND julianday(l.date_due) - julianday('now', 'localtime') <= 3`;
      const upcoming = db.prepare(`
        ${LOAN_SELECT} WHERE ${upcomingWhere} ORDER BY l.date_due LIMIT ${UPCOMING_WINDOW}
      `).all();
      const upcomingCount = db.prepare(`SELECT COUNT(*) AS n FROM loans l WHERE ${upcomingWhere}`).get().n;
      /* Броят ПО ДНИ идва от базата, а не от преброяване на показаните редове:
         прозорецът отрязва списъка, тоест броенето в изгледа би дало „Днес · 40“
         при 154 действителни. Дните са най-много четири (днес + три напред), затова
         това е едно евтино групиране, а не още един списък. */
      const upcomingByDay = db.prepare(`
        SELECT l.date_due AS date, COUNT(*) AS n FROM loans l WHERE ${upcomingWhere}
        GROUP BY l.date_due ORDER BY l.date_due
      `).all();
      /* Просрочията ПО ТЕЖЕСТ. „240 просрочени“ не казва какво да се направи, а
         разликата между три дни и три месеца е разликата между напомняне и акт по
         чл. 30. Броенето е в SQL по същото условие като `overdueCount` — по
         КАЛЕНДАРНИ дни, защото е групиране на едро; точните дни забава (с
         приспаднати затворени дни) стоят на реда във всеки от седемте показани.

         ДЕНЯТ СЕ БРОИ ОТ ПОЛУНОЩ ДО ПОЛУНОЩ: `julianday('now', 'localtime')` носи и ЧАСА, а
         `julianday(date_due)` е полунощ, тоест разликата за срок отпреди точно
         седем дни е 7,6 в шест вечерта и никога не е равна на 7. Така граничният
         случай всеки ден попадаше в ПО-ТЕЖКАТА група: книга с точно седем дни
         забава се броеше в „8–30“, а с точно трийсет — в червеното „над 30“,
         откъдето се тръгва към акт по чл. 30. Затова се вади цялата дата
         (`julianday(date('now'))`), а не моментът. Същият клас грешка беше
         поправен в заеманията по седмици при прегледа на v2.4.52. */
      const overdueBuckets = db.prepare(`
        SELECT
          SUM(CASE WHEN julianday(date('now', 'localtime')) - julianday(date_due) <= 7 THEN 1 ELSE 0 END) AS d7,
          SUM(CASE WHEN julianday(date('now', 'localtime')) - julianday(date_due) > 7
                    AND julianday(date('now', 'localtime')) - julianday(date_due) <= 30 THEN 1 ELSE 0 END) AS d30,
          SUM(CASE WHEN julianday(date('now', 'localtime')) - julianday(date_due) > 30 THEN 1 ELSE 0 END) AS more
        FROM loans WHERE date_in IS NULL AND date_due IS NOT NULL AND date_due < date('now', 'localtime')
      `).get();
      for (const k of ['d7', 'd30', 'more']) overdueBuckets[k] = overdueBuckets[k] || 0;
      /* Заеманията по седмици за последните 12 седмици — посоката, която едно число
         („400 заети“) не носи. Едно групиране по индекса idx_loans_date_out, а не 12
         отделни заявки; седмица 0 е текущата. Масивът е винаги с дължина 12, с нули
         за седмиците без заемания, за да не се налага изгледът да ги допълва.

         ГРАНИЦАТА Е `>`, НЕ `>=` (преглед на v2.4.52 → v2.4.53). 12 седмици = точно
         84 дни: днес (седмица 0) до преди 83 дни включително (седмица 11). Долната
         граница беше `>= date('now','-84 days')` — заемане от ТОЧНО преди 84 дни
         влизаше и то: julianday('now', 'localtime') носи часа на деня, тоест разликата е винаги
         над 84.0, CAST(…/7 AS INTEGER) дава w=12, а `loansWeeks[11-12]` е
         `loansWeeks[-1]`. Масив от 12 елемента няма такъв индекс — JS тихо слага
         странично свойство „-1“ вместо да презапише елемент, и `for…in`/`.reduce()`
         никога не го виждат: заемането изчезва от графиката, от „N заемания тази
         седмица“ и от сбора, с който тестът сверява независимо преброените 84 дни.
         Не е рядък ръб: случва се на ВСЕКИ ден, в който има заемане от точно преди
         84 дни. Възпроизведено директно с better-sqlite3, не по четене на кода. */
      const weekRows = db.prepare(`
        SELECT CAST((julianday('now', 'localtime') - julianday(date_out)) / 7 AS INTEGER) AS w, COUNT(*) AS n
        FROM loans WHERE date_out > date('now', 'localtime', '-84 days') AND date_out <= date('now', 'localtime')
        GROUP BY w
      `).all();
      /* Прозорецът е определен на ЕДНО място — в границите на заявката по-горе,
         вече верни за самите 84 дни. Пазачът `w>=0 && w<12`, премахнат в прегледа на
         v2.4.52 с извод „SQL вече отрязва“: вярно е, СЕГА — но границата тогава
         имаше грешка от един ден (виж по-горе), а пазачът само би СКРИЛ загубата
         (седмицата пропада тихо), не би я поправил. Коренът е границата на
         заявката, не липсваща втора проверка. */
      const loansWeeks = new Array(12).fill(0);
      for (const row of weekRows) loansWeeks[11 - row.w] = row.n;
      const holdsReady = db.prepare("SELECT COUNT(*) AS n FROM holds WHERE status = 'заделена'").get().n;
      const holdsWaiting = db.prepare("SELECT COUNT(*) AS n FROM holds WHERE status = 'чака'").get().n;
      /* „За днес" — работният списък на библиотекаря (десктоп-аналог на cron задачите
         на Koha): наближаващи падежи, дължими пререгистрации, много дълги просрочия
         (кандидати за „липсваща"), записи за анонимизиране. */
      const reregDue = db.prepare(`
        SELECT COUNT(*) AS n FROM readers
        WHERE status = 'активен' AND name != ?
          AND date(COALESCE(re_registered_at, registered_at), '+1 year') <= date('now', 'localtime', '+14 days')
      `).get(ANON_READER_NAME).n;
      /* Пак от полунощ до полунощ — виж бележката при overdueBuckets. Дотук
         „Просрочие над 60 дни — преценете «липсваща»“ броеше и заемането с точно
         60 дни забава, тоест подканваше да се отпише документ един ден по-рано,
         отколкото самият праг казва. */
      const longOverdue = db.prepare(`
        SELECT COUNT(*) AS n FROM loans
        WHERE date_in IS NULL AND date_due IS NOT NULL
          AND julianday(date('now', 'localtime')) - julianday(date_due) > 60
      `).get().n;
      const sAnon = db.prepare('SELECT anonymize_years FROM settings WHERE id = 1').get() || {};
      const anonYears = parseInt(sAnon.anonymize_years, 10) || 0;
      let anonCandidates = 0;
      if (anonYears) {
        anonCandidates = db.prepare(`SELECT COUNT(*) AS n FROM loans
          WHERE date_in < ? AND anon_category IS NULL`)
          .get(`${new Date().getFullYear() - anonYears}-01-01`).n;
      }
      const suspendedNow = db.prepare(`SELECT COUNT(*) AS n FROM readers WHERE suspended_until > date('now', 'localtime')`).get().n;
      /* ДЕЦА, НАВЪРШИЛИ 14 Г., И ДЕЦА БЕЗ ДАТА НА РАЖДАНЕ (v2.4.96, Н2; идеята —
         Koha 26.05, bug 41814). Категорията „дете до 14 г.“ дотук оставаше
         завинаги: петнайсетгодишният се водеше дете, съгласието му — на
         родителя, писмото по чл. 43 — до родителя. Числото стои в „За днес“
         (и в класическото, и в новото табло) и води в „Читатели“ с включен
         филтър. Броенето е ЕДНО — countAge14 в handlers/readers.js, — за да
         казват таблото и филтърът едно и също; дълга бележка там. */
      const { turned14, childNoBirth } = countAge14(db, today());
      /* Читатели, дължащи напомняне ДНЕС — не просто "има просрочие" (това е
         overdueCount по-горе, брой ЗАЕМАНИЯ), а различни ЧИТАТЕЛИ, за които
         няма логнато напомняне (notice_log) от началото на ТЕКУЩОТО им
         просрочие насам. Огледално на r.lastNotice в handlers/notices.js →
         loans:reminders — виж коментара там защо "> oldest_due", не "> today - N". */
      const dueReminders = db.prepare(`
        SELECT COUNT(*) AS n FROM (
          SELECT l.reader_id, MIN(l.date_due) AS oldest_due
          FROM loans l
          WHERE l.date_in IS NULL AND l.date_due IS NOT NULL AND l.date_due < date('now', 'localtime')
          GROUP BY l.reader_id
        ) t
        WHERE NOT EXISTS (
          SELECT 1 FROM notice_log nl WHERE nl.reader_id = t.reader_id AND nl.ts >= t.oldest_due
        )
      `).get().n;
      const overduePeriodicals = countOverduePeriodicals == null ? 0 : countOverduePeriodicals();
      const isTodayOpen = isWorkDay(today());
      /* Попълнен ли е дневникът за днес (v2.4.27, A9): формулярът, който
         регионалната библиотека проверява, беше на четири стъпки от таблото. */
      /* „ПОПЪЛНЕН“ ЗНАЧИ ДЕН С НЕЩО В НЕГО (одит v2.4.65, находка В1).
         =====================================================================
         ДОТУК проверката беше `SELECT 1 FROM dnevnik_days WHERE date = ?` — има
         ли ред. Ред обаче се създава и от едно натискане на „Запиши деня“ върху
         празния формуляр (виж handlers/dnevnik.js): всичките 66 колони нули, а
         таблото веднага обявяваше деня за попълнен и подсещането изчезваше.
         Библиотекарката губеше единствената си подсещалка точно за деня, който
         НЕ е вписан. Сега денят се брои за попълнен, когато има поне една
         ненулева колона или бележка — същото правило, с което годишният отчет
         брои „вписани работни дни“ (handlers/stats.js → annual_ab), за да не
         твърдят двата екрана различни неща за един и същи ден.
         Един ред, четен веднъж на отваряне на таблото — по-евтино е от SQL израз
         върху шейсет и шест колони и не се разминава с имената им. */
      const dnvRow = db.prepare('SELECT * FROM dnevnik_days WHERE date = ?').get(today());
      const dnevnikFilled = !!dnvRow && (String(dnvRow.note || '').trim() !== ''
        || Object.keys(dnvRow).some(k => k !== 'id' && k !== 'date' && k !== 'note' && (Number(dnvRow[k]) || 0) !== 0));
      return {
        fundCount: fund.n, fundValue: fund.v, activeReaders, loansOpen, overdueCount, overdueRows,
        overdueBuckets, loansWeeks,
        year: y, acquiredYear, deaccessionedYear, loansYear, readersYear,
        inventoryTarget: target, inventoryScannedYear: scannedYear, inventoryPct: pct,
        upcoming, upcomingCount, upcomingByDay, holdsReady, holdsWaiting,
        today: { reregDue, longOverdue, anonCandidates, suspendedNow, isTodayOpen, dueReminders, overduePeriodicals, dnevnikFilled,
          turned14, childNoBirth }
      };
    })
  );
};
