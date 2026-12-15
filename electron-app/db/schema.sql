PRAGMA foreign_keys = ON;

/* Таблица за авторски знак — буквосъчетание и числото срещу него („ВАЗ“ → „14“).
   ИДВА С ПРОГРАМАТА от v2.4.63: db/author-table.js се зарежда тук при стартиране,
   но САМО ако таблицата е празна (виж initDb() в main.js). Библиотека със свое
   издание внася своя файл и той застава върху вграденото — внесеното никога не
   се презаписва само (handlers/author-mark.js). Празна таблица означава, че
   вграденият файл липсва или е бил изтрит нарочно: тогава копчето „Предложи“ до
   полето „Авторски знак“ просто няма откъде да предлага. */
CREATE TABLE IF NOT EXISTS author_table (
  prefix TEXT PRIMARY KEY,   -- с ГЛАВНИ букви, за да не зависи от изписването
  mark   TEXT NOT NULL       -- числото като ТЕКСТ: „05“ не е 5
);

/* `code` (v2.4.61) — НЕПРОМЕНЛИВ ключ на началните видове документи.
   ===========================================================================
   ДОТУК видът документ се разпознаваше от програмата по БУКВАЛНОТО си име:
   handlers/dnevnik.js преобразуваше „продължаващо издание“ в реда „Периодични
   издания“ на Раздел Б, а handlers/periodicals.js търсеше същия низ, за да
   впише годишния комплект във фонда. Името обаче е на библиотекаря — екранът
   „Категории“ позволява преименуване, а Наредба № 3 не предписва етикетите.
   Едно преименуване чупеше и двете: Дневникът започваше да брои заетия годишен
   комплект на вестник в „Книги“ (резервната стойност), а инвентирането не
   намираше вида и СЪЗДАВАШЕ ВТОРИ със старото име — фондът излизаше с два вида
   за една и съща периодика в КДБФ Приложение № 2 и в годишния отчет, а
   събирането им оставаше ръчна работа на човека, който чете справката.
   Затова: името остава за хората, кодът — за програмата. Код имат само
   началните видове (виж INSERT-а най-долу и миграция 16 в main.js за вече
   работещите бази); вид, създаден от библиотекаря, няма код и нищо в програмата
   не зависи от него. UNIQUE допуска много NULL-а в SQLite — точно каквото
   трябва тук. */
CREATE TABLE IF NOT EXISTS categories (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  name  TEXT NOT NULL UNIQUE,
  code  TEXT UNIQUE
);

-- Партиди на постъпване (КДБФ, част № 1 — чл. 14)
CREATE TABLE IF NOT EXISTS acquisitions (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  no            INTEGER NOT NULL,
  year          TEXT NOT NULL,
  date          TEXT NOT NULL,
  how           TEXT,
  from_source   TEXT,
  doc_type      TEXT,
  doc_no        TEXT,
  doc_date      TEXT,
  total_count   INTEGER DEFAULT 0,
  -- NULL = стойност НЕ е обявена в първичния документ; 0 = обявена нула.
  -- Дотук колоната беше `REAL DEFAULT 0` и празното поле влизаше като 0, тоест
  -- двете състояния бяха неразличими и актът за дарение печаташе изчисления сбор
  -- на мястото на обявената стойност, без да го казва.
  sum           REAL,
  donor_address TEXT,
  note          TEXT,
  -- Снимка на комисията към момента на завеждане — както при актовете за
  -- отчисляване. Дотук актът се печаташе с ЖИВИТЕ имена от Настройки, а
  -- handlers/deaccession-acts.js ги презаписва при всеки акт за отчисляване:
  -- препечатан акт за дарение от януари назоваваше комисията от март.
  committee1    TEXT,
  committee2    TEXT,
  committee3    TEXT,
  -- ИМЕТО НА РЪКОВОДИТЕЛЯ, УТВЪРДИЛ ДОКУМЕНТА (v2.4.71, находка И6) — снимка от
  -- „Настройки“ при съставянето, по същата причина като комисията: препечатан
  -- стар документ не бива да носи името на днешния председател.
  director        TEXT
);
CREATE INDEX IF NOT EXISTS idx_acq_year ON acquisitions(year);

-- Актове за отчисляване (КДБФ, част № 3 — чл. 30 – 39)
CREATE TABLE IF NOT EXISTS deaccession_acts (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  no           INTEGER NOT NULL,
  year         TEXT NOT NULL,
  date         TEXT NOT NULL,
  order_no     TEXT,
  reason_code  INTEGER,
  reason_text  TEXT,
  disposal     TEXT,
  attach       TEXT,
  committee1   TEXT,
  committee2   TEXT,
  committee3   TEXT,
  -- Анулиране (v2.4.56). Актът е документ по чл. 39 и НЕ се трие: анулирането
  -- само го отбелязва. Редът остава, номерът остава зает завинаги и не се дава
  -- на друг акт, а КДБФ Приложение № 3 го показва зачертан, с основанието и с
  -- нула в сборовете. Всяко броене на отчислени минава през revoked_at IS NULL.
  revoked_at    TEXT,
  revoke_reason TEXT,
  revoked_by    TEXT,
  -- Препратка към документа, от който е роден актът (v2.4.61). Най-често това е
  -- протоколът от инвентаризация по чл. 40: „Съставен от протокол за
  -- инвентаризация № 3 от 12.05.2026 г.“. Пренася се от проекта
  -- (deaccession_drafts.note) при утвърждаването и се ПЕЧАТА в самия акт — иначе
  -- актът по чл. 30, т. 6 и протоколът по чл. 40 стоят като два несвързани
  -- документа и проверяващият няма как да мине от единия към другия.
  note          TEXT,
  -- Кой и кога е СЪСТАВИЛ акта (v2.4.61). Анулирането отдавна се подписва
  -- (revoked_at/revoked_by), а съставянето — не: за отпадналия акт се знаеше
  -- повече, отколкото за действащия. „Съставил“ е името на библиотекаря от
  -- настройките — програмата няма вход с парола и не се преструва, че има.
  created_at    TEXT,
  created_by    TEXT,
  -- ИМЕТО НА РЪКОВОДИТЕЛЯ, УТВЪРДИЛ ДОКУМЕНТА (v2.4.71, находка И6) — снимка от
  -- „Настройки“ при съставянето, по същата причина като комисията: препечатан
  -- стар документ не бива да носи името на днешния председател.
  director        TEXT
);
CREATE INDEX IF NOT EXISTS idx_acts_year ON deaccession_acts(year);

-- ПРОЕКТ за акт (v2.4.56). Не е документ: няма номер, нищо не е отчислено и
-- документите стоят във фонда. Съществува, защото утвърденият акт е вечен —
-- грешките трябва да имат къде да се случат преди него. Отделна таблица, за да
-- не се налага никое от шестте места, които четат „акт“, да знае за проектите.
CREATE TABLE IF NOT EXISTS deaccession_drafts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  date        TEXT,
  order_no    TEXT,
  reason_code INTEGER,
  reason_text TEXT,
  disposal    TEXT,
  attach      TEXT,
  committee1  TEXT,
  committee2  TEXT,
  committee3  TEXT,
  note        TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS deaccession_draft_items (
  draft_id INTEGER NOT NULL REFERENCES deaccession_drafts(id) ON DELETE CASCADE,
  book_id  INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  PRIMARY KEY (draft_id, book_id)
);

-- Книги, по образец на индивидуалната регистрация в инвентарната книга (чл. 16, ал. 1)
CREATE TABLE IF NOT EXISTS books (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  inv_number        INTEGER UNIQUE,
  barcode           TEXT,
  register_date     TEXT,
  title             TEXT NOT NULL,
  subtitle          TEXT,
  author            TEXT,
  category_id       INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  year              TEXT,
  volume            TEXT,
  isbn              TEXT,
  pages             TEXT,
  language          TEXT,
  udk               TEXT,
  call_number       TEXT,
  author_mark       TEXT,
  city              TEXT,
  publisher         TEXT,
  series            TEXT,               -- поредица (v1.70.0) — за многотомни/номерирани издания
  series_no         TEXT,               -- номер/книга в поредицата, напр. "кн. 3"
  keywords          TEXT,
  annotation        TEXT,
  cover_url         TEXT,
  department        TEXT,
  status            TEXT DEFAULT 'наличен',
  status_date       TEXT,               -- кога статусът е получил тази стойност (Koha: датирани статуси)
  datelastseen      TEXT,               -- последно физически видян (сканиране при инвентаризация)
  permanent_location TEXT,              -- постоянно място; department може временно да е "витрина/изложба"
  cn_sort           TEXT,               -- сигнатура, нормализирана за правилно сортиране („Ч-9" преди „Ч-84")
  price             REAL DEFAULT 0,
  description       TEXT,
  acquisition_id    INTEGER REFERENCES acquisitions(id) ON DELETE SET NULL,
  deaccession_act_id INTEGER REFERENCES deaccession_acts(id) ON DELETE SET NULL,
  deaccession_date  TEXT,
  created_at        TEXT DEFAULT (datetime('now'))
);

-- Отчислени екземпляри — снимка на данните към момента на акта (чл. 35, ал. 2)
CREATE TABLE IF NOT EXISTS deaccession_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  act_id      INTEGER NOT NULL REFERENCES deaccession_acts(id) ON DELETE CASCADE,
  book_id     INTEGER REFERENCES books(id) ON DELETE SET NULL,
  inv_number  INTEGER,
  author      TEXT,
  title       TEXT,
  volume      TEXT,
  year        TEXT,
  price       REAL DEFAULT 0,
  udk         TEXT,
  category    TEXT,
  language    TEXT,
  -- Брой екземпляри КЪМ МОМЕНТА НА АКТА. Редът е снимка (чл. 35, ал. 2) и точно
  -- затова носи и собствена цена — бройките трябва да са снимани по същата
  -- причина. Ако се четяха живо от inventory, редакция на „Налични бройки" през
  -- 2026 г. би променила отпечатания КДБФ за 2024 г. със задна дата, а изтриване
  -- на документа (ON DELETE CASCADE върху inventory) би свило стар акт.
  quantity    INTEGER
);

-- Проверки, отбелязани в колона 3 на инвентарната книга
CREATE TABLE IF NOT EXISTS inventory_checks (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id   INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  date      TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS inventory (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id     INTEGER NOT NULL UNIQUE REFERENCES books(id) ON DELETE CASCADE,
  quantity    INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS readers (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  name              TEXT NOT NULL,
  phone             TEXT,
  address           TEXT,
  address2          TEXT,
  email             TEXT,
  card_no           TEXT UNIQUE,
  egn               TEXT,
  id_card_no        TEXT,
  id_card_date      TEXT,
  id_card_issuer    TEXT,
  birth_date        TEXT,
  category          TEXT DEFAULT 'възрастен',
  registered_at     TEXT,
  re_registered_at  TEXT,
  status            TEXT DEFAULT 'активен',
  gdpr_consent      INTEGER DEFAULT 0,
  gdpr_consent_date TEXT,               -- датирано съгласие — голият флаг е слаба защита при проверка
  parent_consent    INTEGER DEFAULT 0,
  parent_consent_date TEXT,
  suspended_until   TEXT,               -- преустановено заемане до дата (наказание в дни вместо глоба)
  guarantor_name     TEXT,   -- родител/настойник за читатели под 14 г. (Koha: "guarantor")
  guarantor_relation TEXT,   -- родител | настойник | друго
  guarantor_phone    TEXT,   -- контакт и отговорност носи гарантът, не детето
  note              TEXT,
  alert_note        TEXT,    -- изскача открояващо се при избор в „Заемане и връщане" (Koha: patron messages)
  -- Онлайн достъп за читатели (мобилно приложение), v2.4.76. Отделно, датирано
  -- съгласие към общото по чл. 47, ал. 2 и само ХЕШЪТ на ПИН-а (scrypt) — самият
  -- ПИН се показва веднъж при издаване. Колоните стоят и в бази без активиран
  -- онлайн достъп: без код за активация нищо не ги чете и не ги показва.
  online_consent      INTEGER DEFAULT 0,
  online_consent_date TEXT,
  online_pin_hash     TEXT,
  online_pin_set_at   TEXT,
  created_at        TEXT DEFAULT (datetime('now'))
);

/* ИСТОРИЯ НА ЗАПИСВАНИЯТА И ПРЕРЕГИСТРАЦИИТЕ (v2.4.71, находка Д3 от кръг 45).
   ===========================================================================
   Дотук „Регистрирани читатели през годината“ се броеше от двете колони на
   картона — registered_at и re_registered_at. Втората обаче пази САМО
   ПОСЛЕДНАТА пререгистрация: читател, пререгистриран на 10.02.2025, даваше 1 за
   2025 г.; щом се пререгистрира на 12.02.2026, колоната се презаписваше и
   числото за 2025 г. ставаше 0 — тоест отчетът за минала, вече предадена година
   се променяше със задна дата. Годишният отчет за читалището трябва да излиза
   еднакъв и след година.
   Тази таблица е историята: по един ред за всяко записване и всяка
   пререгистрация, с датата. Нищо не се презаписва.
   ИЗТРИТ ИЛИ ЗАЛИЧЕН ЧИТАТЕЛ. И изтриването на картона, и „Забрави (ОРЗД)“
   махат реда от `readers`. Ако историята отиваше с него (ON DELETE CASCADE),
   броят за вече отчетена година пак падаше — същата грешка по друг път (така
   го хвана и агентът на системата в кръг 45). Затова връзката се къса
   (ON DELETE SET NULL), а броенето върви по `reader_key` — „r“ + номера на
   картона в базата. Номерата на `readers` са AUTOINCREMENT и никога не се
   преизползват, тоест ключът остава различен за всеки човек, а след
   изтриването на картона не сочи към нищо: не е име, карта, телефон или ЕГН,
   и нищо в базата вече не го свързва с човек (одитната следа се обезличава
   отделно). Остават само дата и вид — числото в отчета, нищо повече. */
CREATE TABLE IF NOT EXISTS reader_registrations (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  reader_id  INTEGER REFERENCES readers(id) ON DELETE SET NULL,
  reader_key TEXT NOT NULL,                             -- 'r' || readers.id; остава и след изтриване
  date       TEXT NOT NULL,
  kind       TEXT NOT NULL DEFAULT 'пререгистрация',   -- 'записване' | 'пререгистрация'
  UNIQUE (reader_key, date)
);
CREATE INDEX IF NOT EXISTS idx_reader_reg_date ON reader_registrations(date);

CREATE TABLE IF NOT EXISTS loans (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  reader_id   INTEGER NOT NULL REFERENCES readers(id) ON DELETE CASCADE,
  book_id     INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  date_out    TEXT NOT NULL,
  date_due    TEXT,
  date_in     TEXT,
  fine        REAL DEFAULT 0,
  renewals    INTEGER DEFAULT 0,
  anon_category TEXT,                   -- след анонимизиране: „категория · година" вместо име
  -- Номерът на акта, закрил принудително това заемане при отчисляване на документа.
  -- Позволява анулирането на акта да отвори заеманията обратно, а на статистиката —
  -- да ги изключи от „върнати със забава“ (книгата никога не се е връщала).
  -- Колоната се създаваше САМО от миграция в handlers/deaccession-acts.js, затова на
  -- чиста база не съществуваше, докато онзи модул не се регистрира — и всеки друг
  -- модул, който я ползва, гърмеше според реда на зареждане. Мястото ѝ е тук;
  -- миграцията остава заради вече създадените бази.
  deaccession_act_id INTEGER,
  -- ИЗГУБЕН ИЛИ НЕВЪРНАТ ОТ ЧИТАТЕЛЯ ДОКУМЕНТ (v2.4.56). Заемането се ЗАТВАРЯ с
  -- date_in (иначе документът виси зает завинаги), но книгата никога не се е
  -- върнала — затова е нужна изрична отметка, а не досещане по дати. Тя пази
  -- статистиката („спазени срокове“ не бива да брои като върната книга, която я
  -- няма) и свързва трите неща, които дотук се правеха поотделно и без връзка:
  -- уреждането с читателя, начислението в сметката му и актът по чл. 30, т. 5.
  lost                     INTEGER,   -- 1 = приключено като изгубено
  lost_date                TEXT,
  lost_resolution          TEXT,      -- обезщетение | замяна с идентичен | замяна с равностоен
  lost_amount              REAL,
  lost_account_line_id     INTEGER,   -- редът в читателската сметка, ако има начисление
  lost_replacement_book_id INTEGER,
  lost_replacement_note    TEXT,
  lost_note                TEXT,
  -- Колко от loans.fine е начислено от САМИЯ акт за отчисляване (v2.4.61).
  -- Актът по чл. 30, т. 5 затваря заемането на невърнат документ и начислява
  -- забавата до деня на акта. Анулирането отваря заемането обратно и трябва да
  -- върне ТОЧНО толкова: инак „Просрочени“ добавя дните от падежа до днес към
  -- вече записаното и една и съща забава се начислява два пъти. Пресмятане
  -- наново не става — тарифата и календарът може да са се променили междувременно.
  deaccession_fine         REAL,
  -- Редът в account_lines, с който актът е начислил тази забава на читателя
  -- (v2.4.61). Забавата се води на ДВЕ места, защото двете отговарят на различни
  -- въпроси: loans.fine казва „колко дължи по ТОВА заемане“, а account_lines е
  -- сметката на читателя — единственото, което гишето показва като „Дължи по
  -- сметка“ и което годишният отчет разнася като „Събрани обезщетения“. Номерът
  -- на реда се пази, за да може анулирането на акта да го махне, ако по него още
  -- не е платено нищо; платеното не се пипа никога.
  deaccession_fine_line_id INTEGER
);

-- Желязна гаранция срещу двойно заемане на ниво база данни.
-- ЕДИН ИНВЕНТАРЕН НОМЕР = ЕДИН ЕКЗЕМПЛЯР: екземплярите на едно заглавие са
-- ОТДЕЛНИ редове в books, всеки със свой инвентарен номер, точно както са в
-- инвентарната книга. `inventory.quantity` е 1 за всеки жив ред; програмата
-- не създава друга стойност (виж normalizeQuantity в handlers/books.js), а
-- стари редове с друга бройка се поправят от „Настройки“ → „Проверка на данните“.
-- Правилото остава изразено като "активните заемания не надвишават quantity" и
-- се пази с тригер, а не с UNIQUE индекс, защото индекс би забранил и
-- завършените заемания на същия екземпляр (историята е в същата таблица).
-- (До v2.4.20 полето беше свободно число и коментарът тук говореше за
-- „легитимни втори бройки“ — сгрешено.)
CREATE TRIGGER IF NOT EXISTS trg_loans_capacity BEFORE INSERT ON loans
WHEN NEW.date_in IS NULL
BEGIN
  SELECT RAISE(ABORT, 'Няма свободен екземпляр от този документ — всички бройки са заети.')
  WHERE COALESCE((SELECT quantity FROM inventory WHERE book_id = NEW.book_id), 0)
        <= (SELECT COUNT(*) FROM loans WHERE book_id = NEW.book_id AND date_in IS NULL);
END;

-- Поток от събития (Koha: statistics) — append-only регистър на случилото се, от който
-- дневникът и годишният отчет се смятат със заявки, вместо с ръчни броячи. Нарочно БЕЗ
-- външни ключове: събитието е историческо и остава валидно и след изтриване/анонимизиране
-- на книгата или читателя. Категорията/езикът/УДК се снимат към момента на събитието.
CREATE TABLE IF NOT EXISTS events (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  ts              TEXT DEFAULT (datetime('now')),
  date            TEXT NOT NULL,
  kind            TEXT NOT NULL,        -- заемане | връщане | подновяване | читалня | дома
  book_id         INTEGER,
  reader_id       INTEGER,
  reader_category TEXT,
  book_language   TEXT,
  book_udk        TEXT,
  book_category   TEXT,
  note            TEXT
);
CREATE INDEX IF NOT EXISTS idx_events_date ON events(date, kind);

-- Регистър на изпратените/отпечатаните напомняния (Koha: message_queue) — за да се
-- вижда кой читател на коя степен напомняне е и кога е получил последното.
CREATE TABLE IF NOT EXISTS notice_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  ts          TEXT DEFAULT (datetime('now')),
  reader_id   INTEGER NOT NULL,
  level       INTEGER DEFAULT 1,        -- 1, 2 или 3 (степен на напомнянето)
  channel     TEXT,                     -- имейл | печат | копиране | SMS | приложение (от v2.4.96)
  loans_count INTEGER DEFAULT 0,
  /* РЕГИСТЪР НА НАПОМНЯНИЯТА (v2.4.96, Н7). Дотук редът казваше само „кога,
     на кого, коя степен, по какъв канал“ — не и какво пише в писмото. Писмото по
     чл. 43 се сглобява от текущите просрочени заемания и сумата към днес, тоест
     след седмица същото писмо вече не може да се сглоби наново. Затова се пази
     ТЕКСТЪТ, както е отпечатан/изпратен (body), и кой служител го е направил
     (employee). Текстът носи името на читателя — заличаването по ОРЗД и
     анонимизирането трият или обезличават реда заедно с него. Заварените редове
     остават без текст: какво е пишело в тях, базата не знае. */
  body        TEXT,
  employee    TEXT
);
CREATE INDEX IF NOT EXISTS idx_notice_reader ON notice_log(reader_id, ts);

-- Контролирани номенклатури (Koha: authorised_values) — един източник на истина за
-- стойностите на отдел, език, местоположение и др., вместо свободен текст, разпилян
-- по таблиците. opac_label е публичният надпис за онлайн каталога (празно = value).
CREATE TABLE IF NOT EXISTS authorised_values (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  category   TEXT NOT NULL,             -- department | language | location
  value      TEXT NOT NULL,
  opac_label TEXT,
  sort       INTEGER DEFAULT 0,
  UNIQUE(category, value)
);

-- Обслужване по домовете (Koha: housebound) — график и дневник на посещенията при
-- читатели, които не могат да идват до библиотеката. Посещенията влизат и в
-- колоната a_visit_home на месечния дневник (чрез events kind='дома').
CREATE TABLE IF NOT EXISTS housebound_profiles (
  reader_id  INTEGER PRIMARY KEY REFERENCES readers(id) ON DELETE CASCADE,
  day        TEXT,                      -- предпочитан ден от седмицата
  frequency  TEXT,                      -- седмично | двуседмично | месечно
  note       TEXT
);
CREATE TABLE IF NOT EXISTS housebound_visits (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  reader_id  INTEGER NOT NULL REFERENCES readers(id) ON DELETE CASCADE,
  date       TEXT NOT NULL,
  note       TEXT
);
CREATE INDEX IF NOT EXISTS idx_hb_visits ON housebound_visits(reader_id, date);

-- Тематични витрини в онлайн каталога (Koha: virtualshelves) — ръчно подбрани
-- списъци („Лято 2026", „Краезнание"), които страницата на сайта показва като
-- бутони над резултатите. „Нови постъпления" НЕ е витрина — страницата я
-- извежда сама от датата на постъпване (полето d на записите в katalog.json).
CREATE TABLE IF NOT EXISTS catalog_shelves (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  name  TEXT NOT NULL UNIQUE,
  sort  INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS catalog_shelf_items (
  shelf_id INTEGER NOT NULL REFERENCES catalog_shelves(id) ON DELETE CASCADE,
  book_id  INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  sort     INTEGER DEFAULT 0,
  PRIMARY KEY (shelf_id, book_id)
);

-- Правила за обслужване по категория читатели (Koha: circulation_rules). Всяко поле,
-- оставено празно (NULL), пада обратно към глобалната настройка в settings — така
-- библиотека, която не пипа нищо тук, работи точно както преди тази версия.
CREATE TABLE IF NOT EXISTS circulation_rules (
  category          TEXT PRIMARY KEY,
  loan_days         INTEGER,
  max_books         INTEGER,
  extensions_count  INTEGER,
  extension_days    INTEGER,
  suspend_per_day   REAL,
  suspend_max       INTEGER
);

-- Календар на библиотеката (Koha: repeatable_holidays + special_holidays). work_days
-- в settings пази кои дни от седмицата библиотеката работи (0=неделя…6=събота);
-- calendar_closed добавя конкретни затворени дати (официални празници, отпуск).
-- Падеж, който се пада в затворен ден, се измества към следващия работен ден;
-- наказанието в дни не брои затворени дни (виж closedDaysBetween в main.js).
CREATE TABLE IF NOT EXISTS calendar_closed (
  date    TEXT PRIMARY KEY,
  reason  TEXT
);

-- Читателска сметка (Koha: accountlines) — начисления (годишна такса, обезщетение за
-- изгубена книга) и плащания в един ред на движение. amount > 0 = начислено (дължи се),
-- amount < 0 = платено. Балансът на читателя е SUM(amount).
CREATE TABLE IF NOT EXISTS account_lines (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  reader_id   INTEGER NOT NULL REFERENCES readers(id) ON DELETE CASCADE,
  date        TEXT NOT NULL,
  kind        TEXT NOT NULL,   -- начисление | плащане
  type        TEXT,            -- годишна такса | обезщетение | друго | плащане | забава (от v2.4.69)
                               -- ('плащане' се записва от account:pay в същата колона;
                               --  наборът се пази от тригер, виж db/enum-triggers.js)
  amount      REAL NOT NULL,
  note        TEXT,
  created_at  TEXT DEFAULT (datetime('now')),
  /* КОЙ Е ЗАПИСАЛ РЕДА (v2.4.96, Н5) — служителят от горната лента в мига на
     записа. Дневният отчет на касата разделя приетите пари по служител, а
     касиерът се подписва за своите. Заварените редове са без служител: кой ги е
     приел, базата не знае и отчетът го казва с думи, вместо да ги припише. */
  employee    TEXT
);
CREATE INDEX IF NOT EXISTS idx_account_reader ON account_lines(reader_id, date);

-- Предложения за покупка от читатели (Koha: suggestions) — от устна/писмена заявка на
-- гишето до получаване. reader_id е незадължителен (читателят може вече да не е в базата
-- или предложението да идва анонимно); reader_name пази името дори читателят да отпадне.
CREATE TABLE IF NOT EXISTS suggestions (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  date           TEXT NOT NULL,
  reader_id      INTEGER REFERENCES readers(id) ON DELETE SET NULL,
  reader_name    TEXT,
  author         TEXT,
  title          TEXT NOT NULL,
  note           TEXT,
  status         TEXT DEFAULT 'заявено',  -- заявено | одобрено | поръчано | получено | отказано
  acquisition_id INTEGER REFERENCES acquisitions(id) ON DELETE SET NULL,
  created_at     TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_suggestions_status ON suggestions(status, date);

-- Резервации: читател чака заета книга. Опашката е по реда на заявяване.
-- status: чака (книгата е още у друг) → заделена (върната е и стои настрана
-- за читателя, не се връща на рафта) → изпълнена (той я е заел) / отказана.
-- Приключените резервации остават като история.
CREATE TABLE IF NOT EXISTS holds (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id     INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  reader_id   INTEGER NOT NULL REFERENCES readers(id) ON DELETE CASCADE,
  placed_at   TEXT DEFAULT (datetime('now')),
  status      TEXT DEFAULT 'чака',
  ready_at    TEXT,
  resolved_at TEXT,
  note        TEXT
);
CREATE INDEX IF NOT EXISTS idx_holds_book   ON holds(book_id, status);
CREATE INDEX IF NOT EXISTS idx_holds_reader ON holds(reader_id, status);

-- Инвентаризации по репрезентативния метод (чл. 40 – 41)
CREATE TABLE IF NOT EXISTS inventory_sessions (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  date            TEXT NOT NULL,
  scope           TEXT,
  department      TEXT,
  committee1      TEXT,
  committee2      TEXT,
  committee3      TEXT,
  pool_size       INTEGER DEFAULT 0,
  closed          INTEGER DEFAULT 0,
  -- Вид на проверката, записан при приключване: 'full' (пълна — несканираното се
  -- смята за липсващо) или 'representative' (по чл. 40, т. 2 — протоколът важи само
  -- за сканираното). NULL = сесия отпреди v2.3.0, за която видът не е записван.
  mode            TEXT,
  -- Протоколът по чл. 40 е документ и се нуждае от номер и от заповедта, с която е
  -- назначена комисията — както актът за отчисляване (одит на документите v2.4.17).
  no              INTEGER,
  year            TEXT,
  order_no        TEXT,
  -- Пулът и заетите документи КЪМ ПРИКЛЮЧВАНЕТО. pool_size е снимка от започването;
  -- приключването пресмята пула наживо, така че книги, вписани докато проверката
  -- тече, влизаха в липсващите, но не и в обхвата — протоколът можеше да гласи
  -- „в обхвата 10 · липсващи 30“.
  pool_final      INTEGER,
  on_loan         INTEGER,
  -- Документи „за реставрация“ към приключването: при подвързвача са, не могат да
  -- бъдат сканирани на място и не са липсващи. Снимат се, за да се събира
  -- протоколът: в обхвата = проверени + заети + за реставрация + липсващи.
  at_binder       INTEGER,
  -- ПРОВЕРЕНИТЕ към приключването — броят сканирания, които СА ОЩЕ В ОБХВАТА.
  -- Сканиранията са всичко, което комисията е минала, а обхватът се смята наново
  -- при приключване: документ, отчислен или преместен в друг отдел, докато
  -- проверката тече, вече не е в него. Дотук се печаташе суровият брой сканирания
  -- и четирите числа надхвърляха обхвата („в обхвата 9 · проверени 6 · липсващи 4“).
  scanned_final   INTEGER,
  -- ПРОЦЕНТЪТ НА СВОБОДЕН ДОСТЪП КЪМ ПРИКЛЮЧВАНЕТО (v2.4.67) — от него зависи
  -- допустимият естествен отпад по чл. 41 (0,5 % или 1 % от обхвата). Дотук се
  -- четеше от текущите настройки при ВСЯКО отпечатване: смяна на процента по-късно
  -- пренаписваше норматива на вече подписан протокол — 7 липсващи при допустими 5
  -- („над норматива, прилага се редът по чл. 51 – 53“) ставаха 7 при допустими 10.
  -- NULL = неприключена сесия (тогава се чете текущата настройка).
  free_access_pct INTEGER,
  -- v2.4.71 (кръг 45). НАЙ-ГОЛЕМИЯТ books.id ПРИ ЗАПОЧВАНЕТО (находка И1):
  -- записите над него са вписани, докато проверката тече — не са липси, а
  -- „постъпили след началото“ (added_late — снимката им при приключване).
  -- id-то идва от базата и не зависи от часовниците на две работни места.
  last_book_id    INTEGER,
  added_late      INTEGER,
  -- ПРИ ДРУГИ БИБЛИОТЕКИ ПО МЗС към приключването (находка М1): извиняват се
  -- като заетите и стоят на отделен ред в протокола.
  mzs_away        INTEGER,
  -- ИМЕТО НА РЪКОВОДИТЕЛЯ, УТВЪРДИЛ ДОКУМЕНТА (v2.4.71, находка И6) — снимка от
  -- „Настройки“ при съставянето, по същата причина като комисията: препечатан
  -- стар документ не бива да носи името на днешния председател.
  director        TEXT
);
CREATE TABLE IF NOT EXISTS inventory_session_scans (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id  INTEGER NOT NULL REFERENCES inventory_sessions(id) ON DELETE CASCADE,
  book_id     INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  scanned_at  TEXT DEFAULT (datetime('now'))
);
-- Един документ се брои ВЕДНЪЖ в една проверка: уникалният индекс се създава от
-- МИГРАЦИЯ 8 в main.js, не тук. Причината е ред на изпълнение — schema.sql минава
-- в началото на initDb(), ПРЕДИ миграциите, тоест на всяка съществуваща база с
-- дубликати (единствената, заради която миграцията изобщо съществува) създаването
-- му тук се проваля и поваля целия schema.sql. Миграцията първо изчиства
-- дубликатите и чак тогава слага индекса. Нови бази минават през същата миграция.
-- idx_iss_book обслужва допълването на datelastseen при стартиране
-- (измерено: 6607 ms → 31 ms при 15 000 книги) и е безопасен тук.
CREATE INDEX IF NOT EXISTS idx_iss_book ON inventory_session_scans(book_id);
CREATE INDEX IF NOT EXISTS idx_inv_checks_book ON inventory_checks(book_id);
CREATE TABLE IF NOT EXISTS inventory_session_missing (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id  INTEGER NOT NULL REFERENCES inventory_sessions(id) ON DELETE CASCADE,
  book_id     INTEGER REFERENCES books(id) ON DELETE SET NULL,
  inv_number  INTEGER,
  title       TEXT,
  author      TEXT,
  price       REAL DEFAULT 0,
  -- СНИМКА НА БРОЙКАТА КЪМ ДЕНЯ НА ПРИКЛЮЧВАНЕТО (v2.4.61).
  -- Протоколът по чл. 40 – 41 брои библиотечни ДОКУМЕНТИ, а не редове: стар
  -- неразделен запис с inventory.quantity = 3 е три липсващи документа. Дотук
  -- бройката се четеше наживо от inventory при всяко отваряне на протокола —
  -- тоест поправка на „Налични бройки“ на вече липсващ документ променяше
  -- ВЕЧЕ ОТПЕЧАТАН и подписан протокол със задна дата. Тук се пази снимката
  -- към деня на приключването, по същата причина и по същия начин, по който
  -- deaccession_items.quantity пази снимката на акта (чл. 35, ал. 2).
  quantity    INTEGER
);

-- Периодика (картотека / кардекс)
CREATE TABLE IF NOT EXISTS periodicals (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL,
  freq        TEXT,
  publisher   TEXT,
  issn        TEXT,
  department  TEXT,
  note        TEXT,
  /* Езикът на изданието (v2.4.71, находка Д2 от кръг 45). Годишният комплект
     се вписваше в `books` без език и Дневникът го слагаше в Раздел Б под
     „Език — други“ при всяко заемане на „Труд, 2025“. Езикът се пренася в
     реда на комплекта при инвентирането. */
  language    TEXT
);
CREATE TABLE IF NOT EXISTS periodical_issues (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  periodical_id INTEGER NOT NULL REFERENCES periodicals(id) ON DELETE CASCADE,
  issue_no      TEXT NOT NULL,
  date          TEXT,
  price         REAL DEFAULT 0,
  note          TEXT,
  /* Годината на КОМПЛЕКТА, към който принадлежи броят (v2.4.69, находка Л2).
     `date` е датата на ПОСТЪПВАНЕ: бр. 250 от 31.12.2025, получен на 03.01.2026,
     принадлежи на комплекта за 2025, а групирането по substr(date,1,4) го
     слагаше — заедно с цената му — в комплекта за 2026 г., и то в инвентарната
     книга. Миграция 18 попълва заварените с годината на датата. */
  volume_year   INTEGER
);
/* ЕДИН БРОЙ — ЕДИН РЕД (v2.4.61, находка 4 от одита).
   ===========================================================================
   ДОТУК нищо не пазеше кардекса от повторение: второ натискане на „Добави брой“,
   два пъти прочетен код или второто работно място вписваха същия брой отново.
   Цената му влиза в сбора за годината, а ТОЗИ СБОР се предлага като цена на
   годишния комплект при инвентирането — тоест дубликатът стига до инвентарната
   книга (чл. 16) и до КДБФ като стойност на документ, по-висока от платената по
   фактурата. При проверка това е разминаване между регистъра и първичния
   документ, което никой не може да обясни, защото причината е на две екрана
   разстояние.
   Проверката стои и в handlers/periodicals.js — там, за да каже на човешки език
   какво е станало; индексът е ТУК, защото двете работни места към обща мрежова
   база не се виждат едно друго и проверката в JavaScript между тях не струва
   нищо. Тройката (издание, № на брой, дата) е точната: същият номер с ДРУГА
   дата е друг физически брой (притурка, повторно издание) и минава.
   ИНДЕКСЪТ СЕ СЪЗДАВА ОТ МИГРАЦИЯ 16 в main.js, НЕ ТУК — по същата причина, по
   която и уникалният индекс на сканиранията стои в миграция 8 (виж бележката при
   inventory_session_scans по-горе). Първият вариант на тази поправка сложи
   CREATE UNIQUE INDEX тъкмо тук и това беше грешка: schema.sql минава в началото
   на initDb(), ПРЕДИ миграциите, а db.exec() спира на първата грешка. Върху
   заварена база с повтарящи се броеве — единствената, заради която проверката
   изобщо съществува — изявлението се проваля, целият файл пада и програмата
   минава през резервната пътека „изявление по изявление“ при ВСЯКО стартиране,
   с грешка в дневника, която никой не може да свърже с кардекса. Миграцията прави
   същото, но веднъж, с try/catch и с обяснение в одитната следа на човешки език.
   Нови бази минават през същата миграция (user_version 0 → 16). */

/* ПЕРИОДИКАТА Е ЧАСТ ОТ ФОНДА (v2.4.56).
   ===========================================================================
   ДОТУК: двете таблици по-горе бяха ЗАТВОРЕН СВЯТ. Нито `periodicals`, нито
   `periodical_issues` имаха инвентарен номер, нито `acquisition_id`, и нито
   един техен ред не влизаше в `inventory`. Следствието: handlers/kdbf.js и
   handlers/stats.js четат ФОНДА през `books`, тоест абонаментът за вестници и
   списания просто не съществуваше нито за КДБФ, нито за годишния отчет.

   ЗАЩО Е ГРЕШНО: самата програма твърди обратното на три места, които се
   отпечатват и подписват:
     • заглавието на КДБФ Част № 1 гласи „Регистриране на постъпили книги,
       ПЕРИОДИЧНИ ИЗДАНИЯ и други материали“ — а в разпечатката им няма нито ред;
     • Дневникът, Раздел Б, има готов ред „Периодични издания“, който винаги
       излизаше нула;
     • Наредба № 3 брои периодичните издания за библиотечни документи (чл. 13,
       ал. 3, т. 1; чл. 14; чл. 16) — тоест подлежат на регистрация точно както
       книгите.
   При проверка това не е „липсваща функция“, а системно ЗАНИЖЕНИ постъпления и
   занижена стойност на фонда: библиотека, която получава пет заглавия периодика
   годишно, отчита пет библиотечни документа по-малко всяка година, завинаги.

   ЗАЩО ПОПРАВКАТА Е ИМЕННО ТАКАВА: библиотечната практика (и начинът, по който
   статистиката брои) е броевете на ЕДНО издание за ЕДНА година да се подвързват
   и да се водят като ЕДИН библиотечен документ с ЕДИН инвентарен номер — не по
   един номер на всеки брой. Затова инвентираният обект не е нито изданието
   (то живее десетилетия), нито броят (той е част от комплекта), а ГОДИШНИЯТ
   КОМПЛЕКТ. Един ред тук = един ред в инвентарната книга.

   ЗАЩО ОТДЕЛНА ТАБЛИЦА, А НЕ КОЛОНА В `periodicals`: едно издание има МНОГО
   годишни комплекта (в-к „Труд“ 2023, 2024, 2025 — три отделни инвентарни
   номера). Колона `book_id` в `periodicals` би побрала само последния и би
   изтрила предишните при всяко ново инвентиране — точно обратното на това,
   което инвентарната книга изисква. UNIQUE(periodical_id, year) е самата
   защита срещу повторно инвентиране на една и съща година: тя пази правилото
   в БАЗАТА, а не само в проверката на обработчика, тоест държи и когато два
   компютъра пишат в обща мрежова база едновременно.

   `book_id` е ON DELETE SET NULL по вече установения в схемата образец
   (books.acquisition_id, deaccession_items.book_id): изтрит по погрешка картон
   не бива да отнася със себе си следата, че годината изобщо е била инвентирана.
   Ред с book_id IS NULL се чете като „не е инвентирана“ и позволява повторно
   инвентиране (виж handlers/periodicals.js) — иначе една грешка би заключила
   годината завинаги.

   `issue_count`/`issue_sum` са СНИМКА към момента на инвентирането, по същата
   причина, по която deaccession_items носи собствена цена: комплектът е
   подвързан и предаден; по-късно изтрит или добавен брой в кардекса не бива да
   променя със задна дата какво е било вписано в инвентарната книга. */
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

-- Междубиблиотечно заемане (МЗС)
CREATE TABLE IF NOT EXISTS mzs_requests (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  no          INTEGER NOT NULL,
  year        TEXT NOT NULL,
  date        TEXT NOT NULL,
  direction   TEXT NOT NULL DEFAULT 'изходящо',
  partner     TEXT NOT NULL,
  author      TEXT,
  title       TEXT NOT NULL,
  isbn        TEXT,
  requester   TEXT,
  status      TEXT DEFAULT 'заявено',
  due_date    TEXT,
  note        TEXT,
  /* v2.4.69 (находки К6, К7, К8 от пълния тест): МЗС вече не е само регистър.
     book_id — НАШ документ, изпратен по входяща заявка (докато е при другата
     библиотека, не се заема и излиза „зает“ онлайн); reader_id — читателят, за
     когото е изходящата заявка (заличаването по чл. 17 го намира по картата, а
     не по дословното име); date_sent / date_received / date_returned — кога
     заявката е минала през всяко състояние, за да се следи срокът. */
  book_id       INTEGER REFERENCES books(id) ON DELETE SET NULL,
  reader_id     INTEGER REFERENCES readers(id) ON DELETE SET NULL,
  date_sent     TEXT,
  date_received TEXT,
  date_returned TEXT
);

-- Резултати от заявките на читателите през мобилното приложение (v2.4.81,
-- онлайн достъп). Мостът връща при всяко изпращане заявките „удължи“; всяка се
-- обработва веднъж и резултатът ѝ (done | rejected + причина) остава тук, за да
-- се отговори същото при повторно получаване, без второ удължаване. Инертна без
-- код за активация — никой не пише в нея; версията на базата не се вдига
-- (същото правило като колоните online_* в readers/settings).
CREATE TABLE IF NOT EXISTS online_request_results (
  id     TEXT PRIMARY KEY,     -- идентификаторът на заявката от моста
  status TEXT NOT NULL,        -- done | rejected
  reason TEXT,                 -- краткият отказ на български (при rejected)
  at     TEXT NOT NULL         -- кога е обработена (ISO)
);

-- Лични съобщения от библиотеката до читател (v2.4.82, онлайн достъп).
-- Библиотекарят пише съобщение от картона на читателя; то пътува в снимката
-- към моста (buildSnapshot в online-access.js — най-новите 50, неоттеглени, не
-- по-стари от 180 дни) и се вижда САМО от този читател след вход в мобилното
-- приложение. „Прочетено“ идва обратно като заявка messageRead (processRequests
-- в handlers/online-access.js). Нищо не се изтрива при оттегляне — отбелязва се
-- withdrawn_at, за да остане видимо в картона какво е било изпратено. Със
-- заличаването на читателя (readers:delete, gdpr:forgetReader) редовете му
-- отпадат. Инертна без код за активация; версията на базата не се вдига (таблицата
-- се създава идемпотентно и от handlers/online-access.js за обща мрежова база).
CREATE TABLE IF NOT EXISTS reader_messages (
  id           INTEGER PRIMARY KEY,
  reader_id    INTEGER NOT NULL REFERENCES readers(id) ON DELETE CASCADE,
  title        TEXT,                 -- по желание, до 120 знака
  body         TEXT NOT NULL,        -- текстът, до 2000 знака
  created_at   TEXT NOT NULL,        -- кога е изпратено (ISO, UTC)
  read_at      TEXT,                 -- кога читателят го е отворил (ISO) — от приложението
  withdrawn_at TEXT                  -- кога библиотекарят го е оттеглил (ISO)
);
CREATE INDEX IF NOT EXISTS idx_reader_messages_reader ON reader_messages(reader_id);

-- Одитна следа — кой служител какво е извършил
CREATE TABLE IF NOT EXISTS audit_log (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  ts      TEXT DEFAULT (datetime('now')),
  user    TEXT,
  action  TEXT NOT NULL,
  detail  TEXT,
  diff    TEXT   -- JSON [{field, before, after}] — само за редакции; кои полета реално са се променили
);

-- История на търсенията (Koha: search_history) — какво е търсено, кога и от кого;
-- захранва предложенията за скорошни търсения в полетата за търсене (без лични данни
-- в самата заявка — самите текстове на търсенето могат да включват имена на читатели,
-- затова таблицата не се изнася никъде извън локалната база).
CREATE TABLE IF NOT EXISTS search_history (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  ts     TEXT DEFAULT (datetime('now')),
  user   TEXT,
  kind   TEXT NOT NULL,
  query  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_search_history_kind ON search_history(kind, id DESC);

-- Посещения (за годишния статистически отчет, БДС ISO 2789)
CREATE TABLE IF NOT EXISTS visits (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  date    TEXT NOT NULL UNIQUE,
  count   INTEGER NOT NULL DEFAULT 0
);

-- Служители — избират се като "текущо работещ" (за одитната следа); общ списък за
-- всички компютри, свързани към същата база данни (локална мрежа).
CREATE TABLE IF NOT EXISTS employees (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL UNIQUE,
  active     INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now'))
);

-- Дневник на библиотеката — Раздел А (читатели/посещения) и Раздел Б (заети материали),
-- по образец на официалния месечен статистически дневник (e_Dnevnik_AB_CH2). Един ред на
-- календарен ден; месечните и годишните тотали се смятат живо (SUM), не се пазят отделно.
-- Полетата не са задължителни — попълва се наличната информация.
CREATE TABLE IF NOT EXISTS dnevnik_days (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  date                 TEXT NOT NULL UNIQUE,
  -- Раздел А — часове на обслужване (в минути) и разпределение на записаните читатели
  a_hours              INTEGER DEFAULT 0,
  a_age_u14            INTEGER DEFAULT 0,
  a_age_15_18          INTEGER DEFAULT 0,
  a_age_19_28          INTEGER DEFAULT 0,
  a_age_o28            INTEGER DEFAULT 0,
  a_sex_boys           INTEGER DEFAULT 0,
  a_sex_men            INTEGER DEFAULT 0,
  a_sex_girls          INTEGER DEFAULT 0,
  a_sex_women          INTEGER DEFAULT 0,
  a_edu_basic          INTEGER DEFAULT 0,
  a_edu_sec            INTEGER DEFAULT 0,
  a_edu_high           INTEGER DEFAULT 0,
  a_prof_industry      INTEGER DEFAULT 0,
  a_prof_agri          INTEGER DEFAULT 0,
  a_prof_eng           INTEGER DEFAULT 0,
  a_prof_agrospec      INTEGER DEFAULT 0,
  a_prof_med           INTEGER DEFAULT 0,
  a_prof_sci           INTEGER DEFAULT 0,
  a_prof_hum           INTEGER DEFAULT 0,
  a_prof_creative      INTEGER DEFAULT 0,
  a_prof_teach         INTEGER DEFAULT 0,
  a_prof_other         INTEGER DEFAULT 0,
  a_stud_uni           INTEGER DEFAULT 0,
  a_stud_high          INTEGER DEFAULT 0,
  a_stud_sec           INTEGER DEFAULT 0,
  a_stud_elem          INTEGER DEFAULT 0,
  a_visit_home         INTEGER DEFAULT 0,
  a_visit_child        INTEGER DEFAULT 0,
  a_visit_reading      INTEGER DEFAULT 0,
  a_visit_internet     INTEGER DEFAULT 0,
  -- Раздел Б — часове на обслужване (в минути) и разпределение на заетите материали
  b_hours              INTEGER DEFAULT 0,
  b_type_books         INTEGER DEFAULT 0,
  b_type_period        INTEGER DEFAULT 0,
  b_type_graphic       INTEGER DEFAULT 0,
  b_type_carto         INTEGER DEFAULT 0,
  b_type_music         INTEGER DEFAULT 0,
  b_type_audio         INTEGER DEFAULT 0,
  b_type_video         INTEGER DEFAULT 0,
  b_type_electronic    INTEGER DEFAULT 0,
  b_type_dvd           INTEGER DEFAULT 0,
  b_type_talking       INTEGER DEFAULT 0,
  b_lang_bg            INTEGER DEFAULT 0,
  b_lang_ru            INTEGER DEFAULT 0,
  b_lang_slavic        INTEGER DEFAULT 0,
  b_lang_en            INTEGER DEFAULT 0,
  b_lang_de            INTEGER DEFAULT 0,
  b_lang_fr            INTEGER DEFAULT 0,
  b_lang_other         INTEGER DEFAULT 0,
  b_cat_0              INTEGER DEFAULT 0,
  b_cat_1              INTEGER DEFAULT 0,
  b_cat_2              INTEGER DEFAULT 0,
  b_cat_3              INTEGER DEFAULT 0,
  b_cat_5              INTEGER DEFAULT 0,
  b_cat_61             INTEGER DEFAULT 0,
  b_cat_62             INTEGER DEFAULT 0,
  b_cat_63             INTEGER DEFAULT 0,
  b_cat_7              INTEGER DEFAULT 0,
  b_cat_793            INTEGER DEFAULT 0,
  b_cat_80             INTEGER DEFAULT 0,
  b_cat_82             INTEGER DEFAULT 0,
  b_cat_9              INTEGER DEFAULT 0,
  b_cat_91             INTEGER DEFAULT 0,
  b_cat_fiction        INTEGER DEFAULT 0,
  b_cat_child_nf       INTEGER DEFAULT 0,
  b_cat_child_f        INTEGER DEFAULT 0,
  b_cat_reading_used   INTEGER DEFAULT 0,
  note                 TEXT
);
CREATE INDEX IF NOT EXISTS idx_dnevnik_date ON dnevnik_days(date);

-- Настройки на библиотеката — единствен ред (id = 1).
-- Полетата за самоличност на библиотеката (наименование, населено място, ЕИК,
-- ръководител и т.н.) нарочно са празни: програмата е универсална и се попълва
-- от всяка библиотека през „Настройки“. Стойности по подразбиране има само
-- там, където съществува общоприета норма (срок на заемане, обезщетение и др.).
CREATE TABLE IF NOT EXISTS settings (
  id                INTEGER PRIMARY KEY CHECK (id = 1),
  org               TEXT,
  lib_name          TEXT,
  place             TEXT,
  bulstat           TEXT,
  reg_no            TEXT,
  director          TEXT,
  director_role     TEXT DEFAULT 'Председател',
  librarian         TEXT,
  cat_url           TEXT,
  loan_days         INTEGER DEFAULT 30,
  max_books         INTEGER DEFAULT 5,
  extensions_count  INTEGER DEFAULT 2,
  extension_days    INTEGER DEFAULT 30,
  fine_per_day      REAL DEFAULT 0.05,
  annual_fee        REAL DEFAULT 0,
  free_access_pct   INTEGER DEFAULT 60,
  next_inv_number   INTEGER DEFAULT 1,
  committee1        TEXT,
  committee2        TEXT,
  committee3        TEXT,
  lbl_mode          TEXT DEFAULT 'sheet',
  lbl_w             INTEGER DEFAULT 40,
  lbl_h             INTEGER DEFAULT 30,
  lbl_cols          INTEGER DEFAULT 3,      -- колони при печат на A4 лист
  lbl_gap           REAL    DEFAULT 3,      -- разстояние между етикетите, мм
  lbl_margin        REAL    DEFAULT 8,      -- поле на листа/ролката, мм
  lbl_border        INTEGER DEFAULT 1,      -- пунктирана рамка около етикета
  sig_w             INTEGER DEFAULT 25,     -- етикет за сигнатура (гръбче), мм
  sig_h             INTEGER DEFAULT 35,
  card_w            INTEGER DEFAULT 90,     -- читателска карта, мм (стандарт 90x60)
  card_h            INTEGER DEFAULT 60,
  logo              TEXT,                   -- лого на организацията, data URI
  theme             TEXT DEFAULT '7',      -- '7' = InvLib (нова инсталация); съществуващи бази пазят избора си
  scan_sound        INTEGER DEFAULT 1,      -- звуков сигнал при сканиране (1 = включен)
  catalog_folder    TEXT,
  catalog_publisher TEXT,                  -- v2.4.96: при обща база — името на компютъра, който публикува каталога автоматично (празно = всеки)
  sru_endpoint      TEXT,     -- SRU каталог за внасяне на записи; празно = LOC по подразбиране
  suspend_per_day   REAL DEFAULT 0,     -- дни преустановено заемане за всеки ден забава; 0 = изключено
  suspend_max       INTEGER DEFAULT 90, -- таван на наказанието в дни
  remind2_days      INTEGER DEFAULT 14, -- след толкова дни просрочие напомнянето става 2-ра степен
  remind3_days      INTEGER DEFAULT 30, -- ... и 3-та степен
  notice_subject    TEXT,      -- шаблон за тема на имейл напомняне
  notice_body       TEXT,      -- шаблон за текст на имейл напомняне
  notice_sms        TEXT,      -- шаблон за SMS напомняне
  anonymize_years   INTEGER DEFAULT 0,  -- анонимизиране на върнати заемания, по-стари от N години; 0 = изключено
  -- Обезщетение за ИЗГУБЕН документ (v2.4.56). Нарочно БЕЗ DEFAULT: NULL значи
  -- „библиотеката не е пипала правилото“ и програмата пада към подразбиращото се
  -- (3 × цената, 10 € при документ без цена). При DEFAULT 3 нямаше да се различава
  -- библиотека, изрично решила тройния размер, от такава, която просто не е
  -- отваряла настройката — а разликата има значение в деня, в който
  -- подразбиращото се число се промени. Чл. 43, ал. 2 задължава обезщетяването,
  -- но размерът е решение на настоятелството, не на наредбата.
  lost_price_multiplier REAL,
  lost_fallback_amount  REAL,
  work_days         TEXT DEFAULT '0,1,2,3,4,5,6',  -- работни дни от седмицата (0=нед…6=съб); по подразбиране всички — без промяна за библиотеки, които не пипат календара
  gh_user           TEXT,
  gh_repo           TEXT,
  gh_branch         TEXT DEFAULT 'main',
  limit_books       INTEGER DEFAULT 0,
  limit_readers     INTEGER DEFAULT 0,
  -- Онлайн достъп за читатели (v2.4.76). Изключено по подразбиране: без
  -- online_activation (подписан код от разработчика) програмата не праща нищо.
  -- online_upload_key е таен — не минава през settings:update и одитния диференц.
  online_bridge_url TEXT,
  online_upload_key TEXT,
  online_activation TEXT,
  online_last_sync  TEXT,
  online_last_error TEXT,
  -- Лекото изпращане към моста (v2.4.83): sha256 на последната пълна снимка
  -- (без generated/activation/requestResults), моментът ѝ (ISO) и обявените от
  -- моста features (JSON масив, напр. ["gzip","unchanged"]; NULL = по стария начин).
  online_last_hash       TEXT,
  online_last_full       TEXT,
  online_bridge_features TEXT
);
INSERT OR IGNORE INTO settings (id) VALUES (1);

CREATE INDEX IF NOT EXISTS idx_books_title    ON books(title);
CREATE INDEX IF NOT EXISTS idx_books_author   ON books(author);
CREATE INDEX IF NOT EXISTS idx_books_category ON books(category_id);
CREATE INDEX IF NOT EXISTS idx_books_status   ON books(status);
-- „Постъпления" прави по две корелирани подзаявки на партида точно по това поле;
-- без индекса измерено 1317 ms за 400 партиди при 15 000 книги, с него — 9 ms.
CREATE INDEX IF NOT EXISTS idx_books_acquisition ON books(acquisition_id);
CREATE INDEX IF NOT EXISTS idx_readers_name   ON readers(name);
CREATE INDEX IF NOT EXISTS idx_loans_reader   ON loans(reader_id);
CREATE INDEX IF NOT EXISTS idx_loans_book     ON loans(book_id);
CREATE INDEX IF NOT EXISTS idx_loans_open     ON loans(date_in);
-- v2.4.31 (производителност): годишните справки и таблото броят заеманията по
-- година на заемане — с индекс и BETWEEN вместо substr(date_out,1,4) пълното
-- сканиране на 100 000 реда става търсене по интервал (измерено 27 ms → под 1 ms).
CREATE INDEX IF NOT EXISTS idx_loans_date_out ON loans(date_out);
-- Отворените заемания на читател (гише, списък с читатели, лимит на документи).
CREATE INDEX IF NOT EXISTS idx_loans_reader_open ON loans(reader_id, date_in);
-- Постъпилите през годината (табло, справки, КДБФ) — по дата на вписване.
CREATE INDEX IF NOT EXISTS idx_books_register_date ON books(register_date);

-- Начални категории — по образец на „Вид документ“ от inventar-biblioteka.html.
-- Кодът е вътрешният, непроменлив ключ (виж коментара при CREATE TABLE categories):
-- по него Дневникът намира реда на Раздел Б и инвентирането на периодика намира
-- вида си, независимо как библиотекарят е преименувал самите етикети.
INSERT OR IGNORE INTO categories (name, code) VALUES
  ('книга', 'book'), ('продължаващо издание', 'periodical'), ('графично издание', 'graphic'),
  ('картографско издание', 'cartographic'), ('нотно издание', 'music'), ('аудиодокумент', 'audio'),
  ('видеодокумент', 'video'), ('електронен документ', 'electronic'), ('патент/стандарт', 'patent'), ('друго', 'other');

/* ============================================================================
   КРАЕВЕДСКИ МОДУЛИ
   Аналитично описание, персоналии и летопис. Това са данните, които никоя друга
   библиотека няма и никой не може да ги достави отвън — създават се тук.
   ============================================================================ */

-- Аналитично описание: статии в периодични издания и части от книги.
-- Източникът може да сочи към запис във фонда (периодично издание или книга),
-- или да е описан свободно, когато изданието не е налично в библиотеката.
CREATE TABLE IF NOT EXISTS analytics (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  title         TEXT NOT NULL,
  subtitle      TEXT,
  author        TEXT,
  source_kind   TEXT DEFAULT 'периодика',   -- периодика | книга | друго
  periodical_id INTEGER REFERENCES periodicals(id) ON DELETE SET NULL,
  book_id       INTEGER REFERENCES books(id) ON DELETE SET NULL,
  source_text   TEXT,                        -- когато източникът не е във фонда
  year          TEXT,
  issue         TEXT,                        -- брой / № на свитъка
  issue_date    TEXT,
  pages         TEXT,                        -- напр. „12 – 14“
  udk           TEXT,
  keywords      TEXT,
  annotation    TEXT,
  is_local      INTEGER DEFAULT 1,           -- краеведски материал
  note          TEXT,
  created_at    TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_analytics_year  ON analytics(year);
CREATE INDEX IF NOT EXISTS idx_analytics_title ON analytics(title);
CREATE INDEX IF NOT EXISTS idx_analytics_local ON analytics(is_local);

-- Персоналии: видни местни жители и дейци.
CREATE TABLE IF NOT EXISTS persons (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  name         TEXT NOT NULL,                -- Фамилия, Име Бащино
  alt_names    TEXT,                         -- псевдоними и други изписвания
  birth_date   TEXT,
  birth_place  TEXT,
  death_date   TEXT,
  death_place  TEXT,
  activity     TEXT,                         -- с какво е известен, накратко
  bio          TEXT,                         -- биографична справка
  awards       TEXT,
  sources      TEXT,                         -- откъде са сведенията
  photo        TEXT,                         -- снимка, data URI
  note         TEXT,
  created_at   TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_persons_name ON persons(name);

-- Летопис: хронологични записи за дейността на читалището.
CREATE TABLE IF NOT EXISTS chronicle (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  year         TEXT NOT NULL,
  date         TEXT,                         -- пълна дата, ако е известна
  title        TEXT NOT NULL,
  body         TEXT,
  category     TEXT,                         -- читалище | библиотека | самодейност | дарение | строителство | друго
  participants TEXT,
  sources      TEXT,
  photo        TEXT,                         -- снимка, data URI
  note         TEXT,
  created_at   TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_chronicle_year ON chronicle(year);

-- Връзки между краеведските записи и фонда. Една таблица за всички посоки:
-- персоналия → книга/статия/летопис, летопис → книга/статия/персоналия.
CREATE TABLE IF NOT EXISTS links (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  from_kind  TEXT NOT NULL,                  -- персона | летопис
  from_id    INTEGER NOT NULL,
  to_kind    TEXT NOT NULL,                  -- книга | статия | летопис | персона | периодика
  to_id      INTEGER NOT NULL,
  note       TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_links_from ON links(from_kind, from_id);
CREATE INDEX IF NOT EXISTS idx_links_to   ON links(to_kind, to_id);
