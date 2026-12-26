# Промени / Changelog

Всяко издание по-долу съответства на git таг `vX.Y.Z`. Текстът тук се
показва автоматично в описанието на съответното GitHub Release
(`.github/workflows/podpisano-izdanie.yml`). По-старите версии (преди
v1.13.7) не са описани тук в детайли — вижте историята на commit-ите в
GitHub за пълни подробности.

Each entry below corresponds to a git tag `vX.Y.Z`. This text is copied
automatically into the matching GitHub Release description. Versions before
v1.13.7 are not documented here in detail — see the GitHub commit history
for full detail.

## v2.5.0

**BG:** **Първото издание с цифров подпис.** Инсталаторът, деинсталаторът, `InvLib.exe`, модулът на
базата и всеки друг изпълним файл в пакета са подписани със сертификат за отворен код на Certum —
издател **„Open Source Developer Plamen Hristov“**. Изданията до v2.4.97 са неподписани; номерът
2.5.0 отделя едните от другите.

- **Smart App Control в Windows 11** спира файлове без подпис („Smart App Control blocked an app that
  may be unsafe“). В това издание такива няма. Ако при вас Windows вече спира InvLib, програмата не
  може да се обнови сама: изтеглете този инсталатор и го пуснете — **данните остават**.
- **SmartScreen** може още да пита при ново издание, докато го опознае: „More info“ → проверете
  издателя → „Run anyway“. Ако пише „Unknown publisher“, файлът не е истинският.
- **Как се проверява:** десен бутон върху файла → „Свойства“ → „Цифрови подписи“.
- GitHub сглобява програмата, ключът стои в облака на Certum и авторът потвърждава всяко подписване.
  Изданието се публикува чак след проверка на всеки файл; неподписано не може да излезе по погрешка.

**Дневник:** бележката „·затв.“ на днешния ред, когато библиотеката днес е затворена, беше почти
невидима в изгледа „Модерна светла“. Вече се чете.

Базата не се променя. Съобщенията на програмата, наръчникът (1.1 и 14.1) и страницата за подписа
(`CODE_SIGNING_POLICY.md`) са обновени.

**Проверено:** `npm run test:all` — и 8-те проверки минават: **2 732 теста в UTC и 2 732 в Europe/Sofia, 0 неуспешни, 1 пропуснат** (преди: 2 723). Целият път на подписа е минат на истински Windows — със самоиздаден сертификат при всяка промяна и веднъж с истинския ключ: и 21-те изпълними файла с валиден подпис. Не е проверено на компютър с включен Smart App Control.

**EN:** **The first digitally signed release.** The installer, the uninstaller, `InvLib.exe`, the
database module and every other executable in the package are signed with a Certum open-source code
signing certificate — publisher **"Open Source Developer Plamen Hristov"**. Releases up to v2.4.97 are
unsigned; the number 2.5.0 marks the change.

- **Smart App Control (Windows 11)** blocks unsigned files; this release has none. If Windows already
  blocks InvLib on your computer it cannot update itself: download this installer and run it — **your
  data stays**.
- **SmartScreen** may still ask about a new release: "More info" → check the publisher → "Run anyway".
  If it says "Unknown publisher", the file is not genuine.
- GitHub builds the program, the key stays in Certum's cloud and the author confirms every signing. A
  release is published only after every file has been verified.

**Diary:** the "·затв." note on today's row, on a day the library is closed, was almost invisible in
the light "Modern" theme; it is readable now. The database is unchanged.

**Tested:** `npm run test:all` — all 8 checks pass: **2,732 tests in UTC and 2,732 in Europe/Sofia, 0 failed, 1 skipped** (before: 2,723). The full signing path was run on real Windows, once with the real key: all 21 executables carry a valid signature. Not verified on a computer with Smart App Control turned on.

## v2.4.97

**BG:** **Падащото меню „Категория“ в картона на читателя вече не заобикаля „Смени категорията“.**
Дотук то сменяше категорията при „Запиши“ без нито една от проверките на бутона — дете на 9 години
ставаше „възрастен“, а възрастен ставаше „дете до 14 г.“ без гарант и без съгласие на родител.
- **От „дете до 14 г.“** — само през „Смени категорията“. Менюто се връща и предлага прозореца
  (ако детето е навършило 14 г.) или казва първо да се впише датата на раждане. Обработчикът отказва
  такава смяна и от всеки друг път.
- **Към „дете до 14 г.“** — само при дата на раждане, по която читателят още няма 14 г., отбелязано
  съгласие на родител/настойник и вписан гарант.
- **Между другите категории** — свободно, но преди записа програмата казва разликата в правилата за
  обслужване и дали читателят държи повече документи, отколкото позволява новата категория. Смяната и
  разликата остават в одитната следа. Нов канал `readers:categoryPreview`.

Наръчникът (раздел 2.8а) е допълнен.

**Проверено:** `npm run test:all` — и 8-те проверки минават: **2 723 теста в UTC и 2 723 в Europe/Sofia, 0 неуспешни, 1 пропуснат** (преди: 2 718). Новите тестове са в `test/kategoria-v2496.test.js` (5): обработчикът (от детската, към детската, между другите) и екранът (менюто се връща, въпрос с разликата в правилата, „Отказ“ не записва).

**EN:** **The "Category" drop-down on the reader card no longer bypasses "Change category".** It used
to change the category on "Save" without any of the checks. Now: from "child under 14" only through
"Change category" (the drop-down reverts and offers the dialog; the handler refuses it on every path);
to "child under 14" only with a birth date under 14, parental consent and a guarantor; between other
categories freely, but the screen first shows the change in loan rules and whether the reader holds
more items than allowed, and the audit trail records it.

**Tested:** `npm run test:all` — all 8 checks pass: **2,723 tests in UTC and 2,723 in Europe/Sofia, 0 failed, 1 skipped** (before: 2,718). New tests in `test/kategoria-v2496.test.js` (5).

## v2.4.96

**BG:** **Седем неща, взети от прегледа на новото в Koha 26.05 и 26.11: дете, навършило 14 г.,
касов отчет за деня, регистър на напомнянията (и напомняне в приложението), бележки за качеството в
картона на книгата, сигнатура и отдел в списъка на липсите, какво отива навън при търсене по ISBN и
„Покажи паролата“.** Всяко е пренесено към нашите правила (Наредба № 3, ЗЗЛД/ОРЗД, евро), не е
преписано — номерата на Koha са в скоби, за справка.

> **Споделена база на няколко компютъра:** това издание вдига версията на базата
> (миграция 20). Обновете **всички** работни места — по-старата версия отказва да
> отвори вече обновена база, за да не я повреди. Миграцията добавя към регистъра на
> напомнянията текста на писмото, служителя и канала „приложение“, а към редовете в
> читателската сметка — служителя, който ги е записал. Заварените напомняния и
> плащания остават без текст и без служител (програмата го казва така, не измисля).
> Вписаното досега не се променя.

**Дете, навършило 14 години** (Koha 26.05, bug 41814; 26.11, bug 42112). Читател в категория
„дете до 14 г.“, който по датата на раждане вече е навършил 14 г., се вижда: на таблото (плочка
**„Навършили 14 г.: N“** — и в класическото, и в новото), с филтър **„навършили 14 г.“** в
„Читатели“ и с бележка в картона. Децата без дата на раждане се броят отделно — за тях не може да се
провери. Роден на 29 февруари навършва на 28 февруари в невисокосна година; броенето е по
местната дата. Бутонът **„Смени категорията“** в картона показва правилата на новата категория (срок,
брой документи, продължения), иска изричен избор за онлайн достъпа (остава или се отменя —
съгласието за него е дал родителят), отбелязва съгласието по чл. 47, ал. 2 само ако читателят се е
подписал сам и оставя гаранта (или го маха по ваш избор). Казва и последиците: без собствено
съгласие гишето ще откаже заемане, а писмото по чл. 43 вече отива до самия читател. В одитната
следа остава един ред „преди → след“. **Нищо не се сменя само.** Отпечатаният картон иска подписа на
родителя само за категорията „дете до 14 г.“ — дотук го искаше винаги, щом в картона има гарант.

**Касов отчет за деня или периода** (Koha 26.11 cash-up, bugs 33501, 40445). Всеки ред в
читателската сметка пази служителя от лентата горе; квитанцията и известието носят името му под
„Библиотекар“. Прозорецът „Плащане“ казва на чие име се записват парите и предупреждава, ако не е
избран служител (с бутон „Избери служител“). Нова справка **„Готови справки“ → „Касов отчет за
период“** — по подразбиране днес, с „От дата“, „До дата“ и бутон „Днес“: всяко плащане (час, № на
квитанцията, читател, сума, служител, за какво), сбор **по служител** и **по вид** (забава,
обезщетение за изгубен документ, обезщетение, годишна такса, друго, аванс — по същото правило
„най-старото задължение първо“ като сметката), анулираните квитанции в периода с причината и кой ги
е приел, и отделна бележка за плащанията без служител („неизвестен служител“ — записани преди
v2.4.96 или при празна лента). Разпечатката завършва с „Приети по документи“, „Преброени в касата“,
„Разлика“ и подписи „Касиер“ и „Приел“. Отчет, чиито сборове не се връзват, не се връща.

**Регистър на напомнянията и напомняне в приложението** (Koha 26.11, bug 33260). Всяко напомняне —
отпечатано, изпратено по имейл, копирано или за SMS — пази **текста точно както е тръгнал** и
служителя. „Просрочени“ → **„Регистър на напомнянията“**: последните 30 дни (и 90 дни, година,
всички), филтър по читател и канал; дата и час, читател, степен, канал, документи, служител.
„Преглед“ показва записания текст, а **„Отпечатай отново“** го печата дословно с „КОПИЕ на
напомняне от …“ — копието не е ново напомняне (влиза в одитната следа, не в регистъра). За
заварените редове без текст програмата казва „текстът не е пазен“ и предлага „Сглоби ново писмо с
днешните данни“ — то е ново напомняне. **„Изпрати и в приложението“** (само за читател с онлайн
достъп — съгласие и ПИН — и при включен онлайн достъп) праща същия текст като лично съобщение в
мобилното приложение и го вписва с канал „приложение“; таблото го брои като изпратено напомняне.
Писмо над 2 000 знака се съкращава по документи („… и още N“), сумата и подписът остават, и екранът
го казва. „Забрави (ОРЗД)“ и „Изтрий“ трият и текста (а името на заличения — и от чужди писма, където
е родител), анонимизирането трие напомнянията на вече изтрити читатели, а „Пълен износ“ при
заключена защита не изнася текста.

**Бележки за качеството в картона на книгата** (Koha 26.11, bug 43025). Лента най-отгоре в картона:
няма УДК; няма цена (не и при дарение с изрично обявена нулева стойност); няма авторски знак;
латиница в сигнатурата или в знака (когато записът е на кирилица); нечетима или бъдеща дата на
вписване; без партида. Всеки ред казва какво да се направи и има бутон **„Към полето“**. Важните
(засягат КДБФ) са отбелязани. Отчисленият документ получава само бележките за датата и партидата.
След „Запиши“ програмата казва кое е поправено и кое остава. Правилата са същите като в „Проверка на
данните“, където има и нова находка
„… записа имат бележки за качеството на описанието“.

**Сигнатура и отдел в списъка на липсите** (Koha 26.05, bugs 38946, 41126). Протоколът от
инвентаризация и прозорецът след приключване изреждат липсващите с колони **„Сигнатура“**
(попълнената, иначе УДК + авторски знак) и **„Отдел“**, в реда на рафта — по отдел, после по
сигнатура, числата като числа („В 9“ преди „В 84“). Така преди акта по чл. 30, т. 6 се обикалят
рафтовете, вместо да се търси по инвентарен номер. Броят, стойността и „ОБЩО“ не се сменят;
протоколът се побира на A4 и подписите не остават сами.

**Какво отива навън при търсене по ISBN** (Koha 26.11, bug 30759). Под бутона „Търси“ стои: навън
отива само ISBN — към Google Books и Open Library, а при „SRU…“ към сървъра от „Настройки“ (по
подразбиране Library of Congress) — без данни за читатели и без името на библиотеката.

**„Покажи паролата“** (Koha 26.05, bug 24949). Око до всяко поле за парола — десетте в „Настройки“ и
прозорците за отключване на защитата, ръчното криптирано копие и възстановяването от него.
Екранният четец го чете „Покажи паролата“/„Скрий паролата“, работи с клавиатура, не изпраща формата,
а паролата се скрива отново при затваряне на прозореца. Контрастът е проверен във всички стилове.

**Работа в локална мрежа — девет подобрения при обща база.** Всичко работи само когато базата е в
мрежова папка; самостоятелният компютър не вижда разлика.
1. **Копие и на всеки компютър:** дневното копие се пази и на диска на всеки свързан компютър
   („backups-obshta-baza“, последните 14 дни) — и когато друг компютър го е направил.
2. **Прекъсната връзка:** индикатор в лявата лента и лента „Връзката … е прекъсната“; програмата
   проверява на 20 s и казва, когато се върне. Вместо „disk I/O error“ — изречение; ако действие не е
   завършило, след връщането се предлага рестарт.
3. **Промени от друг компютър:** „Друг компютър записа промени: „Нов документ“ — инв. № 513 (Мария)“ и
   бутон „Обнови екрана“; таблото се опреснява само. Собствените записи не се броят.
4. **„Провери мрежовата папка“:** облачна ли е, скорост на запис и четене, работи ли заключването.
   При избор на облачна папка (OneDrive, Google Drive, Dropbox) за базата програмата предупреждава и
   иска изричен избор.
5. **Свързани компютри:** „Настройки“ → „Работа в мрежа“ ги изрежда (служител, версия, дълга операция).
   Преди възстановяване от копие, изтриване на всички данни и „Инсталирай и рестартирай“ се пита.
6. **Защита от презаписване** и за „Настройки“, шаблоните, партидите, периодиката и номенклатурите.
   Непипнатият „Следващ инвентарен номер“ вече не се връща назад от стара форма.
7. **Обновяване:** въпрос, преди новата версия да обнови общата база, ако работят компютри със стара;
   изтегленото обновление се копира в „invlib-obnovyavane“ в общата папка; стара програма, отворена
   по време на обновяването, спира да записва и казва защо.
8. **Онлайн каталогът от един компютър:** „Само от този компютър“ — другите не пишат и не публикуват
   автоматично (бутоните в „Онлайн каталог“ работят навсякъде).
9. **„Изчаква се базата данни…“:** при действие, което чака друг компютър, с това кой какво прави
   („Компютърът PC-2 (Мария) прави „внос на данни“ от 14:02“); същото и в съобщението при „заета база“.

**Инвентарният номер при два компютъра.** Ако двама отворят „Нов документ“ едновременно, формите
предлагат един и същ номер. Който запише втори, вече не получава отказ: щом номерът е непипнатото
предложение на програмата, книгата се вписва под **следващия свободен номер** (без дупка в
поредицата) и прозорец казва новия номер — с напомняне да се поправи, ако е написан върху книгата.
Важи и за „Запиши и нов“ и „+ Още екземпляр“. Ръчно въведен зает номер продължава да се отказва.
В дневника остава кой номер е бил предложен и кой е взет.

**Сайт на разработчика.** „Настройки“ → „Помощ и обратна връзка“ показва под сайта на програмата
и **сайта на разработчика — phdigital.eu**. Натам водят и знакът на разработчика под картата и в
лявата лента. Отваря се в браузъра на компютъра. Пропуска се само точно този адрес, както при
invlib.com: близки адреси (http, поддомейн, с добавки) не стигат до браузъра.

**Подготовка за цифров подпис (Smart App Control в Windows 11).** От тази версия сглобяването може
да подпише **всеки** изпълним файл, не само инсталатора: самата програма, деинсталатора, приставките
на инсталатора, библиотеките на Chromium, `elevate.exe` и модула на базата данни. Двата излишни
`.node` файла вече не влизат в пакета. Подготвени са два пътя — Azure Artifact Signing и SignPath
Foundation (безплатен за проекти с отворен код; кандидатстването е подадено). Докато подписът не
бъде одобрен, изданията **остават неподписани** и Smart App Control може да ги спира. Как да се
провери и какво да се направи — в наръчника, 14.1. Нищо в работата на програмата не се променя.

**Остава.** Падащото меню „Категория“ в картона още сменя категорията **без** бележките на „Смени
категорията“ (правилата, онлайн достъпа, съгласието и гаранта). За дете, навършило 14 г., ползвайте
бутона „Смени категорията“.

**Проверено:** `npm run test:all` — и 8-те проверки минават: **2 718 теста в UTC и 2 718 в Europe/Sofia, 0 неуспешни, 1 пропуснат** (преди: 2 636); мутационна проверка — **104 мутации, всички уловени** (5 изключени като равностойни, с обяснение; контролната минава). Новите тестове са в дванадесет файла `test/*-v2496.test.js` —
по един за основите (миграция 20), читателите, касата, напомнянията, фонда, местната дата (тестове в часова зона, в която местният ден се различава от UTC), сглобяването, подписа, връзката към сайта на разработчика инвентарния номер при два компютъра и работата в мрежа (два файла). Схемата е 20.

**EN:** **Seven things taken from a review of what is new in Koha 26.05 and 26.11: a child who has
turned 14, a cash report for the day, a register of reminders (and a reminder in the app),
quality notes on the book record, call number and department in the missing list, what leaves the
computer on an ISBN search, and "Show password".** Each is adapted to our rules (Regulation No. 3,
GDPR, euro); Koha bug numbers are given for reference.

> **Shared database on several computers:** this release raises the database version
> (migration 20). Update **all** workstations — an older version refuses to open an
> already upgraded database so as not to damage it. The migration adds the letter text,
> the employee and an "app" channel to the reminder register, and the employee to account
> lines. Existing reminders and payments stay without text or employee, and the program
> says so. Nothing already recorded changes.

- **Turned 14** (Koha 26.05 bug 41814; 26.11 bug 42112): a "child under 14" whose birth date says
  14 is shown on the dashboard ("Turned 14: N"), by a Readers filter and on the card (children
  without a birth date are counted apart; 29 February counts on 28 February). **"Change category"**
  shows the new rules, asks explicitly about online access, records art. 47 (2) consent only if the
  reader signed personally, keeps or removes the guarantor, and logs one "before → after" audit
  line. Nothing changes by itself. The printed card asks for a parent's signature only for the
  "child under 14" category.
- **Cash report** (Koha 26.11 cash-up, bugs 33501, 40445): every account line keeps the employee;
  receipts and notices show the name under "Librarian"; the payment dialog says who the payment is
  recorded for. **Ready reports → "Cash report for a period"** (today by default): each payment, totals
  by employee and by type (same oldest-debt-first rule as the account), voided receipts with reason,
  payments with no employee listed apart; the printout ends with received / counted / difference
  and cashier / receiver signatures.
- **Reminder register** (Koha 26.11 bug 33260): every reminder keeps the exact text and the employee.
  **Overdue → "Reminder register"** (last 30 days, filter by reader and channel), "View", "Print again"
  as a marked COPY (not a new reminder); old rows without text say so and offer a new letter with
  today's data. **"Send to the app too"** for readers with online access sends the same text as a
  personal message (over 2,000 characters it is shortened by documents, keeping the sum and
  signature). GDPR "Forget" and Delete remove the text; anonymisation removes reminders of deleted
  readers; full export with protection locked omits it.
- **Quality notes on the book record** (Koha 26.11 bug 43025): missing UDC, price, author mark, Latin
  letters in the call number or mark, unreadable or future accession date, no batch — each with
  "Go to field"; after saving, what was fixed and what remains. Same rules as the data check.
- **Missing list with call number and department** (Koha 26.05 bugs 38946, 41126): the stocktaking
  protocol and the closing dialog list missing items in shelf order. Totals are unchanged; the
  protocol fits A4.
- **ISBN search privacy note** (Koha 26.11 bug 30759): only the ISBN goes to Google Books, Open
  Library or the SRU server — no reader data and no library name.
- **Show password** (Koha 26.05 bug 24949): an eye button on every password field, keyboard and
  screen-reader friendly; the password is hidden again when the dialog closes.

- **Local network — nine improvements for a shared database** (nothing changes on a single computer):
  (1) every computer also keeps the daily backup on its own disk (last 14 days); (2) a side-bar
  indicator and a banner when the network folder stops answering, a plain message instead of "disk
  I/O error", and a restart offer afterwards; (3) "Another computer saved changes …" with "Refresh";
  the dashboard refreshes itself; (4) "Check the network folder" (cloud folder, speed, file locking),
  and choosing a cloud folder for the database asks for an explicit decision; (5) a list of connected
  computers, and a question before restore, wipe and "Install and restart"; (6) overwrite protection
  for settings, templates, batches, periodicals and authorised values — an untouched "next inventory
  number" no longer goes back; (7) a question before upgrading the shared database while older
  versions are connected, the installer is copied to the shared folder, and an older copy that is
  running stops writing; (8) one computer can be chosen to write and publish the online catalogue;
  (9) "Waiting for the database…" naming who is doing what.
- **Inventory number on two computers:** when two people open "New document" at once, the second
  save no longer fails. If the number was the program's untouched suggestion, the book gets the
  **next free number** (no gap) and a dialog says so, with a reminder to correct the number written
  in the book. A taken number typed by hand is still refused. The audit log records both numbers.
- **Developer website:** Settings → "Help and feedback" now links to **phdigital.eu**, and so does
  the developer mark there and in the side bar. It opens in the system browser. Only that exact
  address is allowed through, as with invlib.com.
- **Code signing preparation (Smart App Control in Windows 11):** the build can now sign **every**
  executable file, not only the installer (the app, the uninstaller, the installer plug-ins, the
  Chromium DLLs, `elevate.exe` and the database module). Two stray `.node` files are no longer
  packaged. Azure Artifact Signing and SignPath Foundation are both wired up. Until signing is
  approved, releases **remain unsigned**. See handbook section 14.1.

**Still open:** the "Category" drop-down on the reader card still changes the category without the
"Change category" checks — use the button for a child who has turned 14.

**Tested:** `npm run test:all` — all 8 checks pass: **2,718 tests in UTC and 2,718 in Europe/Sofia, 0 failed, 1 skipped** (before: 2,636); mutation testing — **104 mutants, all killed** (5 excluded as equivalent, with reasons; the control passes). New tests in twelve `test/*-v2496.test.js` files. Schema 20.

## v2.4.95

**BG:** **Нова визуална система: четири стила, тъмна тема, лични настройки за размер и анимации,
ново табло и изглед „Плочки“ в „Книги“.** Версията на базата не се вдига; структурата на базата,
записите, инвентарните номера, вносът и износът, резервните копия и връзката с main процеса не са
пипани.

- **„Настройки“ → „Програма“ → „Външен вид“: четири стила** — карти с умалено копие на екрана,
  описание, бутон „Избери“ и отметка „✓ Избрана“. Изборът се прилага веднага, без да се губи
  написаното в другите раздели, и се пази в базата (важи за всички компютри при споделена база).
  - **Класическа** — досегашният вид и седемте му цветови гами. Съществуващите инсталации остават
    на него и на досегашната си гама; картата „Класическа“ връща гамата отпреди пробата.
  - **Модерна светла** (тема 8) — виолетово-сини акценти, заоблени карти, меки сенки, безсерифен шрифт.
  - **Тъмна** (тема 9) — тъмна хартия, светло мастило, тъмни родни контроли. Печатът, прегледът преди
    печат и мострите на етикети и карти остават бели с тъмно мастило.
  - **Системна** — всеки компютър следва светлия/тъмния режим на Windows и сменя на живо.
- **„На този компютър“** (не в базата): размер на интерфейса (Компактен/Стандартен/Просторен), размер
  на текста (Нормален/Едър/Много едър) и анимации (включени/изключени).
- **Ново табло в новите стилове:** приветствена лента (поздрав, дата, работен/затворен ден, бързи
  връзки) и ред „Годината в цифри“ — най-четени, връщане в срок, фондът по отдели — от същите данни
  като „Справки и статистика“. Класическото табло е непроменено.
- **„Книги“ → „Таблица / Плочки“** в новите стилове: същите документи като карти с ивица в цвета на
  главния клас по УДК (без корици и без картинки отвън); отметките, груповата редакция и менюто „⋯“
  работят и там.
- **Под капака:** формата на новите стилове е отделена от цветовете (`html[data-shape="modern"]`) и
  е изцяло под `:where(...)` и само за екрана — не надделява над по-специфичните правила и не стига до
  печата. Наръчникът (1.5) е обновен.

**Проверено:** `npm run test:all` минава; `node --test` — **2616 теста, 0 неуспешни** (преди: 2593).
Нов тест в истински Chromium `test/temi-chromium.test.js` (и в CI): контрастът по WCAG AA на всеки
видим текст по всичките 24 екрана, 15 прозореца и известията за „Модерна светла“ и „Тъмна“, белият
печат в тъмната тема, „Системна“ при смяна на режима, размерът и текстът, изключените анимации и
плочките. Нов `test/stil-moderna.test.js` (22 теста): правилата на формата, контрастът на градиентите
и на тъмната палитра, поправените места с бял фон, картите в „Външен вид“, личните настройки, таблото
и плочките. Контролна проба: премахната поправка за тъмната тема → тестът пада с 1,03:1.

**EN:** **New visual system: four styles, a dark theme, per-computer size and motion settings, a new
dashboard and a "Tiles" view in Books.** No database schema change; records, inventory numbers,
import/export, backups and the main-process API are untouched.

- **Settings → Program → Appearance: four styles** with preview cards. **Classic** keeps the current
  look and its seven colour palettes (existing installs stay on it); **Modern Light** (theme 8);
  **Dark** (theme 9) — printing, print preview, labels and reader cards stay white; **System** follows
  the Windows light/dark mode live.
- **On this computer** (not stored in the database): interface density, text size and animations.
- **New dashboard in the new styles:** a welcome bar and a "Year in numbers" row (most read, on-time
  returns, fund by department) from the existing statistics query. The classic dashboard is unchanged.
- **Books → Table / Tiles** in the new styles: the same rows as cards, coloured by the main UDC class
  (no covers, no remote images); selection, bulk edit and the row menu keep working.

**Tested:** `npm run test:all` passes; **2616 tests, 0 failures** (was 2593), including a new real
Chromium test that checks WCAG AA contrast of every visible text on all 24 screens, 15 dialogs and the
toasts for both new themes.

## v2.4.94

**BG:** **Страницата на онлайн каталога е обща за всички библиотеки.** Версията на базата не се
вдига; нищо в данните не се променя.

- **В `site/page-katalog.html` вече няма данни на конкретна библиотека.** Махнати са вградените
  име, населено място и адрес на читалището, адресът на сайта, четирите адреса към хранилището в
  GitHub и трите демонстрационни записа. Плочката „Краезнание — Яворец и Габровско“ е просто
  „Краезнание“.
- **Една настройка в началото на страницата** — потребител, хранилище и клон в GitHub
  (`{"ghUser":"…","ghRepo":"…","ghBranch":"main"}`). Адресите към каталога се сглобяват от нея;
  стойностите се проверяват (само букви, цифри и тирета), тоест не могат да изведат страницата към
  друг адрес. Ненастроена страница казва какво да се попълни и не тегли нищо.
- **Името и мястото идват от каталога.** `katalog.json` носи и „Организация“ (`org`) от
  „Настройки“; страницата показва `org` (иначе името на библиотеката) и `place` в заглавието, под
  него и във футъра, и сглобява от тях данните за търсачките. При смяна на името страницата не
  се поставя наново.
- **„Онлайн каталог“ → „Страница за сайта…“** записва готовата страница с попълнени хранилище и
  клон (и заглавие с името на библиотеката) — за поставяне в редактора на сайта без пипане на код.
- **Без демо записи.** Ако каталогът временно не се зарежда и в браузъра няма запазено копие,
  страницата казва това и дава диагностика, вместо да показва три чужди книги.

**Проверено:** `npm run test:all` минава; `node --test` — **2593 теста, 0 неуспешни** (преди: 2586).
Нов тест `test/stranitsa-v2494.test.js`: в шаблона няма данни на библиотека; генераторът попълва
настройката и заглавието (екранирано) и отказва невалидни имена; ненастроена страница не тегли нищо;
настроена тегли от своето хранилище и показва името и мястото от `katalog.json`; име с HTML не се
изпълнява. Пробна сглобка: шаблонът е в `resources/page-katalog.html`, а генераторът го намира и
попълва от пакетираната програма. Тестовете на сайта (8 сценария; изгледът при 15 000 екземпляра)
минават срещу настроения шаблон.

**За Яворец:** след обновяването натиснете веднъж „Страница за сайта…“ и поставете новата страница в
Page Editor — старата продължава да работи, докато не я смените.

**EN:** **The public catalogue page is now a template for any library.** `site/page-katalog.html`
no longer contains any library's name, place, site URL, GitHub repository or demo records. A single
config block at the top (`ghUser`, `ghRepo`, `ghBranch`, validated) builds the source URLs; the
library name and place come from `katalog.json` (now including `org`). "Online catalogue" → "Page
for the website…" saves the page pre-filled from the program's settings. An unconfigured page says
what to fill in; with no data and no cache it says so instead of showing demo books.

**Verified:** `npm run test:all` passes; `node --test` — **2593 tests, 0 failed** (was 2586).

## v2.4.93

**BG:** **Когато Windows блокира програмата, тя го казва вярно.** Версията на базата не се вдига.

- На нов компютър с Windows 11 програмата не тръгна: „An Application Control policy has blocked this
  file … better_sqlite3.node“. Това е „Интелигентен контрол на приложенията“ (Smart App Control) —
  Windows спира модула за базата, защото програмата не е подписана с цифров сертификат. Базата не е
  докосната.
- Програмата обаче показваше диалога за **заключена база** („ползва се от друг компютър, затворете
  другите работни места“): проверката за „locked“ намираше думата „b**locked**“. Сега има отделен
  диалог — какво е спряло програмата, че базата е наред, къде се вижда настройката в Windows и че
  изключването ѝ не може да се върне без преинсталиране.
- Наръчникът, 14.1 — нов подраздел за тази грешка.

**Проверено:** `npm run test:all` минава; `node --test` — **2586 теста, 0 неуспешни** (преди: 2584).
Нов тест `test/blokiran-modul-v2493.test.js`: истинският `main.js` в отделен процес с модул на
базата, който хвърля точно тази грешка — и какво казва диалогът; заключената база пази своя диалог.

**Известно:** самата блокировка остава, докато инсталаторът не е подписан — тази версия поправя
съобщението, не причината.

**EN:** **When Windows blocks the app, the app now says so.** On a new Windows 11 PC, Smart App
Control blocked the unsigned native database module (`better_sqlite3.node`). The app showed the
"database is locked by another computer" dialog because the check for "locked" matched "b**locked**".
There is now a dedicated dialog (what was blocked, the database is fine, where the Windows setting
is, and that turning it off cannot be undone without a reset). The block itself remains until the
installer is code-signed.

**Verified:** `npm run test:all` passes; `node --test` — **2586 tests, 0 failed** (was 2584).

## v2.4.92

**BG:** **Проверка на защитите.** Програмата беше пусната в истински Electron 43 с истинския
`main.js` и от екранния слой беше опитано онова, което би опитал чужд код, попаднал там. Отделно
бяха прегледани всички 3 400 вмъквания на стойности в HTML и обработчиците в главния процес.
Версията на базата не се вдига; нищо в данните не се променя.

- **Екранният слой не чете файлове от компютъра.** Страницата е `file://`, а там правилото
  „само от себе си“ значи всеки локален файл: `fetch('file:///…')`, XMLHttpRequest и `<iframe>`
  четяха произволен файл (проверено в истински Electron). Сега са забранени (`connect-src`,
  `frame-src`, `worker-src`, `media-src` са `'none'`) — програмата не ползва нито едно от тях.
- **Разрешенията се отказват.** Electron по подразбиране одобрява камера, микрофон, местоположение,
  известия, USB. Сега — всичко отказано освен копирането в клипборда (бутоните „Копирай“).
- **Пясъчникът е изричен** и за двата прозореца; аварийният прозорец за възстановяване получи
  правила за съдържанието и забрана за навигация (нямаше).
- **Electron 43.2.0 → 43.9.0** (известни уязвимости в 43.0–43.8) и `js-yaml` 4.3.2. Зависимостите на
  самата програма са без известни уязвимости (`npm audit --omit=dev`: 0).
- **Две неекранирани вмъквания.** Годината в „Аналитично описание“ (свободен текст) влизаше в
  страницата като HTML, щом се избере във филтъра; датата от кеширан `katalog.json` — в публичната
  страница, когато живите източници не отговарят. И двете са затворени; функцията за дати `bg()`
  вече екранира резултата си.
- **Тайните не излизат.** Ключът за онлайн достъпа, кодът за активиране и хешовете на ПИН-овете на
  читателите излизаха в чист вид в „Пълен износ“; ключът се подаваше и към екрана. Вече не.
- **Защитата на ЕГН не се „изключва“ тихо.** Ако солта и проверителят бъдат изтрити от базата, докато
  в нея има криптирани стойности, новите ЕГН се записваха в чист текст, а „Задай парола“ криптираше
  повторно вече криптираното (и го правеше невъзстановимо). Сега програмата отказва и казва защо.
- **Мостът за онлайн достъп.** Смяна на адреса с друг сървър иска и неговия ключ — записаният ключ
  (и снимката с читателите) не тръгват към нов адрес.
- **Скриптът за изключенията в антивирусната** не приема път с типографска единична кавичка
  (PowerShell я чете като край на низа — а файлът се пуска като администратор) и корен на диск.
- **Внос от Excel и търсене по ISBN.** Повреден `.xlsx` можеше да замрази програмата за минути или
  да заеме гигабайти памет (колона „ZZZZZ1“, тагове без затварящ, два записа към едни и същи данни);
  отговор от интернет се четеше без таван. Разборът вече е линеен и с тавани.

**Проверено:** `npm run test:all` минава; `node --test` — **2584 теста, 0 неуспешни** (преди: 2568).
Нов тест `test/zashtiti-v2492.test.js` (16 проверки); тестовете за двете вмъквания падат без
поправката. В истински Electron след поправките: четенето на файл с fetch/XHR/iframe — отказано;
`eval` — отказан; нищо не излиза към интернет (fetch, изображение, WebSocket, скрипт, iframe);
`window.open` и навигацията — отказани; копирането в клипборда работи; програмата се зарежда.

**Известно и неотстранено (иска решение):** публикуването на каталога пуска `git` в папка, чието
място идва от базата и чиято настройка се приема на доверие; няма вход с парола за служителите;
обновяванията не се проверяват с цифров подпис (инсталаторът е неподписан).

**EN:** **A review of the program's defences.** The app was run in real Electron 43 with the real
`main.js` and probed from the renderer; all ~3,400 HTML interpolations and the main-process handlers
were reviewed. No schema or data change.

- The renderer can no longer read local files (`fetch('file:///…')`, XHR and `<iframe>` did work on
  the `file://` page); CSP now sets `connect-src`, `frame-src`, `worker-src`, `media-src` to `'none'`.
- All permission requests are denied except clipboard write; the sandbox is explicit; the emergency
  restore window got a CSP and navigation guards.
- Electron 43.2.0 → 43.9.0 and js-yaml 4.3.2; `npm audit --omit=dev` reports 0.
- Two unescaped sinks fixed (analytics year filter; cached `generated` date on the public page).
- The bridge upload key, activation code and reader PIN hashes no longer leak into the full export
  or to the renderer; PII protection refuses to silently downgrade when its settings are removed;
  changing the bridge host requires its key; the AV-exclusions script rejects typographic quotes
  and drive roots; XLSX import and ISBN lookups are bounded and linear.

**Verified:** `npm run test:all` passes; `node --test` — **2584 tests, 0 failed** (was 2568).

## v2.4.91

**BG:** **Инсталаторът — пак по-малък (само българските и английските езици на Chromium).** Версията
на базата не се вдига; нищо в програмата и данните не се променя.

- Във v2.4.90 всички езици бяха върнати, защото Kaspersky маркираше инсталатора в VirusTotal
  (`not-a-virus:HEUR:NetTool.Win32.TryCloud.gen`, 1 от 65). Проверката показа, че причината не е в
  пакета: Kaspersky маркира и v2.4.90 с всички езици, а при повторен анализ на 30.11.2026 — и стария
  **v2.4.87**, който на 21.10 беше чист. Тоест откритието идва от ново евристично правило на
  Kaspersky (категория „не е вирус“), а сигналът за лъжлива тревога се подава до Kaspersky.
- Затова ограничението до `bg` и `en-US` се връща: инсталаторът пада от около 103 на около 95 MB.
- Потокът за VirusTotal вече може да сканира и избрано по-старо издание (`tag`) — точно така беше
  направено сравнението с v2.4.87.

**Проверено:** `npm run test:all` минава; `node --test` — **2568 теста, 0 неуспешни**.

**EN:** **A smaller installer again (Bulgarian and English Chromium locales only).** v2.4.90 restored
all locales because Kaspersky flagged the installer; Kaspersky however also flags v2.4.90 and, on a
re-analysis on 30 Nov 2026, the old v2.4.87 that was clean on 21 Oct — so the detection comes from a
new Kaspersky heuristic, not from the package. The `bg`/`en-US` restriction is back (~103 → ~95 MB).
The VirusTotal workflow can now scan a chosen older release (`tag`).

**Verified:** `npm run test:all` passes; `node --test` — **2568 tests, 0 failed**.

## v2.4.90

**BG:** **Всички езици на Chromium — обратно в инсталатора.** Версията на базата не се вдига; нищо в
програмата и данните не се променя.

- От v2.4.88 инсталаторът носеше само българските и английските езикови файлове на Chromium.
  Оттогава **Kaspersky** го маркира в VirusTotal като `not-a-virus:HEUR:NetTool.Win32.TryCloud.gen`
  (1 от 65; евристика от категорията „не е вирус“), докато v2.4.87 със същите зависимости и всички
  езици беше чист. Ограничението на езиците се маха: инсталаторът отново е около 113 MB, но не бива
  да тревожи антивирусна при изтегляне. Изключването на изходния код на SQLite и на неизползваните
  части на четеца за баркодове остава.
- Отчетът на VirusTotal в изданието казва и коя програма е маркирала файла, и с какво име (от
  v2.4.89) — така резултатът на тази версия се вижда направо в описанието ѝ.

**Проверено:** `npm run test:all` минава; `node --test` — **2568 теста, 0 неуспешни**.
`test/obnovyavane-v2488.test.js` вече пази, че ограничението на езиците не се връща незабелязано.

**EN:** **All Chromium locales are back in the installer.** Since v2.4.88 the installer shipped only
the Bulgarian and English locale files, and Kaspersky flagged it on VirusTotal as
`not-a-virus:HEUR:NetTool.Win32.TryCloud.gen` (1 of 65, a "not-a-virus" heuristic), while v2.4.87 with
the same dependencies and all locales was clean. The locale restriction is removed (the installer is
~113 MB again); excluding the SQLite sources and unused barcode-reader parts stays.

**Verified:** `npm run test:all` passes; `node --test` — **2568 tests, 0 failed**.

## v2.4.89

**BG:** **Томът и страниците — и в онлайн каталога.** Версията на базата не се вдига; нищо в
данните не се променя.

- **`katalog.json` носи тома и страниците.** Полетата „Том / част“ и „Страници“ от картата на
  книгата излизат като ключове `vol` и `pg` — само когато са попълнени, без излишни интервали.
  Дотук генераторът изобщо не ги теглеше от базата.
- **На страницата на сайта всеки том е отделен запис.** „Събрани съчинения, т. 2“ стои отделно от
  „т. 1“ и има своя наличност — дотук всички томове на едно заглавие се сливаха в един запис и
  читателят не виждаше дали точно нужният му том е на рафта. Томът стои след заглавието (в
  списъка, в картата, на рафтовете, на корицата без снимка), а картата на записа има редове „Том /
  част“ и „Страници“. Число се показва като „т. 2“ и „320 с.“; всичко друго („ч. 3“, „XII, 288“) —
  както е вписано. Стар `katalog.json` без новите ключове се показва както досега; стара страница
  новите ключове просто подминава.
- **За да се види на сайта**, `site/page-katalog.html` трябва да се постави наново в Page Editor —
  `katalog.json` носи полетата веднага. Наръчникът, 8.6 — бележка.

**Проверено:** `npm run test:all` минава (проверка на типовете + тестовете в UTC и в
Europe/Sofia + страницата на каталога при 15 000 екземпляра); `node --test` — **2568 теста, 0
неуспешни** (преди: 2566). Нов тест `test/katalog-tom-v2489.test.js`: истинският `main.js` пише
`vol`/`pg` само за попълнените (и без интервали), а страницата в jsdom показва всеки том като
отделен запис със своя наличност и картата — тома и страниците.

**EN:** **Volume and pages — in the online catalogue too.** The database version is not raised;
nothing in the data changes.

- **`katalog.json` carries the volume and pages** as `vol` and `pg`, only when filled in and
  trimmed. The generator did not read them from the database before.
- **On the website every volume is its own record** with its own availability ("Collected works,
  vol. 2" is separate from vol. 1). The volume follows the title everywhere; the record card shows
  "Volume / part" and "Pages". Older catalogue files and older pages keep working.
- **To see it on the website**, paste `site/page-katalog.html` into the Page Editor again.

**Verified:** `npm run test:all` passes; `node --test` — **2568 tests, 0 failed** (was 2566).

## v2.4.88

**BG:** **По-бързи големи таблици, естествена подредба, по-малък инсталатор.** Версията на базата
не се вдига; нищо в данните не се променя.

- **Големите таблици се отварят около 2,5 пъти по-бързо.** „Книги“, „Читатели“, „Инвентарна
  книга“, „Просрочени“, аналитичното описание, летописът, персоналиите, постъпленията, МЗС и
  кардексът на периодиката чертаят по **100 реда** наведнъж (бяха 300). Измерено в истински
  Chromium при 4 пъти забавен процесор (като по-слаб библиотечен компютър) и 15 000 книги:
  „Книги“ се отваря за **212 ms (беше 508)**, „Читатели“ — **217 (565)**, „Инвентарна книга“ —
  **239 (529)**.
- **Следващите редове идват сами.** Щом превъртите до края на таблицата, следващата порция се
  зарежда без щракване — както в списъците на телефона. Бутонът „Покажи още“ остава (за
  клавиатурата и екранния четец), таванът от 3 000 реда — също.
- **Аналитично описание: „част 2“ преди „част 10“.** Поредица статии („Яворец през вековете,
  част 1, 2 … 12“) излизаше като „част 1, 10, 11, 12, 2…“. Сега числата в заглавието се сравняват
  като числа, а буквите — по българската азбука; годината остава първият ключ. И на екрана, и в
  разпечатката.
- **По-малък инсталатор.** Програмата носи само българските и английските езикови файлове на
  Chromium (бяха над 50 езика), без изходния код на SQLite и без неизползваните части на четеца
  за баркодове.
- **Проверките.** Тестовете в истински Chromium (печат в PDF, оформление, известия, работен ден на
  гишето, баркодовете на етикетите, самозареждането) вече вървят в CI — отделна задача, която пада,
  ако някой от тях бъде пропуснат заради липсващ инструмент. Действията на GitHub са на версии с
  Node 24. Два трепкащи теста са стабилизирани: щракването изчаква закъснелия прозорец, а
  съобщенията на програмата при стартиране вече не объркват изпълнителя на тестовете.

**Проверено:** `npm run test:all` минава (проверка на типовете + тестовете в UTC и в
Europe/Sofia + страницата на каталога); `node --test` — **2566 теста, 0 неуспешни** (преди: 2557).
Нови тестове: `test/obnovyavane-v2488.test.js` (порцията и самозареждането, подредбата, файловете
на инсталатора, задачата в CI, версиите на действията, изчакването и тихото стартиране) и
`test/samozarezhdane-chromium.test.js` (в Chromium: превъртането до края зарежда следващите 100
реда — в „Книги“ и „Читатели“, без дублирани редове). Пробна сглобка на програмата: езиците са
`bg` и `en-US`, а четецът за телефона се намира в пакета.

**EN:** **Faster big tables, natural sorting, a smaller installer.** The database version is not
raised; nothing in the data changes.

- **Big tables open about 2.5× faster.** Books, Readers, Inventory register, Overdue, analytic
  entries, chronicle, persons, acquisitions, ILL and the periodical kardex now draw **100 rows** at a
  time (was 300). Measured in real Chromium with a 4× throttled CPU and 15,000 books: Books opens
  in **212 ms (was 508)**, Readers **217 (565)**, Inventory register **239 (529)**.
- **The next rows load by themselves.** Scrolling to the end of a table loads the next page with no
  click, like lists on a phone. The "Show more" button stays (keyboard, screen reader), and so does
  the 3,000-row cap.
- **Analytic entries: "part 2" before "part 10".** Numbers in titles now compare as numbers and
  letters follow the Bulgarian alphabet; the year stays the first key. On screen and in print.
- **Smaller installer.** Only the Bulgarian and English Chromium locale files (was 50+), no SQLite
  source code and no unused parts of the barcode reader.
- **Checks.** The real-Chromium tests now run in CI as a separate job that fails if any of them is
  skipped for a missing tool. GitHub actions moved to Node 24 versions. Two flaky tests were
  stabilised (clicks wait for a late dialog; start-up messages no longer confuse the test runner).

**Verified:** `npm run test:all` passes; `node --test` — **2566 tests, 0 failed** (was 2557).

## v2.4.87

**BG:** **Всичко, което се печата — прегледано лист по лист.** Версията на базата не се вдига;
нищо в данните не се променя.

- **Как беше проверено.** Истинските екрани в Chromium, свързани с истинската програма, с голяма
  база: 125 документа с дълги заглавия и УДК, 30 читатели, 24 просрочени заемания, акт с 55
  документа, инвентаризация с 60 липсващи, месец в Дневника, периодика, краезнание. Всяка разпечатка —
  **35 документа, 76 листа** — беше отпечатана в PDF по пътя на „Запази PDF…“ и проверена
  автоматично: текст отвъд ръба на листа, застъпен текст, „undefined/null/NaN“, почти празен последен
  лист. После всеки лист беше прегледан и с очи.
  - Документите: КДБФ (трите части), инвентарната книга, Дневникът (А и Б), актът за дарение,
    протоколът без първичен документ, актът за отчисляване (и анулиран), протоколът от
    инвентаризация, разписката, квитанцията и известието за начисление, читателският картон,
    картите (една и всички, и на лист), напомнителните писма, МЗС (изходяща и входяща),
    аналитичното описание, летописът, персоналиите, абонаментният списък и картонът на изданието,
    етикетите за фонда и сигнатурните (всички и диапазон, на лист Avery L7160) и всичките 6
    готови справки.
- **Сумата и номерът не се късат на два реда.** В тясна колона „7.59 € / 14.84 лв.“ се разпадаше
  на четири реда — „€“ отделно от числото — и всеки ред на инвентарната книга ставаше четири реда
  висок: 125 вписвания излизаха на **13 листа, сега на 9**. И „№ 1 / 2026“ в заглавие — „2026“
  сам на втори ред. Поправено на едно място (`doPrint`), за всички документи; текстът на документа
  е дума по дума същият.
- **Ред от таблица не се разкъсва между два листа** (инвентарната книга: „11.29 € /“ на единия
  лист, „лв.“ на другия).
- **Записът не се разкъсва** в персоналиите, аналитичното описание и летописа — последният ред на
  запис стоеше сам на следващия лист, до подписите. Годината в летописа не остава сама в дъното.
- **Читателски картон на дете:** текстът казваше, че подписва родителят, а редът гласеше „Подпис
  на читателя“. Сега — „Подпис на родителя/настойника“.
- **Част № 2 на КДБФ и справката за фонда, отпечатани през годината**, казват, че годината не е
  приключила и числата са към деня на печата („към 31.12.“ по образеца остава).
- Наръчникът, 9.3 — бележка за подредбата на листа.

**Проверено:** `npm run test:all` минава (проверка на типовете + тестовете в UTC и в
Europe/Sofia + страницата на каталога); `node --test` — **2554 теста, 0 неуспешни** (преди: 2548).
Нов тест `test/pechat-v2487.test.js`: сумите и номерата (и че текстът, атрибутите, `<style>` и
`<svg>` не се пипат), че `doPrint` минава през тях, правилата за ред/запис/година, бележката за
текущата година, подписът на картона за дете, и в Chromium — че в тясна колона всяка сума е на един
ред, а клетката — най-много два.

**EN:** **Everything that is printed — reviewed sheet by sheet.** The database version is not
raised; nothing in the data changes.

- **How it was checked.** The real screens in Chromium, wired to the real program, with a large
  database (125 documents with long titles and UDC, 30 readers, 24 overdue loans, an act with 55
  documents, an inventory with 60 missing, a month of the Daily log, periodicals, local history).
  Every printout — **35 documents, 76 sheets** — was printed to PDF through the "Save PDF…" path and
  checked automatically (text beyond the sheet edge, overlapping text, "undefined/null/NaN", an
  almost empty last sheet), then every sheet was also reviewed by eye.
- **Amounts and numbers no longer break across two lines.** In a narrow column
  "7.59 € / 14.84 лв." fell apart into four lines ("€" separated from the number), making every
  inventory book row four lines tall: 125 entries took **13 sheets, now 9**. Likewise "№ 1 / 2026"
  in a title. Fixed in one place (`doPrint`) for all documents; the document text is unchanged.
- **A table row is not split across two sheets.**
- **An entry is not split** in the persons, analytical description and chronicle lists — the last
  line of an entry used to stand alone on the next sheet next to the signatures.
- **A child's reader card:** the signature line now reads "Signature of the parent/guardian".
- **KDBF Part 2 and the fund report printed during the year** state that the year is not closed and
  the figures are as of the print date ("as of 31.12." per the template stays).
- Handbook, 9.3 — a note on sheet layout.

**Verified:** `npm run test:all` passes (type check + the suite in UTC and in Europe/Sofia + the
catalog page); `node --test` — **2554 tests, 0 failed** (before: 2548). New test
`test/pechat-v2487.test.js`.

## v2.4.86

**BG:** **Цялостна проверка на работата: известията вече наистина не пречат на бутоните; тестовете
не се чупят с времето.** Версията на базата не се вдига; нищо в данните не се променя.

- **Поправка: известията и бутоните под тях.** Защитата от v2.4.69 правеше самото известие
  „прозрачно“ за мишката, но щракването падаше в кутията около известията — и тя го хващаше.
  В истинския прозорец предупреждението горе в центъра покриваше „+ Нова книга“ и бутоните на
  гишето и те не отговаряха, докато то не изчезне. Сега и горните, и долните известия пропускат
  щракването навсякъде, освен върху **×**. Намерено при пълен работен ден в истински Chromium
  (тестовете в jsdom нямат подредба на страницата и не можеха да го видят).
- **Как беше проверено.**
  - Работен ден на гишето в истински Chromium, от празна база, само през екрана: първо пускане
    и служител, 4 читатели, 5 книги, заемане по баркод и по инв. №, резервация и заделяне при
    връщане със забава, продължение от „Просрочени“, годишна такса, плащане и квитанция,
    партида и КДБФ, акт за отчисляване, Дневник, справки и печат, резервно копие (отваря се и е
    цяло), проверка на данните, одитна следа, всичките 24 раздела — 16 от 16 стъпки, без грешка
    в екрана. Остава като постоянен тест.
  - Инвентаризация с телефон: изкуствена камера с 15 етикета — 14 номера за 35 s без повторения,
    внос, протокол, приложението без интернет.
  - Печатът в истински Chromium (етикети Avery, карти, подписи на един лист, страниците на
    Дневника): 16 проверки, които дотук се пропускаха, защото не намираха Chromium — всички минават;
    баркодовете от цял лист етикети се четат от два независими декодера.
  - **Целият набор тестове с изкуствен часовник** (libfaketime) на бъдещи дати до 29.02.2028.
- **Тестовете вече не се чупят с времето.** 22 тестови файла разчитаха на днешния ден:
  падежи и забави, които попадат на празник (Коледа, Великден, 1 и 6 май, 22 септември),
  дати като 14.03 на текущата година (през януари–март са „в бъдещето“ и програмата правилно ги
  отказва), актове от 2026 г., които през 2027 г. са от приключена година, „Остават 1 ден“ вместо
  „дни“. Без поправката CI щеше да почервенее около Коледа и почти непрекъснато през януари–март
  2027 г. — и да спре всяко издание. В програмата грешка не беше намерена: във всеки случай тя е
  постъпвала правилно. Попътно: тест, който от 2027 г. щеше да минава, без да проверява нищо,
  вече проверява; състезание при старта на таблото в два теста (падаше 4 от 8 пъти под
  натоварване) е премахнато.

**Проверено:** `npm run test:all` минава (проверка на типовете + тестовете в UTC и в
Europe/Sofia + страницата на каталога); `node --test` — **2548 теста, 0 неуспешни** (преди:
2545); целият набор и на 30.12.2026, 04.01.2027, 03.03.2027, 22.09.2027 и 29.02.2028 —
без неуспешен тест, освен петте, които под изкуствения часовник по необходимост грешат (два в Chromium и три, които сравняват времето на току-що записан файл с часовника). Нови тестове: `test/izvestiya-v2486.test.js` (CSS + Chromium: щракването през
известието стига до бутона; без поправката отива в контейнера), `test/raboten-den-chromium.test.js`
(работният ден по-горе).

**EN:** **Full working check: notifications really no longer block buttons; tests no longer break
over time.** The database version is not raised; nothing in the data changes.

- **Fix: notifications and the buttons under them.** The v2.4.69 protection made the toast itself
  click-through, but the click then fell into the toast container, which caught it. In the real
  window the warning at the top centre covered "+ New book" and the circulation desk buttons, and
  they did not respond until it disappeared. Now both containers let clicks through everywhere
  except on **×**. Found during a full working day in real Chromium (jsdom has no layout).
- **How it was checked.** A circulation working day in real Chromium from an empty database,
  through the screen only (first run, readers, books, loans by barcode and number, holds,
  overdue renewal, annual fee, payment and receipt, batch and KDBF, deaccession act, Daily log,
  reports and printing, backup, data check, audit trail, all 24 sections) — 16/16 steps, kept as
  a permanent test; phone inventory with a fake camera; 16 real-Chromium print checks that had
  been skipped because they could not find Chromium — all pass; the whole suite under a fake clock
  (libfaketime) on future dates up to 29.02.2028.
- **Tests no longer break over time.** 22 test files depended on today's date: due dates
  and lateness hitting holidays, dates such as 14 March of the current year (in the future in
  January–March, rightly refused by the program), acts from 2026 that are in a closed year in
  2027, "1 ден" vs "дни". Without the fix CI would have gone red around Christmas and almost
  continuously in January–March 2027, blocking every release. No program bug was found — in
  every case the program behaved correctly. Also: a test that would have passed from 2027 without
  checking anything now checks; a start-up race in two dashboard tests is removed.

**Verified:** `npm run test:all` passes (type check + the suite in UTC and in Europe/Sofia + the
catalog page); `node --test` — **2548 tests, 0 failed** (before: 2545); the whole suite also on
30.12.2026, 04.01.2027, 03.03.2027, 22.09.2027 and 29.02.2028 — no failures apart from the five that necessarily mislead under a fake clock (two in Chromium and three that compare a freshly written file's time with the clock). New tests:
`test/izvestiya-v2486.test.js`, `test/raboten-den-chromium.test.js`.

## v2.4.85

**BG:** **Онлайн каталог: отделен клон `katalog`, по-рядко и по-чисто публикуване.** Само за
библиотеки със свързан онлайн каталог (работна папка — `git clone` на хранилището). Версията на
базата не се вдига; нищо в данните не се променя.

- **Клонът `katalog`.** Всяко заемане и връщане сменя наличността в `katalog.json`, а програмата
  правеше `git commit` + `push` в `main` на всеки 5 минути — десетки commit-а на ден, всеки с
  пълната проверка в CI. Сега каталогът отива в клона **`katalog`**, който държи **само
  `katalog.json`** и е **един-единствен commit без родител**, подменян при всяко публикуване
  (`push --force`) — хранилището не расте. Commit-ът се сглобява с `git hash-object` →
  `git mktree` → `git commit-tree`, без да се пипа работната папка. Публичният адрес става
  `https://raw.githubusercontent.com/<потребител>/<хранилище>/katalog/katalog.json` (резервен:
  `https://cdn.jsdelivr.net/gh/<потребител>/<хранилище>@katalog/katalog.json`); екранът
  „Онлайн каталог“ показва точните адреси.
- **`main` — веднъж дневно.** За по-старите версии на сайта и на приложението `main` получава
  `katalog.json` при първото успешно публикуване за деня и **само ако съдържанието е различно**,
  с `[skip ci]` в съобщението. **Сайт, който още чете `…/main/katalog.json`, трябва да мине към
  новия адрес** — иначе наличността там изостава с до един ден.
- **Резервен път.** Ако GitHub откаже клона (права, защитени клонове, правила), програмата
  публикува по стария начин в `main`, казва го **веднъж** в одитната следа и опитва клона отново
  на следващия ден. Отказан достъп (изтекъл токен) не е отказан клон и не превключва нищо.
- **Ритъм.** Промените по фонда (нова, редактирана, отчислена книга) — при следващия цикъл (до 5
  минути), както досега; **само наличност** (гишето) — **най-много веднъж на 30 минути**. Видът на
  промяната идва от отложения запис в main.js и стига до публикуването чак когато е записан във
  файла; промяна от друго работно място (неизвестен вид) излиза веднага.
- **Без промяна — без push.** Автоматичното публикуване сравнява каченото съдържание (blob) и не
  прави нищо, ако е същото; в `main` след „nothing to commit“ вече няма празен `git push`.
- **Без интернет — без поток от редове.** Одитната следа записва само прехода: спряло (с грешката,
  веднъж) и тръгнало отново. Докато не върви, опитите се разреждат: 5, 10, 20, 40 минути, после
  веднъж на час; червената бележка в „Онлайн каталог“ казва кога е следващият опит.
  „Публикувай в GitHub сега“ опитва веднага и връща нормалния ритъм.
- **Прекъснат git се почиства сам.** В началото на всяко публикуване: заключвания (`*.lock` в
  `.git` и под `.git/refs`), по-стари от 2 минути, се махат; започнат rebase/am/merge се
  прекратява (`--abort`). Дотук убит git (таймаут, спрян ток) спираше всички следващи публикувания.
- **Никакви прозорци за парола.** Всяка git команда върви с `GIT_TERMINAL_PROMPT=0` и
  `GCM_INTERACTIVE=never`. Отказан достъп (Authentication failed, 403, could not read Username)
  излиза със съобщение **„обновете достъпа до GitHub“** и точните стъпки.
- **Публикуване малко след пускане и при затваряне.** Първото публикуване е ~45 s след старта
  (дотук — след 5 минути). При затваряне непубликуваното се публикува във фонов режим, успоредно с
  изпращането към моста, с **таван 12 s** — копието и затварянето на базата не чакат повече, а
  недовършеният git се спира. Предупреждението при затваряне излиза **само ако** това публикуване
  не успее или не стигне до края.
- **CI.** `ci.yml` не се пуска за клона `katalog`, нито за push/PR, който сменя само
  `katalog.json`; commit-ите на програмата носят и `[skip ci]`. Другите workflow-и (издание по
  таг, страницата на скенера по свои пътища, VirusTotal след изданието) и без това не се пускаха.

**Проверено:** `npm run test:all` минава (проверка на типовете + тестовете в UTC и в
Europe/Sofia + страницата на каталога); `node --test` — **2545 теста, 0 неуспешни** (преди: 2534).
Нов тест `test/katalog-objava-v2485.test.js` — с истински git срещу локално „отдалечено“
хранилище: клонът `katalog` е един commit без родител само с `katalog.json`, подменян; `main` —
веднъж на ден и само при промяна; `[skip ci]`; без промяна — без push; отказан клон → `main`,
казано веднъж, и връщане към клона на следващия ден. С подставен git: променливите на средата на
всяка команда, съобщението при отказан достъп, почистването на заключвания и rebase/merge,
изчакването 5/10/20/40/60/60 минути и редовете в следата само при преход, 30-те минути за
наличността, публикуването при старт, при затваряне (успех, изтекъл таван, провал), пътят на
вида промяна в main.js и тригерите в ci.yml. Обновени: `handlers-catalog`, `katalog-v2471`
(сайтът чете `katalog`), `online-sync-v2483` (общото изчакване при затваряне).

**EN:** **Online catalogue: a separate `katalog` branch, rarer and cleaner publishing.** Only for
libraries with a connected online catalogue (working folder — a `git clone` of the repository).
The database version is not raised; nothing in the data changes.

- **The `katalog` branch.** Every loan and return changes availability in `katalog.json`, and the
  program made a `git commit` + `push` to `main` every 5 minutes — dozens of commits a day, each
  running the full CI suite. The catalogue now goes to the **`katalog`** branch, which holds
  **only `katalog.json`** as a **single parentless commit** replaced on every publish
  (`push --force`) — the repository does not grow. The commit is built with `git hash-object` →
  `git mktree` → `git commit-tree`, without touching the working copy. The public address becomes
  `https://raw.githubusercontent.com/<user>/<repo>/katalog/katalog.json` (fallback:
  `https://cdn.jsdelivr.net/gh/<user>/<repo>@katalog/katalog.json`); the "Online catalogue"
  screen shows the exact addresses.
- **`main` — once a day.** For older versions of the site and the app, `main` receives
  `katalog.json` on the first successful publish of the day and **only if the content differs**,
  with `[skip ci]` in the message. **A site still reading `…/main/katalog.json` must switch to the
  new address** — otherwise availability there lags by up to a day.
- **Fallback.** If GitHub refuses the branch (permissions, protected branches, rules), the program
  publishes the old way to `main`, says so **once** in the audit trail and retries the branch the
  next day. Denied access (expired token) is not a refused branch and switches nothing.
- **Cadence.** Fund changes (new, edited, withdrawn book) — on the next cycle (up to 5 minutes), as
  before; **availability only** (the desk) — **at most once every 30 minutes**. The kind of change
  comes from the deferred write in main.js and reaches publishing only once written to the file;
  a change from another workstation (unknown kind) goes out at once.
- **No change — no push.** Automatic publishing compares the uploaded content (blob) and does
  nothing if it is the same; in `main` there is no longer an empty `git push` after "nothing to commit".
- **Offline — no flood of rows.** The audit trail records only the transition: stopped (with the
  error, once) and working again. While failing, attempts back off: 5, 10, 20, 40 minutes, then
  hourly; the red note in "Online catalogue" says when the next attempt is. "Publish to GitHub
  now" tries at once and restores the normal cadence.
- **An interrupted git cleans up after itself.** At the start of every publish: locks (`*.lock` in
  `.git` and under `.git/refs`) older than 2 minutes are removed; an in-progress rebase/am/merge is
  aborted. Until now a killed git (timeout, power cut) stopped every later publish.
- **No password windows.** Every git command runs with `GIT_TERMINAL_PROMPT=0` and
  `GCM_INTERACTIVE=never`. Denied access (Authentication failed, 403, could not read Username)
  shows the message **"обновете достъпа до GitHub"** (update GitHub access) with exact steps.
- **Publishing soon after start and at quit.** The first publish is ~45 s after start (until now —
  after 5 minutes). At quit, unpublished changes are published in the background, in parallel with
  the bridge upload, with a **12 s cap** — backup and closing the database wait no longer, and an
  unfinished git is stopped. The quit warning appears **only if** that publish fails or does not finish.
- **CI.** `ci.yml` does not run for the `katalog` branch, nor for a push/PR changing only
  `katalog.json`; the program's commits also carry `[skip ci]`. The other workflows (release on
  tag, scanner page on its own paths, VirusTotal after a release) did not run anyway.

**Verified:** `npm run test:all` passes (type check + the suite in UTC and in Europe/Sofia + the
catalog page); `node --test` — **2545 tests, 0 failed** (before: 2534). New test
`test/katalog-objava-v2485.test.js` — with real git against a local "remote": the `katalog`
branch is one parentless commit with only `katalog.json`, replaced; `main` once a day and only on
change; `[skip ci]`; no change — no push; refused branch → `main`, said once, and back to the
branch the next day. With a stubbed git: environment variables on every command, the denied-access
message, cleaning locks and rebase/merge, the 5/10/20/40/60/60-minute back-off and audit rows only
on transitions, the 30 minutes for availability, publishing at start, at quit (success, cap
expired, failure), the change-kind path in main.js and the ci.yml triggers.

## v2.4.84

**BG:** **Цялостен преглед: достъпност, графика в движение, измерване на скоростта.**
Нищо в данните и в работата с програмата не се променя; версията на базата не се вдига.

- **Как беше проверено.** Всички раздели бяха отворени в истински Chromium с голяма база
  (400 книги, читатели, заемания), при процесор, забавен 4 пъти, във всяка от 7-те цветови
  теми, с автоматичната проверка за достъпност axe-core. Преди поправките тя намираше
  критични и сериозни пропуски; след тях — **нито един критичен, сериозен или дребен**
  в нито една тема. Остава само подредбата на заглавията в картите (умерено, виж по-долу).
- **Полетата във формите имат име.** Етикетът стоеше до полето, но не беше свързан с него —
  екранният четец (NVDA, Разказвач) казваше само „поле за текст“. Сега всяко поле, направено
  от общия помощник за форми (почти всички форми), и ръчно писаните (ISBN/ISSN, УДК, авторски
  знак, онлайн съобщение до читател, дневният формуляр на Дневника, списъците в Настройки,
  писмо/SMS в напомнянията) са свързани с етикета си; щракване върху етикета слага курсора в полето.
- **Падащите менюта имат име** (година, месец, справка, филтри, състояние на предложенията).
- **Колоните с бутони** имат заглавие „Действия“, невидимо на екрана, но прочитано от
  четеца; първата колона на годишната справка — „Период“, на Дневника — „Число“.
- **Отметките в „Книги“** („Избери инв. № …“, „Избери всички намерени“) и **всяка клетка на
  Дневника** („5 — Читалня“: ден и колона) имат име.
- **Широките таблици в „Готови справки“** се превъртат и от клавиатурата.
- **Скелет при зареждане.** Докато раздел се зарежда, на мястото му се вижда сив скелет на
  таблицата с бавен отблясък. Появява се след 0,15 s — бърз раздел изобщо не мига.
- **Движение при влизане в раздел** (под секунда): плочките с числата излизат една след друга,
  лентите на графиките растат, пръстените се затварят, стълбчетата на таблото се вдигат.
  Само при влизане, не при всяко пречертаване (сканиране, смяна на годината); само с
  transform/opacity — нищо не се размества. **При изключено „Показване на анимации“ в
  Windows** (Настройки → Достъпност → Визуални ефекти) нищо не се движи.
- **Независим преглед на кода** намери и беше поправено: скритият надпис „Действия“ в тесен
  прозорец разширяваше целия прозорец (излишни ленти за превъртане в четири раздела —
  проверено в Chromium преди и след); бързо „Статистика → Табло → Статистика“ спираше
  движението на второто влизане; точка на пръстена преди да тръгне.
- **Скорост — измерена, без промяна.** Разделите се отварят за 0,07–0,24 s при 4 пъти
  забавен процесор, стартът — около 0,8 s. Големите таблици (300 реда) — 0,74–0,87 s;
  почти цялото време е подреждането на таблицата от браузъра. Опитаните начини да се ускори
  (частично рисуване, заковани ширини на колоните) печелят 20–55 %, но рискуват общия механизъм
  за догрузване на редове, ползван от 11 раздела — оставени като възможност.

**Проверено:** `npm run test:all` минава (проверка на типовете + тестовете в UTC и в
Europe/Sofia + страницата на каталога); `node --test` — **2534 теста, 0 неуспешни** (преди: 2523).
Нов тест `test/dostapnost-v2484.test.js`: етикетите на fld() и на истинската форма „Нова книга“
(етикет без for не минава), всяко падащо меню в изгледите, етикет без for над поле, празните
заглавни клетки и котвата на скрития текст, имената в „Книги“ и Дневника, превъртащите се
таблици, скелетът, движението само при влизане и само без „намалено движение“, бързото
повторно влизане, пръстенът.

**EN:** **Full review: accessibility, motion graphics, speed measurement.**
Nothing changes in the data or in how the program is used; the database version is not raised.

- **How it was checked.** Every section was opened in real Chromium with a large database
  (400 books, readers, loans), with the CPU throttled 4×, in each of the 7 colour themes, with
  the axe-core accessibility checker. Before the fixes it found critical and serious issues;
  after them — **no critical, serious or minor issue** in any theme. Only the heading order in
  cards remains (moderate, see below).
- **Form fields have names.** The label stood next to the field but was not linked to it —
  a screen reader (NVDA, Narrator) only said "edit text". Now every field made by the shared
  form helper (almost every form) and the hand-written ones (ISBN/ISSN, UDC, author mark,
  online message to a reader, the Daily log day form, the lists in Settings, the reminder
  letter/SMS) are linked to their labels; clicking the label puts the cursor in the field.
- **Drop-down menus have names** (year, month, report, filters, suggestion status).
- **Button columns** have a header "Действия" (Actions), invisible on screen but read by the
  screen reader; the first column of the annual report is "Период", of the Daily log "Число".
- **Checkboxes in "Books"** and **every Daily log cell** ("5 — Читалня": day and column) have names.
- **Wide tables in "Ready reports"** can be scrolled from the keyboard.
- **Loading skeleton.** While a section loads, a grey table skeleton with a slow shimmer is
  shown. It appears after 0.15 s — a fast section does not flash at all.
- **Motion on entering a section** (under a second): number tiles come in one after another,
  chart bars grow, rings close, dashboard columns rise. Only on entering, not on every
  re-render (scanning, changing the year); transform/opacity only — nothing shifts. **With
  "Show animations" turned off in Windows** (Settings → Accessibility → Visual effects)
  nothing moves.
- **An independent code review** found, and these were fixed: the hidden "Действия" text in a
  narrow window widened the whole window (extra scrollbars in four sections — checked in
  Chromium before and after); a quick "Stats → Dashboard → Stats" stopped the second entry's
  motion; a dot on the ring before it starts.
- **Speed — measured, unchanged.** Sections open in 0.07–0.24 s with a 4× slower CPU, startup
  about 0.8 s. Large tables (300 rows) take 0.74–0.87 s; almost all of it is the browser's
  table layout. The approaches tried (partial painting, fixed column widths) gain 20–55 % but
  risk the shared row-loading mechanism used by 11 sections — left as an option.

**Verified:** `npm run test:all` passes (type check + the suite in UTC and in Europe/Sofia +
the catalog page); `node --test` — **2534 tests, 0 failed** (before: 2523). New test
`test/dostapnost-v2484.test.js`: labels of fld() and of the real "New book" form (a label
without `for` fails), every drop-down in the views, a label without `for` above a field, empty
header cells and the hidden text's anchor, names in "Books" and the Daily log, scrolling
tables, the skeleton, motion only on entering and only without "reduced motion", the quick
re-entry, the ring.

## v2.4.83

**BG:** **Онлайн достъп за читатели: по-леко и по-често изпращане към моста.** Само при
активиран онлайн достъп (код за активация) — за всяка друга библиотека програмата е същата
като досега. Версията на базата не се вдига. С днешния мост (без `features` в отговора)
изпращането е **точно както във v2.4.82**: пълна снимка, чист JSON, на 30 минути (единственото ново е полето `hash`, виж по-долу).

- **„Без промени“.** Програмата пази sha256 отпечатък на снимката (каноничен JSON с
  подредени ключове, без `generated`, `activation`, `requestResults` и самия `hash`). Ако мостът е обявил
  `"unchanged"`, отпечатъкът е същият като на последната пълна снимка и тя е отпреди по-малко
  от 6 часа, към моста отива само `{library, activation, unchanged: true, hash,
  requestResults}` — заявките на читателите („удължи“, „прочетено“) се обменят, а снимката
  не пътува. Пълна снимка има при всяка промяна, при стартиране, при „Изпрати сега“, поне
  веднъж на 6 часа и веднага, ако мостът отговори `needFull: true` (тя носи и отговорите на
  заявките от същото изпращане).
- **Отпечатъкът и в пълната снимка.** Всяка пълна снимка носи и поле `hash` — мостът го пази
  и отговаря с `needFull`, ако „без промени“ дойде с различен. Днешният мост полето го
  пренебрегва (взима само познатите полета).
- **Компресия.** Ако мостът е обявил `"gzip"`, тялото тръгва с `Content-Encoding: gzip` и
  `Content-Type: application/octet-stream` (не JSON — хостингът на моста иначе би го
  разчел сам; мостът отказва gzip + json с 415).
- **Таймер.** 10 минути, ако мостът поддържа „без промени“ (проверката е евтина), иначе 30.
- **Връщане назад без заклещване.** Отговор без `features` ги изчиства (следващото изпращане
  е по стария начин); ако мост, обявил ги, откаже тялото с 400/415/422, същото изпращане се
  повтаря веднага като пълна снимка без компресия. Смяна на адреса на моста или на ключа,
  активиране и деактивиране нулират запомненото.
- **При стартиране** — едно пълно изпращане около 8 секунди след пускането (да не се бори с
  отварянето на прозореца). **При затваряне** (и при „Инсталирай и рестартирай“) чакащото
  отложено изпращане тръгва веднага, а затварянето го чака най-много 5 секунди; без нищо
  чакащо затварянето е синхронно, както досега.
- **„Продължи“ на гишето** (`loans:extend`) вече насрочва изпращане — новият срок стига до
  приложението до около минута, а не чак при следващия таймер.
- **Настройки → Онлайн достъп:** „Последно изпратено“ е последната успешна връзка с моста;
  ако тя е била „без промени“, след нея стои „(без промени; последна пълна снимка: …)“.
- **Нови колони в `settings`:** `online_last_hash`, `online_last_full`,
  `online_bridge_features` — в `schema.sql` и идемпотентно в `main.js` (както останалите
  `online_*`), без вдигане на `user_version`.

**Проверено:** `npm run test:all` минава (проверка на типовете + поредицата в UTC и в
Europe/Sofia + страницата на каталога); `node --test` — **2523 теста, 0 неуспешни** (преди: 2500).
Нови тестове (`test/online-sync-v2483.test.js`): каноничният JSON и отпечатъкът (без
изключените полета, независим от реда на ключовете, стабилен върху непроменена база, сменя
се при заемане); пътят „без промени“ (тялото, 6-те часа, „Изпрати сега“, час в бъдещето);
`needFull` (пълна веднага, отговорите на заявките в нея, забравен отпечатък при неуспех);
мост без `features` — пълна снимка, JSON низ, 30 минути; само `"gzip"`; мост, върнат към
стара версия (без `features`, отказ 422); нулиране при смяна на адреса/ключа; изпращане при
стартиране; изчакване при затваряне (с таван и с вървящо изпращане); `loans:extend`
насрочва изпращане; свързването в `main.js`; бележката „без промени“ в Настройки.

**EN:** **Online reader access: lighter and more frequent syncing to the bridge.** Only with
online access activated (activation code) — for any other library the program is unchanged.
The database version is not raised. With today's bridge (no `features` in its response) the
sync is **exactly as in v2.4.82**: full snapshot, plain JSON, every 30 minutes (the only addition is the `hash` field, see below).

- **"Unchanged".** The program keeps a sha256 fingerprint of the snapshot (canonical JSON with
  sorted keys, without `generated`, `activation`, `requestResults` and `hash` itself). If the bridge has
  announced `"unchanged"`, the fingerprint equals that of the last full snapshot and that one
  is less than 6 hours old, only `{library, activation, unchanged: true, hash,
  requestResults}` is sent — readers' requests ("renew", "read") are still exchanged, the
  snapshot does not travel. A full snapshot goes on every change, at startup, on "Send now",
  at least every 6 hours, and immediately when the bridge answers `needFull: true` (it also
  carries the answers to the requests of the same exchange).
- **The fingerprint in the full snapshot too.** Every full snapshot also carries a `hash`
  field — the bridge stores it and answers `needFull` if an "unchanged" arrives with a
  different one. Today's bridge ignores the field (it takes only the fields it knows).
- **Compression.** If the bridge has announced `"gzip"`, the body is sent with
  `Content-Encoding: gzip` and `Content-Type: application/octet-stream` (not JSON — the
  bridge's hosting would otherwise parse it itself; the bridge rejects gzip + json with 415).
- **Timer.** 10 minutes when the bridge supports "unchanged" (the check is cheap), else 30.
- **Rolling back without getting stuck.** A response without `features` clears them (the next
  sync is the old way); if a bridge that announced them rejects the body with 400/415/422, the
  same sync is retried at once as a full uncompressed snapshot. Changing the bridge address or
  the upload key, activating and deactivating reset what was remembered.
- **At startup** — one full sync about 8 seconds after launch (so it does not compete with
  opening the window). **On quit** (and on "Install and restart") a pending debounced sync is
  sent at once and quitting waits for it at most 5 seconds; with nothing pending quitting is
  synchronous, as before.
- **"Renew" at the desk** (`loans:extend`) now schedules a sync — the new due date reaches the
  app within about a minute instead of at the next timer tick.
- **Settings → Online access:** "Last sent" is the last successful contact with the bridge; if
  it was "unchanged", it is followed by "(no changes; last full snapshot: …)".
- **New `settings` columns:** `online_last_hash`, `online_last_full`,
  `online_bridge_features` — in `schema.sql` and idempotently in `main.js` (like the other
  `online_*`), without raising `user_version`.

**Verified:** `npm run test:all` passes (type check + the suite in UTC and in Europe/Sofia +
the catalog page); `node --test` — **2523 tests, 0 failed** (before: 2500). New tests
(`test/online-sync-v2483.test.js`): canonical JSON and the fingerprint (excluded fields, key
order independence, stable on an unchanged database, changes on a loan); the "unchanged" path
(the body, the 6 hours, "Send now", a future timestamp); `needFull` (full at once, request
answers in it, fingerprint forgotten on failure); a bridge without `features` — full snapshot,
JSON string, 30 minutes; `"gzip"` only; a bridge rolled back (no `features`, 422 rejection);
reset on address/key change; startup sync; waiting on quit (with the cap and with a sync in
flight); `loans:extend` schedules a sync; the wiring in `main.js`; the "unchanged" note in
Settings.

## v2.4.82

**BG:** **Онлайн достъп за читатели: лични съобщения от библиотеката до читател.** Само при
активиран онлайн достъп (код за активация) — за всяка друга библиотека програмата е същата
като досега. Версията на базата не се вдига.

- **„Съобщения до читателя“ в картона на читателя.** Заглавие (по желание, до 120 знака),
  текст (до 2000 знака) и „Изпрати“; под тях — изпратените съобщения със състояние
  „Изпратено“ / „Прочетено на <дата>“ / „Оттеглено“ и бутон „Оттегли“ за неоттеглените.
  Съобщението стига до мобилното приложение до около минута, докато InvLib е отворен и има
  интернет, и се вижда само от този читател след вход с картата и ПИН-а. На читател без
  онлайн достъп (съгласие + ПИН) формата не се показва, а обработчикът отказва изпращането с
  ясна причина — той никога не би видял съобщението.
- **Нова таблица `reader_messages`** (в `schema.sql` и идемпотентно от
  `handlers/online-access.js` за база в обща мрежова папка, отворена от по-стара станция —
  същото правило като `online_request_results`). Оттеглянето не трие реда, а отбелязва
  `withdrawn_at`.
- **Снимката към моста** носи за всеки вече включен читател `messages` — най-новите първи,
  най-много 50, само неоттеглените и само от последните 180 дни (`messageId`, `title`,
  `text`, `at`, `readAt`).
- **Заявки „прочетено“ (`type: "messageRead"`).** Идват в същия масив `requests` като
  „удължи“ и минават през същите проверки (съгласие + ПИН + картата); `read_at` се записва
  веднъж (първият момент остава), отговорът `done` / `rejected` („съобщението не е
  намерено“ — чужд читател, чужда карта, чуждо или липсващо съобщение) тръгва веднага и се
  пази в `online_request_results` — повторно получена заявка получава същия отговор.
  Непознат вид заявка се отказва, както досега.
- **Одитна следа:** „Съобщение до читател“ и „Оттеглено съобщение до читател“ — с читателя,
  номера и заглавието, но **без текста** (той е в `reader_messages` и отпада с читателя).
  И двете действия са в списъка, който анонимизирането и заличаването по чл. 17 обезличават.
- **Лични данни:** изтриването на читател и заличаването по искане на читателя трият и
  неговите съобщения; „Анонимизиране“ трие съобщенията отпреди срока (броят влиза в „други
  записи“). „Изтриване на всички данни“ включва `reader_messages`.

**Проверено:** `npm run typecheck` минава; `node --test` — **2500 теста, 0 неуспешни** (преди: 2485).
Нови тестове: съобщенията в снимката — ред, таван 50, без оттеглените и по-старите от 180 дни,
база без таблицата (`test/online-access.test.js`); изпращане/оттегляне — отказ без онлайн
достъп, задължителен текст, таваните 120/2000, следата без текста, насроченото изпращане;
заявката `messageRead` — изпълнена, отказите (чужд читател/карта/съобщение), идемпотентност,
бъдещ момент от телефона, база без таблицата (`test/handlers-online-access.test.js`);
заличаване и анонимизиране (`test/handlers-gdpr.test.js`), изтриване на читател
(`test/handlers-readers.test.js`); екранът в картона (`test/saobshteniya-v2482.test.js`).

**EN:** **Online reader access: personal messages from the library to a reader.** Only with
online access activated (activation code) — for any other library the program is unchanged.
The database version is not raised.

- **"Messages to the reader" on the reader card.** Title (optional, up to 120 characters),
  text (up to 2000) and "Send"; below them the messages already sent, with the status
  "Sent" / "Read on <date>" / "Withdrawn" and a "Withdraw" button for those not yet withdrawn.
  A message reaches the mobile app within about a minute while InvLib is open and online,
  and only that reader sees it after logging in with card and PIN. For a reader without
  online access (consent + PIN) the form is not shown, and the handler refuses to send with a
  clear reason — the reader would never see it.
- **New table `reader_messages`** (in `schema.sql`, and created idempotently by
  `handlers/online-access.js` for a shared network database opened by an older station — the
  same rule as `online_request_results`). Withdrawing does not delete the row; it sets
  `withdrawn_at`.
- **The snapshot sent to the bridge** carries, for every reader already included,
  `messages` — newest first, at most 50, not withdrawn, from the last 180 days only
  (`messageId`, `title`, `text`, `at`, `readAt`).
- **"Read" requests (`type: "messageRead"`).** They arrive in the same `requests` array as
  "renew" and pass the same checks (consent + PIN + card); `read_at` is written once (the
  first moment stays), the `done` / `rejected` answer ("message not found" — another reader,
  another card, another reader's or a missing message) goes out at once and is stored in
  `online_request_results` — a request received again gets the same answer. Unknown request
  types are still rejected.
- **Audit trail:** "Съобщение до читател" and "Оттеглено съобщение до читател" — with the
  reader, the number and the title, but **without the text** (it lives in `reader_messages`
  and goes with the reader). Both actions are in the list that anonymisation and erasure under
  Art. 17 depersonalise.
- **Personal data:** deleting a reader and erasure at the reader's request also delete their
  messages; "Anonymise" deletes messages older than the cutoff (counted under "other
  records"). "Delete all data" includes `reader_messages`.

**Verified:** `npm run typecheck` passes; `node --test` — **2500 tests, 0 failed** (before: 2485). New
tests: messages in the snapshot — order, cap of 50, no withdrawn or older than 180 days, a
database without the table (`test/online-access.test.js`); send/withdraw — refusal without
online access, required text, the 120/2000 limits, the audit entry without the text, the
scheduled sync; the `messageRead` request — done, the rejections (other reader/card/message),
idempotency, a future timestamp from the phone, a database without the table
(`test/handlers-online-access.test.js`); erasure and anonymisation
(`test/handlers-gdpr.test.js`), reader deletion (`test/handlers-readers.test.js`); the
screen on the reader card (`test/saobshteniya-v2482.test.js`).

## v2.4.81

**BG:** **Онлайн достъп за читатели: история на заеманията, „Удължи“ от приложението и
ISBN в публичния каталог.** Всичко за мобилното приложение е само при активиран онлайн
достъп (код за активация) — за всяка друга библиотека програмата е същата като досега.
Версията на базата не се вдига.

- **Снимката към моста** носи за всеки вече включен читател `history` — до 200 приключени
  заемания (най-новите първи; документ и дати, нищо ново от картона), а всяко отворено
  заемане — `canRenew`: може ли читателят да го удължи от приложението. Преценката е
  СЪЩАТА врата, през която минава „Продължи“ на гишето (`renewGate` в
  `handlers/loans.js`): броят продължения по правилото за категорията, резервация от друг
  читател без свободна бройка. Просрочено заемане гишето продължава (и начислява
  забавата), приложението — не: обезщетение и наказание не се налагат без библиотекар.
- **Заявки „Удължи“.** Отговорът на моста при всяко изпращане носи заявките на читателите;
  всяка се проверява наново (заемането е негово, отворено, вратата го пуска) и се
  изпълнява точно както на гишето: нов срок от по-късната от двете дати + дните за
  продължение, до работен ден; `renewals + 1`; събитие „подновяване“; ред в одитната следа
  „Удължено от приложението“ с документа и читателя. Отказът е с кратка причина
  (достигнат максимален брой удължавания / книгата е запазена от друг читател / просрочена /
  не е намерена). Резултатите тръгват веднага с ново изпращане (`requestResults` + обновените
  заемания) и се пазят в новата таблица `online_request_results`, за да е обработката
  идемпотентна: повторно получена заявка получава същия отговор, без второ удължаване и без
  ново изпращане.
- **ISBN в `katalog.json`.** Сайтът и приложението чакаха ключ `i`, а товарът не го носеше
  изобщо: `books.isbn` съществува, но заявката за каталога не го теглеше и
  `publicBookFields` нямаше ключ за него — „празен ISBN за всяка книга“. Вече излиза
  нормализиран (само цифри и X), както го търси четецът на баркодове.

**Проверено:** `npm run typecheck` минава; `node --test` — **__N__ теста, 0 неуспешни**.
Нови тестове: снимката с `canRenew`, `history` (до 200, най-новите първи) и заявките на
моста (`test/online-access.test.js`); гишето (circ-rules, holds, calendar, loans)
регистрирано наистина и онлайн модулът през същата обвивка като в `main.js` —
`canRenew` по лимит/резервация/просрочено, изпълнена заявка със следа и незабавен отговор,
всички откази, идемпотентност, нищо без активация и без обвивка
(`test/handlers-online-access.test.js`); ISBN като `i` в `katalog.json`
(`test/main-catalog-norms.test.js`).

**EN:** **Online reader access: loan history, "Renew" from the app, and ISBN in the public
catalogue.** Everything for the mobile app runs only with online access activated
(activation code) — for any other library the program is unchanged. The database version is
not raised.

- **The snapshot sent to the bridge** carries, for every reader already included, `history` —
  up to 200 closed loans (newest first; document and dates only, nothing new from the card) —
  and for every open loan `canRenew`: whether the reader may renew it from the app. The
  decision is the SAME gate the desktop "Renew" goes through (`renewGate` in
  `handlers/loans.js`): the renewal count from the category rule, a hold by another reader with
  no free copy. An overdue loan the desk renews (charging the fine); the app does not —
  compensation and suspension are not imposed without a librarian.
- **"Renew" requests.** The bridge's reply to each sync carries the readers' requests; each is
  re-checked (the loan is theirs, open, and passes the gate) and executed exactly as at the
  desk: new due date from the later of the two dates + the extension days, moved to a working
  day; `renewals + 1`; a "renewal" event; an audit entry "Удължено от приложението" with the
  document and the reader. A rejection carries a short Bulgarian reason (max renewals reached /
  held by another reader / overdue / not found). Results go out at once in a follow-up sync
  (`requestResults` + the updated loans) and are stored in the new `online_request_results`
  table so processing is idempotent: a request received again gets the same answer, with no
  second renewal and no extra sync.
- **ISBN in `katalog.json`.** The site and the app expected an `i` key, but the payload never
  carried it: `books.isbn` exists, yet the catalogue query did not select it and
  `publicBookFields` had no key for it — "empty ISBN for every book". It is now exported
  normalised (digits and X only), as the barcode reader searches for it.

**Verified:** `npm run typecheck` passes; `node --test` — **__N__ tests, 0 failed**. New
tests: the snapshot with `canRenew`, `history` (up to 200, newest first) and the bridge's
requests (`test/online-access.test.js`); the real desk modules (circ-rules, holds, calendar,
loans) registered and the online module wired through the same wrapper as in `main.js` —
`canRenew` by limit/hold/overdue, an executed request with audit entry and immediate reply,
every rejection, idempotency, nothing without activation or without the wrapper
(`test/handlers-online-access.test.js`); ISBN as `i` in `katalog.json`
(`test/main-catalog-norms.test.js`).

## v2.4.80

**BG:** **Знакът на създателя — обратно в менюто; „Пламен Христов“ без прякора.** По искане
на автора в дъното на страничната лента отново стои знакът на разработчика, но без реда с
името и версията (той остава само в „Настройки“ — „Създадено от Пламен Христов · …“). На
корицата на наръчника (HTML и PDF), в README.md и в electron-app/README.md вече пише
„Пламен Христов“. Лицензът и свойствата на инсталатора не са променени. Версията на
базата не се вдига.

**Проверено:** `npm run test:all` — и 8-те проверки минават: **2 459 теста в UTC и 2 459 в Europe/Sofia, 0 неуспешни**. `test/logo-v2470.test.js` проверява знака в лентата без реда с
авторството и наръчника и README без прякора. В истински Chromium, свързан с истинския
главен процес: знакът стои под „Автоматичен запис“, „Настройки“ показват „Създадено от
Пламен Христов“; грешки в конзолата няма.

**EN:** **The creator's mark back in the menu; "Пламен Христов" without the nickname.** At
the author's request the developer mark is back at the bottom of the sidebar, without the
name and version line (that stays only in Settings — "Създадено от Пламен Христов · …").
The handbook cover (HTML and PDF), README.md and electron-app/README.md now read
"Пламен Христов". The licence and the installer properties are unchanged. The database
version is not raised.

**Verified:** `npm run test:all` — all 8 checks pass: **2,459 tests in UTC and 2,459 in Europe/Sofia, 0 failed**. `test/logo-v2470.test.js` checks the mark in the sidebar
without the authorship line, and the handbook and READMEs without the nickname. In real
Chromium wired to the real main process: the mark sits under the autosave indicator and
Settings show "Създадено от Пламен Христов"; no console errors.

## v2.4.79

**BG:** **Авторството — само в „Настройки“.** По искане на автора страничната лента с
менюто вече не носи знака на разработчика и реда „Създадено от …“ — тя е за работа.
В „Настройки“, най-долу, остават знакът и „Създадено от Пламен Христов · GPL-3.0-or-later
© 2026 · v<версия>“. Версията на базата не се вдига.

**Проверено:** `npm run test:all` — и 8-те проверки минават: **2 459 теста в UTC и 2 459 в Europe/Sofia, 0 неуспешни**. `test/logo-v2470.test.js` проверява, че лентата е без
авторството, а „Настройки“ — с „Създадено от Пламен Христов“. В истински Chromium,
свързан с истинския главен процес: лентата свършва с „Автоматичен запис“, а
„Настройки“ показват знака и реда с авторството; грешки в конзолата няма.

**EN:** **Authorship only in Settings.** At the author's request the sidebar no longer
shows the developer mark and the "Created by …" line — it is for work. Settings, at the
bottom, keep the mark and "Създадено от Пламен Христов · GPL-3.0-or-later © 2026 ·
v<version>". The database version is not raised.

**Verified:** `npm run test:all` — all 8 checks pass: **2,459 tests in UTC and 2,459 in Europe/Sofia, 0 failed**. `test/logo-v2470.test.js` checks the sidebar has no
authorship and Settings show "Създадено от Пламен Христов". In real Chromium wired to
the real main process: the sidebar ends with the autosave indicator and Settings show
the mark and the authorship line; no console errors.

## v2.4.78

**BG:** **Телефонът при инвентаризация: по-сигурно четене, „Изпрати“, списък на
проверката и приложение по https.** Версията на базата не се вдига.

Страницата за сканиране с телефон беше проверена в истински Chromium като телефон
(Pixel 5, изкуствена камера, истински етикет Code 39, axe-core, Lighthouse). Всяко
от намереното е поправено и проверено отново там.

**Поправки**
- **Два еднакви прочита подред.** Дотук номер влизаше от един кадър — отблясък,
  разчетен като друг валиден номер, ставаше „проверен“ чужд документ. Сега номерът
  се приема при два поредни прочита (около ¼ секунда).
- **ISBN не е етикет.** Баркодът от гърба на книгата (978/979…) влизаше с „успешен“
  бийп, етикетът оставаше несканиран, а книгата — „липсваща“. Сега се отказва с
  обяснение. ISBN и етикет в един кадър даваха 10 фалшиви „повторни“ за 6 секунди —
  сега всеки код в кадъра се приема веднъж. Махнати са ITF („къси“ прочитания) и QR.
- На бавен телефон четенията се трупаха (до 3 едновременно) — сега едно след друго.
- Спряла отвън камера и заключен екран вече се забелязват; камерата тръгва сама
  при връщане.
- Ако браузърът не дава памет на страницата, тя **го казва** — дотук списъкът
  изчезваше мълчаливо при презареждане.
- „Копирано!“ вече не се пише, когато телефонът е отказал копирането.
- „×“ и „Изчисти“ имат **„Отмени“**; „Изчисти“ казва, ако списъкът не е изпратен.
- Контраст на бутоните 5:1 (беше 4,4:1); махането на ред при 2 500 номера —
  38 ms вместо 664 ms на 4× по-бавен процесор. axe-core: 0 нарушения.

**Нови възможности**
- **„Изпрати“** — менюто за споделяне на телефона: файлът отива направо във Вайбър
  или пощата.
- **Екранът не загасва**, докато камерата чете; **фенерче** и **приближение**, където
  камерата ги поддържа.
- **Списък на проверката** — в отворената сесия „📋 Списък за телефона“ записва
  документите в обхвата ѝ (инв. №, баркод, заглавие, сигнатура; без лични данни).
  Телефонът показва заглавието на прочетения документ, предупреждава веднага за
  номер извън обхвата, брои „проверени X от N“ и показва несканираните по сигнатура.
  Списъкът носи „проверка #N“ и вносът пита, ако е за друга проверка.
- **Вграден четец** (zxing-wasm) за iPhone и телефони без услугите на Google
  (Huawei) — без нищо от интернет (Content-Security-Policy го забранява).
- **Приложение по https** — същата страница, публикувана в GitHub Pages
  (`…/yavorec-katalog/skener/`) с манифест и service worker: инсталира се на
  началния екран, работи без интернет, а живата камера тръгва (по https телефонът
  пита веднъж и помни). Програмата показва адреса като QR код. Еднократно в
  хранилището: Settings → Pages → Source: GitHub Actions.

**Проверено:** `npm run test:all` — и 8-те проверки минават: **2 459 теста в UTC и 2 459 в Europe/Sofia, 0 неуспешни**, каталожната страница (8 сценария) и мащаб 15 002 записа. Нов `test/telefon-v2478.test.js` (38 теста — всяка поправка
и възможност, изпълнени в страницата; списъкът на проверката в програмата; вносът
по „проверка #N“; сглобяването на приложението). В истински Chromium: етикет
Code 39 се чете през вградения четец и от снимка, и от живо видео (0,37 s), и от
файла, и по http(s), без нарушения на CSP; манифестът е без грешки за инсталиране.
Мутационна проверка — **32 мутации, всички уловени** (три, пропуснати при първото
пускане, доведоха до по-точни тестове). Независимият преглед на кода намери десет
неща, всички поправени преди изданието: двусмислен код (баркод на два документа или
баркод = инв. № на друг) — телефонът казваше „✓“, а вносът го отказва; сега списъкът
носи тези кодове от целия фонд; две едновременни пускания на камерата оставяха
едната включена; service worker-ът можеше да запише друг файл на мястото на
страницата; на бавен телефон задържан етикет излизаше „повторен“; несканираните не
бяха в реда на рафта по УДК; запомнен списък от друга проверка печелеше над
вградения; повреден списък можеше да спре записа на сканираното; неработещ четец не
се казваше; „Отмени“ след „Изчисти“ понякога не правеше нищо; изтичане на Wake Lock.
Още: ISSN (977) се отказва като ISBN, „9“ и „0009“ са един документ. Тестът „Ч4“
(sglobyavane-v2471) вече не зависи от празник в последните две седмици.

**EN:** **The phone at inventory time: safer reading, "Send", the session list and
an https app.** The database version is not raised.

The phone scanning page was examined in real Chromium emulating a phone (Pixel 5,
fake camera, a real Code 39 label, axe-core, Lighthouse); everything found is fixed
and re-verified there.

**Fixes**
- **Two identical reads in a row.** A number used to enter from a single frame — a
  glare read as another valid number became a "checked" foreign document. Now a
  number is accepted after two consecutive reads (about ¼ second).
- **An ISBN is not a label.** The publisher's barcode on the back cover (978/979…)
  entered with a "success" beep while the label stayed unscanned and the book came
  out "missing". It is now refused with an explanation. ISBN and label in one frame
  produced 10 false "repeats" in 6 seconds — each code in the frame is now accepted
  once. ITF (short reads) and QR are no longer read.
- On a slow phone reads piled up (up to 3 at once) — now one after another.
- A camera stopped from outside and a locked screen are now noticed; the camera
  restarts on return.
- When the browser gives the page no storage, the page **says so** — the list used
  to vanish silently on reload.
- "Copied!" is no longer shown when the phone refused the copy.
- "×" and "Clear" have **Undo**; "Clear" warns when the list has not been sent.
- Button contrast 5:1 (was 4.4:1); removing a row at 2,500 numbers takes 38 ms
  instead of 664 ms on a 4× slower CPU. axe-core: 0 violations.

**New**
- **"Send"** — the phone's share sheet: the file goes straight to Viber or e-mail.
- **The screen stays on** while the camera reads; **torch** and **zoom** where the
  camera supports them.
- **Session list** — in an open session "📋 List for the phone" saves the documents
  in scope (inventory no., barcode, title, call number; no personal data). The phone
  shows the title of what was read, warns at once about a number outside the scope,
  counts "checked X of N" and lists the unscanned ones by call number. The list
  carries "check #N" and the import asks when it belongs to another check.
- **Built-in reader** (zxing-wasm) for iPhone and phones without Google services
  (Huawei) — nothing from the internet (the Content-Security-Policy forbids it).
- **https app** — the same page published on GitHub Pages (`…/yavorec-katalog/skener/`)
  with a manifest and a service worker: installable, works offline, and the live
  camera works (over https the phone asks once and remembers). The program shows the
  address as a QR code. One-time in the repository: Settings → Pages → Source:
  GitHub Actions.

**Verified:** `npm run test:all` — all 8 checks pass: **2,459 tests in UTC and 2,459 in Europe/Sofia, 0 failed**, the catalogue page (8 scenarios) and the 15,002-record scale check. New `test/telefon-v2478.test.js` (38 tests). In real
Chromium a Code 39 label is read by the built-in reader from a photo and from live
video (0.37 s), from the file and over http(s), with no CSP violations; the manifest
has no installability errors. Mutation testing — **32 mutants, all killed** (three missed on the first run led
to sharper tests). The independent code review found ten issues, all fixed before
release: an ambiguous code (a barcode on two documents, or a barcode equal to
another document's inventory number) got a "✓" on the phone while the import
refuses it — the list now carries such codes from the whole fund; two simultaneous
camera starts left one camera on; the service worker could store another file in
place of the page; on a slow phone a held label came out as a "repeat"; the unscanned
list was not in UDC shelf order; a stored list of another check beat the embedded
one; a broken list could stop saving the scans; a failing reader was silent; Undo
after Clear sometimes did nothing; a Wake Lock leak. Also: ISSN (977) is refused like
ISBN, "9" and "0009" are one document. Test "Ч4" (sglobyavane-v2471) no longer
depends on a public holiday in the last two weeks.

## v2.4.77

**BG:** **Отговорът на обработчика се сверява с договора; полетата до `data` са
описани.** Изданието е вътрешно — работата на програмата не се променя, версията на
базата не се вдига.

Досега договорът между екраните и главния процес (`types/ipc-contract.d.ts`) пазеше
входа в двете посоки, а отговора — само откъм екрана. Сега и обработчикът е проверен:

- `run()` носи типа на данните до отговора, а всеки от 255-те обработчика казва
  отговора на кой канал връща (`@returns {IpcReply<'канал'>}`). Отговор с друг тип
  или с липсващо поле е грешка при CI. Истинско разминаване между обработчик и
  договор не се намери — около 80-те съобщения бяха описания на празни списъци и
  обекти, които TypeScript не може да познае сам; оправени са с описание, без
  промяна на кода.
- Свободните полета в отговора ги няма: полетата до `data` (предупрежденията при
  нова книга, `encrypted` при копие, `committed` при публикуване, данните при избор
  на папка за каталога) са описани за своя канал. Печатна грешка в име на поле или
  чуждо поле е грешка — и на екрана, и в обработчика.
- Включено е `exactOptionalPropertyTypes`: незадължително поле може да липсва, но не
  е `undefined`, освен ако договорът не го казва.
- `noPropertyAccessFromIndexSignature` нарочно не е включено: то само налага
  `obj['x']` вместо `obj.x` и не хваща печатни грешки — махането на свободните полета
  ги хваща.
- Границите са записани честно в CONTRIBUTING: в `run(() => ({…}))` TypeScript не
  хваща *излишно* поле в обекта, а ред от базата не е описан (better-sqlite3 тук е без
  типове); тази страна пазят типовете на редовете и проверката на SQL срещу схемата.

**Проверено:** `npm run test:all` — и 8-те проверки минават: **2 421 теста в UTC и
2 421 в Europe/Sofia, 0 неуспешни**, каталожната страница (8 сценария) и мащаб 15 002
записа. Нов `test/otgovor-v2477.test.js`: всеки обработчик носи типа на отговора за
своя канал (и никой не се изплъзва от проверката); отговор с друг тип, липсващо поле
или — в буквален отговор — измислено поле е грешка, а верният не е; на екрана
описаното поле до `data` минава, а печатна грешка и чуждо поле не. Независимият
преглед на кода не намери промяна в поведението и потвърди описанията на полетата до
`data`; по негова бележка тестът и CONTRIBUTING вече не твърдят повече, отколкото
типовете проверяват. Мутационна проверка — **8 мутации, всички уловени**.

**EN:** **The handler's answer is checked against the contract; fields next to
`data` are described.** An internal release — how the program works does not change
and the database version is not raised.

Until now the contract between the screens and the main process
(`types/ipc-contract.d.ts`) guarded the input in both directions, but the answer only
on the screen side. Now the handler is checked too:

- `run()` carries the data type through to the answer, and each of the 255 handlers
  says which channel's answer it returns (`@returns {IpcReply<'channel'>}`). An answer
  of another type or with a missing field is a CI error. No genuine mismatch between
  a handler and the contract was found — the ~80 messages were empty lists and
  objects TypeScript cannot infer; they were fixed with type descriptions, without
  code changes.
- No more free fields in an answer: the fields next to `data` (the new-book warnings,
  `encrypted` on backup, `committed` on publish, the catalogue-folder details) are
  described per channel. A typo in a field name or a field belonging to another
  channel is an error — on the screen and in the handler.
- `exactOptionalPropertyTypes` is on: an optional field may be missing, but is not
  `undefined` unless the contract says so.
- `noPropertyAccessFromIndexSignature` is deliberately off: it only forces `obj['x']`
  over `obj.x` and does not catch typos — removing the free fields does.
- The limits are stated in CONTRIBUTING: inside `run(() => ({…}))` TypeScript does not
  flag an *extra* field, and a database row is untyped (better-sqlite3 has no types
  here); that side is covered by the row types and the SQL-vs-schema check.

**Verified:** `npm run test:all` — all 8 checks pass: **2,421 tests in UTC and 2,421
in Europe/Sofia, 0 failed**, the catalogue page (8 scenarios) and the 15,002-record
scale check. New `test/otgovor-v2477.test.js`: every handler carries its own
channel's answer type (and none slips past the check); an answer of another type, a
missing field or — in a literal answer — an invented field is an error, while the
correct one is not; on the screen a described field next to `data` passes, a typo
and another channel's field do not. The independent code review found no change in
behaviour and confirmed the descriptions of the fields next to `data`; following its
note, the test and CONTRIBUTING no longer claim more than the types check. Mutation
testing — **8 mutants, all killed**.

## v2.4.76

**BG:** **Подготовка за онлайн достъп за читатели (изключено по подразбиране; включва се
с код за активация).** За всяка библиотека без такъв код програмата е същата като досега:
няма нов раздел, няма нови полета в картона на читателя, нищо не се изпраща навън.

- В базата се добавят колони за отделно, датирано съгласие на читателя и за защитен
  отпечатък (scrypt) на 6-цифрен ПИН, както и настройки за мост, ключ за качване и
  състояние на последното изпращане. Версията на базата не се вдига — колоните са
  инертни без активация и по-старите станции към обща мрежова база работят както досега.
- При въведен и проверен код за активация (подписан от разработчика; носи кода на
  библиотеката и срок): в „Настройки“ → „Копия и мрежа“ → „Онлайн достъп за читатели“
  се попълват адрес на моста и ключ за качване; в картона на читателя се появява блок
  „Онлайн достъп (мобилно приложение)“ със съгласие и „Издай ПИН“ (ПИН-ът се показва
  веднъж; пази се само хешът; одитната следа записва издаването без самия ПИН).
- Снимка на съгласилите се читатели (карта, хеш на ПИН, категория, срок на картата,
  отворените заемания с инв. №, заглавие и автор) се изпраща по HTTPS отложено (около
  минута след заемане/връщане/продължаване или промяна в картона) и на половин час по
  таймер. ЕГН, лична карта, адрес, телефон и имейл никога не се изпращат. Грешките
  отиват в състоянието на екрана и в дневника, не в диалози.
- Ключът за качване не минава през общата форма на настройките, одитния диференц и
  „Пълен износ“.

**Проверено:** `npm test` и `npm run typecheck` минават. Нови тестове
`test/online-access.test.js` (формат и проверка на ПИН хеша, кодът за активация с
тестова двойка ключове, снимката от база по `schema.sql` без лични данни по чл. 42,
ал. 3, изпращането с всички отговори на моста и таймаут) и
`test/handlers-online-access.test.js` (без активация — нито канал, нито насрочване,
нито ред в следата; съгласие → ПИН → отмяна; запис на последното изпращане/грешка).

**EN:** **Groundwork for online reader access (off by default; enabled with an
activation code).** For any library without such a code the program is unchanged: no
new section, no new fields on the reader card, nothing is sent anywhere.

- New columns for a separate, dated reader consent and a scrypt hash of a 6-digit PIN,
  plus settings for the bridge URL, upload key and last-sync state. The database
  version is not raised — the columns are inert without activation.
- With a verified activation code (signed by the developer; carries the library code
  and an expiry) Settings gains a "Онлайн достъп за читатели" block (bridge URL, upload
  key, status, "Изпрати сега", "Деактивирай") and the reader card gains a consent +
  "Издай ПИН" block (the PIN is shown once; only the hash is stored; the audit trail
  records the issue without the PIN).
- A snapshot of consenting readers (card, PIN hash, category, card validity, open loans
  with inventory number, title and author) is sent over HTTPS, debounced about a minute
  after checkout/return/extension or a reader-card change, and every 30 minutes by
  timer. EGN, ID card, address, phone and e-mail are never sent. Errors go to the
  status line and the log, never to dialogs.

**Verified:** `npm test` and `npm run typecheck` pass; new `test/online-access.test.js`
and `test/handlers-online-access.test.js`.

## v2.4.75

**BG:** **„Празно“ вече е отделен тип (strictNullChecks).** Изданието е вътрешно —
работата на програмата не се променя, версията на базата не се вдига.

Досега проверката на типовете приемаше, че всяка стойност може да бъде и `null`, без
да го казва. Сега и в главния процес, и в изгледите празната стойност е отделен тип:
ред от базата носи „може да е празно“ точно там, където колоната го позволява;
`call()` казва, че при грешка връща `null`; отговорът на канал е или `{ ok: true,
data }`, или `{ ok: false, error }` — след проверка на `ok` данните са налице, без
нея — не. Четене без проверка е грешка при CI, а не „Cannot read properties of null“
пред библиотекаря.

- Включването даде около 400 съобщения; самото описание на отговора като „или
  успех, или грешка“ махна повече от половината. Останалите ~200 са поправени по
  едно — в огромната си част липсващо описание на тип (празен списък, стойност,
  която първо е `null`, после текст) или проверка, която вече я има, но на място,
  където TypeScript не я вижда.
- Там, където стойността наистина не може да е празна по причина, която TypeScript
  не вижда, това е казано изрично с бележка до кода, а не с общо `any`.
- Заемането по код вече проверява изрично, че има избран читател (полето се вижда
  само при избран читател, тоест поведението не се променя).

Истински грешки, при които празна стойност стига до кода, не се намериха — това е
добрата новина на т. 4: досегашните проверки в кода са били на място.

**Проверено:** `npm run test:all` — и 8-те проверки минават: **2 413 теста в UTC и 2 413 в Europe/Sofia, 0 неуспешни**, каталожната страница (8 сценария) и мащаб 15 002 записа. Нов `test/nulls-v2475.test.js`: и двете проверки са със strictNullChecks; четене на `data` без проверка на `ok`, на резултата от `call()` без проверка за `null` и на празна колона е грешка, а вярното четене не е; в обработчика — незадължително поле от договора. Независимият преглед на кода не намери промяна в поведението и истинска грешка; по негова бележка едно преобразуване, което твърдеше „число“ за стойност, която може да е празна (отчетната бройка в акта), е заменено с честно описание. Мутационна проверка — **4 мутации, всички уловени** (изключено за изгледите, за главния процес, старото описание на отговора, `call()` без `null`; контролната минава).

**EN:** **"Empty" is now its own type (strictNullChecks).** An internal release — how
the program works does not change and the database version is not raised.

Until now the type check assumed any value might also be `null` without saying so.
Now, in both the main process and the views, the empty value is its own type: a
database row carries "may be empty" exactly where the column allows it; `call()`
says it returns `null` on error; a channel's answer is either `{ ok: true, data }`
or `{ ok: false, error }` — after checking `ok` the data is there, without the check
it is not. Reading without a check is a CI error, not "Cannot read properties of
null" in front of the librarian.

- Switching it on gave about 400 messages; describing the answer as "success or
  error" alone removed more than half. The remaining ~200 were fixed one by one —
  mostly a missing type description (an empty list, a value that is first `null`
  then text) or a check that already exists where TypeScript cannot see it.
- Where a value really cannot be empty for a reason TypeScript does not see, this is
  said explicitly with a comment next to the code, not with a blanket `any`.
- Checkout by code now explicitly checks that a reader is selected (the field is
  shown only with a reader selected, so behaviour does not change).

No genuine bugs where an empty value reaches the code were found — the good news of
item 4: the existing checks in the code were in place.

**Verified:** `npm run test:all` — all 8 checks pass: **2,413 tests in UTC and 2,413 in Europe/Sofia, 0 failed**, the catalogue page (8 scenarios) and the 15,002-record scale check. New `test/nulls-v2475.test.js`: both checks use strictNullChecks; reading `data` without checking `ok`, the result of `call()` without checking for `null`, and an empty column are errors, while the correct reads are not; in a handler — an optional field from the contract. The independent code review found no change in behaviour and no genuine bug; following its note, one cast that claimed "number" for a value that can be empty (the counted quantity in an act) was replaced with an honest description. Mutation testing — **4 mutants, all killed** (switched off for the views, for the main process, the old answer type, `call()` without `null`; the control passes).

## v2.4.74

**BG:** **Типовете на редовете идват от схемата на базата, а SQL-ът се проверява
срещу нея.** Изданието е вътрешно — работата на програмата не се променя, версията
на базата не се вдига.

- **Един източник за колоните.** Нов `scripts/gen-db-types.js` стартира програмата
  (както тестовете), минава през `schema.sql`, `ensureColumns()`, миграциите и
  колоните, които обработчиците добавят при първа употреба, и записва по един тип
  за всяка таблица (`DbBooks`, `DbLoans`…) в `types/db.generated.d.ts`. 24 реда в
  договора между екраните и базата, досега преписани на ръка, вече **наследяват**
  таблицата си — нова колона стига до екрана без преписване, а изтрита или
  преименувана колона, която екранът още чете, е грешка при проверката. CI пада,
  докато генерираният файл не отговаря на схемата.
- **SQL срещу схемата.** Нов тест подготвя всеки SQL текст от `main.js`,
  `handlers/` и `db/`, който може да се прочете без изпълнение — **746 заявки**,
  включително сглобените от списъци с полета и от общите късове в `db/` — срещу
  истинската схема. Грешно име на колона или таблица пада там, а не при
  библиотекаря, когато някой отвори точно този екран. Заявките, които зависят от
  стойност от изпълнението (54), се броят и имат таван.
- **Проверката на типовете чете и нашите описания.** Стеснен тип, който противоречи
  на колоната си, вече е грешка (намери се едно — горното поле на етикета, описано като незадължително, а колоната го има винаги).

Нови грешки в SQL не се намериха — всичките 746 заявки съвпадат със схемата.

**Проверено:** `npm run test:all` — и **8-те** проверки минават (новата: типовете на редовете отговарят на схемата): **2 410 теста в UTC и 2 410 в Europe/Sofia, 0 неуспешни**, каталожната страница (8 сценария) и мащаб 15 002 записа. Нов `test/shema-v2474.test.js`. Независимият преглед на кода намери, че проверката пропускаше нашите `.d.ts`, че пазачът на генератора не четеше колоните от цикъл и таблиците при първа употреба и че извличането на SQL пропускаше списъците с полета — поправено. Мутационна проверка — **10 мутации, всички уловени** (грешна колона в SQL ×2, в списък с полета, в общ къс от `db/`, в константа; измислена колона в договора, стеснен тип против колоната, ред върнат към ръчно преписване, нова колона в схемата без генериране, изпуснат канал в генератора; контролната минава).

**EN:** **Row types come from the database schema, and SQL is checked against it.**
An internal release — how the program works does not change and the database
version is not raised.

- **One source for columns.** A new `scripts/gen-db-types.js` starts the program (as
  the tests do), runs `schema.sql`, `ensureColumns()`, the migrations and the columns
  handlers add on first use, and writes one type per table (`DbBooks`, `DbLoans`…) to
  `types/db.generated.d.ts`. 24 rows in the screen ↔ database contract that were
  copied by hand now **extend** their table — a new column reaches the screen without
  copying, and a removed or renamed column the screen still reads is a type error. CI
  fails while the generated file does not match the schema.
- **SQL against the schema.** A new test prepares every SQL text in `main.js`,
  `handlers/` and `db/` that can be read without running the code — **746 queries**,
  including those built from field lists and the shared fragments in `db/` — against
  the real schema. A misspelt column or table fails there, not for the librarian who
  happens to open that screen. Queries that depend on a run-time value (54) are counted
  and capped.
- **The type check reads our own descriptions too.** A narrowed type that contradicts
  its column is now an error (one was found — the label's top margin, described as optional although the column is always there).

No new SQL errors were found — all 746 queries match the schema.

**Verified:** `npm run test:all` — all **8** checks pass (new: row types match the schema): **2,410 tests in UTC and 2,410 in Europe/Sofia, 0 failed**, the catalogue page (8 scenarios) and the 15,002-record scale check. New `test/shema-v2474.test.js`. The independent code review found that the check skipped our `.d.ts` files, that the generator's guard did not read columns added in a loop or tables created on first use, and that SQL extraction skipped field lists — all fixed. Mutation testing — **10 mutants, all killed** (a wrong column in SQL ×2, in a field list, in a shared `db/` fragment, in a constant; an invented column in the contract, a narrowed type against its column, a row reverted to a hand copy, a new schema column without regenerating, a channel dropped from the generator; the control passes).

## v2.4.73

**BG:** **Договорът между екраните и базата вече описва всичко — и какво намери
описването.** Продължение на v2.4.72: описани са и останалите 209 канала — книги и
каталог, читатели и резервации, периодика, постъпления, краезнание, Дневник,
настройки, резервни копия, внос и справки. Всички 247 метода, през които екранът
говори с базата, вече имат точен подпис. Версията на базата не се вдига.

**Какво се поправя за библиотекаря:**

- **„Настройки“ отказва сума, която не е число.** „5 лв.“, написано в поле в евро,
  се записваше като 5 € (без дума), а „1.234,50“ — като 1,234. Сега екранът отказва
  с името на полето, както в „Книги“ и „Постъпления“, а и обработчикът отказва
  текст, който не е число, във всяко числово поле. „2,50“ и „1 000“ се четат
  вярно — „1 000“ дотук ставаше 1.
- **SRU с грешен адрес в „Настройки“** казва, че грешен е адресът — дотук
  съобщението беше „Няма връзка с интернет“ и библиотекарката търсеше мрежата.
- **Скриптът за Defender**: папка, която скриптът не може да добави сам (име със
  знак, който командният ред не пренася безопасно), вече е показана отделно, с
  пътя за ръчно добавяне. Дотук стоеше в списъка като добавена, а скриптът
  пращаше да я търсите в „Настройки“, където я нямаше.
- **Връзка към отчислен документ**: отказът вече не съветва да се пише в
  „бележката към връзката“ — такова поле панелът няма.

**За кода.** Каналите, чийто отговор зависи от аргументите (списъкът с книги —
прозорец, етикети или само номера; читателите; инвентарната книга), са описани с
отделен подпис за всеки режим. Полетата на форма (`formData()`) остават непроверени
— тях ги знае само HTML-ът на формата; CONTRIBUTING казва кое се проверява и кое не.

Остава отворено: годишен комплект на периодично издание за година **без нито един
брой в кардекса** и с нулева стойност (дарен подвързан том) не може да бъде вписан
от екрана — формата предлага само години с броеве. Обработчикът го позволява с
изрично потвърждение; кой екран да го предлага, е решение за вас.

**Проверено:** `npm run test:all` — и 7-те проверки минават: проверката на типовете (главен процес, изгледи, описанието на window.api), **2 405 теста в UTC и 2 405 в Europe/Sofia, 0 неуспешни**, каталожната страница (8 сценария) и мащаб 15 002 записа. `test/typecheck-v2472.test.js` вече пази, че **нито един** канал от preload.js не е без описание и че всеки обработчик носи типа си; нов `test/dogovor-v2473.test.js` — режимите на списъците (грешният режим е грешка при проверката) и четирите поправки през истинския екран и `main.js`; и шестте му теста падат върху кода отпреди поправката. Независимият преглед на кода не намери грешка в договора; по негови бележки обработчикът приема и „+2,50“ (както екранът) и „14.0“ в цяло поле, а тестовете доказват, че отказва самият екран. Мутационна проверка — **12 мутации, всички уловени** (отслабена проверка на числата ×3, махната проверка на екрана, SRU, Defender, съветът при връзка, махнат режим на списък ×2, махнато описание на обработчик ×2, махнат канал от договора; контролната минава).

**EN:** **The contract between the screens and the database now covers everything
— and what describing it found.** Continuing v2.4.72, the remaining 209 channels
are described — books and catalogue, readers and holds, periodicals, acquisitions,
local studies, the diary, settings, backups, import and reports. All 247 methods
the screens use to talk to the database now have an exact signature. The database
version is not raised.

**What changes for the librarian:**

- **Settings refuses an amount that is not a number.** "5 лв." typed into a euro
  field was saved as 5 € without a word, and "1.234,50" as 1.234. The screen now
  refuses with the field's name, as in Books and Acquisitions, and the handler
  refuses non-numeric text in every numeric field. "2,50" and "1 000" are read
  correctly — "1 000" used to become 1.
- **SRU with a wrong address in Settings** now says the address is wrong — until
  now the message was "No internet connection".
- **The Defender script**: a folder the script cannot add by itself (a name with a
  character the command line cannot carry safely) is now shown separately, with
  the path for adding it by hand. Until now it was listed as added.
- **Linking to a deaccessioned item**: the refusal no longer advises writing in
  "the link's note" — the panel has no such field.

**For the code.** Channels whose result depends on the arguments (the book list —
window, labels or ids only; readers; the inventory book) have a separate signature
per mode. Form fields (`formData()`) stay unchecked — only the form's HTML knows
them; CONTRIBUTING says what is and is not checked.

Left open: a periodical's yearly volume for a year with **no issues in the kardex**
and zero value (a donated bound volume) cannot be registered from the screen — the
form offers only years with issues. The handler allows it with an explicit
confirmation; which screen should offer it is your decision.

**Verified:** `npm run test:all` — all 7 checks pass: type checking (main process, views, the window.api description), **2,405 tests in UTC and 2,405 in Europe/Sofia, 0 failed**, the catalogue page (8 scenarios) and the 15,002-record scale check. `test/typecheck-v2472.test.js` now guards that **no** channel in preload.js is left undescribed and that every handler carries its type; new `test/dogovor-v2473.test.js` — list modes (the wrong mode is a type error) and the four fixes through the real screen and `main.js`; all six of its tests fail on the code before the fix. The independent code review found no error in the contract; following its notes the handler also accepts "+2,50" (as the screen does) and "14.0" in a whole-number field, and the tests prove the screen itself refuses. Mutation testing — **12 mutants, all killed** (a weakened number check ×3, the removed screen check, SRU, Defender, the link advice, a removed list mode ×2, a removed handler description ×2, a channel removed from the contract; the control passes).

## v2.4.72

**BG:** **По-строга проверка на кода и описан договор между екраните и базата.**
Изданието е вътрешно — работата на гишето, сметката, отчисляването и
инвентаризацията не се променя, освен че четири места вече отказват невалидна дата
(виж по-долу). Версията на базата не се вдига.

**Проверката на типовете хваща повече.** CI вече спира и при неизползвана
променлива, при функция, която връща стойност само в някои случаи, при `case`, който
пропада в следващия, и при `this` с неизвестен тип. Намереното при включването —
осем неизползвани стойности и четири функции без изричен край — е почистено;
поведението не се променя.

**Договорът екран ↔ обработчик.** Нов `types/ipc-contract.d.ts` описва
аргументите и отговора на 38 канала — заемания и връщане, изгубени документи,
читателска сметка, актове за отчисляване и проектите им, сесии за инвентаризация.
Екранът вижда точния подпис на метода, а обработчикът описва параметъра си със
същия тип. Така поле, което екранът не праща, поле с друго име в обработчика,
липсваща задължителна стойност (например датата на заемане) или непознат вид
инвентаризация стават грешка при проверката, а не находка при следващия пълен тест.

**Невалидна дата вече се отказва** там, където описването показа, че не се
проверява:

- **начисление и плащане в читателската сметка** — дотук „2026-13-01“ влизаше в
  касовия дневник и падаше извън всяка година в справката за приходите;
- **ползване в читалня** — същото в месечната статистика;
- **предложението за обезщетение на изгубен документ** — невалидна дата тихо
  ставаше днешната, а „Изгубена“ после отказваше същата дата.

Празна дата значи „днес“, както досега.

**Проверено:** `npm run test:all` — и 7-те проверки минават: проверката на типовете (главен процес, изгледи, описанието на window.api), **2 399 теста в UTC и 2 399 в Europe/Sofia, 0 неуспешни**, каталожната страница (8 сценария) и мащаб 15 002 записа. Нов `test/typecheck-v2472.test.js`: всеки описан канал е в preload.js с точния си подпис, обработчикът му носи типа от договора (и за втория аргумент), грешно, липсващо или излишно поле на екрана и непознато поле в обработчика са грешки, а вярното извикване не е; четирите проверки на датата — през истинския `main.js`. Независимият преглед на кода намери едно място, където договорът обещаваше повече от обработчика — „дни забава“ по заеманията в писмото по чл. 43, които този канал не смята; описанието е поправено и пробата го пази. Мутационна проверка — **11 мутации, всички уловени** (махната проверка на датата ×4, махнато описание на параметър ×2, отслабен или сгрешен договор ×5; контролната минава).

**EN:** **Stricter code checks and a described contract between the screens and the
database.** This is an internal release — the desk, the account, deaccession and
inventory work as before, except that four places now refuse an invalid date (see
below). The database version is not raised.

**The type check catches more.** CI now also fails on an unused variable, a
function that returns a value on only some paths, a `case` that falls through, and
`this` of unknown type. What turned up when these were switched on — eight unused
variables and four functions without an explicit end — is cleaned up; behaviour is
unchanged.

**The screen ↔ handler contract.** A new `types/ipc-contract.d.ts` describes the
arguments and the result of 38 channels — loans and returns, lost items, the reader
account, deaccession acts and their drafts, inventory sessions. The screen sees the
exact method signature, and the handler describes its parameter with the same type.
A field the screen does not send, a field the handler expects under another name, a
missing required value (such as the loan date) or an unknown inventory mode is now a
type error, not a finding in the next full test.

**An invalid date is now refused** where describing the channels showed it was not
checked:

- **charges and payments on the reader account** — until now "2026-13-01" entered
  the cash journal and fell outside every year in the income report;
- **reading-room use** — the same in the monthly statistics;
- **the compensation quote for a lost item** — an invalid date silently became
  today, while "Lost" then refused the same date.

An empty date still means "today".

**Verified:** `npm run test:all` — all 7 checks pass: type checking (main process, views, the window.api description), **2,399 tests in UTC and 2,399 in Europe/Sofia, 0 failed**, the catalogue page (8 scenarios) and the 15,002-record scale check. New `test/typecheck-v2472.test.js`: every described channel is in preload.js with its exact signature, its handler carries the contract type (the second argument too), a wrong, missing or extra field on the screen and an unknown field in the handler are errors while the correct call is not; the four date checks run through the real `main.js`. The independent code review found one place where the contract promised more than the handler — "days late" per loan in the Art. 43 letter, which that channel does not compute; the description is fixed and a probe pins it. Mutation testing — **11 mutants, all killed** (a removed date check ×4, a removed parameter description ×2, a weakened or wrong contract ×5; the control passes).

## v2.4.71

**BG:** **Втори пълен тест на всички модули и всичките 87 находки от него.** Седем
области минаха отново като истински работен ден — от празна библиотека до фонд от
15 000 документа: фонд и вписване, гише и сметки, отчисляване и инвентаризация (и с
телефон), печат, онлайн каталог и МЗС, краезнание, периодика и Дневник, копия и
защита на данните. Разпечатките бяха отпечатани в истински PDF — и в Chromium, и в
Electron 43 — а баркодовете прочетени с два декодера. Находките от v2.4.69 не са се
върнали, с изключение на самотните подписи (виж „Печат“); две бяха поправени
наполовина — картата на читател в полето „Връщане“ и обратните връзки в
краезнанието — и сега са докрай. Новото пак беше по
краищата: там, където две правила се срещат (затворен ден точно на падежа, книга,
вписана по време на пълна проверка, документ, изпратен по МЗС), или където
програмата казваше едно, а правеше друго. Всичките 87 са поправени и заковани с
тестове; две решения остават за вас (виж най-долу).

> **Споделена база на няколко компютъра:** това издание вдига версията на базата
> (миграция 19). Обновете **всички** работни места — по-старата версия отказва да
> отвори вече обновена база, за да не я повреди. Миграцията добавя историята на
> записванията и пререгистрациите на читателите (попълнена от датите в
> картоните), езика на периодичното издание (заварените стават
> „български“, казано в одитната следа), името на ръководителя в документите и две
> числа в инвентаризациите. Вписаното досега не се променя.

**Гишето и сметката.** Читателска карта, сканирана по навик в полето **„Връщане“**,
вече **не връща чужда книга**: при карти и книги, номерирани 1, 2, 3…, карта № 5 на
следващия читател приемаше обратно инв. № 5 от предишния — зелено, а книгата си
оставаше у него. Сега само карта не връща нищо и предлага „Заемане за …“, а код,
който е и карта, и документ, пита. **Опростената забава** (изтрита с „✕“ от
сметката) намалява и сумата по заемането — дотук писмото по чл. 43, SMS-ът,
„Просрочени“, журналът и годишният отчет я искаха отново. **Забавата се брои от
първия работен ден след падежа**: затворен ден, обявен точно на падежа, вече не
носи 1 ден забава, а новият затворен ден или смяната на работните дни местят
напред падежите на невърнатите книги — „Настройки“ казват кои. Актът по чл. 30,
т. 5 брои по същото правило. Известието при връщане казва поотделно забавата за
днес и общото по заемането (дотук „4 дни · 0,60 €“ при 4 × 0,10 €), а „Приеми“ на
просрочена книга с резервация казва и заделянето, и забавата. На ред-начисление
бутонът вече е **„Известие“**, не „Квитанция“ — квитанция се печата само за
получени пари, а **анулирането на плащане иска причина**, която влиза в следата с
номера на квитанцията. **ЕГН**, което не е 10 цифри, се отказва; грешна контролна
цифра само предупреждава (може да е ЛНЧ). Резервация за **прекратен** читател се
отказва, а резервация на **изгубен** документ сочи към „Документът се намери“,
вместо да казва „свободен е“. Читател, у когото е **чужда книга по МЗС**, се вижда
на гишето („📌 Държи чужда книга по МЗС № …, срок …“ — просрочената в червено).
„Отвори в пощата“ най-сетне отваря писмото: дългият текст се копира, а пощата се
отваря с адресата и темата и бележка откъде да се постави. Затворените дни се
виждат от началото на годината (или от най-стария падеж на невърната книга), а не
само 30 дни назад; сумите по заемане се закръгляват до стотинка; когато всички
служители са деактивирани, програмата го казва.

**Инвентаризация, отчисляване и телефон.** Книга, вписана **по време на пълна
проверка**, вече не става „липсващ“ — протоколът има ред „Постъпили след началото на
проверката“, а прозорецът брои като приключването. Документ, който е **при друга
библиотека по МЗС**, също не е липса — отделен ред в протокола — и **не може да се
отчисли или изтрие**, докато заявката не е „върнато“. Акт **не се утвърждава без
член 1 (библиотекар) и член 3 (счетоводител)** на комисията — проект може и без тях,
а празните полета вече не изтриват комисията от „Настройки“. „Нова инвентаризация“
предлага комисията от „Настройки“, а протоколът за отдел пише „отдел „…““. Името на
ръководителя стои до **„УТВЪРДИЛ“** (например „………… /Иван Петров/“) — в актовете,
протоколите, акта за дарение и КДБФ; всеки документ пази името от деня на
съставянето си. Страницата за телефон не забавя при дълъг списък (1 250 номера: от
301 на 29 ms на добавяне) и показва последните 100 с „Покажи всички“.

**Печат.** Самотните подписи от v2.4.69 се бяха върнали при определени размери
(акт с 44 или 47 реда, КДБФ с 6 – 8 партиди, инвентарна книга с 21 – 24 вписвания):
последният лист носеше само „3. Георгиева“ и „УТВЪРДИЛ“. Сега бележката и подписите
са едно цяло с последните редове — листът с подписите винаги има главата на
таблицата, последните редове и „ОБЩО“, а комисията и „УТВЪРДИЛ“ никога не се делят;
проверено с истински PDF в Chromium и в Electron 43 за всички размери, при които се
чупеше. **Баркодът на етикета за фонда** вече не се разтяга на цялата ширина — модул
до 0,5 мм и поне 10 модула празно отстрани (на Avery L7160 модулът беше 1,31 мм).
На **малки етикети** отпадат цели редове от заглавната част (програмата казва кои), а
ако номерът не се събира — казва нужната височина. Грешка при „Запази PDF…“ (файлът
е отворен в Adobe Reader, няма права, няма папка, няма място) се казва на български,
с изход. Броят листове при печат на партиди брои и празните позиции. Без двойна
точка след инициал („Иванов, И. Книга“) — в инвентарната книга, актовете, протоколите,
МЗС и писмото по чл. 43. Версията в колонтитула на наръчника идва от едно място.

**Фонд и вписване.** Книга с двама автори от търсене по ISBN вече получава авторски
знак по **фамилията на първия** (В-14, не И-18). Предложение на читател с автор само
по фамилия („Вазов“, „Сент-Екзюпери“) се разпознава, когато книгата дойде. Ред от
внос с бъдеща дата на вписване се приема, но отчетът го изброява поименно в жълта
кутия. „Проверка на данните“ сравнява и **стойността**, не само броя. Новите
стойности от „Номенклатури“ се предлагат в груповата редакция и при внос; „Избери
всички“ при 15 000 книги — от ~1,5 s на ~0,35 s; годишен комплект с партида „без
документ“ заключва номера и датата; повторно сканиране във витрина казва „вече е във
витрината“; прегледът при внос от Excel показва датите като ДД.ММ.ГГГГ.

**Онлайн каталог, МЗС и износ.** Пълният износ при заключена защита скрива
търсенията в „Читатели“ (там се търси по телефон и фамилия), а PROCHETI-ME казва
истината. Изтриване или заличаване на читател със заделена книга, груповото
попълване на авторски знак и промени от **друго работно място** вече стигат до
`katalog.json`. UNIMARC 995$k и колоната „Сигнатура“ в CSV носят УДК + авторски
знак. Изтриването на МЗС заявка „изпратено“/„получено“ назовава документа,
партньора и последицата. Съобщенията при неуспешен запис на каталога сочат
„Отчети → Онлайн каталог“.

**Периодика, краезнание, Дневник и отчети.** Периодичното издание има поле
**„Език“**, което се пренася в годишния комплект — Дневникът, Раздел Б, вече не го
брои в „Други“. Брой, вписан в **вече подвързан** комплект, получава предложение за
следващата година или „само в кардекса“, а значката и абонаментният списък казват
истината; изборът „Годишен комплект“ остава какъвто сте го направили при смяна на
датата. Статия от стар брой получава годината на броя. „Регистрирани читатели през
годината“ се брои от историята на записванията и **не се променя със задна дата**.
В годишния отчет начислените и събраните обезщетения идват от сметката по еднакви
видове, в две групи (забави; изгубени и повредени), а платеното по стари задължения е
отделно — дотук „Събрани“ можеше да е повече от „Начислени“. Дневникът, „Впиши
посещения“ и посещенията по домовете отказват **бъдеща дата**. Часовете: запетаята е
дроб от часа („7,25“ = 7:15), двоеточието и точката отделят минутите, и програмата
казва как е разчела; второто ⚡ за деня обновява своите числа, а различното от
регистрите изрежда с бутон „Обнови ги от регистрите“; „деца до 14 г.“ над „в заемна
за дома“ се предупреждава и от клетката. Файл, който не е снимка, вече не заменя
истинската снимка. „Сочат към този запис“ има и в картона на статия и на периодично
издание (и не се показва, когато няма връзки), картата на персоналия брои и
връзките към нея, а търсачката за връзки намира летопис по година.

**Копия, настройки и лични данни.** При **изчезнала или празна база** и налични
копия програмата пита при старта „Базата не е намерена — да възстановя ли копие?“,
вместо тихо да тръгне като ново читалище, а празната база вече не става най-новото
копие. Аварийното възстановяване работи и при повредена база, неуспешното
възстановяване (файлът е зает) отваря базата наново, а диалогът при **недостъпна
мрежова папка** казва коя локална база ще отвори — старата, с дата и брой документи,
или нова празна. „Забрави (ОРЗД)“ обезличава и старите имена, „(карта N)“, „Запазен
PDF: …“ и търсенията по телефон, карта и фамилия. Копия от две работни места в една
минута вече не се провалят; работата преди отключване на защитата влиза в копие;
отваряне и затваряне без работа не прави ново копие, а до копията не остават
`-shm`/`-wal`. Паролата на ръчното копие е поне 10 знака. „Фонд на свободен достъп
(%)“ приема запетая („40,5“ ставаше 405) и граница 0 – 100. Незаписаното в
„Настройки“ не изчезва при обновяване или смяна на тема. „Редакция на настройки“ в
одитната следа казва „преди → след“, износът ѝ има колона „Преди/след“, а търсенето
намира по видимата дата („29.09“). Преди „Инсталирай и рестартирай“ се прави копие и
се записва каталогът.

**Автоматичните тестове.** `scenario-zaemane` вече не пада във вторник, сряда и
неделя, а тестът за скорост на УДК мери процесорното време и не пада на натоварена
машина.

**Решения, оставени на вас.**

- **Съгласие по чл. 47 и резервация.** Резервацията за читател без отбелязано
  съгласие не се спира — съгласието може да се даде при взимането на книгата (заемането
  продължава да го иска). Ако искате да се иска още при резервацията, кажете.
- **Етикет без заглавна част.** Отделна отметка „без заглавна част“ за етикета не е
  добавена — програмата сама маха цели редове, когато етикетът е малък, и казва кои.
- **Отложени от по-рано:** автоматично попълване на Дневника, отделен имейл на
  родителя в картона на детето и сливане на дублирани читателски картони.

**Преглед на кода след кръга — още девет поправки.** Независимият преглед на
приложените промени намери места, където новото не беше докрай:

- **Историята на записванията** се попълва при обновяването **само от датите в
  картоните**. Първата редакция добавяше и по ред за всяка начислена на ръка
  „годишна такса“ — а таксата се начислява от „Сметка“ и без пререгистрация, тоест
  обновяването щеше да добави читатели към вече отчетени години. Сега всяка минала
  година дава след обновяването точно същото число като преди него. **Поправена
  дата на записване** в картона премества реда, вместо да брои читателя и в двете
  години.
- **Ръчно резервно копие** върху стар файл, който не може да бъде заменен (отворен в
  друга програма), вече е провал с обяснение, а не „успех“ с данни отпреди седмица.
  Приемането на вече съществуващо здраво копие остава само за автоматичните копия
  на обща база.
- **„Забрави (ОРЗД)“**: карта, дадена по-късно на друг читател, вече не заличава
  неговите редове в одитната следа — всяка карта се води в периода, когато е била
  на заличавания.
- **Годишният отчет**: забавата, начислена при продължение на незавършено заемане,
  не се показва втори път на реда „незавършени заемания“ — там остава само
  заварената забава, която сметката не познава.
- **Аналитично описание**: заварено разминаване между годината и датата на броя не
  спира поправката на анотацията; ново разминаване пак се спира.
- **Смяна на работните дни** мести падежа само на заемания, чийто срок още не е
  изтекъл — вече изпратените писма по чл. 43 не получават нов „срок“.
- **Онлайн каталогът** не се записва наново, когато текстът му е същият (при обща
  база — на всеки 5 минути по няколко мегабайта).
- **Дните забава** се смятат от едно място за гишето и за акта по т. 5.

Всяка е закована в `test/pregled-v2471.test.js` (8 теста през истинския
`main.js`) и в обновения `test/osnovi-v2471.test.js` — деветте падат върху кода
преди поправката. Остава както е: „7,30“ в часовете на Дневника се записва като
7:18 по единното правило (запетаята е дроб) и клетката го казва.

**Проверено:** `npm run test:all` — и 7-те проверки минават: проверката на типовете (главен процес, изгледи, описанието на window.api), **2 394 теста в UTC и 2 394 в Europe/Sofia, 0 неуспешни**, каталожната страница (8 сценария) и мащаб 15 002 записа; мутационна проверка — **179 мутации, всички уловени** (поне една за всяка от 87-те находки и за всяка връзка между областите; контролната минава).
Новите тестове на кръга са в десет файла `test/*-v2471*.test.js` (по един за всяка
област, отделен за подписите в истински PDF и един за сглобяването на областите);
подписите са проверени и в Electron 43. Нов `test/docs-v2471.test.js` заковава
версията: package.json = корицата = колонтитулът на наръчника (и на всяка страница на
PDF-а, където има `pdftotext`). Схемата е 19.

**EN:** **A second full test of every module and all 87 findings from it.** Seven
areas were again run as a real working day — from an empty library to a
15 000-document collection: cataloguing, the desk and accounts, deaccession and
stocktaking (including by phone), printing, the online catalogue and interlibrary
loan, local studies, periodicals and the daily register, backups and data
protection. Printouts were rendered to real PDF in Chromium and Electron 43 and
barcodes read by two decoders. The v2.4.69 findings had not come back except lone
signatures (see Printing); two had been fixed only halfway — a reader card in the
Return field and back-links in local studies — and are now complete. All 87 are
fixed and pinned by tests;
two decisions are left to you (see below).

> **Shared database on several computers:** this release raises the database version
> (migration 19). Update **all** workstations — an older version refuses to open an
> already upgraded database so as not to damage it. The migration adds a history of
> reader registrations and re-registrations (filled from the dates on the reader
> cards), a language for periodicals (existing
> ones become "Bulgarian", noted in the audit trail), the director's name on
> documents and two stocktaking counters. Nothing already recorded changes.

**The desk and accounts.** A reader card scanned out of habit into the **Return**
field no longer **returns someone else's book** (card 5 used to check in inventory
no. 5 from the previous reader); a card alone offers "Lend to …", a code that is
both asks. A **waived late fee** also reduces the loan's amount, so the art. 43
letter, SMS, Overdue list, log and annual report stop asking for it. **Late days
count from the first working day after the due date**; a new closed day or a change
of working days moves open loans' due dates forward, and Settings says which. The
art. 30 (5) act counts the same way. The return notice separates today's fee from
the loan total; "Receive" on an overdue reserved book shows both the hold and the
fee. A charge line has a **"Notice"** button — receipts only for money received —
and **voiding a payment requires a reason**, logged with the receipt number. An
**EGN** that is not 10 digits is refused; a bad check digit only warns. Holds for a
**terminated** reader are refused; a hold on a **lost** document points to
"Document found". A reader holding **another library's book** is shown at the desk.
"Open in mail" finally opens the message (long text is copied). Closed days are
listed from the start of the year, amounts are rounded to the cent, and "all
employees deactivated" is said as such.

**Stocktaking, deaccession and the phone.** A book entered **during a full check**
no longer goes "missing" — it gets its own protocol line; a document **away on
interlibrary loan** is not a loss either and **cannot be deaccessioned or
deleted**. An act **cannot be approved without committee members 1 (librarian) and
3 (accountant)**; empty fields no longer wipe the committee in Settings. New
stocktaking offers the committee from Settings; a department protocol says
"department …". The director's name stands next to **"APPROVED"**, as recorded
when the document was drawn up. The phone page stays fast with long lists
(1 250 numbers: 301 → 29 ms per add).

**Printing.** Lone signatures were back at certain sizes; the note and signatures
are now one block with the last rows and the total — checked on real PDFs in
Chromium and Electron 43 for every size that broke. The **stock label barcode** no
longer stretches (module ≤ 0.5 mm, ≥ 10 modules quiet zone; L7160 was 1.31 mm).
**Small labels** drop whole header lines (and say which) or state the height needed.
"Save PDF…" errors are in Bulgarian with a way out; batch sheet counts include empty
positions; no double dot after an initial; the manual's footer version comes from one
place.

**Cataloguing.** Two-author ISBN results get the author mark from the **first
author's surname**; reader suggestions with a surname only are recognised;
future-dated import rows are listed by name; the data check compares **value** too;
nomenclatures reach bulk edit and import; "Select all" on 15 000 books ~1.5 → ~0.35 s;
smaller fixes to periodical batches, showcases and the Excel import preview.

**Online catalogue, ILL and export.** Full export with protection locked hides
Readers searches; deleting/erasing a reader with a reserved book, bulk author marks
and changes from **another workstation** now reach `katalog.json`; UNIMARC 995$k and
the CSV call number carry UDC + author mark; deleting a sent/received ILL request
names the document, partner and consequence.

**Periodicals, local studies, register and reports.** Periodicals have a
**Language** carried into the annual volume (register section B counts it right);
an issue for an already bound volume is offered the next year or "kardex only";
articles take the issue's year; "Readers registered in the year" comes from history
and **does not change retroactively**; the annual report's charged and collected
fees come from the account by the same types, in two groups, with old-debt payments
apart. The register, visits and home visits refuse **future dates**; hours read the
comma as a fraction ("7,25" = 7:15) and say how they were read; a second ⚡ updates
its own numbers; a non-image file no longer replaces a photo; "Pointing here" also on
articles and periodicals.

**Backups, settings and personal data.** A **missing or empty database** with
backups present asks at startup whether to restore one; the empty database no longer
becomes the newest backup. Emergency restore works on a corrupt database; a failed
restore reopens the database; the **unreachable network folder** dialog says which
local database it will open. GDPR "Forget" also covers old names, "(card N)", "Saved
PDF" and phone/card/surname searches. Two workstations backing up in the same minute
no longer fail; work before unlocking protection is backed up; idle open/close makes
no new backup; no `-shm`/`-wal` leftovers. Manual backup passwords need 10
characters. "Open-access collection (%)" accepts a comma and 0 – 100. Unsaved
Settings survive an update event or theme change. Settings edits in the audit trail
show "before → after" (and a CSV column); search finds the visible date. A backup
and catalogue write happen before "Install and restart".

**Automated tests.** `scenario-zaemane` no longer fails on Tuesdays, Wednesdays and
Sundays; the UDC speed test measures CPU time.

**Decisions left to you.** A hold for a reader without recorded art. 47 consent is
not blocked (lending still requires consent); no separate "no header" label option —
the program drops lines itself; still deferred: auto-filling the register, a
parent's e-mail, merging duplicate reader cards.

**Code review after the round — nine more fixes.** An independent review of the
applied changes found places where the new work was not complete:

- **Registration history** is filled on upgrade **only from the dates on the reader
  cards**. The first version also added a row for every manually charged annual fee
  — but the fee is charged from the account window even without re-registration, so
  the upgrade would have added readers to already reported years. Every past year now
  gives exactly the same number after the upgrade as before it. **Correcting a
  registration date** on the card moves the row instead of counting the reader in
  both years.
- **A manual backup** over an old file that cannot be replaced (open in another
  program) now fails with an explanation instead of "succeeding" with week-old data.
  Accepting an existing healthy copy remains only for automatic copies on a shared
  database.
- **GDPR "forget"**: a card later given to another reader no longer erases that
  reader's audit rows — each card counts only for the period it belonged to the
  person being erased.
- **Annual report**: a late fee charged when an open loan is extended is no longer
  shown a second time on the "unfinished loans" line — only legacy late fees the
  account does not know remain there.
- **Analytic entry**: an existing mismatch between the year and the issue date does
  not block correcting the annotation; a new mismatch is still refused.
- **Changing working days** moves the due date only of loans whose deadline has not
  passed — reminder letters already sent do not get a new "deadline".
- **The online catalogue** is not rewritten when its text is unchanged (on a shared
  database — several megabytes every 5 minutes).
- **Days late** are computed in one place for the desk and for the Art. 30 item 5 act.

Each is pinned in `test/pregled-v2471.test.js` (8 tests through the real `main.js`)
and in the updated `test/osnovi-v2471.test.js` — all nine fail on the code before the
fix. Left as is: "7,30" in the diary hours is saved as 7:18 by the single rule (the
comma is a fraction), and the cell says so.

**Verified:** `npm run test:all` — all 7 checks pass: type checking (main process, views, the window.api description), **2,394 tests in UTC and 2,394 in Europe/Sofia, 0 failed**, the catalogue page (8 scenarios) and the 15,002-record scale check; mutation testing — **179 mutants, all killed** (at least one per finding and per cross-area link; the control passes). The
round's new tests are in ten `test/*-v2471*.test.js` files; signatures were also
checked in Electron 43. New `test/docs-v2471.test.js` pins the version: package.json
= manual cover = manual footer (and every PDF page where `pdftotext` exists).
Schema 19.

## v2.4.70

**BG:** **Знакът на разработчика.** Монограмът „ПХ“ на Пламен Христов - Пачо стои
до авторството — там, където програмата и документите казват кой я е направил:

- в програмата — в дъното на лявата лента, над реда „Създадено от …“, и в
  „Настройки → Програма“, до същия ред;
- в наръчника — на заглавната страница, под реда „Автор на програмата“ (и в PDF);
- в представянето на функциите (DOCX) — в реда „Разработчик“;
- в README — в раздел „Автор“.

Марката на самата програма (InvLib) остава, каквато е. Знакът е изрязан, с
прозрачен фон и сведен до 256 цвята — 15 КБ в програмата, без видима разлика.
Нищо друго в работата на програмата не е променено.

**Проверено:** нов `test/logo-v2470.test.js` — файлът е PNG с прозрачност, стои в
лентата, в „Настройки“, на корицата на наръчника и в README, и влиза в
инсталатора; видът е проверен в Chromium при 1920×1080 и 1366×768. Пълна поредица:
**2252 успешни, 0 неуспешни**, в UTC и Europe/Sofia.

**EN:** **The developer's mark.** The "ПХ" monogram of Plamen Hristov - Pacho sits
next to the authorship line — wherever the program and its documents say who made
it: at the bottom of the left rail above "Създадено от …" and in Settings → Program;
on the manual's title page (and in the PDF); in the "Developer" row of the feature
overview (DOCX); and in the README "Author" section. The InvLib brand itself is
unchanged. The mark is trimmed, transparent and reduced to 256 colours — 15 KB in
the app with no visible difference. Nothing else about how the program works has
changed.

**Verified:** new `test/logo-v2470.test.js` — the file is a PNG with transparency,
appears in the rail, in Settings, on the manual cover and in the README, and ships
in the installer; the look was checked in Chromium at 1920×1080 and 1366×768. Full
suite: **2252 passed, 0 failed**, in UTC and Europe/Sofia.

## v2.4.69

**BG:** **Пълен тест на програмата и всичките 67 находки от него.** Шест области
минаха като истински работен ден — от празна библиотека до фонд от 15 000
документа: вписване и придобиване, гише, отчисляване и инвентаризация (и с
телефон), печат на етикети, карти и документи, онлайн каталог и МЗС, краезнание и
Дневник. Разпечатките бяха наистина отпечатани в PDF и баркодовете — прочетени с
два декодера; телефонът — с видео на истински етикет вместо камера. Всичко основно
работеше; проблемите бяха по краищата — там, където нещо идва отвън (стар опис,
телефон, готов лист етикети), или където две правила се срещат. Всичките 67 са
поправени и всяка поправка е закована с тест, който пада без нея.

> **Споделена база на няколко компютъра:** това издание вдига версията на базата
> (миграция 18). Обновете **всички** работни места — по-старата версия отказва да
> отвори вече обновена база, за да не я повреди.

**Пари.** Анулиран акт по чл. 30, т. 5, по който читателят е платил, караше
гишето да начисли забавата **втори път** за същите дни — вече не. Ръчно
„обезщетение“ за повредена корица „изяждаше“ плащането на вече платената забава и
напомнителното писмо по чл. 43 пак я искаше: забавата вече има **собствен вид в
сметката** („забава“), заварените редове се преименуват сами. Авансово платеното
намалява „Общо дължимо“ в писмото. „2,5“ в полетата за кратност на обезщетението
и за наказание ставаше 25 (изгубена книга за 5 € — обезщетение 125 €); сега
запетаята се приема и там. Стар опис с колона „Цена (лв.)“ вече се внася **в
левове**, а отчетът на вноса винаги казва колко реда са приети за евро и колко са
превърнати. „2,40 лв.“ в полето „лв.“ вече не става мълчаливо 0,00 €. Разлика от
стотинка между фактурата в лева и сбора на книгите се обяснява с превръщането.

**Гишето.** Картата на следващия читател, сканирана в полето за книги, вече
**сменя читателя** — дотук, при карти, номерирани 1, 2, 3…, тя заемаше книгата със
същия инвентарен номер на предишния. „Липсващ“ документ на гишето пита
„Документът е намерен?“ и се връща в „наличен“; „за реставрация“ предупреждава.
Редакцията на читател вече не измисля дата на съгласието по чл. 47, ал. 2.
Изтриването на читател със заделена книга повиква следващия в опашката, а
заличаването по чл. 17 казва кого е повикало. „Изгубена“ на стар запис с няколко
бройки се отказва (първо се разделя), таблото казва истинското състояние на
документа, пререгистрациите имат филтър в „Читатели“, а гишето казва при изтекла
регистрация.

**Отчисляване и инвентаризация — и с телефон.** Номер, въведен на телефона с
интервал („6 102“), ставаше два **други** документа, а истинският излизаше
„липсващ“ в подписания протокол — сега един ред е един код, а телефонът маха
интервалите и го казва. Изгубен документ, намерен при инвентаризация, вече
предупреждава с името на читателя. Представителният протокол и прозорецът казват
едно и също. Страницата за телефон: бутон „Добави“ (цифровата клавиатура на iPhone
няма Enter), броячът и „Спри камерата“ се виждат, докато камерата чете, бутоните
са за пръст, списъкът носи датата си и предупреждава, ако е от друг ден, а
програмата приема и файла, не само поставен текст.

**Печат.** Разпечатка, пусната от търсене в „Читатели“, се **смаляваше** според
екрана зад прегледа — карта 83×55 мм вместо 90×60, квитанция на 78 %; вече всяка
разпечатка е 1:1. Етикетите имат **отделно поле отгоре и отляво и отделно
разстояние по двете посоки**, и „започни от позиция N“ за полуизползван лист:
Avery L7160 и 4×10 вече падат в клетките си. Баркодът на етикета **не се свива** от
дълго име на читалището (беше 2,8 мм при „Братя Миладинови – 1869“, сега 11 мм).
Голям печат на етикети или карти върви на партиди (1 000 карти: от 4,7 ГБ на 0,7 ГБ
памет). Подписите не остават сами на празен лист, **всеки член на комисията
подписва на своя линия**, с името си, а многостраничните документи носят „стр. N
от M“. Дълга УДК не излиза извън сигнатурния етикет, празните листове в края
изчезнаха, а известията вече не закриват бутоните „Запиши“ и „Печат“.

**Сигнатурата** е една и съща навсякъде: книга, описана с УДК и авторски знак, я
има в колоната „Сигнатура“ на инвентарната книга (реквизит по чл. 16, ал. 1), в
„Книги“, на етикета (без повторена УДК) и в онлайн каталога.

**Онлайн каталог и МЗС.** Една пробна книга в нова база заменяше целия
публикуван каталог (10 записа → 1); сега рязкото свиване се спира и програмата
пита. Инвентаризация, внос, сливане на автори и отказана резервация вече
обновяват сайта; недостъпна папка се казва на екрана; заделена книга е „заета“
онлайн; филтрите на сайта гледат всеки екземпляр; търсенето намира „vazov“ и
„толкин“. МЗС вече е свързано: наш документ, изпратен на друга библиотека, **не се
заема** и е „зает“ онлайн; получената чужда книга се дава на читателя по самата
заявка, без да влиза във фонда; датите по състояния се пишат сами, прескачането
се отказва, а изтеклият срок е на таблото.

**Краезнание, периодика и Дневник.** Броят на ежедневника от 31 декември, получен
на 3 януари, вече влиза в **комплекта на своята година** (и с цената си).
Часовете в Дневника приемат „8“ и „7,5“ — дотук ставаха мълчаливо нула. „⚡
Предложи“ брои читателите на гишето за посещения, така че децата вече не
надхвърлят всички. Дневникът се попълва подробно за всеки ден, не само за днес, и
се печата на два листа. „Движение на фонда“ и КДБФ Част № 1 казват едно и също
число. Връзките в краезнанието се виждат и в двете посоки (и в картона на книга),
снимките не пътуват при търсене (51 МБ → няколко КБ), махането на снимка пита,
персоналия приема само година, съименниците се различават, а указателят намира
по онова, което показва.

**Преглед на кода след кръга — още осем поправки.** Независимият преглед на
промените намери места, където новите връзки между областите не бяха докрай:

- **МЗС и резервациите.** Единствената бройка, изпратена на друга библиотека, не
  се заемаше — но и резервацията отказваше с „свободна е, заемете я“. Читателят не
  можеше нито едното. Резервациите вече броят бройките при партньора.
- **Изтриване на читател с чужда книга по МЗС** вече се отказва — както
  заличаването по чл. 17; иначе книгата на другата библиотека оставаше без човек.
- **Повторен запис на МЗС заявка** пази свързания документ: номер, съвпадащ с
  баркода на друг документ, правеше заявката незаписваема, а документ без инв. №
  губеше връзката.
- **Пробна база и онлайн каталогът.** Спирането на записа, който би свил
  публикувания каталог (К1), вече се казва **веднага** при вписване на книга, а не
  само в „Онлайн каталог“.
- **Прескочени номера в инвентарната книга:** заглавие „Задачи от 1 до 100“ вече
  не се чете като прескочени номера 1–100.
- **Изтриване/заличаване на читател** казва „съобщете на …“ само за наистина
  новоповикан читател, не за вече заделена резервация.
- **Печат на партиди:** накрая пише „изпратени за печат“, не „отпечатани“ —
  програмата не може да знае дали печатът на някоя е бил отказан в прозореца на
  Windows.
- **Съименниците в краезнанието** се броят веднъж и се пазят до промяна, вместо
  по едно преброяване на цялата картотека за всеки ред; правилото за името е едно
  за двата модула.

Всяка е закована в `test/pregled-v2469.test.js` (8 теста, през истинския
`main.js`) — и осемте падат върху кода преди поправката; четири мутации — уловени.

**Проверено:** `npm run test:all` — проверката на типовете и **2 249 теста, 0 неуспешни**, в UTC и в
Europe/Sofia; каталожната страница — 8 сценария и мащаб 15 002 записа; мутационна
проверка — **367 мутации, всички уловени**, с минаваща контролна. Новите тестове на
кръга (139) бяха пуснати и **върху кода отпреди него**: 129 падат, тоест находките са
истински. Петте теста за печат в истински Chromium (размер на картата, листове
Avery L7160 и 4×10, баркод и УДК на етикета, страници) са пуснати отделно с
Chromium и pdftotext — минават тук, падат върху стария код. Схемата е 18
(миграцията пази всичко вписано досега непроменено).

**EN:** **A full test of the program and all 67 findings from it.** Six areas were
run as a real working day — from an empty library to a 15 000-document
collection: cataloguing and acquisition, the circulation desk, deaccession and
stocktaking (including by phone), printing of labels, cards and documents, the
online catalogue and interlibrary loan, local studies and the daily register.
Printouts were really printed to PDF and their barcodes read by two decoders; the
phone was fed video of a real label in place of a camera. The core worked; the
problems were at the edges — where something comes from outside (an old
inventory file, a phone, a ready-made label sheet) or where two rules meet. All
67 are fixed, each pinned by a test that fails without it.

**Money.** A revoked art. 30 (5) act that the reader had paid made the desk
charge the late fee **a second time** for the same days — no longer. A manual
"compensation" for a damaged cover swallowed the payment of an already-paid late
fee, so the art. 43 letter demanded it again: late fees now have **their own
charge type**, and existing rows are migrated. Credit on the account reduces
"Total due". "2,5" in the compensation-multiplier and suspension fields became
25 (a lost €5 book → €125); the decimal comma is accepted there too. An old
inventory file with a "Price (BGN)" column is now imported **as leva**, and the
report always says how many rows were taken as euro and how many were
converted. "2,40 лв." in the leva field no longer silently becomes €0.00.

**The desk.** The next reader's card scanned into the book field now **switches
the reader** — until now, with cards numbered 1, 2, 3…, it lent that
inventory number to the previous reader. A "missing" document asks "Has it been
found?" and returns to "available"; "for repair" warns. Editing a reader no
longer invents a date for the art. 47 (2) consent. Deleting a reader holding a
reserved book calls the next in the queue, and erasure under GDPR art. 17 says
whom it called. The dashboard shows a document's real status; re-registrations
have a filter.

**Deaccession and stocktaking, including by phone.** A number typed on the
phone with a space ("6 102") became two **other** documents while the real one
went "missing" on the signed protocol — one line is now one code. A lost
document found during stocktaking now warns with the reader's name. The phone
page has an "Add" button (the iPhone numeric keypad has no Enter), keeps its
counter visible while the camera reads, dates its list, and the program accepts
the file itself.

**Printing.** A printout started from a search in "Readers" was **shrunk** to
the screen behind the preview — a card at 83×55 mm instead of 90×60, a receipt
at 78 %; every printout is now 1:1. Labels have **separate top/left margins and
separate horizontal/vertical gaps**, plus "start at position N": Avery L7160 and
4×10 sheets now land in their cells. The label barcode **no longer shrinks**
under a long library name (2.8 mm → 11 mm). Large label/card runs print in
batches (1 000 cards: 4.7 GB → 0.7 GB). Signatures no longer sit alone on a
blank page, **each committee member signs on their own line**, and multi-page
documents carry "page N of M".

**Call number** is the same everywhere — inventory book, Books, spine label,
online catalogue — including books described only by UDC and author mark.

**Online catalogue and ILL.** One test book in a new database replaced the whole
published catalogue (10 → 1); a sharp drop is now held and the program asks.
Stocktaking, import, author merges and cancelled holds now update the site; an
unreachable folder is shown; reserved books show as on loan; site filters look
at every copy; search finds "vazov" and "tolkien". ILL is now linked: our book
sent to another library **cannot be lent** and shows as on loan online, a
borrowed book is lent to the reader on the request itself without entering the
collection, state dates are recorded, skipping states is refused, and overdue
ILL items appear on the dashboard.

**Local studies, periodicals and the daily register.** A daily's 31 December
issue received on 3 January now joins **its own year's volume**. Register hours
accept "8" and "7,5" (they silently became zero). "⚡ Suggest" counts desk readers
as visits. Any day can be filled in detail, and a month prints on two sheets.
"Collection movement" and register part 1 agree. Local-studies links show both
ways, photos no longer travel with every search (51 MB → a few KB), removing a
photo asks, a person can have just a year, namesakes are told apart.

**Code review after the round — eight more fixes.** An independent review found
places where the new links between areas were not complete:

- **Interlibrary loan and holds.** The only copy sent to another library could not
  be borrowed — but a hold was refused too ("it is free, borrow it"). Holds now
  count copies away at the partner.
- **Deleting a reader holding another library's book** is refused, as GDPR
  erasure already was.
- **Re-saving an interlibrary request** keeps the linked document (a number equal
  to another document's barcode made the request unsavable; a document without an
  inventory number lost the link).
- **Test database and the online catalogue.** The block on a write that would
  shrink the published catalogue (K1) is now reported **when the book is saved**.
- **Skipped numbers in the inventory book:** a title like "Задачи от 1 до 100" is
  no longer read as skipped numbers 1–100.
- **Deleting/erasing a reader** says "tell …" only for a newly called reader, not
  for an already set-aside hold.
- **Batch printing** ends with "sent to print", not "printed" — the program cannot
  know whether a batch was cancelled in the Windows print dialog.
- **Namesakes in local studies** are counted once and cached until a change,
  instead of a full scan per row; the name rule is shared by both modules.

Each is pinned in `test/pregled-v2469.test.js` (8 tests through the real `main.js`),
all eight failing on the code before the fix; four mutations — caught.

**Verified:** `npm run test:all` — the type check and **2,249 tests, 0 failures**, in UTC and in
Europe/Sofia; catalogue page — 8 scenarios and a 15 002-record scale run;
mutation testing — **367 mutations, all caught**, control passing. The round's new
tests (139) were also run **on the code before it**: 129 fail, i.e. the findings are
real. The five print tests in real Chromium (card size, Avery L7160 and 4×10 sheets,
label barcode and UDC, pages) were run separately with Chromium and pdftotext —
pass here, fail on the old code. Schema 18.

> **Shared database on several computers:** this release raises the database version
> (migration 18). Update **all** workstations — an older version refuses to open an
> already upgraded database so as not to damage it.

## v2.4.68

**BG:** **Проверка на типовете в CI — без промяна в работата на програмата.**
Изданието не носи нищо ново за библиотекаря; то добавя още една автоматична
проверка при всяка промяна в кода.

**Какво се проверява.** Програмата си остава на JavaScript — нищо не се компилира.
TypeScript (`tsc --checkJs`) само чете кода и спира промяната, когато изглед вика
метод на `window.api`, който `preload.js` не излага (например `api.loans.chekout`),
чете поле, което елементът на страницата няма, или подава на функция грешен брой
аргументи. Проверката минава за секунди и е първа в `npm run test:all`.

**Описанието на моста към главния процес се извежда от самия `preload.js`**
(`scripts/gen-api-types.js` → `types/api.generated.d.ts`, 243 метода), а не се
пише на ръка — затова не може да остарее незабелязано: CI пада, докато не се
обнови с `npm run gen:api-types`.

**Какво показа първото пускане.** 563 съобщения, от които **нито едно истинска
грешка**: 349 бяха самият `window.api` (без описание), останалите — стойности на
`window`, полета на HTML елементи, изваждане на дати, параметри по подразбиране.
Всички са изчистени с описания и JSDoc указания; на шест места изваждането на дати
и на две проверката за невалидна дата вече минават през `getTime()` — същият
резултат, включително за невалидна дата.
Единственото смислено попадение — излишен аргумент към `renderInventRun()` в
`src/views/mobile.js` — беше безвредно и е махнато.

**Проверено:** нов `test/typecheck-v2468.test.js` — описанието отговаря на
`preload.js`, а грешно име на метод, на група или неописана стойност на `window`
е грешка, вярното извикване — не. Три мутации (`api: any`; остаряло описание;
`Window` с празен индекс) — всяка уловена. Пълна поредица: **2102 успешни, 0
неуспешни**, в UTC и Europe/Sofia; сайтът — 8 сценария и мащаб 15 002 записа.

**EN:** **Type checking in CI — no change in how the program works.** This release
brings nothing new for the librarian; it adds one more automatic check on every code
change.

**What is checked.** The program stays JavaScript — nothing is compiled. TypeScript
(`tsc --checkJs`) only reads the code and stops a change when a view calls a
`window.api` method that `preload.js` does not expose (e.g. `api.loans.chekout`),
reads a property the page element does not have, or passes a function the wrong
number of arguments. The check takes seconds and runs first in `npm run test:all`.

**The description of the bridge to the main process is derived from `preload.js`
itself** (`scripts/gen-api-types.js` → `types/api.generated.d.ts`, 243 methods), not
written by hand, so it cannot go stale unnoticed: CI fails until it is regenerated
with `npm run gen:api-types`.

**What the first run showed.** 563 messages, **none of them a real bug**: 349 were
`window.api` itself (undescribed), the rest were `window` values, HTML element
properties, date subtraction and default parameters. All are cleared with
declarations and JSDoc hints; in six places date subtraction and in two the
invalid-date check now go through `getTime()` — same result, including for an
invalid date. The only meaningful hit —
a superfluous argument to `renderInventRun()` in `src/views/mobile.js` — was harmless
and has been removed.

**Verified:** new `test/typecheck-v2468.test.js` — the description matches
`preload.js`, and a wrong method name, a wrong group or an undeclared `window` value
is an error while a correct call is not. Three mutations (`api: any`; stale
description; `Window` with a catch-all index) — each caught. Full suite: **2102
passed, 0 failed**, in UTC and Europe/Sofia; the site — 8 scenarios and a
15,002-record scale test.

## v2.4.67

**BG:** **Проверка за грешки: единадесет поправки в парите, отчетите, инвентаризацията
и датата „днес“.** Всяка находка е възпроизведена на истинска база, преди да бъде
пипната, и всеки нов тест е проверен с връщане на поправката.

> **Споделена база на няколко компютъра:** това издание вдига версията на базата
> (миграция 17). Обновете **всички** работни места — по-старата версия отказва да
> отвори вече обновена база, за да не я повреди.

**Пари**

- **Десетичната запетая в полетата за суми.** „12,50“ в поле за цена, глоба или
  такса ставаше **1250** — полето за число в Chromium изхвърля запетаята, без
  грешка. Същото и в „Настройки“ (обезщетение „0,10“ ставаше 10 € на ден). Полетата
  за пари вече приемат и запетая, и точка.
- **Закръгляне до евроцент.** 1,005 € ставаше 1,00 вместо 1,01 — двоичният запис на
  1,005 е малко под половината. Едно общо закръгляне за сметката, заеманията,
  актовете, периодиката и цените.
- **Аванс.** Плащане, записано ден **преди** начислението, не покриваше по-късното
  начисление — сметката, писмото и годишният отчет продължаваха да искат сумата.
  Надплатеното вече остава като кредит за следващите начисления, а годишният отчет
  брои събраното обезщетение в годината на плащането — и числото за вече подписана
  година не се мени по-късно.

**Отчети**

- **КДБФ: наличността към 01.01 = наличността към 31.12 на миналата година** и когато
  има отчислен документ без дата на постъпване. Такъв документ вече се показва отделно
  с бележка, вместо да разминава двете години.
- **КДБФ: броячът „не участват в наличността“** брои и неразпознаваемите дати
  („НЕВАЛИДНА-99-99“, „3.05.2019“), не само празните — бележката под книгата вече не
  мълчи, когато наличността е по-ниска.
- **Търсенето в одитната следа** намира и с малки букви на кирилица, а „%“ и „_“ се
  търсят буквално.

**Инвентаризация**

- **Многобройни записи и частично заети бройки.** Запис с 3 бройки, от които 1 е
  заета, се броеше или изцяло липсващ, или изцяло наличен. Протоколът вече брои по
  бройки: заетите не са липса, останалите несканирани — са (а при запис „за
  реставрация“ или „изгубен“ — в своята категория, не срещу чл. 41). „Проект за акт
  от липсите“ дава свой инвентарен номер **само на липсващите бройки** и те остават
  „липсващ“ до утвърждаването; заетите и намерените след проверката остават под
  стария номер и не влизат в акта.
- **Нормативът по чл. 41 се „снима“ при приключване.** Смяната на процента на
  свободния достъп в „Настройки“ пренаписваше допустимата липса и на вече подписани
  протоколи. Процентът вече се пази в самия протокол; заварените приключени протоколи
  получават процента от момента на обновяването (миграция 17).

**Резервации**

- **Втора върната бройка** не се заделя повторно за читател, който вече има заделена.
- **Заличаването по чл. 17** на читател със заделена книга повиква следващия в
  опашката — досега той оставаше „чака“ завинаги.

**Датата „днес“ по часовника на компютъра, не по Гринуич.** Между 00:00 и 03:00
българско време UTC е още вчера: заемане след полунощ се записваше с вчерашна дата (а
екранът, вече по местно време, можеше да го откаже като „бъдеща дата“), книга с падеж
вчера не беше просрочена, копието от 00:30 носеше вчерашна дата (и не се криптираше
като „днешно“), а напомнянето, резервацията и анулираният акт се показваха с
вчерашния ден и часа в Гринуич. Сега „днес“ е местната
дата навсякъде — в програмата, в заявките към базата и на екрана. Смятането с дати
(добави N дни, ден от седмицата) остава защитено от смяната на часа.

**Проверено:** нови `test/pari-v2467.test.js` (14 теста, през истинския екран и
истинския `main.js`) и `test/proverka-v2467.test.js` (11 теста), всяка поправка — с
мутация, която я връща и тестът пада; след това независим преглед на кода и втори
кръг поправки по него. Датата „днес“ е проверена и с **подменен часовник на 00:30
софийско време** (libfaketime): старият код там дава UTC дата 2026-09-24 вместо
2026-09-25; при този час минава цялата поредица освен три теста за копията, които
падат и със стария код, защото времената на файловете идват от истинския часовник. Пълна поредица:
**2100 успешни, 0 неуспешни**, в UTC и Europe/Sofia; сайтът — 8 сценария и мащаб
15 002 записа.

**EN:** **Bug hunt: eleven fixes in money, reports, stocktaking and the date "today".**
Every finding was reproduced on a real database before it was touched, and every new
test was verified by reverting the fix.

> **Shared database on several computers:** this release raises the database version
> (migration 17). Update **all** workstations — an older version refuses to open an
> already upgraded database so as not to damage it.

**Money**

- **Decimal comma in amount fields.** "12,50" in a price, fine or fee field became
  **1250** — Chromium's number input silently drops the comma. The same in Settings
  (a fine of "0,10" became €10 per day). Money fields now accept both comma and point.
- **Rounding to the euro cent.** €1.005 became 1.00 instead of 1.01 — the binary value
  of 1.005 is just below the half. One shared rounding for the account, loans, acts,
  periodicals and prices.
- **Advance payments.** A payment recorded a day **before** the charge did not cover
  the later charge — the account, the letter and the annual report kept asking for it.
  Overpayment now stays as credit for later charges, and the annual report counts
  collected compensation in the year of payment — and a signed year's figure does
  not change later.

**Reports**

- **Accession ledger (KDBF): stock on 1 Jan = stock on 31 Dec of the previous year**,
  also when a deaccessioned document has no accession date. Such a document is now
  shown separately with a note instead of making the two years disagree.
- **KDBF: the "not counted in stock" counter** also counts unparseable dates
  ("НЕВАЛИДНА-99-99", "3.05.2019"), not only empty ones.
- **Audit trail search** finds lower-case Cyrillic, and "%" and "_" are matched
  literally.

**Stocktaking**

- **Multi-copy records and partly loaned copies.** A record with 3 copies, 1 of them
  on loan, was counted either fully missing or fully present. The report now counts
  copies: loaned ones are not missing, the remaining unscanned ones are (for a record
  "at the bindery" or "lost", they go to that category, not against Art. 41). The
  draft act from shortages gives its own inventory number **only to the missing
  copies**, which stay "missing" until approval; loaned copies and copies found after
  the check stay under the old number and are not deaccessioned.
- **The Art. 41 allowance is snapshotted at closing.** Changing the open-access
  percentage in Settings rewrote the allowed loss of already signed reports. The
  percentage is now stored in the report itself; existing closed reports get the
  percentage in effect at upgrade time (migration 17).

**Holds**

- **A second returned copy** is not set aside again for a reader who already has one.
- **GDPR erasure (Art. 17)** of a reader with a set-aside copy calls the next reader in
  the queue — until now they stayed "waiting" forever.

**"Today" by the computer's clock, not Greenwich.** Between 00:00 and 03:00 Bulgarian
time UTC is still yesterday: a loan after midnight was dated yesterday (and the screen,
already on local time, could refuse it as a "future date"), a book due yesterday was
not overdue, the 00:30 backup carried yesterday's date (and was not encrypted as
"today's"), and reminders, holds and revoked acts were shown with yesterday's day and
Greenwich time. "Today" is now the local date
everywhere — in the program, in database queries and on screen. Date arithmetic (add N
days, weekday) stays safe from DST changes.

**Verified:** new `test/pari-v2467.test.js` (14 tests, through the real screen and
the real `main.js`) and `test/proverka-v2467.test.js` (11 tests), each fix with a
mutation that reverts it and makes the test fail; then an independent code review and a
second round of fixes from it. "Today" was also checked with a **faked clock at 00:30
Sofia time** (libfaketime): the old code there yields the UTC date 2026-09-24 instead of
2026-09-25; at that hour the whole suite passes except three backup tests that also
fail with the old code, because file times come from the real clock. Full suite: **2100
passed, 0 failed**, in UTC and Europe/Sofia; the site — 8 scenarios and a 15,002-record
scale test.

## v2.4.66

**BG:** **Цена в левове от стар файл се превръща в евро при внос.** Решение на
библиотеката след прегледа на v2.4.65.

**Какво ставаше.** Старите описи обикновено са водени в левове — „12,50 лв.“. До
v2.4.64 вносът вземаше такава цена **за евро**: фондът излизаше почти двойно
надценен, в КДБФ, в инвентарната книга и в годишния отчет, без нито дума. Във
v2.4.65 вносът започна да минава през строгата проверка на цената (същата като при
вписване от екрана) и същата цена влизаше като **0,00 €** с предупреждение на всеки
ред — пет хиляди реда в левове ставаха пет хиляди предупреждения и фонд на стойност
нула.

**Какво прави сега.** Валутата се разпознава изрично — отпред или отзад, с или без
точка, с какъвто и да е регистър:

- „лв“, „лв.“, „лева“, „BGN“ → превръща се по фиксирания курс **1 € = 1,95583
  лв.** (Регламент (ЕС) 2025/1409) и се закръгля до евроцент — със същата формула,
  с която бяха превърнати заварените цени при преминаването към евро.
  `12,50 лв. → 6,39 €`, `19,56 лв. → 10,00 €`;
- „€“, „EUR“, „евро“ → остава, както е;
- **число без валута се приема за евро**, както досега: програмата вече води евро и
  не може да познае, че неозначено число е в левове.

Самото число след валутата минава през **същата** проверка като при ръчно вписване:
отрицателна цена в левове пак отпада с обяснение, а запис с разделител за хилядите
(„1.234,50 лв.“) пак влиза с 0 и предупреждение, вместо тихо да стане 0,63 € или
1 234,50 €. Отчетът след вноса казва **колко** цени са превърнати — веднъж, с
числото и с курса, а не на всеки ред.

Курсът не е записан наново: вносът го получава от същото място в програмата, от
което го взимат всички други сметки в евро.

**Проверено:** нов `test/leva-v2466.test.js` минава през **истинския екран за внос и
истинския `main.js`** — така проверява и че курсът наистина стига до вноса. Шест
мутации (без превръщане; курсът не е подаден; без бележка в отчета; без разпознаване
отпред; без „BGN“; без отказ на отрицателна цена) — всяка уловена. Пълна поредица:
**2073 успешни, 0 неуспешни**, в UTC и Europe/Sofia; сайтът — 8 сценария и мащаб
15 002 записа.

**EN:** **A price in leva from an old file is converted to euro on import.** The
library's decision after reviewing v2.4.65.

**What used to happen.** Old inventories are usually kept in leva — "12,50 лв.". Up to
v2.4.64, import took such a price **as euro**: the collection came out almost twice its
value in the accession ledger, the inventory book and the annual report, without a
word. In v2.4.65 import began to go through the strict price check (the same one used
when registering on screen) and the same price came in as **0.00 €** with a warning on
every row — five thousand rows in leva became five thousand warnings and a collection
valued at zero.

**What it does now.** The currency is recognised explicitly — before or after the
number, with or without a full stop, in any case:

- "лв", "лв.", "лева", "BGN" → converted at the fixed rate of **1 € = 1.95583
  leva** (Regulation (EU) 2025/1409) and rounded to the euro cent — with the same formula
  used to convert existing prices when the program moved to the euro.
  `12,50 лв. → 6.39 €`, `19,56 лв. → 10.00 €`;
- "€", "EUR", "евро" → left as they are;
- **a number with no currency is taken as euro**, as before: the program now keeps
  euro and cannot guess that an unmarked number is in leva.

The number after the currency goes through the **same** check as manual entry: a
negative price in leva is still rejected with an explanation, and an entry with a
thousands separator ("1.234,50 лв.") still comes in as 0 with a warning, instead of
silently becoming 0.63 € or 1,234.50 €. The report after import says **how many**
prices were converted — once, with the number and the rate, not on every row.

The rate is not written down a second time: import receives it from the same place in
the program that every other euro calculation uses.

**Verified:** the new `test/leva-v2466.test.js` goes through **the real import screen
and the real `main.js`** — so it also checks that the rate actually reaches the import.
Six mutations (no conversion; rate not passed; no note in the report; no recognition
before the number; no "BGN"; no rejection of a negative price) — each caught. Full
suite: **2073 passing, 0 failing**, in UTC and Europe/Sofia; the site — 8 scenarios and
a 15 002-record scale run.

## v2.4.65

**BG:** Кръг по **проверка**: шест области бяха минати през истинската програма —
истински `main.js`, истински обработчици, истинска база, истински екран — и всяка
находка беше **възпроизведена**, преди да бъде пипната. Намериха се 46. Всичките са
поправени и всяка е закована с тест, който пада, ако поправката се върне назад.
Повечето не са грешки в сметките, а **числа и документи, които не си съответстват**:
екран, който казва едно, и подписан лист, който казва друго.

**Изгубената книга вече минава по един и същи път от начало до край.** Дотук тази
верига се късаше на четири места. Документ, приключен с „Документът е изгубен“ —
тоест с име на читател, с начислено обезщетение и с основание по **чл. 30, т. 5**
(невърнат от ползвател) — при пълна инвентаризация се презаписваше като **„липсващ“**.
Оттам нататък той влизаше в протокола по чл. 40 като установена при проверката липса,
броеше се срещу норматива за естествен отпад по **чл. 41** (а превишението задейства
реда по чл. 51 – 53) и „Проект за акт от липсите“ му предлагаше **чл. 30, т. 6**.
Три последици от едно презаписване: сгрешено основание в подписан акт, завишени липси
и скъсана връзка с обезщетението, което читателят дължи. Сега изгубените се извиняват
отделно, имат **собствен ред в протокола** („изгубени от ползватели, установени преди
проверката — отчисляват се с акт по чл. 30, т. 5“) и състоянието им не се пипа.

**А когато книгата се намери, вече има път назад.** Досега програмата сама съветваше
„ако документът се е намерил, върнете състоянието му на «наличен» от «Книги»“ —
и библиотекарката го правеше, но нищо не се променяше: редът оставаше в списъка
„подлежат на отчисляване с акт по чл. 30, т. 5“ **завинаги**, а обезщетението за
книга, която стои на рафта, продължаваше да тежи на читателската сметка. Добавено е
действие **„Документът се намери“** до реда в „Просрочени“: сваля белега, връща
състоянието и предлага да сторнира начислението за самия документ — **забавата
остава дължима**, защото тя е за времето, а не за книгата. За документ, който вече
е отчислен с акт, пътят е друг (анулиране на акта) и програмата го казва.

**Анулирането на акт вече казва какво ОСТАВА.** Акт по чл. 30, т. 5 начислява
обезщетение и забава по сметката на читателя. Ако по тях е плащано, анулирането не
може да ги отмени — и не ги отменяше, — но екранът съобщаваше само „Актът е анулиран.
Номерът остава зает“. Читателят идваше на гишето и питаше откъде е сумата, а
библиотекарката нямаше откъде да знае. Сега се изписват името, инвентарният номер,
видът на начислението, начисленото, събраното, остатъкът и общият сбор — и къде се
урежда. Същото анулиране вече и **изчиства събитието „изгубен“**, което оставаше в
регистъра за книга, която е на рафта.

**Разделянето на липсващ запис вече не връща екземплярите във фонда.** Стар ред с
три екземпляра под един номер, липсващ изцяло: протоколът казваше „Липсващи: 3“,
„Проект за акт от липсите“ го разделяше правилно (по v2.4.62), но двата нови реда
излизаха със състояние **„наличен“** — и програмата почваше да брои **един** липсващ
вместо три. Ако комисията не утвърдеше проекта, двата документа оставаха „налични“
завинаги: броят се във фонда, могат да се заемат, влизат в онлайн каталога. Сега
новите редове наследяват състоянието на оригинала. Единичното „Раздели“ (скъсаната
книга в ръката на комисията) остава каквото беше.

**Напомнителното писмо вече не иска платени пари.** Екранът „Просрочени“, печатното
писмо по **чл. 43** и SMS-ът събираха начисленото плюс новите дни, без да поглеждат
читателската сметка. Читател, който е платил забавата си на гишето, получаваше
подписан документ с искане за същата сума. Сега „Общо дължимо“ значи точно това —
**остава да се плати**, — а начисленото и платеното се изписват отделно, когато има
платено.

**Вносът вече не пуска в инвентарната книга неща, които после не могат да се поправят.**
Ред с цена `-99` влизаше безпрепятствено: КДБФ показваше наличност **−89 €**,
инвентарната книга „Неотчислени −89.00 €“, „Проверка на данните“ не намираше нищо, а
самият запис не можеше да се поправи от картона, защото формата отказваше цена,
която библиотекарката не беше въвеждала. Цената във вноса вече минава през същата
проверка като вписването от екрана (`parseBookPrice`), а редът отпада с обяснение.
Нечислова цена („безплатно“) вече дава предупреждение вместо тиха нула.

**Повреден ред по средата на файла вече не се премълчава.** Файл с незатворена
кавичка изяждаше остатъка си: три документа изчезваха безследно, един влизаше със
слепено 80-знаково заглавие, а отчетът гласеше „2 въведени · 0 пропуснати · няма
грешки“. Програмата **вече беше изчислила** предупреждението — просто не го показваше
никъде. Сега то стои в прозореца за съответствие, над бутона „Въведи N реда“,
повтаря се в отчета и влиза в дневника. А ред, чийто инвентарен номер е зает от
съвсем друга книга, вече се назовава поименно („ред 2 (№ 700) — «…»: номерът вече е
зает от «…»“) вместо да се брои мълчаливо като „пропуснат“.

**Личните данни — три дупки наведнъж.** Анонимизирането обезличаваше реда „Нов
читател“, но оставяше името и номера на картата дословно във всеки ред **„Заемане“**
— а те са най-многобройните в цялата следа (по 50 – 150 на ден), и вървят с всяко
резервно копие. Отгоре броячът обявяваше „1 запис ще бъде обезличен“, когато редовете
с име са четири. Сега се маха само частта „; читател … (карта …)“ — инвентарният
номер и заглавието остават, за да продължи следата да документира кой документ е бил
зает. Второ: **„Пълен износ на данните“** скриваше адреса, телефона и имейла в
`chitateli.csv`, а ги изнасяше в чист текст в `odit-sleda.csv` — в същия архив, който
се носи на флашка. Сега `audit_log.diff` се маскира винаги, `audit_log.detail` — при
заключена защита, и ПРОЧЕТИ-МЕ.txt взема списъка от същото място, откъдето се прави
маскирането, тоест обещанието и действието вече не могат да се разминат. Трето:
за читател, поискал заличаване по **чл. 17 от ОРЗД**, нямаше път — анонимизирането
работи само „всичко отпреди N години“. Добавено е **„Заличи данните на този читател“**:
прилага същите правила по конкретния човек, независимо от срока, прехвърля заеманията
и сметката към служебен запис (отчетността по чл. 30 не мърда) и казва изрично, че
резервните копия не се пипат.

**Съгласията.** След обновяването заварените читатели се оказваха с неотбелязано
съгласие по **чл. 47, ал. 2** и гишето отказваше на всичките наведнъж — а нямаше нито
етикет, нито филтър, по който да бъдат намерени: червена кутия с бутон „Отвори
картона“, по един читател. Сега „Читатели“ има филтър и брояч **„без съгласие“**, а
отбелязването приема **датата на подписа** (дотук картон, подписан през 2019 г.,
получаваше днешна дата). Миграция, която мълчаливо вдига съгласието, не е правена —
съгласието е подпис, не настройка. Отделно: за **дете до 14 г.** съгласието на
родител/настойник беше поле без проверка — отметка-украса. Сега се иска както при
пълнолетния, а отказът на гишето назовава изхода. И: изтриването на читател **без
история** — най-лесното, с едно натискане — не оставяше нито ред в следата; сега
оставя (без ЕГН, телефон и адрес, защото следата се изнася в CSV).

**Резервните копия и самоличността след „започване на чисто“.** Прекриптирането при
смяна на паролата хващаше само `auto-ГГГГ-ММ-ДД.invbak` и пропускаше **междинните**
копия (`…-ЧЧММ.invbak`, на всеки три часа и при всяко затваряне — до ~120 файла) и
ръчните. Тоест най-прясното копие, това от последното затваряне с целия последен
работен ден, оставаше отваряемо със **старата** парола, докато екранът показваше
зелено „прекриптирано“. Ако паролата се сменя, защото старата е компрометирана, това
е дупка — затворена е. А след **„Изтриване на всички данни“** новата библиотека
наследяваше папката и профила на старата: първата вписана книга презаписваше
`katalog.json` в чуждото работно копие, таймерът го качваше в чуждия GitHub профил, а
публикуваният файл продължаваше да се представя с името и селото на предишната
библиотека. Сега връзката с онлайн каталога се **нулира безусловно** (тя е адрес към
чужда папка, не предпочитание), а самоличността — по изрична отметка **„това е нова
библиотека“**, защото най-честият повод е същата библиотека да изчисти пробни записи.

**Одитната следа вече покрива и действията, за които съществува.** Без нито ред
минаваха: смяната на GitHub хранилището (тя решава кой адрес чете сайтът), спирането
на онлайн каталога (сайтът замръзва, без да го каже), **успешното** възстановяване на
резервно копие (вписваше се само провалът, тоест възстановената база мълчеше за
собствената си подмяна — сега редът се пише в нея, преди да заеме мястото си),
износът на самата одитна следа (единственото извеждане на данни навън без следа) и
преместването на базата. Груповата редакция пък вписваше „4 документ(а) — състояние →
липсващ“ без нито един номер, докато **чл. 17, ал. 2** иска отговор за всеки вписан
ред — сега изрежда реално променените. И редакцията на вписан документ вече минава
през потвърждението по чл. 17, ал. 2 **и от Таблото, и от „Проверка на данните“**,
а не само от „Инвентарна книга“, както обещаваше надписът.

**Периодиката.** Проверката „едно издание — един картон“ не работеше на кирилица:
`COLLATE NOCASE` на SQLite сгъва регистъра само за латиница, затова „Труд“, „ТРУД“ и
„труд“ получаваха **три отделни картона**, а „TRUD“ се отказваше правилно. Броевете
се разпръсваха, сборът на цените за годината ставаше грешен — а той е предложената
цена на годишния комплект в инвентарната книга (чл. 16). Търсенето в кардекса пък
отговаряше **„0 намерени“** за брой, който е вписан, щом броевете надхвърлят 3 000
(ежедневник от около 2015 г. насам): търсачката работеше върху нарисуваните редове, а
те спират на тавана. Сега филтрира самите броеве и рисува съвпаденията. Печатният
абонаментен списък броеше **отчислен** годишен комплект за „инвентиран“, докато
съседният екран показваше 0 за същото издание — а този лист отива при счетоводството.
Заместващ комплект след отчисляване не можеше да се впише от екрана, въпреки че
обработчикът отдавна го допуска. Кардексът показваше две различни бройки на два
съседни реда („300 от 405“ до „още 65 от общо 365“). И отказът при дублиран брой
съветваше да се отбележи в забележка, каквато във формата нямаше — вече има.

**Краезнанието.** Указателят на статиите не намираше по онова, което сам показва в
колона „Източник“: „Колектив“ и „бр. 21“ даваха нула, а „21“ — един. Персоналиите пък
излизаха в двоична подредба — „Ѝлчев“ преди „Ангелов“, а име с малка буква **след**
„Янков“ — и в разпечатката също; сега подредбата е българска, а при вписване на вече
съществуващо име програмата пита.

**Дневникът и годишният отчет.** DVD, говорещите книги, патентите и „друго“ се брояха
за **книги**, тоест колоните „DVD“ и „Говорещи книги“ на формуляра не получаваха нищо
никога — включително ако библиотекарката създаде вид с точното име от формуляра.
Колоната „Славянски“ не се предлагаше никога (картата знаеше пет езика). „2,7“ в
клетка се записваше като **2**, а клетката продължаваше да показва 2,7 — сега се
отказва с обяснение, защото числото на екрана и числото в подписания формуляр трябва
да са едно и също. „Запиши деня“ върху празен формуляр правеше ден от нули, таблото
го обявяваше „попълнен“ и годишният отчет го броеше за вписан работен ден — сега се
брои ден с поне едно вписано число или бележка. Печатът на месец без нито един вписан
ден излизаше като готов за подпис формуляр от нули; затворените дни от календара не
личаха в Дневника; трите различни „Всичко“ на Раздел Б стояха на подписан лист без
обяснението, което програмата държеше само в прозореца. И **„⚡ Предложи от
регистрите“** попълваше само възрастта, затова четирите „Всичко“ на Раздел А излизаха
2 / 0 / 1 / 0 — сега разминаването се изписва (автоматично попълване не се въвежда:
картотеката няма пол, образование и занятие). Посещенията се водят на две несвързани
места и двете влизат в отчета — не са слети (това е отделно решение), но вече се
съгласуват и се назовават, както „Проверка на данните“ прави за фонда.

**По-бързо, измерено.** Вписването на нова книга при свързан онлайн каталог струваше
**106 ms вместо 2 ms**, защото всяка книга пренаписваше целия 4,82 МБ `katalog.json`
синхронно — описването на партида от 40 книги замразяваше програмата за **4,2 секунди**
локално, и толкова пъти пренасяше 4,82 МБ по мрежата, ако папката е на споделен диск.
Намерението (да не се губи постъпление мълчаливо) е запазено: записът се проверява
евтино, а същинското публикуване минава по нормалния отложен път за промени по фонда.
Измерено: **5 132 → 37 – 44 ms** за същата партида. Пълният износ на данните пък
харчеше **544 от 1 490 ms** в едно ниво на свиване — level 6 дава 167 ms срещу 4 %
по-голям архив.

**И дребните, но видими.** Печатът на инвентарната книга за една година обявяваше
фонда на библиотеката с числото на **отпечатания диапазон** (а от v2.4.64 „една
година“ е подразбирането, и точно този лист се заверява по чл. 26, ал. 2) — сега
казва и двете числа. Партида с бъдеща дата (`2062` вместо `2026`) се приемаше,
изчезваше от КДБФ и после не можеше нито да се поправи, нито да се изтрие — вече се
отказва. Етикетите по диапазон мълчаха за липсващите номера и отказваха отворен
диапазон, какъвто обработчикът поддържа. Списъкът „Книги“ се свиваше от 3 000 на
2 000 реда при първото пречертаване и губеше честния надпис. Съобщението при повредено
резервно копие вграждаше цял абзац суров английски текст; броячът на некриптираните
копия описваше междинните като „отпреди включването на защитата“. И непозната стойност
за начина на постъпване излизаше като суровото съобщение на тригера.

**Поправено при прегледа на самия кръг.** Прегледът върна десет находки. Девет бяха
потвърдени, всяка **възпроизведена преди да бъде пипната** — трите за личните данни на
истинска база — и всяка покрита с тест, който пада, ако поправката се върне:

- **Заличаването по чл. 17 пипаше чужди редове.** Редовете в следата се търсеха като
  подниз, тоест заличаването на „Иван Петров“ обезличаваше необратимо и редовете на
  „Иван Петрова“ и на „Иван Петров-Стоянов“. Сега името трябва да стои като цяло, а ако
  до него има номер на карта — да е картата на същия човек. Пълен съименник с друга
  карта също остава непокътнат. Същото важи за историята на търсенията.
- **Заличаването прехвърляше и активните резервации** на служебния запис „—
  анонимизирани заемания —“, който тогава заемаше място в опашката пред истинските
  читатели. Сега чакащите и заделените се отказват, заделеният документ се освобождава,
  и броят им влиза в следата.
- **Два нови вида ред в следата оставаха с името на читателя** след анонимизиране и
  заличаване: „Документът се намери“ и „Изтрит читател“ (без история). Първият вече
  губи само читателя и пази инв. № и заглавието, както другите редове от гишето.
- **Заварената забава се водеше за платена.** Преди v2.4.61 продължението на просрочено
  заемане записваше забавата само в самото заемане, без ред в сметката. Новото смятане на
  „Общо дължимо“ гледаше само сметката, тоест такава забава изчезваше от „Просрочени“, от
  писмото по чл. 43 и от SMS-а, а писмото пишеше „от тях платени“ за пари, които никой
  не е давал. Сега се смята отделно — **консервативно**, като долна граница: програмата
  не иска сума, която не може да докаже.
- **„Документът се намери“ при непрочетено начисление** казваше „изтрито от картона
  по-рано“ (невярно) и откъсваше връзката на начислението със заемането. Сега казва, че
  начислението остава, и връзката се пази.
- **Заварени „Труд“ и „ТРУД“ ставаха нередактируеми.** Новата проверка за дубликат (с
  кирилица без значение на регистъра) се правеше при всеки запис, тоест отказваше дори
  смяна само на периодичността. Сега се прави само при смяна на заглавието.
- **Неуспешно преместване на базата оставяше в следата ред „преместена“.** Редът
  нарочно се пише преди копирането (за да го наследи новата база); при провал вече се
  допълва с ред, че опитът не е успял и базата е останала на мястото си.
- **Служебният запис се броеше за „читател без съгласие“**, тоест библиотека, в която
  всеки истински читател има съгласие, виждаше „1 без съгласие“.
- **Формата „Подробно за деня“ записваше „2,7“ като 0.** Клетките в таблицата бяха
  поправени в този кръг, но формата за деня води до същото място и беше останала с
  числово поле. Сега е текстова и отказва поименно всичко, което не е цяло число.

**Не е пипано, за решение:** вносът вече отказва цени с валута („12,50 лв.“) и ги вписва
като 0,00 € с предупреждение на всеки ред. Старото поведение ги вземаше за евро — също
грешно, при това мълчаливо. Правилният ход изисква решение: цена в левове от стар файл
да се превръща по официалния курс 1,95583 или не.

**Проверено:** пълната поредица е **2070 теста, 0 неуспешни**, в UTC и
Europe/Sofia; поправките от прегледа — 12 мутации, всяка уловена от точно своя тест.
Мутационната проверка на самия кръг (198 мутации, всички уловени) е по данните на
кръга — харнесът му е извън хранилището и тук не е пускан; проверките на публичния
каталог — 8 сценария и мащаб 15 002 записа.

**EN:** A **verification** round: six areas were exercised through the real program —
real `main.js`, real handlers, real database, real screen — and every finding was
**reproduced** before anything was touched. 46 were found. All are fixed, and each is
pinned by a test that fails if the fix is reverted. Most are not arithmetic errors but
**numbers and documents that disagree with each other**: one thing on screen, another
on the signed sheet.

**The lost book now follows one path from end to end.** That chain broke in four
places. A document closed as "lost" — with a reader's name, an assessed compensation
and grounds under **art. 30 (5)** (not returned by a user) — was overwritten as
**"missing"** by a full inventory check. From there it entered the art. 40 protocol as
a loss established *during the check*, counted against the natural-loss allowance of
**art. 41** (exceeding which triggers the art. 51–53 procedure), and the draft act
offered it **art. 30 (6)**. Three consequences from one overwrite: wrong grounds on a
signed act, inflated losses, and a severed link to the compensation the reader owes.
Lost documents are now excused separately, get **their own line in the protocol**, and
their status is left alone.

**And when the book turns up, there is now a way back.** The program itself advised
"if the document has been found, set its status back to «available» from «Books»" —
the librarian would do exactly that, and nothing changed: the row stayed on the
"to be deaccessioned under art. 30 (5)" list **forever**, and the compensation for a
book sitting on the shelf kept weighing on the reader's account. A **"The document was
found"** action has been added next to the row in "Overdue": it clears the flag,
restores the status and offers to reverse the charge for the document itself — **the
late fee stays payable**, because it is for the time, not for the book. For a document
already removed by an act the path is different (revoke the act), and the program says so.

**Revoking an act now says what REMAINS.** An act under art. 30 (5) charges
compensation and a fee to the reader's account. Where something has been paid against
them, revoking cannot undo them — and did not — but the screen said only "The act has
been revoked." Now the name, inventory number, kind of charge, amount charged,
amount collected, remainder and total are all spelled out, together with where to
settle it. The same revoke now also **clears the "lost" event** left behind for a book
that is back on the shelf.

**Splitting a missing record no longer returns the copies to the collection.** An old
row of three copies under one number, missing in full: the protocol said "Missing: 3",
the draft act split it correctly (per v2.4.62), but the two new rows came out
**"available"** — and the program began counting **one** missing instead of three. If
the committee did not approve the draft, those two stayed available forever: counted in
the collection, loanable, published in the online catalogue. New rows now inherit the
original's status.

**The reminder letter no longer asks for money already paid.** The "Overdue" screen,
the printed **art. 43** letter and the SMS added the charge plus the new days without
looking at the reader's account, so a reader who had paid at the desk received a signed
document demanding the same sum again. "Total due" now means exactly that — **what is
left to pay** — with charged and paid shown separately where anything has been paid.

**Import no longer lets in things that cannot be corrected afterwards.** A row priced
`-99` passed straight through: the register showed **−89 €** on hand, the inventory book
"−89.00 €", the data check found nothing, and the record could not be repaired from the
card because the form rejected a price the librarian had never entered. Import prices now
go through the same check as manual entry, and the row is rejected with an explanation. A
file with an unclosed quote used to swallow the rest of itself — three documents vanished
without trace while the report said "0 skipped, 0 errors" — even though the program had
**already computed** the warning and simply never showed it. It is now shown above the
"Import N rows" button, repeated in the report and written to the log. And a row whose
inventory number is taken by an entirely different book is now named, instead of being
silently counted as "skipped".

**Personal data — three holes at once.** Anonymisation cleared the "New reader" line but
left the name and card number verbatim in every **"Loan"** line — the most numerous in
the whole trail (50–150 a day), travelling with every backup — while the counter
announced "1 record will be anonymised" when four carried names. Only the "; reader …
(card …)" segment is now removed; the inventory number and title stay, so the trail goes
on documenting which document was lent. Second: **"Full data export"** masked address,
phone and e-mail in `chitateli.csv` while exporting them in clear text in
`odit-sleda.csv` — in the same archive that gets carried on a USB stick. Both are now
masked, and the README takes its list from the same place the masking does, so promise
and behaviour can no longer diverge. Third: for a reader requesting erasure under
**art. 17 GDPR** there was no path at all — anonymisation only works "everything older
than N years". **"Erase this reader's data"** has been added.

**Consents.** After the upgrade, pre-existing readers turned out to have no recorded
consent under **art. 47 (2)** and the desk refused all of them at once — with no label
and no filter to find them by. "Readers" now has a **"no consent"** filter and counter,
and recording it accepts **the date of the signature** (until now a card signed in 2019
got today's date). No migration silently raises consent — a consent is a signature, not
a setting. Separately, for a **child under 14** the parent's consent was a checkbox
nobody checked; it is now required, and deleting a reader **without history** now leaves
an audit line, which it did not.

**Backups and identity after "start clean".** Re-encryption on a password change caught
only `auto-YYYY-MM-DD.invbak` and missed the **intraday** copies (every three hours and
on every close — up to ~120 files) and the manual ones, so the freshest copy of all
stayed openable with the **old** password while the screen showed a green
"re-encrypted". And after **"Delete all data"** the new library inherited the old one's
folder and GitHub profile: the first book written overwrote `katalog.json` in someone
else's working copy, the timer pushed it to someone else's profile, and the published
file still carried the previous library's name. The catalogue link is now cleared
unconditionally; the identity only on an explicit "this is a new library" checkbox.

**The audit trail now covers the actions it exists for.** Changing the GitHub
repository, disconnecting the online catalogue, a **successful** restore from backup
(only failures were recorded, so a restored database said nothing about its own
replacement), exporting the audit trail itself and moving the database all passed
without a line. Bulk edit recorded "4 document(s) — status → missing" without a single
number, while **art. 17 (2)** requires an answer for every entry — it now lists the ones
actually changed. And editing a registered document now goes through the art. 17 (2)
confirmation from the Dashboard and from the data check too, not only from the
inventory book as the on-screen text promised.

**Periodicals.** The "one title, one card" check did not work in Cyrillic — SQLite's
`COLLATE NOCASE` folds case for Latin only — so "Труд", "ТРУД" and "труд" got **three
separate cards**, scattering the issues and corrupting the yearly price total that is
proposed as the bound volume's value (art. 16). Kardex search answered **"0 found"** for
an issue that exists once a title passes 3 000 issues. The printed subscription list
counted a **deaccessioned** annual volume as inventoried while the adjacent screen showed
0 for the same title; a replacement volume could not be entered from the screen at all;
and the kardex showed two different totals on two adjacent lines.

**Local studies.** The article index did not find what it displays in its own "Source"
column, and the persons index came out in binary order — "Ѝлчев" before "Ангелов" — on
screen and in print. Both fixed; duplicate names are now flagged on entry.

**The daily register and the annual report.** DVDs, talking books, patents and "other"
were all counted as **books**, so the form's "DVD" and "Talking books" columns never
received anything; the "Slavic" column was never offered; "2.7" in a cell was stored as
**2** while the cell went on showing 2.7; "Save the day" on an empty form produced a day
of zeros that the dashboard called "filled" and the annual report counted as a working
day; printing a month with nothing recorded produced a signature-ready form of zeros;
closed days were invisible; and "⚡ Suggest from the registers" filled only age, leaving
the four section-A totals contradicting one another. All are now either fixed or made
visible. Visits are still kept in two places — they are not merged (that is a separate
decision) — but the two are now reconciled and named.

**Faster, measured.** Registering a new book with the online catalogue connected cost
**106 ms instead of 2 ms**, because every single book rewrote the whole 4.82 MB
`katalog.json` synchronously — a batch of 40 books froze the program for **4.2 seconds**
locally, and pushed 4.82 MB over the network that many times if the folder is on a
share. The intent (never lose an acquisition silently) is preserved; measured
**5 132 → 37–44 ms** for the same batch. The full data export spent **544 of 1 490 ms**
in one compression level; level 6 costs 167 ms for a 4 % larger archive.

**Fixed while reviewing the round itself.** The review returned ten findings. Nine were
confirmed, each **reproduced before being touched** — the three about personal data on a
real database — and each covered by a test that fails if the fix is reverted:

- **Erasure under art. 17 touched other people's rows.** Audit rows were matched as a
  substring, so erasing "Иван Петров" irreversibly anonymised the rows of "Иван Петрова"
  and "Иван Петров-Стоянов" as well. The name must now stand as a whole word, and if a
  card number follows it, it must be the same person's card. A full namesake with a
  different card is left intact too. The same rule applies to the search history.
- **Erasure also moved active holds** onto the "— anonymised loans —" service record,
  which then held a place in the queue ahead of real readers. Waiting and set-aside holds
  are now cancelled, the set-aside item is released, and the count goes into the trail.
- **Two new kinds of audit row kept the reader's name** after anonymisation and
  erasure: "Документът се намери" (item found) and "Изтрит читател" (reader deleted, no
  history). The first now loses only the reader and keeps the inventory number and
  title, like the other circulation rows.
- **A legacy overdue fine was treated as paid.** Before v2.4.61, renewing an overdue
  loan recorded the fine only on the loan itself, with no account line. The new "total
  owed" looked only at the account, so such a fine disappeared from Overdue, from the
  art. 43 letter and from the SMS — and the letter said "of which paid" for money no one
  had handed over. It is now computed separately, **conservatively**, as a lower bound:
  the program never asks for an amount it cannot prove.
- **"Item found" with an unreadable charge** said "deleted from the card earlier"
  (untrue) and cut the link between the charge and the loan. It now says the charge
  stays, and the link is kept.
- **Pre-existing "Труд" and "ТРУД" became uneditable.** The new case-insensitive
  Cyrillic duplicate check ran on every save, so it refused even a change of frequency.
  It now runs only when the title changes.
- **A failed database move left a "moved" row in the trail.** That row is deliberately
  written before copying (so the new database inherits it); on failure it is now followed
  by a row stating the attempt failed and the database stayed where it was.
- **The service record was counted as a "reader without consent"**, so a library in
  which every real reader has consent saw "1 without consent".
- **The "Day details" form saved "2,7" as 0.** The table cells were fixed in this round,
  but the day form leads to the same place and still used a numeric field. It is now a
  text field and refuses, by name, anything that is not a whole number.

**Left as is, for a decision:** import now refuses prices with a currency ("12,50 лв.")
and records them as 0.00 € with a warning per row. The old behaviour took them as euro —
also wrong, and silently so. The right move needs a decision: whether a price in leva
from an old file should be converted at the official rate of 1.95583.

**Verified:** full suite **2070 tests, 0 failures**, in UTC and Europe/Sofia;
the review fixes — 12 mutations, each caught by exactly its own test. The round's own
mutation testing (198 mutations, all caught) is as reported by the round — its harness
lives outside the repository and was not run here; catalogue page checks — 8 scenarios and
a 15 002-record scale run.

## v2.4.64

**BG:** Кръг по **измерване**, не по четене на кода. Истинската програма беше пусната
върху истински фонд — 15 000 документа, 3 000 читатели, 12 000 заемания, база
19,47 МБ — и всяко число по-долу е от тази машина и тази база. Плюс едно ново
действие, което дотук се правеше на ръка в папката на Windows: **„Изтриване на
всички данни (започване на чисто)“**.

**Прозорецът се появява пръв.** Дневното резервно копие се правеше четири реда
**преди** създаването на прозореца, тоест библиотекарката го чакаше, преди да види
каквото и да е. От самото копие пък над осем десети отиваха в **повторна дълбока
проверка** на току-що записания файл — `PRAGMA integrity_check` върху копие, чийто
източник същата програма беше проверила преди по-малко от секунда при стартирането.
Сега прясното копие се проверява с `quick_check` (117 → 41 ms) — същата проверка
срещу прекъснат или непълен запис, срещу която тя съществува, — а самото копие
тръгва, след като прозорецът вече е нарисуван. Копието е 185 → 78 ms, стартирането
откъм главния процес — 229 → 84 ms, и никоя от тези милисекунди вече не стои между
щракването върху иконата и първия екран. Копие за деня пак се прави винаги: при
зареден прозорец, по предпазен таймер и при затваряне на програмата. **Дълбоката
проверка остава там, където ѝ е мястото** — при възстановяване, където файлът идва
отвън и предстои да замени живата база.

**`katalog.json` вече не се пренаписва след всяко сканиране на гишето.** Всяко
заемане и връщане пренаписваше целия многомегабайтен файл — 184 ms, по 50 – 150
пъти на ден, често в папка на мрежов диск, — а четирисекундното изчакване не сливаше
нищо, защото сканиранията на гишето идват през 10 – 20 секунди. Три поправки, и трите
измерени. Товарът на каталога се сглобява **веднъж за едно състояние на базата** (и
ръчното „Каталог (JSON)…“ получава същия, вместо да си го прави наново). Проверката
на сглобения текст вече струва еднакво при 2 и при 13 800 записа, вместо да се плаща
по размера на файла: пунктуацията се сверява върху умалено копие, а стойностите — при
самото сглобяване, и при най-малкото съмнение файлът се пише по стария начин.
Записът е 193 → 37 ms по средата. И **циркулацията има собствена скорост**: промяна
във фонда (нова книга, редакция, отчисляване, партида, периодика, витрина) влиза във
файла веднага, както досега, а наличността от гишето — до около минута. Наличността
в онлайн каталога и без това никога не е обещание за запазване, а отчислена книга,
която продължава да се предлага, праща читател за нещо, което го няма. Резултатът:
5 – 9 сканирания се сливат в един запис, 50 – 150 записа на ден стават ~15 – 25.
Бутонът „Генерирай katalog.json“ и затварянето на програмата пишат всичко натрупано
веднага, както досега.

**Три места вършеха същата работа през много по-скъпа врата.** „Баркод етикети“ за
300 нови книги теглеше **целия фонд** — 15 000 реда, 4,53 МБ през моста, 87 ms в
SQLite — и после изрязваше диапазона в JavaScript; сега диапазонът се търси в базата
по индекса на инвентарния номер (1 ms) и се връщат само шестте полета, които реално
се печатат върху етикет. Целият лист: 386 → 238 ms. **Вносът** от файл компилираше
заявките за вписване наново **на всеки ред** — точно формата, която тестовете
забраняват другаде в програмата, а вносът е мястото с най-много редове изобщо:
5 000 реда падат от 918 на 301 ms. **Трите износа** (UNIMARC, Dublin Core, CSV)
минаваха през заявка за един документ на екрана — 38 колони плюс корелирана подзаявка
на ред — приложена върху целия фонд; изброената проекция с агрегат свива паметта от
10,60 на 7,05 МБ, а времената са 506 → 423 ms (UNIMARC), 269 → 237 ms (Dublin Core)
и 230 → 225 ms (CSV). И в трите случая резултатът е **дословно същият**: отпечатаният
лист с етикети — знак по знак, внесените редове и отказите — ред по ред, изнесените
файлове — байт по байт.

**Честно за числата на екраните.** Мерилката на този кръг рисува в jsdom, а jsdom е
**17 – 41 пъти по-бавен** от двигателя на истинската програма при вписване в DOM
(средно 24,8 пъти). Тоест екран, който в таблицата изглежда като 400 ms, е около
30 ms истинска работа. Затова няколко екрана, които изглеждаха бавни — читатели,
летопис, справки, персоналии, одитна следа, дневник, списъкът на периодиката — бяха
**оставени както са**: измерването не ги обвинява, обвинява ги измервателният уред.
Това, което jsdom изобщо не мери, се оказа истинското: **оформлението и паметта на
прозореца**, премерени в истински Chromium.

**Дългите списъци вече имат таван — 3 000 реда.** Дотук нямаше никакъв: „Покажи още“
можеше да стигне до 15 000 реда, а това в истински прозорец е 270 375 възела,
1 115 ms замръзнал екран, таблица, висока 751 835 px, и **+1 025 МБ** памет на
рендера. При 3 000 реда същото е 283 ms — последната стъпка, при която прозорецът
остава използваем, и повече, отколкото човек може да прегледа с очи. При тавана
бутонът „Покажи още“ се маха и на негово място застава изречение: **„Показани са
първите 3 000 реда от N. Останалите ги има…“** — с трите изхода (търсене, филтрите
над таблицата, печат на диапазон). Мълчаливо отрязан списък е по-лошо от отрязан
списък с надпис: библиотекарят решава, че книгите ги няма. Прозоречен рендер получиха
и два екрана, които дотук бяха обосновано пропуснати: **списъкът на МЗС** (този
регистър не се чисти — приключилите заявки остават в него завинаги, тоест той расте,
а не се върти: 5 516 → 3 318 възела) и **кардексът с „всички години“**, който
заобикаляше собствения си разрез по година (7 251 → 1 853).

**„Печат на цялата инвентарна книга“ вече пита, с числата.** При 15 000 вписвания
подготовката на листа замразява прозореца за около 2,7 секунди и заема около 792 МБ —
програмата не отговаря на нищо, нито на затваряне, нито на Esc, и изглежда увиснала.
Затова прозорецът за печат започва вече с **избор на година** (текущата — поводът за
печат почти винаги е заверката на вписаното през нея), казва колко вписвания е цялата
книга и колко листа А4 са това, а „Цялата книга…“ минава през изричен въпрос със
същите числа. Самият печат **не е нарязан на порции** — и това е измерено, а не
предположено: на порции по 500 реда същият лист струва 3 575 ms срещу 2 581 ms
наведнъж, защото всяка порция кара браузъра да преоформи цялата вече построена
таблица. Режеше се не печатът, а поводът.

**Новото: „Изтриване на всички данни (започване на чисто)“** в „Настройки“ → до
резервните копия. Дотук чиста база се получаваше само ръчно — затвори програмата,
намери папката, преименувай `library.db` — по три напълно редовни повода: читалище,
което е въвеждало пробни записи, докато свикне, и започва истинското описване на
фонда; компютър, който минава към друга библиотека; обучение или демонстрация, след
която демонстрационните данни трябва да изчезнат. И трите минаваха през ръчно пипане
на файл в папка — действие, което се прави веднъж грешно и отнася годината работа.
Сега редът е такъв: **първо пълно резервно копие** (`before-reset-…` в папката с
копията, криптирано, ако защитата на личните данни е включена и отключена) и **ако
копието не успее, не се изтрива нищо**; после думата **„ИЗТРИЙ“, написана на ръка** —
проверява се в ядрото, не само на екрана, защото екранът е един от входовете, а не
пазачът; после изпразване на данните в **една** транзакция, следващият инвентарен
номер обратно на **1**, пресъздаване на индексите за търсене, нулиране на броячите на
id (иначе първата книга на новата библиотека получава № 15 001) и **VACUUM**, за да
не останат ЕГН-тата и адресите на изтритите читатели да лежат в освободените страници
на файла; **първият ред на новата одитна следа** записва кой, кога, какво е изтрито и
къде е копието; накрая програмата се стартира наново. Прозорецът показва **преди**
потвърждението точните числа на онова, което изчезва, и поименния списък на онова,
което остава.

**Какво преживява изтриването и защо.** Остават настройките и самоличността на
библиотеката, служителите, таблицата за авторски знак, видовете документи,
номенклатурите (отдели, езици, местоположения), правилата за заемане по категория
читател и календарът на затворените дни — те описват **инсталацията**, не фонда, а
чиста база, в която библиотекарката трябва пак да напише ЕИК-а, ръководителя и
работното време, е по-лоша от ръчното преименуване на файла: точно тези полета излизат
върху всеки акт, протокол и регистър за подпис. Остава и **ключът за защита на личните
данни** — изтриването му би направило невъзстановими вече направените криптирани
копия, включително това, което се прави секунда по-рано. Папката с резервните копия не
се пипа. И едно изтичане, което изтриването **не поправя** и затова се казва на глас —
и на екрана, и в следата: вече публикуваният `katalog.json` остава в интернет със
стария фонд, докато някой не го замени. Няма да се изчисти сам: програмата **нарочно**
отказва да презапише непразен публикуван каталог с празен — предпазна мярка срещу
прясна инсталация, която иначе би изтрила реално публикувани данни.

Проверки: четири нови файла с тестове — `test/katalog-v2464.test.js`,
`test/etiketi-v2464.test.js`, `test/proizvoditelnost-v2464.test.js` и
`test/nachisto-v2464.test.js`. Всяка поправка е доказана **два пъти и поотделно**: че
резултатът е същият (съдържанието на каталога и правилото за „налична“; отпечатаният
лист с етикети знак по знак; внесените редове и отказите ред по ред; трите изнесени
файла байт по байт; копието пак се отказва при повреда) и че устройството е такова,
каквото твърди — по изпълнение на истинския код и по текста на заявките (двата срока,
единственият запис, изброената проекция без подзаявка на ред, таванът в общата
машинка, дълбоката проверка само при възстановяване). За изтриването: отказ без
думата в самия обработчик, отказ при **наистина** провалено копие без изтрит нито
един ред, поименна проверка на всяко решение „това остава“ и пазач, че таблица,
добавена утре, не може да се промъкне между двата списъка без решение. Праговете по
време са груб предпазител срещу нещо драстично и не бива да се четат като защита
срещу връщане назад — същата честна бележка, както в `perf-v2448`. Два теста, които
заковаваха старото поведение (кардексът без прозорец, двата екрана без прозоречен
рендер), са обновени заедно с обяснението защо. Всяка теза е проверена и с **връщане
на поправката**, а целият набор мина и през **харнеса за мутации** — тест, който
минава и когато кодът под него е счупен нарочно, не пази нищо и не бива да стои в
поредицата. Пълна поредица: **1973 успешни, 0 неуспешни**, в UTC и Europe/Sofia;
сайтът: `test-page-katalog.js` 8/8 сценария и `test-page-katalog-view.js` при
15 002 записа — и двата минават непроменени.

**Поправено при прегледа на самия кръг.** Четири неща, всяко възпроизведено, преди да
бъде пипнато, и всяко покрито с тест, който пада, ако поправката се върне:

- **Копието отпреди изтриването се прекриптира при смяна на паролата.**
  `reencryptOldBackups()` обхващаше `auto-…` и `before-restore-…`, но не и новото
  `before-reset-…`. След „Започване на чисто“ базата е празна, тоест това копие е
  **единственото**, което още съдържа старата библиотека — а смяната на паролата
  (най-честият повод: напуснал служител) би го заключила завинаги. Същият пропуск
  вече беше поправян веднъж, за `before-restore-…` (одит v2.4.24).
- **Търсенето в кардекса вижда всички броеве.** Откакто броевете се рисуват на
  порции, филтърът четеше само изчертаните редове: за ежедневник (365 броя в година)
  или при „всички години“ търсенето на съществуващ брой отговаряше „Показани 0 от
  1200“. Сега при непразно търсене списъкът се дорисува, преди да се скрият
  несъвпадащите.
- **Празната разпечатка на инвентарната книга казва защо е празна.** Диалогът вече
  започва с текущата година и сам попълва двете дати; печат на инв. № 1–300 за
  партида, вписана лани, връщаше нула реда със съобщение „проверете границите на
  диапазона“ — тоест пращаше библиотекарката да проверява точно числата, които са
  верни. Сега съобщението изброява **всички** действащи ограничения и сочи и датите.
- **Надписът за некриптираните предпазни копия назовава и двата префикса**, защото
  числото над него брои и двата.

Освен това: `package-lock.json` носи същата версия като `package.json` (кръгът беше
вдигнал само едната), а тестът за изтриването вече се изпълнява навсякъде — четеше
фикстурата си от работна папка извън хранилището и при липса я прескачаше мълчаливо,
тоест седем от тринайсетте му теста падаха на всяка друга машина. Фикстурата е в
хранилището (`test/helpers/nachisto-fixture.js`).

**EN:** A round driven by **measurement**, not by reading code. The real program was
run against a real collection — 15 000 documents, 3 000 readers, 12 000 loans, a
19.47 MB database — and every number below comes from that machine and that database.
Plus one new action that until now was done by hand in the Windows folder: **"Delete
all data (start clean)"**.

**The window now appears first.** The daily backup ran four lines *before* the window
was created, so the librarian waited for it before seeing anything at all. More than
eight tenths of that backup went into a **second deep check** of the file just
written — `PRAGMA integrity_check` on a copy whose source the same program had checked
less than a second earlier at startup. A fresh copy is now verified with `quick_check`
(117 → 41 ms) — exactly the check against an interrupted or incomplete write that it
exists for — and the copy itself starts after the window has been painted. The backup
is 185 → 78 ms, startup on the main-process side 229 → 84 ms, and none of those
milliseconds stand between the click and the first screen any more. The daily copy is
still always made: on window load, on a safety timer, and on quit. **The deep check
stays where it belongs** — on restore, where the file comes from outside and is about
to replace the live database.

**`katalog.json` is no longer rewritten after every desk scan.** Every checkout and
return rewrote the whole multi-megabyte file — 184 ms, 50 – 150 times a day, often on
a network share — and the four-second wait merged nothing, because desk scans are
10 – 20 seconds apart. Three fixes, all measured. The catalog payload is built **once
per database state** (and the manual "Catalog (JSON)…" export gets the same one
instead of rebuilding it). Verifying the assembled text now costs the same for 2 and
for 13 800 records instead of being paid by file size: punctuation is checked against
a miniature copy, values as they are assembled, and at the slightest doubt the file is
written the old way. The write is 193 → 37 ms median. And **circulation has its own
speed**: a change to the collection (new book, edit, deaccession, acquisition,
periodical, shelf) still reaches the file at once, while availability from the desk
takes up to about a minute. Availability in an online catalog was never a promise to
hold a book, while a deaccessioned book still on offer sends a reader after something
that is not there. Result: 5 – 9 scans fold into one write, 50 – 150 writes a day
become ~15 – 25. The "Generate katalog.json" button and quitting still write
everything pending immediately.

**Three places did the same work through a far more expensive door.** Barcode labels
for 300 new books pulled the **whole collection** — 15 000 rows, 4.53 MB across the
bridge, 87 ms in SQLite — and then sliced the range in JavaScript; the range is now a
lookup on the inventory-number index (1 ms) returning only the six fields actually
printed on a label. The whole sheet: 386 → 238 ms. **Import** from a file recompiled
its insert statements **on every row** — precisely the shape the tests forbid elsewhere
in the program, and import is the place with the most rows of all: 5 000 rows drop
from 918 to 301 ms. **The three exports** (UNIMARC, Dublin Core, CSV) used a
single-document screen query — 38 columns plus a correlated subquery per row — applied
to the whole collection; an enumerated projection with an aggregate cuts memory from
10.60 to 7.05 MB, and the times are 506 → 423 ms, 269 → 237 ms and 230 → 225 ms. In
all three cases the result is **literally identical**: the label sheet character by
character, the imported rows and rejections row by row, the exported files byte for
byte.

**An honest word about the screen numbers.** This round's benchmark renders in jsdom,
and jsdom is **17 – 41 times slower** than the real program's engine at DOM insertion
(24.8× median). A screen that looks like 400 ms in the table is about 30 ms of real
work. Several screens that looked slow — readers, chronicle, reports, persons, audit
trail, the daily journal, the periodicals list — were therefore **left alone**: the
measurement does not accuse them, the measuring instrument does. What jsdom does not
measure at all turned out to be the real cost: **layout and renderer memory**, measured
in real Chromium.

**Long lists now have a ceiling — 3 000 rows.** There was none: "Show more" could
reach 15 000 rows, which in a real window is 270 375 nodes, 1 115 ms of frozen screen,
a table 751 835 px tall and **+1 025 MB** of renderer memory. At 3 000 rows the same is
283 ms — the last step at which the window stays usable, and more than a person can
scan by eye. At the ceiling the "Show more" button is replaced by a sentence:
**"The first 3 000 rows of N are shown. The rest are there…"** — with the three ways
out (search, the filters above the table, printing a range). A silently truncated list
is worse than a truncated list with a notice: the librarian concludes the books are
gone. Two screens that had been deliberately left out also got windowed rendering: the
**ILL register** (it is never purged — completed requests stay forever, so it grows
rather than cycles: 5 516 → 3 318 nodes) and the **kardex "all years"** option, which
bypassed its own per-year split (7 251 → 1 853).

**"Print the whole inventory book" now asks, with the numbers.** At 15 000 entries,
preparing the sheet freezes the window for about 2.7 seconds and costs about 792 MB —
the program answers nothing, not closing, not Esc, and looks hung. The print dialog
therefore now opens on a **choice of year** (the current one — the reason to print is
almost always certifying what was entered during it), states how many entries the whole
book holds and how many A4 sheets that is, and "The whole book…" goes through an
explicit question carrying the same numbers. The printing itself is **not chunked**,
and that is measured rather than assumed: in chunks of 500 the same sheet costs
3 575 ms against 2 581 ms in one go, because every chunk makes the browser re-lay out
the whole table built so far. What was cut was not the printing but the occasion.

**New: "Delete all data (start clean)"** in Settings, next to the backups. Until now a
clean database was only reachable by hand — close the program, find the folder, rename
`library.db` — for three perfectly ordinary reasons: a community centre that entered
trial records while learning the program and is starting the real cataloguing; a
computer moving to another library; a training session whose demo data must disappear.
All three went through renaming a file in a folder — something done wrong once costs a
year of work. The order is now: **a full backup first** (`before-reset-…` in the
backups folder, encrypted when personal-data protection is configured and unlocked) and
**if the backup fails, nothing is deleted**; then the word **"ИЗТРИЙ" typed by hand** —
checked in the handler, not only on screen, because the screen is one of the entrances,
not the guard; then the data tables are emptied in **one** transaction, the next
inventory number goes back to **1**, the search indexes are rebuilt, the id counters are
cleared (otherwise the new library's first book gets No. 15 001) and **VACUUM** runs, so
the deleted readers' national ID numbers and addresses do not stay lying in the file's
freed pages; **the first row of the new audit trail** records who, when, what was
deleted and where the backup is; finally the program restarts itself. The dialog shows
the exact counts of what disappears and the itemised list of what stays **before** the
confirmation.

**What survives, and why.** The library's settings and identity, the employees, the
author-mark table, the document types, the authorised values (departments, languages,
locations), the circulation rules per reader category and the closed-days calendar —
these describe the **installation**, not the collection, and a clean database in which
the librarian has to retype the tax number, the director and the opening hours is worse
than renaming the file by hand: those fields print on every act, protocol and register
that gets signed. The **personal-data key** stays too — deleting it would make the
encrypted backups already taken unrecoverable, including the one made a second earlier.
The backups folder is untouched. And one leak the deletion does **not** fix, which is
therefore said out loud both on screen and in the trail: the already published
`katalog.json` stays online with the old collection until someone replaces it. It will
not clear itself: the program **deliberately** refuses to overwrite a non-empty
published catalog with an empty one — a safeguard against a fresh installation wiping
genuinely published data.

Checks: four new test files. Every fix is proven **twice and separately**: that the
result is the same (catalog content and the "available" rule; the label sheet character
by character; imported rows and rejections row by row; the three exported files byte for
byte; a damaged copy still refused) and that the structure is what the comments claim —
by running the real code and by the text of the queries (the two delays, the single
write, the enumerated projection with no per-row subquery, the ceiling inside the shared
routine, the deep check only on restore). For the deletion: refusal without the word in
the handler itself, refusal on a **genuinely** failed backup with not one row deleted,
an itemised check of every "this stays" decision, and a guard that a table added
tomorrow cannot slip between the two lists undecided. The time thresholds are a coarse
guard against something drastic and must not be read as protection against regression —
the same honest note as in `perf-v2448`. Two tests that pinned the old behaviour are
updated together with the reasoning. Each claim was also verified by **reverting the
fix**, and the whole set went through the **mutation harness** — a test that still
passes when the code beneath it is deliberately broken guards nothing and does not
belong in the suite. Full suite: **1973 passing, 0 failing**, in UTC and
Europe/Sofia; the site:
`test-page-katalog.js` 8/8 scenarios and `test-page-katalog-view.js` at 15 002 records
— both pass unchanged.

**Fixed while reviewing the round itself.** Four things, each reproduced before being
touched, and each covered by a test that fails if the fix is reverted:

- **The backup taken before a wipe is re-encrypted when the password changes.**
  `reencryptOldBackups()` covered `auto-…` and `before-restore-…` but not the new
  `before-reset-…`. After "start clean" the database is empty, so that copy is the
  **only** thing still holding the old library — and changing the password (most
  commonly after a member of staff leaves) would have locked it away for good. The
  same omission had already been fixed once, for `before-restore-…` (audit v2.4.24).
- **Searching the kardex sees every issue.** Since issues are painted in pages, the
  filter read only the rows already drawn: for a daily paper (365 issues a year), or
  with "all years" selected, searching for an issue that exists answered "showing 0 of
  1200". The list is now painted in full before non-matching rows are hidden.
- **An empty inventory-book printout says why it is empty.** The dialog now starts on
  the current year and pre-fills both dates; printing inv. nos. 1–300 for a batch
  registered last year returned no rows with the message "check the range bounds" —
  sending the librarian to check the very numbers that were correct. The message now
  lists **every** restriction in force and points at the dates as well.
- **The note about unencrypted safety copies names both prefixes**, because the number
  above it counts both.

Also: `package-lock.json` now carries the same version as `package.json` (the round had
bumped only one of them), and the test for the wipe now runs everywhere — it read its
fixture from a working directory outside the repository and silently skipped it when
absent, so seven of its thirteen tests failed on any other machine. The fixture now
lives in the repository (`test/helpers/nachisto-fixture.js`).

## v2.4.63

**BG:** Таблицата за авторски знак вече **идва с програмата**. Дотук тя не идваше:
докато библиотекарката не посочи свой файл, копчето „Предложи“ до полето „Авторски
знак“ нямаше откъде да предлага и сигнатурата — реквизит на инвентарната книга по
чл. 16 от Наредба № 3 — се пишеше на ръка за всяка книга. Сега числата са вътре
(2398 реда, 28 букви) и се зареждат при първото пускане: натискате „Предложи“ и
получавате знака заедно с обяснение откъде идва („фамилия «Йовков» → ред «ИОВК» →
Й се търси от буква И → **Й-77**“).

**Внесеното има предимство и нищо не се подменя мълчаливо.** Библиотека, която вече
е внесла СВОЕ издание на авторските таблици, не губи нищо: вградената се зарежда
САМО в празна таблица. Двете издания дават различни числа за една и съща фамилия, а
по вашите числа е подреден вашият рафт — тиха подмяна би значела, че от този ден
новите книги застават на друго място от старите със същия автор. Затова и „Внеси
друг файл…“ остава: внесеното застава върху вграденото по всяко време. Обратният
път е ново копче „Върни вградената таблица“, което пита изрично, с фокус върху
„Отказ“. Вече записаните авторски знаци по документите не се променят от нищо тук.

**Защо не е миграция на схемата.** Засяването стои в стартирането, до официалните
празници, а не сред миграциите: миграцията вдига версията на схемата, а пазачът
спира всяка станция, която познава по-ниска. Тук по схемата не се променя нищо —
това са редове в таблица, с които станция на предишната версия работи без проблем.
Вдигане на версията би заключило второто работно място в деня на обновяването
заради нещо, което изобщо не го засяга. Зареждането е в една транзакция: при
прекъсване по средата не остава наполовина пълна таблица (липсващите редове не
личат никъде, а дават мълчаливо други числа) — следващото пускане опитва пак.

**Една грешка в източника, оставена както е.** В буква Л източникът изписва „Лес“
два пъти, с 48 и с 49. Приема се първото и числото 49 остава неизползвано за Л.
Не се поправя наум: кое от двете е сгрешено се вижда само в печатното издание, а
измислено буквосъчетание би подредило чужди книги на грешно място.

Проверки: седем нови теста в `test/avtorska-tablica-v2463.test.js` и
`test/avtorska-tablica-vnesena-v2463.test.js` — цялост на самите данни (числата във
всяка буква вървят без пропуски, освен описаното), зареждането в празна база през
истинския main.js, запазването на внесена таблица, ръчното връщане към вградената,
предложението по истинското правило (включително „Й се търси от буква И“) и пазач,
че файлът е в списъка за пакетиране — иначе го няма в инсталатора и засяването пада
само при потребителя. Всяка теза е проверена и с връщане на поправката. Пълна
поредица: 1901 успешни, 0 неуспешни, в UTC и Europe/Sofia.

**EN:** The author-mark (Cutter) table now **ships with the program**. Until now it
did not: until the librarian pointed at a file of their own, the "Suggest" button
next to the author-mark field had nothing to suggest from, and the shelf mark — a
required element of the inventory book under Art. 16 of Ordinance No. 3 — was typed
by hand for every book. The numbers are now built in (2398 rows, 28 letters) and
load on first start, with the suggestion explaining where it comes from.

**An imported table wins, and nothing is swapped silently.** A library that has
already imported ITS OWN edition loses nothing: the built-in table is loaded ONLY
into an empty one. Two editions give different numbers for the same surname, and
your shelf is ordered by your numbers. "Import another file…" therefore stays, and
a new "Restore the built-in table" button is the way back — it asks explicitly,
with focus on Cancel. Author marks already recorded on documents are never changed.

**Why it is not a schema migration.** The seeding sits in startup, next to the
public-holiday seeding, not among the migrations: a migration raises the schema
version, and the guard refuses to open a database for any workstation that knows a
lower one. Nothing about the schema changes here — these are rows in a table that a
workstation on the previous version handles perfectly. Raising the version would
lock out the second workstation on upgrade day over something that does not concern
it. The load runs in one transaction, so an interruption cannot leave a half-filled
table (missing rows are invisible and silently yield different numbers).

**One error in the source, left as it is.** Under letter Л the source prints "Лес"
twice, as 48 and 49. The first wins and 49 stays unused for Л; inventing a letter
group would file other libraries' books in the wrong place.

Checks: seven new tests across two files — integrity of the data itself, loading into
an empty database through the real main.js, preservation of an imported table, the
manual restore, the lookup rule (including "Й is looked up from И"), and a guard that
the file is in the packaging list. Each claim was verified by reverting the fix. Full
suite: 1901 passing, 0 failing, in UTC and Europe/Sofia.

## v2.4.62

**BG:** Актът за отчисляване вече отчислява **само екземпляра с инвентарния
номер, записан в него**. Инвентарната книга вписва всеки библиотечен документ със
свой номер (чл. 16 от Наредба № 3), а актът по чл. 35 изброява отчислените
документи поотделно, по номер — затова от фонда излиза точно книгата, която
комисията държи в ръка, и нищо друго.

Програмата спазва правилото „един инвентарен номер = един екземпляр“ за всяко
вписване от v2.4.21 насам: вторият екземпляр от едно заглавие е втори запис със
следващия номер. Оставаше един случай, който идва отвън — стар запис от внесена
база, в който няколко екземпляра стоят под **един** номер. Сканиран в акт, такъв
запис отчисляваше всичките си екземпляри наведнъж: библиотеката вадеше една
скъсана книга, а от фонда, от КДБФ (Част № 3) и от инвентарната книга излизаха
три. Двете здрави оставаха на рафта, невидими за програмата, и изплуваха чак при
следващата инвентаризация като документи без запис.

Сега такъв запис не влиза в акт, докато не бъде разделен. При сканиране екранът
за акта пита и при съгласие го разделя — същото действие като „Раздели на отделни
записи“ в „Проверка на данните“, което не променя нито бройката, нито стойността
на фонда: сканираният номер остава за екземпляра, който се отчислява, а останалите
получават следващите свободни номера и остават във фонда. Съобщението изброява
новите номера, за да се надпишат екземплярите. Проектът за акт от липсите при
инвентаризация прави същото, но включва в проекта **всички** номера на изцяло
липсващ стар запис — нито един от екземплярите му не е намерен, значи липсват
всички; протоколът и актът казват едно и също число, само че актът — поименно.
Проект, записан преди тази версия, показва неразделения ред с бутон „Раздели —
отчисли само този“ и не се утвърждава, докато редът не е разделен. Ядрото на акта
отказва неразделен запис по всеки път — екран, проект, пряк канал, второ работно
място — и не пише нищо. Вече утвърдените актове не се пипат: снимката им по
чл. 35, ал. 2 остава каквато е била.

**Преглед след кръга: разделянето на няколко стари записа вече е ЕДНА транзакция.**
Прегледът на кода намери процеп в проекта от липсите, когато той разделя ПОВЕЧЕ ОТ
ЕДИН стар многоекземплярен запис наведнъж: дотук всеки запис се разделяше с
отделна заявка към базата. Ако вторият откажеше — например между приключването на
проверката и съставянето на проекта някой заеме част от „липсващите“ екземпляри на
този запис, което нищо в програмата не пречи (документ със статус „липсващ“ си
остава заемаем) — първият вече беше разделен и записан трайно, а проектът така и
не се съставяше. При повторен опит снимката на липсата още сочи старата бройка;
вече разделеният запис минава по пътя „вече е разделен“ и новите му номера
отпадат от проекта БЕЗ следа — точно документите, за които актът съществува,
изчезваха от него, а екранът твърдеше грешна, по-малка бройка с пълна увереност.
Нов канал `books:splitCopiesBatch` разделя всички поискани записи в ЕДНА
транзакция: истинска грешка по кой да е от тях отменя цялата партида, а вече
разделен запис не е грешка — просто се пропуска и се казва на глас, както дотук.

Проверки: осем теста в `test/ekzemplyar-v2462.test.js` (седем от кръга плюс един
от прегледа) — отказът на ядрото, отчисляването на един екземпляр след разделяне
(фондът намалява с един, КДБФ отчита един, другите остават „наличен“), три
отделни екземпляра от едно заглавие, разделянето при сканиране с потвърждение и
без, проектът отпреди версията, проектът от липсите, и разделянето на два стари
записа наведнъж, при което истинска грешка по единия не оставя другия наполовина
разделен. Тестовете, които заковаваха старото поведение („актът снима 3 документа,
частично отчисляване няма“), са обновени заедно с обяснението защо. Всяка нова
теза е проверена и с връщане на поправката. Пълна поредица: 1894 успешни,
0 неуспешни, в UTC и Europe/Sofia.

**EN:** A deaccession act now removes **only the copy whose inventory number is
written in it**. The inventory book records every library document under its own
number (Art. 16 of Ordinance No. 3), and the act under Art. 35 lists the removed
documents one by one, by number — so exactly the book the committee holds in hand
leaves the collection, and nothing else.

The program has followed "one inventory number = one copy" for every new entry
since v2.4.21. One case still came from outside: a legacy record from an imported
database with several copies under a **single** number. Scanned into an act, it
removed all of its copies at once: the library withdrew one torn book, while three
left the collection, the ledger (Part 3) and the inventory book. The two good
copies stayed on the shelf, invisible to the program, until the next stocktaking.

Such a record no longer enters an act until it is split. On scanning, the act
screen asks and, on confirmation, splits it — the same action as "Split into
separate records" under Data check, which changes neither the count nor the value
of the collection: the scanned number stays with the copy being removed, the others
get the next free numbers and remain in the collection, and the message lists the
new numbers so the copies can be relabelled. The draft built from stocktaking
shortages does the same but includes **all** numbers of a legacy record that was
missing entirely. A draft saved before this version shows the unsplit line with a
"Split — remove only this one" button and cannot be approved until it is split.
The act core refuses an unsplit record on every path and writes nothing. Acts
already approved are untouched: their Art. 35(2) snapshot stays as it was.

**Post-review fix: splitting several legacy records is now ONE transaction.**
Code review found a gap in the stocktaking-shortage draft when it splits MORE
THAN ONE legacy multi-copy record at once: each record was split with its own
database call. If the second one failed — say, between closing the check and
building the draft, someone borrows part of that record's "missing" copies,
which nothing in the program prevents (a "missing"-status document can still be
lent) — the first was already split and permanently committed, yet no draft was
created. On retry, the shortage snapshot still shows the old count; the
already-split record takes the "already split" path and its new numbers drop
out of the draft without a trace — exactly the documents the act exists for
disappear from it, while the screen confidently states a smaller, wrong count.
A new `books:splitCopiesBatch` channel splits every requested record in ONE
transaction: a real failure on any of them rolls back the whole batch, and an
already-split record is not an error — it's skipped and announced, as before.

Checks: eight tests in `test/ekzemplyar-v2462.test.js` (seven from the round
plus one from the review) — the core's refusal, removing one copy after
splitting (the collection drops by one, КДБФ counts one, the others stay
"available"), three separate copies of one title, splitting on scan with and
without confirmation, a pre-version draft, the shortage draft, and splitting two
legacy records at once where a real failure on one does not leave the other
half-split. The tests that pinned the old behaviour are updated together with
the reasoning. Each new claim was also verified by reverting the fix. Full
suite: 1894 passing, 0 failing, in UTC and Europe/Sofia.

## v2.4.61

**BG:** Най-големият одит след v2.4.57. Шест сценария минаха през ИСТИНСКИЯ екран
срещу ИСТИНСКИТЕ обработчици, върху празна база: въвеждане на книги, водене на
вестник, придобиване без съпроводителен документ, отчисляване, заемане и връщане,
краезнание и всички издавани документи. Осемдесет и четири находки; поправени са
всички освен три, изрично оставени за отделен кръг.

**ЦЕНАТА, ИНВЕНТАРНИЯТ НОМЕР И ДАТАТА НА ВПИСВАНЕ.** Цялата обработка на цената
беше един ред — `parseFloat` — и през него минаваха три различни начина да се
повреди фондът, без нищо да се види на екрана. Отрицателна цена влизаше във
фонда (полето носи `min="0"`, но в тази програма браузърът не проверява формата
и атрибутът е украса) и от този миг НАМАЛЯВАШЕ стойността на фонда във всеки
сбор — КДБФ Част № 2, годишния отчет, инвентарната книга, акта за отчисляване; а
отрицателна оценка на документ по Наредбата не съществува — безплатният документ
е с оценка 0 или се оценява от комисия по чл. 3, ал. 2. Цена „abc“ ставаше NaN,
а better-sqlite3 записва NaN като NULL — документът излизаше с празна стойност и
просто ИЗПАДАШЕ от всеки сбор, което е по-лошо от липсваща стойност, защото
липсващата поне може да се потърси. Цена „12,50“ (българската клавиатура и всяка
стара фактура пишат десетичната част със запетая) ставаше 12 — петдесетте
стотинки изчезваха и разликата излизаше чак когато счетоводството сверява
фактурата с КДБФ. Сега цената се чете с едно правило, запетаята се приема,
резултатът се закръгля до стотинки, а отказът обяснява какво щеше да стане.
Инвентарният номер минава през същата врата като всички останали номера в
регистрите: № 0, № −4 и „12.7“ (което `parseInt` мълчаливо режеше до 12, тоест
документът се вписваше под ЧУЖД номер) вече се отказват — номерът е реквизит по
чл. 16, ал. 2 и мястото на документа в поредицата. Смяната на инвентарния номер
при РЕДАКЦИЯ прави точно каквото прави вписването: сверява кой държи номера и
го назовава, мести брояча и отбелязва прескочените номера в дневника. Дотук
нищо от това не се правеше и редакция към номера на брояча вкарваше програмата в
задънена улица — всяко следващо „+ Нова книга“ предлагаше зает номер, падаше и
при повторно отваряне предлагаше същия. Дата на вписване в БЪДЕЩЕТО (почти
винаги сгрешена година) вече не минава мълчешком: тя не се отказва, защото
законен случай има, но прозорецът я казва — документът се брои на таблото и в
инвентарната книга, а в КДБФ и в годишния отчет за тази година го няма.

**ПАРТИДАТА, ДАРЕНИЕТО И ПРИДОБИВАНЕТО БЕЗ ДОКУМЕНТ.** По-строгите проверки
стояха на по-рядко ползвания път: `acquisitions:update` проверяваше датата и
адреса на дарителя, а самото ЗАВЕЖДАНЕ — нито едното. Партида с дата „abc“
получаваше година „abc“ и не излизаше в НИТО една година на КДБФ Част № 1 —
вписана в официален регистър и невидима в него; празна дата я оставяше без
първия реквизит по чл. 14, ал. 2; „2026-02-30“ се приемаше дословно; дарение без
адрес на дарителя се завеждаше, макар адресът да е реквизит на акта по чл. 6,
ал. 5, чийто трети екземпляр отива при дарителя; отрицателни брой и обявена
стойност се изваждаха от ОБЩО на Част № 1. Проверките са изнесени на едно място
и се правят и от двата пътя, а изключението за партидата без първичен документ
(чл. 3, ал. 2) е изрично: там дарител в правния смисъл няма и заместващият
документ е протокол на комисия, не акт за дарение. Поправката на датата вече не
може да изнесе партидата в ДРУГА година — годината е мястото на реда в регистъра
и номерът е пореден за нея, а в другата година същият номер може вече да е зает
от съвсем друга партида. За същата партида без документ формата вече оставя
празни и заключени номера и датата на документа: дотук се предпопълваше днешната
дата и в КДБФ Част № 1 излизаше „без документ — протокол на комисия № <празно>
17.09.2026“ — дата на документ, който по определение не съществува. Актът за
дарение получи длъжността до „УТВЪРДИЛ“ (единственият печатен документ, който
подписваше без нея) и вярно заглавие на колоната със стойността, която от
v2.4.51 съдържа две валути.

**ЕДИН ДОКУМЕНТ — ЕДНО ЧИСЛО.** `books:update` приемаше отчислен с акт документ
обратно като „наличен“, докато датата на отчисляване и връзката към акта
оставаха на място — документ ЕДНОВРЕМЕННО във фонда и отчислен, който таблото и
инвентарната книга броят, а КДБФ и годишният отчет не броят. Оттук нататък
такъв документ се връща във фонда САМО с анулиране на акта (чл. 39), защото
единствено то връща и датата, и реда в Приложение № 3. „Съгласуване на фонда“
научи този случай поименно — дотук, когато той беше единствената причина за
разликата, находката излизаше като бележка с обяснение („документи, вписани след
31.12“), което за такъв ред е просто невярно и праща библиотекаря да търси дати.
`books:create` пък приемаше статус „отчислен“ без акт — вписването е постъпление
и документ напуска фонда само с акт по чл. 35, ал. 2. А груповата редакция
отказваше състояние „изгубен“ (то е в номенклатурата и се предлага и в картона,
и в самото меню) със съобщението за ОТЧИСЛЯВАНЕ: библиотекарка, отбелязала
дванайсет невърнати книги след инвентаризация, оставаше с усещането, че
програмата е повредена.

**ПЕРИОДИКАТА.** Най-често срещаната периодика в едно читалище — ежедневният
вестник — нямаше своя периодичност: списъкът започваше от „седмично“ и двата
възможни избора бяха грешни („нередовно“ изключва предвиждането изобщо, тоест
таблото НИКОГА не казва, че липсва брой; „седмично“ прави всеки редовно доставен
вестник да свети като закъснял с шест дни, докато предупреждението спре да се
чете). Стойността „ежедневно“ вече я има и в трите места, които трябва да
съвпадат — изчислението, формата и номенклатурата на базата. Второ издание със
същото заглавие или ISSN се завеждаше без дума и оттам нататък броевете се
разпръсваха между два картона, а годишният комплект се инвентираше по погрешния;
сега повторението се отказва, а ISSN се проверява по ISO 3297 (форматът и
контролната цифра), защото по него се поръчва абонаментът и се сверява списъкът
на регионалната библиотека. Един и същ брой се вписваше два пъти — а сборът на
цените за годината се предлага и почти винаги се приема като ЦЕНА НА ГОДИШНИЯ
КОМПЛЕКТ, тоест дубликатът влизаше в инвентарната книга по чл. 16 като стойност,
по-висока от платената по фактурата. Брой с дата в бъдещето избутваше
предвиждането напред и изданието изчезваше от предупреждението за липсващ брой —
точно за изданието, за което е сгрешено. Кардексът чертаеше всичките броеве
наведнъж (300 реда след първата година на един вестник, 3000 след десетата) и
нямаше нито страници, нито филтър, нито търсене; сега се отваря ПО ГОДИНА —
както хартиеният кардекс, както се подвързва комплектът и както пита всяка
проверка, — с надпис „показани N от M“ и с търсене по номер и дата в рамките на
годината. Годишен комплект за година без нито един вписан брой и без въведена
цена вече не влиза във фонда като документ за 0,00 €; комплект за 2026 г. не
може да се впише с дата от 2025 г. (регистър, който вече е приключен и
подписан); изтрит комплект вече не оставя „призрачна“ неинвентирана година
завинаги; след отчисляване годината може да бъде инвентирана наново със
заместващ том; цената на комплекта се закръгля до цент, вместо да влиза в
инвентарната книга като 255.85000000000005; а ръчно въведеният инвентарен номер
оставя същата следа за прескочените номера, каквато оставя и вписването на
книга. Преименуването на вида „продължаващо издание“ разпадаше Дневника (заетият
вестник се броеше в „Книги“) и раждаше ВТОРА категория със старото име при
следващото инвентиране — фондът излизаше с два вида за една и съща периодика в
КДБФ Приложение № 2 и в годишния отчет. Поправено е в корена: началните видове
носят непроменлив вътрешен код и програмата ги намира по него, а не по името —
тоест преименуването вече е безопасно и остава право на библиотекаря. Накрая:
екранът „Периодика“ беше ЕДИНСТВЕНИЯТ регистър в програмата без нито един печатен
документ. Сега има два, защото това са два различни документа — **абонаментен
списък за годината** (всички заглавия, получени броеве, платена стойност,
състояние на годишните комплекти, сборове; той се подава на счетоводството при
подновяване на абонамента) и **картон на изданието (кардекс)** за избраната
година заедно с годишните комплекти във фонда. И двата носят главата на
читалището, цитата на чл. 13, ал. 3, т. 1, чл. 14 и чл. 16 и редовете за подпис.

**АКТЪТ ЗАКРИВА НЕВЪРНАТИЯ ДОКУМЕНТ КАТО НЕВЪРНАТ.** Дотук единственото, което
актът правеше със заемането, беше да сложи дата на връщане. Тоест чл. 30, т. 5
казва „повредени или НЕВЪРНАТИ от ползватели“, а в програмата заемането оставаше
неразличимо от нормално връщане в деня на акта: натрупаната забава изчезваше
(читател с два месеца просрочие излизаше чист), в читателската сметка не влизаше
нищо — библиотеката отписваше документ, без никъде да остане, че някой ѝ дължи
стойността му, — годишният отчет броеше книгата като ВЪРНАТА, а читателският
картон печаташе „Върнат на <датата на акта>“ за книга, която е в дома на
читателя. Оттук нататък актът затваря заемането така, както го затваря и
„Документът е изгубен“: документът се бележи като невърнат, забавата до деня на
акта се начислява, обезщетението по чл. 43, ал. 2 влиза в читателската сметка
през същата функция, която ползва и гишето, а събитието е от вид „изгубен“, не
„връщане“. Наказанието в дни нарочно НЕ се налага — актът е комисийно действие и
може да се състави месеци по-късно, а наказание „от днес“ би наказало читателя
за датата на заседанието на комисията. Анулирането връща всичко това: заемането
се отваря, начислената от акта забава се маха от сметката, а начислението, по
което ВЕЧЕ е плащано, остава и се назовава поименно — платеното не се пипа,
парите са в касата. Колоната „Върнат на“ в читателския картон вече пише
„изгубен“ или „невърнат (акт за отчисляване)“, а дата остава само там, където
документът наистина се е върнал; картонът е хартиеният документ, с който
библиотеката доказва какво е дала и какво ѝ е върнато, и това беше най-лошото
място, на което програмата можеше да сгреши.

**АКТЪТ ОПИСВА ВЪЗМОЖНО СЪБИТИЕ.** Акт с дата в бъдещето се приемаше — и веднага
скарваше двата начина, по които се брои фондът: по състояние документът излизаше
от фонда ДНЕС, а по дати КДБФ го броеше наличен до 31.12; комисия не може да
отчисли документ на дата, на която още не е заседавала (чл. 35). Акт с дата
ПРЕДИ вписването на документа също минаваше — Приложение № 2 показваше
„отчислени 1“ срещу наличност 0, веригата между годините се късаше, а актът
заемаше номер в приключена година. Акт за минала година получаваше номер от
ТЕКУЩАТА и оставяше необяснима дупка в поредицата, макар чл. 35 да изисква
номерата да текат последователно от едно всяка календарна година; сега екранът
преизчислява номера при смяна на датата, а дупката, дошла по друг път, се
записва в дневника с числа (отказ няма — библиотека, започнала номерацията си на
хартия от друг номер, има право да продължи от него). Актът вече отказва
документ, който в момента е ЗАЕТ, по всяко основание освен чл. 30, т. 5:
комисията описваше като „физически изхабена“ книга, която никой от нея не е
виждал, защото е в дома на читателя. Сканирането на вече отчислен документ казва
кой акт го е отчислил, вместо „Няма документ с този номер“ — две напълно различни
неща за библиотекаря. Актът вече носи и „Съставил“ с дата на съставяне (дотук за
отпадналия акт се знаеше повече, отколкото за действащия) и препратката към
протокола от инвентаризация по чл. 40, която дотук умираше заедно с проекта —
формата дори не я показваше и първият ѝ запис я изтриваше завинаги; сега тя се
пренася в акта и се ПЕЧАТА в него, тоест двата документа за едно и също събитие
вече са свързани в двете посоки. Анулирането на акт от ПРИКЛЮЧЕНА година иска
изрично второ потвърждение и се вписва с числа: подписаното Приложение № 2 и № 3
за онази година се преизчисляват и отпечатаният екземпляр (чл. 39) вече няма да
отговаря на програмата.

**ГИШЕТО.** Преди заемането се питаше единствено дали читателят не е наказан.
Читател със състояние „прекратен“ — точно състоянието, което библиотекарката
задава при изнасяне от селото, смърт или отписване, и което програмата съветва
вместо изтриване — заемаше като активен, тоест полето беше украса. Читател без
отбелязано съгласие по чл. 47, ал. 2 и ОРЗД също заемаше: формата отказваше
такъв запис още от v2.2.0, но обработчикът не, а формата е един от четирите
пътя към таблицата (внос, мобилен път, второ работно място, API). Сега и двете
се проверяват в обработчика, преди документа и преди лимитите, а оттеглянето на
съгласието остава възможно — то е право на гражданина — и спира само по-нататъшното
заемане. Заемане с дата в бъдещето и падеж ПРЕДИ датата на заемане (заемане,
което се ражда просрочено и още същия ден трупа обезщетение за период, който
никога не е текъл), както и връщане в бъдещето или преди заемането, вече се
отказват с обяснение и с двете дати, защото разликата почти винаги е една цифра.
Обезщетението за забава по чл. 43 се записваше единствено в реда на заемането —
колона, която никоя сметка не чете, — тоест „Дължи по сметка“ на гишето не го
включваше (библиотекарката приемаше книга с 2,40 € забава и екранът веднага
твърдеше, че читателят не дължи нищо), „Събрани обезщетения“ в годишния отчет не
можеше да го отчете никога, а читател с дължима глоба се триеше без дума. Сега
забавата влиза в читателската сметка при връщането, при продължението и при
приключването като изгубен, през едно и също място, което пише в нея; всички
суми се закръглят до стотинка, вместо да лягат в базата като 0.7000000000000001.
Одитната следа на заемането и на продължението вече назовава читателя и
документа, а не само номера на реда. Снемането на наказание на несъществуващ
читател връщаше успех и вписваше в следата действие, което не се е случило.
Напомнителното писмо получи дата на съставяне (дотук искаше обезщетение „към
днешна дата“ и предупреждаваше за преустановяване на достъпа, без никъде по листа
да пише кой е този ден) и — най-важното — за читател под 14 години се адресира до
РОДИТЕЛЯ/НАСТОЙНИКА, чрез когото се води детето, на неговия телефон. Самата форма
за читател казва това с думи и точно затова има полета за гарант; те просто не
участваха никъде, а библиотеката пращаше искане за обезщетение и предупреждение
за санкция на седемгодишно дете.

**КРАЕЗНАНИЕТО.** Търсенето минаваше през обикновено `LIKE`, а SQLite сравнява
LIKE без оглед на регистъра САМО за латиницата: „яворец“ не намираше „Яворец през
вековете“, „основаване“ не намираше „Основаване на читалището“. Библиотекарката,
която пише с малки букви, получаваше „няма намерени“ за запис, който стои два реда
под нея, и заключаваше, че краеведският ѝ масив не е вписан. Освен това „%“ и „_“
в текста на търсенето са ЗАМЕСТИТЕЛИ за LIKE, а не знаци — търсене на „100%“
връщаше целия летопис, а „Н_ва“ намираше „Нова читалня“, тоест тихо грешен
резултат, който не изглежда като грешка. И двете са поправени в четирите
краеведски раздела, а обхватът на търсенето е разширен натам, накъдето краеведът
всъщност пита: източниците и забележката в летописа, подзаглавието, УДК и броя в
аналитичното описание, инвентарният номер при търсене на документ. Летописен
запис с точна дата 24.05.1922 попадаше в 2026 г., защото формата предлага текущата
година и предложението оставаше — запис в грешната година е загубен запис, а
грешката личи чак когато някой чете разпечатката; сега точната дата води годината
и в самата форма, и в канала, а разминаването се отказва, вместо да се поправя
мълчаливо. Никъде в краеведския дял не се проверяваше нито една дата, докато
фондът, заемането и актовете всички го правят: „24.05.1926“ в ISO поле даваше
година „24.0“, смърт преди раждане се приемаше без дума, а персоналията е справка,
която се преписва в юбилейни издания и оттам живее собствен живот. Отложеното
търсене (300 ms) изчертаваше летописа върху вече отворен ДРУГ раздел, ако
библиотекарката смени екрана веднага след писане. Аналитично описание с вид
източник „книга“, но без избрана книга и без свободен текст, се записваше и
излизаше на хартия с източник „—“ — а описание без източник не е библиографски
запис, а бележка. И най-важното за краезнанието на хартия: летописът се печаташе в
ОБРАТЕН ред вътре в годината (вярно за екрана, точно обратно на вярното за
хартията), без пореден номер, по който записът да се цитира, без „Източници“
(протокол, вестник, спомен — те са на екрана, но не и на листа) и без сбор за
годината, тоест не личеше дали листът е пълен. Сега е хронологичен, номериран, с
източниците и с итог за всяка година.

**ИНВЕНТАРИЗАЦИЯТА И ИЗДАВАНИТЕ ДОКУМЕНТИ.** Протоколът по чл. 40 броеше РЕДОВЕ, а
актът по същата проверка — ДОКУМЕНТИ. Върху стар неразделен запис с три екземпляра
двата листа излизаха от принтера с различни числа за едно и също събитие, при това
актът се ражда ОТ протокола с един бутон, тоест проверяващият ги слага един до
друг. Чл. 40 – 41 (както чл. 13 и чл. 16) говорят за библиотечни документи, затова
сега целият екран, следата и протоколът броят в документи — обхватът, проверените,
заетите, тези за реставрация и липсващите, — и четирите числа продължават да се
събират точно до обхвата; нормативът за допустимия отпад по чл. 41 се смята от
същата мярка. Бройката на всеки липсващ документ вече се СНИМА при приключването,
както снимката по чл. 35, ал. 2 в акта: иначе по-късна поправка на „Налични
бройки“ променяше вече отпечатания и подписан протокол със задна дата. Имената на
записваните PDF файлове вече не завършват с втора точка („КДБФ 2026 г..pdf“) и
поправката е на двете места, през които минава всичко — Windows мълчаливо маха
крайните точки, тоест предложеното и записаното име се разминаваха. Трите части на
КДБФ получиха един и същ подписен блок, а редът „Вид, № и дата на документа“ вече
не носи висящо „№“ за партида без първичен документ. Регистърът на всички издавани
документи от v2.4.59 беше разширен: седемте изнасяния на данни (CSV с цените на
фонда и с имената на служителите) не бяха покрити, а пазачът за пълнота хващаше
само една от шестте форми, по които се пише нова печатна функция — тоест нов
документ можеше да влезе непроверен. Редът „Полезни връзки“ в пълния износ беше
преименуван: в тази таблица няма нито един интернет адрес, тя е краеведският
указател, а единственият ѝ читател е човекът, който отваря архива, без да е виждал
програмата.

**ПЕТ ПОПРАВКИ СЛЕД ПРЕГЛЕДА НА САМИЯ КРЪГ.** Одитът беше прегледан втори път и
намери пет неща в новото. Разпознаването на преименувания вид „продължаващо
издание“ (по вече инвентираните годишни комплекти) можеше да ОТНЕМЕ кода на вече
разпознат вид: в база, където част от комплектите са вписани по погрешка под
„книга“, точно „книга“ печелеше познаването и оставаше без своя код — от този миг
Дневникът брои ВСЯКО заемане на книга в реда „Периодични издания“ на Раздел Б.
Сега се гледа само сред видовете без код. Списъкът с проверки сумираше живата
наличност вместо снимката, която печата протоколът по чл. 40 — поправка на
„Налични бройки“ на вече липсващ документ разминаваше екрана („липсващи 1“) с
подписаната хартия („липсващи 3“) за една и съща проверка. В акта по чл. 30, т. 5
забавата се начисляваше ПРЕДИ обезщетението за самия документ, обратно на реда на
гишето: плащанията се разнасят по реда на възникване, тоест първите платени пари
отиваха по забавата, а актът продължаваше да се чете като необезщетен. Уникалният
индекс на кардекса („един брой — един ред“) беше сложен в schema.sql, който минава
при ВСЯКО стартиране и преди миграциите — върху заварена база с повтарящи се
броеве (единствената, заради която проверката съществува) целият файл падаше;
мястото му е в миграция 16, където провалът се хваща и се обяснява. И колоната
„Инвентирани комплекти“ питаше състоянието с `status <> 'отчислен'` — за ред с
непопълнено състояние това дава NULL и комплектът изпадаше, тоест изданието
получаваше предупредителната нула „не влиза в КДБФ“, макар да влиза; сега се ползва
общият NULL-безопасен ключ на фонда от `db/fund-sql.js`.

**Съзнателно не е правено в този кръг.** Частичното отчисляване на отделни
екземпляри от многоекземплярен запис (чл. 30, т. 2) иска бройка на реда в акта и
намаляване на наличността и е предложено за отделен кръг; автоматичното попълване
на Дневника от посещенията и заеманията е анализирано, но решението е на
библиотекаря; настройката „не заемай при просрочени документи“ остава отворена.

Проверки: пълна поредица 1886 успешни, 0 неуспешни, в UTC и Europe/Sofia. Всяка
от петте поправки след прегледа е възпроизведена преди поправянето и е закована с
именуван тест в `test/pregled-v2461.test.js`, проверен с връщане на стария ред. 124
мутации на реалния код, всяка приложена в копие, пусната и веднага върната —
всичките уловени от именуван тест, плюс контролна мутация, която трябва да мине,
и минава. Шест сценарийни файла минават през истинския екран върху празна база
(`test/scenario-knigi.test.js`, `test/scenario-periodika.test.js`,
`test/scenario-otchislyavane.test.js`, `test/scenario-zaemane.test.js`,
`test/scenario-kraeznanie.test.js`, `test/scenario-dokumenti.test.js`), а към всеки
от тях стои по един файл, който заковава поправките му поотделно. Сайтът: всички
проверки минават.

**EN:** The largest audit since v2.4.57. Six scenarios ran through the REAL screen
against the REAL handlers on an empty database — entering books, running a
newspaper, acquisition without a primary document, deaccession, lending and
returns, local-studies records and every document the program issues. Eighty-four
findings; all fixed except three deliberately deferred.

**Price, inventory number and registration date.** Price handling was a single
`parseFloat`: a negative price entered the fund and REDUCED its value in every
total (КДБФ Part 2, the annual report, the inventory book, the deaccession act),
although a negative valuation does not exist under the regulation — a free
document is valued at 0 or by a commission under art. 3(2); "abc" became NaN,
which SQLite stores as NULL, so the document silently DROPPED OUT of every sum;
and "12,50" became 12, because a Bulgarian keyboard and every older invoice write
the decimal with a comma. All three are now read by one rule, rounded to the
cent. The inventory number goes through the same gate as every other register
number — 0, −4 and "12.7" (which `parseInt` quietly truncated to 12, filing the
document under someone else's number) are refused, since the number is a
requisite under art. 16(2). Changing the number on EDIT now does what creation
does: it names the holder of a taken number, moves the counter and records
skipped numbers — without which an edit onto the counter's own number left the
program in a dead end where every new book was offered a number already taken. A
registration date in the FUTURE is no longer silent: it is not refused, but the
window says that until it arrives the document counts on the dashboard and in the
inventory book while being absent from КДБФ and the annual report.

**Batches, donations and acquisition without a document.** The stricter checks sat
on the rarer path: `acquisitions:update` validated the date and the donor's
address, creation validated neither. A batch dated "abc" got year "abc" and
appeared in NO year of КДБФ Part 1; an empty date left it without the first
requisite of art. 14(2); a donation without the donor's address was recorded
although the address is a requisite of the act under art. 6(5), one copy of which
goes to the donor; negative counts and declared values were subtracted from the
Part 1 total. The checks now live in one place and run from both paths, with an
explicit exception for the batch without a primary document (art. 3(2)), where
there is no donor in the legal sense. Correcting the date can no longer move a
batch into ANOTHER year, and a batch without a primary document no longer prints
"protocol No. <blank> 17.09.2026" — a date for a document that by definition does
not exist. The donation act gained the approver's role next to "УТВЪРДИЛ" and a
truthful heading for the two-currency value column.

**One document, one number.** `books:update` accepted a document deaccessioned by
an act back as "available" while its deaccession date and act link stayed in
place — a document simultaneously in the fund and out of it, counted by the
dashboard and the inventory book and not counted by КДБФ. It now returns to the
fund only by revoking the act (art. 39). The fund reconciliation names this cause
explicitly instead of explaining it with a sentence that is simply untrue for such
a row. `books:create` no longer accepts status "deaccessioned" without an act, and
bulk edit no longer refuses "lost" — a value it offers itself — with the message
about deaccession.

**Periodicals.** The commonest periodical in a community library, the daily
newspaper, had no frequency of its own: "irregular" turns prediction off entirely,
so the dashboard NEVER reports a missing issue, and "weekly" makes every normally
delivered paper glow six days late until the warning stops being read. "Daily" now
exists in all three places that must agree. A second title with the same name or
ISSN is refused, and the ISSN is validated against ISO 3297, check digit included.
The same issue could be entered twice — and the year's total is offered, and almost
always accepted, as the PRICE OF THE ANNUAL VOLUME, so a duplicate entered the
inventory book at more than the invoice. An issue dated in the future pushed the
prediction forward and the title vanished from the missing-issue warning. The
kardex now opens BY YEAR — as the paper kardex does, as the volume is bound and as
every check asks — with "showing N of M" and a search within the year, instead of
drawing all 3 000 issues on every entry. A volume for a year with no issues and no
price no longer enters the fund at 0.00 €; a 2026 volume cannot be dated 2025;
a deleted volume no longer leaves a ghost year forever; a year can be re-inventoried
with a replacement volume after deaccession; the price is rounded to the cent; and a
manually typed number leaves the same skipped-numbers trace as a book does.
Renaming the document type "продължаващо издание" broke the daily register (a lent
newspaper counted as a book) and spawned a SECOND category at the next
inventorying; the initial types now carry an immutable internal code, so renaming
is safe and stays the librarian's right. Finally, "Periodicals" was the ONLY
register in the program with no printed document at all. It now has two: the
**annual subscription list** (titles, issues received, amount paid, state of the
annual volumes, totals — the sheet accounting asks for at renewal) and the
**title's card (kardex)** for the chosen year together with its annual volumes in
the fund. Both carry the library's letterhead, the citation of art. 13(3)(1),
art. 14 and art. 16, and the signature lines.

**The act closes an unreturned document as UNRETURNED.** Until now the act merely
set a return date, so art. 30(5) — "damaged or NOT RETURNED by users" — produced a
loan indistinguishable from an ordinary return: the accrued overdue compensation
vanished, nothing entered the reader's account, the annual report counted the book
as RETURNED, and the reader's card printed "Returned on <date of the act>" for a
book in his home. The act now closes the loan the way "the document is lost" does:
it is marked unreturned, the delay up to the day of the act is charged, the
compensation under art. 43(2) enters the reader's account through the same function
the desk uses, and the event is of kind "lost". A suspension in days is
deliberately NOT applied — the act is a commission action and may be drawn up
months later. Revoking reverses all of it, except a charge already paid against,
which stays and is named. The card's "Returned on" column now reads "lost" or
"unreturned (deaccession act)".

**The act describes a possible event.** An act dated in the future was accepted,
setting the two ways of counting the fund against each other; an act dated before
the document's own registration was accepted too, showing "deaccessioned 1"
against a holding of 0 and breaking the year-to-year chain. An act for a past year
took a number from the CURRENT one and left an unexplainable gap, although art. 35
requires numbers to run consecutively from one each calendar year. The act now
refuses a document currently ON LOAN on any ground other than art. 30(5). Scanning
an already deaccessioned document says which act deaccessioned it instead of "no
such number". The act now records who drew it up and when, and carries the
reference to the inventory protocol under art. 40, which until now died with the
draft — the form did not even show it and the first save erased it forever.
Revoking an act from a CLOSED year requires an explicit second confirmation and is
recorded with figures: the signed appendices for that year no longer match.

**The desk.** Only suspension was checked before lending. A reader whose
registration is "terminated" borrowed as if active, and a reader with no recorded
consent under art. 47(2) and GDPR borrowed too — the form has refused such a record
since v2.2.0, but the handler did not, and the form is one of four paths. Both are
now checked in the handler; withdrawing consent stays possible and stops further
lending only. Lending dated in the future, a due date before the loan date,
returns in the future or before the loan are all refused with both dates named.
Overdue compensation under art. 43 was written only to the loan row, which no
account reads: the desk's "owes on account" excluded it, "compensation collected"
in the annual report could never account for it, and a reader with an unpaid fine
was deleted without a word. It now enters the reader's account on return, on
renewal and on closing as lost, through the one place that writes there, and every
sum is rounded to the cent. The audit trail of a loan and of a renewal now names
the reader and the document. Lifting a suspension for a non-existent reader
returned success. The reminder letter gained a date, and for a reader under 14 it
is addressed to the PARENT OR GUARDIAN, on their telephone — the reader form says
exactly this in words, which is why the guarantor fields exist; they simply took
part nowhere, and the library was sending a demand for compensation and a warning
of suspension to a seven-year-old.

**Local studies.** Search went through plain `LIKE`, and SQLite folds case for
ASCII ONLY: "яворец" did not find "Яворец през вековете". "%" and "_" are LIKE
wildcards, not characters, so searching "100%" returned the whole chronicle —
quietly wrong results that do not look wrong. Both are fixed across the four
local-studies sections, and search now covers where the researcher actually asks:
sources and notes in the chronicle, subtitle, UDC and issue in analytic
descriptions, inventory number when picking a document. A chronicle entry dated
24.05.1922 landed in 2026 because the form's suggested year stayed; the exact date
now leads the year and a mismatch is refused. No date anywhere in local studies was
validated, so "24.05.1926" in an ISO field produced year "24.0" and a death before
a birth passed without a word. The debounced search no longer draws the chronicle
over an already-opened different section. An analytic description of kind "book"
with no book and no free text is refused — a description without a source is a note,
not a bibliographic record. And the printed chronicle, which came out in REVERSE
order within the year, without entry numbers, without "Sources" and without a
yearly total, is now chronological, numbered, sourced and totalled.

**Inventory and the documents the program issues.** The protocol under art. 40
counted ROWS while the act from the same check counted DOCUMENTS — and the act is
created FROM the protocol with one button, so the inspector lays the two sheets side
by side. Art. 40 – 41 (like art. 13 and art. 16) speak of library documents, so the
screen, the trail and the protocol now all count documents, and the four figures
still add up exactly to the scope; the permissible loss under art. 41 is computed
from the same measure. Each missing document's count is now SNAPSHOTTED at closing,
as art. 35(2) does in the act. Saved PDF names no longer end in a second dot, fixed
at both places everything passes through. The three parts of КДБФ share one
signature block, and "type, No. and date of document" no longer carries a dangling
"№". The register of issued documents from v2.4.59 was extended to the seven data
exports and its completeness guard now catches all six ways a new print function is
written.

**Five fixes after reviewing the round itself.** A second pass over the audit found
five problems in the new code. The fallback that recognises a renamed "continuing
resource" category (by the annual sets already inventoried) could STEAL the code of
an already-recognised category: in a database where some sets were filed under
"book" by mistake, "book" won the guess and lost its own code — from that moment the
daily register counted every book loan in the "periodicals" row of section B. The
guess is now restricted to categories without a code. The inventory-check list summed
live quantities instead of the snapshot the art. 40 protocol prints, so editing a
missing document's quantity made the screen ("1 missing") disagree with the signed
paper ("3 missing") for the same check. In an act under art. 30(5) the overdue fine
was charged BEFORE the compensation for the document itself, the reverse of the
counter's order: payments are applied oldest first, so the first money paid went to
the fine while the act still read as uncompensated. The kardex unique index ("one
issue, one row") was placed in schema.sql, which runs on every start and before the
migrations — on an existing database with duplicate issues (the only reason the check
exists) the whole file failed; it belongs in migration 16, where the failure is caught
and explained. And the "inventoried sets" column asked the status with
`status <> 'отчислен'`, which is NULL for a row with no status, so such a set dropped
out and the title got the warning zero "not included in КДБФ" although it is; it now
uses the shared NULL-safe fund key from `db/fund-sql.js`.

**Deliberately not done this round:** partial deaccession of individual copies of a
multi-copy record (art. 30(2)), automatic filling of the daily register from visits
and loans, and a "do not lend while overdue" setting.

Checks: full suite 1886 passing, 0 failing, in UTC and Europe/Sofia. Each of the five
post-review fixes was reproduced before being fixed and is pinned by a named test in
`test/pregled-v2461.test.js`, verified by reverting the fix. 124 mutations
of the real code, each applied to a copy, run and immediately reverted — all caught
by a named test, plus a control mutation that must pass, and does. Six scenario
files run through the real screen on an empty database
(`test/scenario-knigi.test.js`, `test/scenario-periodika.test.js`,
`test/scenario-otchislyavane.test.js`, `test/scenario-zaemane.test.js`,
`test/scenario-kraeznanie.test.js`, `test/scenario-dokumenti.test.js`), each with a
companion file pinning the fixes. The site: all checks pass.

## v2.4.60

**BG:** Адресът за връзка в „Настройки“ → „Помощ и обратна връзка“ вече е
**support@invlib.com** — пощенска кутия на домейна на програмата, вместо личния
адрес, с който картата тръгна във v1.73.0. Разликата не е козметична: библиотеката
пише на един и същ адрес независимо кой отговаря от другата страна, а адресът
остава валиден и когато поддръжката се смени или се поеме от повече от един
човек. Дотук единственият начин за връзка беше личната поща на разработчика —
което върши работа, докато програмата се ползва от една библиотека, и спира да
върши работа точно когато се ползва от много.

Сменен е на всички места, откъдето библиотекарят го вижда или употребява:
надписът в картата, бутонът „Съобщи за грешка…“ (попълва получателя на писмото),
бутонът „Копирай имейла“, наръчникът и README за библиотекаря. Старите записи в
този файл НЕ са пипани — те описват какво е било издадено тогава, а не какво е
вярно днес.

Проверки: трите теста в `test/views-regressions.test.js`, които заковават адреса
на трите места (картата, получателят на писмото и буферът при копиране), следват
новия. Пълна поредица: 1652 успешни, 0 неуспешни, в UTC и Europe/Sofia.

**EN:** The contact address in Settings → Help & feedback is now
**support@invlib.com** — a mailbox on the program's own domain instead of the
personal address the card shipped with in v1.73.0. The difference is not cosmetic:
a library writes to the same address regardless of who answers, and the address
survives a change of hands. Until now the only route was the developer's personal
mail — which works while one library uses the program, and stops working exactly
when many do.

Changed everywhere the librarian sees or uses it: the card, the "Report a bug…"
button (which fills in the recipient), the "Copy the e-mail" button, the manual and
the librarian's README. Older entries in this file are left untouched — they record
what was released then, not what is true now.

Checks: the three tests in `test/views-regressions.test.js` that pin the address at
its three places follow the new one. Full suite: 1652 passing, 0 failing, in UTC
and Europe/Sofia.

## v2.4.59

**BG:** Малък кръг: една предпазна ограда, която липсваше на едно от четирите
места, и регистър, който пази всички документи, издавани от програмата.

**ПРАЗЕН АКТ НЕ Е АКТ.** Проверката „поне един документ в списъка“ я имаше на
три места от четири: екранът я прави и за прекия акт, и за проекта, а
`deaccessionActs:approveDraft` — за утвърждаването. Прекият канал
`deaccessionActs:create` обаче приемаше празен списък и съставяше акт с нула
реда. Цената не е козметична: номерът се взима при СЪСТАВЯНЕТО и по чл. 35
остава зает завинаги (от v2.4.56 анулирането вече не освобождава номер), редът
влиза в КДБФ Приложение № 3, а по чл. 39 актът не се трие никога — тоест един
празен акт значи необяснима дупка в поредицата на подписван официален регистър,
която не може и да се премахне. Възпроизведено преди поправката: акт № 7 с нула
документа се съставя, следващият свободен номер скача на 8 и редът излиза в Част
№ 3 с нули. Оттук нататък проверката е в `createActCore` — общата функция и на
прекия акт, и на утвърждаването на проект, и единственото място в програмата с
`INSERT INTO deaccession_acts`. По същата причина, поради която фондовите условия
се събраха на едно място в предишния кръг: правило, написано на две места, се
разминава. С мишката не се стигаше дотам (екранът спира и двата пътя), затова
нищо в работата на библиотекаря не се променя.

**РЕГИСТЪР НА ВСИЧКИ ДОКУМЕНТИ.** Разпечатките се проверяваха или поединично,
или мимоходом — липсваше отговор на въпроса „всеки документ носи ли реквизитите,
без които не е документ“. Новият `test/razpechatki.test.js` минава през истинския
екран и чете текста на самия лист от прегледа преди печат: КДБФ и трите части,
инвентарната книга, дневникът А и Б, актът за дарение с адреса на дарителя,
протоколът за придобиване без документ, актът за отчисляване със списъка по
чл. 35, ал. 2 и анулираният с основанието, протоколът от инвентаризация,
разписката, квитанцията, читателският картон с декларацията над подписа, картите,
напомнителните писма, МЗС в двете посоки, краезнанието, етикетите и шестте готови
справки. Заковани са и три неща, които се развалят тихо: напомнителното писмо се
вписва в регистъра ЧАК при потвърден печат (отвореният преглед не е изпратено
писмо), входящата МЗС заявка се печата като извлечение от чуждия регистър, а не
на наша бланка, и отчислен документ не получава етикет, докато анулирането го
връща във фонда заедно с етикета му. Последният тест е пазач за пълнота:
претърсва изгледите за всяка печатна функция и пада, ако някоя не е покрита —
нов документ не може да влезе непроверен.

Подредбата на самия този файл се поправя: заради преномерирането при последните
три кръга записите за v2.4.56 – v2.4.58 стояха във възходящ ред над останалите,
подредени от новото към старото. Текстовете им не са пипани.

Проверки: 20 нови теста (19 в `test/razpechatki.test.js` + 1 за празния акт),
двата пътя към акт проверени с мутация, пазачът за пълнота — също (фиктивен нов
документ проваля теста и го назовава поименно). Пълна поредица: 1652 успешни,
0 неуспешни, в UTC и Europe/Sofia.

**EN:** A small round: one guard that was missing at one of four places, and a
register that keeps watch over every document the program issues.

**AN EMPTY ACT IS NOT AN ACT.** The "at least one document" check existed at three
of four places — the screen enforces it for both the direct act and the draft, and
`deaccessionActs:approveDraft` on approval — but the direct channel
`deaccessionActs:create` accepted an empty list and produced an act with zero
rows. The cost is not cosmetic: the number is taken at creation and under art. 35
stays taken forever (since v2.4.56 revoking no longer frees it), the row enters
КДБФ Appendix No. 3, and under art. 39 an act is never deleted — so one empty act
means an unexplainable gap in the sequence of a signed official register that
cannot be removed either. The check now lives in `createActCore`, the function
shared by both paths and the only place in the program with `INSERT INTO
deaccession_acts`. It was not reachable by mouse (the screen blocks both paths),
so nothing changes in daily work.

**A REGISTER OF EVERY DOCUMENT.** `test/razpechatki.test.js` walks the librarian's
path through the real screen and reads the text of the actual sheet in the print
preview, for every document the program issues, checking the requisites without
which the document is not a document. It also pins three things that break
quietly: a reminder letter is recorded only on a CONFIRMED print, an incoming ILL
request prints as an extract from the other library's register rather than on our
letterhead, and a deaccessioned document gets no label while revoking returns both
the document and its label to the fund. The last test is a completeness guard: it
scans the views for every print function and fails if one is not covered.

This file's own ordering is fixed: because of the renumbering during the last three
rounds, the v2.4.56 – v2.4.58 entries sat in ascending order above the rest, which
runs newest-first. Their texts are untouched.

Checks: 20 new tests, both paths to an act mutation-verified, the completeness
guard too. Full suite: 1652 passing, 0 failing, in UTC and Europe/Sofia.

## v2.4.58

**BG:** Кръг върху ЕДНО число: колко документа има библиотеката. Оказа се, че
програмата го смята на дванайсет места с осем различни условия — и че две от тях
носят едно и също име на екрана, но отговарят на различни въпроси.

**„БИБЛИОТЕЧЕН ФОНД“ НА ТАБЛОТО И „БИБЛИОТЕЧЕН ФОНД“ В ГОДИШНИЯ ОТЧЕТ СА ДВА
РАЗЛИЧНИ КЛЮЧА.** И двата са верни за своя въпрос: единият брои по ДАТИТЕ в
регистъра („какво пише в КДБФ към 31.12“ — може да гледа и назад във времето),
другият по СЪСТОЯНИЕТО („какво стои на рафта днес“). Грешката не беше, че са два.
Грешката беше, че се пишеха наново на всяко място и се разминаваха при всяка
промяна (две от осемте копия бяха забравили, че статус NULL не значи „отчислен“),
че носеха едно и също име, и че разликата между тях не се проверяваше от нищо.
Измерено върху един и същ документ: без дата на вписване — 0 срещу 1; отчислен
без акт — 1 срещу 0; вписан с бъдеща дата — 0 срещу 1.

Условията вече се пишат ВЕДНЪЖ (`db/fund-sql.js`) и всяко място казва кой ключ
ползва. Тестът брои колко пъти всеки модул взима условието от общия източник —
без това поправката е еднократна и се разпада при следващата промяна.

**ДОКУМЕНТ С НЕВАЛИДНА ДАТА НА ВПИСВАНЕ НЕ СЪЩЕСТВУВАШЕ В РЕГИСТЪРА.**
`books:create` приемаше `register_date` = „НЕВАЛИДНА-99-99“ — в целия handlers/books.js
нямаше нито едно повикване на `isValidIsoDate`, докато актът, протоколът по чл. 40,
МЗС и заемането всички го правят изрично. Тоест най-често въвежданият път беше
единственият непроверен. Документ за 99 лв. се броеше на таблото, можеше да се
заема — и пропадаше през всичките три мрежи: не е `<= '2026-12-31'` (кирилското
„Н“ сортира след цифрите), `substr(...,1,4)` не е година, и не се хващаше дори от
брояча „без дата на вписване“, който търсеше само празно и NULL. Измерено при три
документа (10, 99 и 50 лв.): КДБФ обявяваше наличност 60 лв. и „0 недатирани“,
докато таблото броеше три документа. Сега датата се отказва при вписване, а вече
създадените редове се намират — включително от собствения ред на КДБФ.

**АВТОМАТИЧНО СЪГЛАСУВАНЕ.** Дотук нямаше НИТО ЕДНО място, което да сравни две от
дванайсетте фондови числа. Новата проверка (`fund:check`) сравнява четири неща и
за всяко казва ПРИЧИНАТА на човешки език:
  • веригата 31.12.(Y−1) → 01.01.Y. Двете събираеми идват от несъвместими
    източници: наличността се чете живо от документите, а отчисленото — от
    снимката в акта (чл. 35, ал. 2), която нарочно не се променя. Поправка на
    „Налични бройки“ на ВЕЧЕ отчислен документ мени затворена, вече отпечатана
    година със задна дата. Измерено: 31.12.2024 = 3, а 01.01.2025 = 5 — две
    разпечатки в една папка, които не се връзват, и нищо, което да го каже;
  • разликата между двата ключа, с точната ѝ причина;
  • документите без валидна дата на вписване, с бутон „Поправи датата“;
  • документите, вписани без партида (Част № 1 срещу Част № 2).
Проверката се показва САМА на таблото, когато има разминаване, и подробно в
„Проверка на данните“. Нищо не се поправя автоматично — числата в официален
регистър не се пипат без човека, който подписва.

**ОТЧИСЛЯВАНЕТО СЕ ПРИСПАДА НАВСЯКЪДЕ.** Документът излиза от витрините в онлайн
каталога — дотук редът оставаше и библиотекарят виждаше „Класика (2)“, а
посетителят на сайта една книга; това е точният огледален случай на резервациите,
който кодът вече беше затворил в едната посока. Краеведските връзки и аналитичните
описания носят „(отчислен с акт № N/год.)“, а нови връзки към отчислен документ се
отказват — дотук `links:add` и `analytics:create` към него минаваха, макар
`books:delete` изрично да отказва изтриване заради същата връзка. Отчисленият не се
брои в лимита на записите: дотук библиотека на тавана не можеше да добави нищо,
колкото и да отчислява, защото по чл. 39 отчисленият ред се пази безсрочно и
`books:delete` отказва да го изтрие — двете правила се заключваха едно друго.
Изчезва от филтъра по отдели, значката „1/1 налични“ не се рисува до „отчислен“
(отчисляването дори ВДИГАШЕ наличността от 0 на 1, защото закрива заемането), а
инвентаризацията брои еднакво на екрана и в подписания протокол — дотук екранът
обявяваше нормата по чл. 40 за изпълнена, а протоколът за същата сесия гласеше
„проверени 0“.

**ЧАКАЩИЯТ ЧИТАТЕЛ СЕ НАЗОВАВА ПОИМЕННО.** Резервациите се отказваха коректно, но
броят им отиваше само в одитната следа, а екранът „Резервации“ показва само
активните — тоест изчезваха безследно. Пътят за АНУЛИРАНЕ вече казваше „N
резервации остават отказани — подновете ги“; пътят за СЪСТАВЯНЕ, в който те реално
се отказват, мълчеше. Сега прозорецът показва списък „обадете се на…“ с име, карта
и телефон, плюс кои витрини са опразнени.

**ПРИДОБИВАНЕТО СЕ ОТРАЗЯВА НАВСЯКЪДЕ.** Прескочен инвентарен номер оставя следа и
предупреждение с точния брой — печатна грешка 5000 вместо 500 правеше 4 997 празни
места в поредицата на официалния регистър безшумно, при това `books:delete` отказва
изтриване точно с довода, че празното място „при проверка няма с какво да се
обясни“. Зает номер вече казва „затворете и отворете формата отново, за да получите
следващия свободен номер“ — същото изречение, което актът, протоколът и партидата
имат отдавна. Провален запис на онлайн каталога при ново постъпление вече се вписва
в дневника (дотук цяла партида от 40 книги не стигаше до сайта без нито ред), а при
затваряне на програмата се предупреждава за непубликувани промени. И предложението
за покупка от читател се разпознава при вписването по заглавие и автор (търпи
обърнат ред на имената и инициал) — библиотекарят бива питан дали да го отбележи
като получено, вместо читателят, поискал книгата, да е последният, който научава.

Проверки: 45 нови теста в три файла, 57 мутации на реалния код, всяка с връщане и
повторно пускане — всичките уловени от именуван тест, плюс контролна мутация, която
трябва да мине, и минава. Две находки на самата мутационна проверка и една при
писането на наръчника бяха истински дефекти в този кръг и са поправени (собственият
ред „без дата“ на КДБФ, преписано условие в груповата редакция, и липсващият
контейнер за предупреждението на таблото). Пълна поредица: 1629 успешни, 0
неуспешни; сайтът: 8 сценария + всички проверки при 15 002 записа.

**EN:** A round about ONE number: how many documents the library has. It turned out
the program computed it in twelve places with eight different conditions — and that
two of them carry the same name on screen while answering different questions.

**"LIBRARY FUND" ON THE DASHBOARD AND "LIBRARY FUND" IN THE ANNUAL REPORT ARE TWO
DIFFERENT KEYS.** Both are right for their own question: one counts by the DATES in
the register ("what the КДБФ says as of 31 December" — it can look back in time),
the other by STATUS ("what is on the shelf today"). The mistake was not that there
are two. It was that they were rewritten at every site and drifted apart (two of
the eight copies had forgotten that a NULL status does not mean "deaccessioned"),
that they shared a name, and that nothing ever compared them. Measured on one
document: no entry date — 0 vs 1; deaccessioned without an act — 1 vs 0; future
entry date — 0 vs 1. The conditions now live in one place (`db/fund-sql.js`).

**A DOCUMENT WITH AN INVALID ENTRY DATE DID NOT EXIST IN THE REGISTER.**
`books:create` accepted `register_date` = "НЕВАЛИДНА-99-99" — the whole of
handlers/books.js contained no `isValidIsoDate` call, while the act, the art. 40
protocol, ILL and lending all do it explicitly. A 99 BGN document counted on the
dashboard, could be lent — and fell through all three nets, including the
"undated documents" counter itself.

**AUTOMATIC RECONCILIATION.** `fund:check` compares four things and explains each in
plain language: the 31 Dec → 1 Jan chain (whose two terms come from incompatible
sources — live counts vs the frozen snapshot in the act); the gap between the two
keys, with its cause; documents with no valid entry date; documents entered without
a batch. It appears on the dashboard by itself when something does not add up.
Nothing is corrected automatically — numbers in an official register are not touched
without the person who signs them.

**DEACCESSION NOW PROPAGATES EVERYWHERE** (showcases, local-history links, the record
limit, the department filter, the availability badge, the inventory count), **THE
WAITING READER IS NAMED** (call list with name, card and phone), and **ACQUISITION IS
REFLECTED EVERYWHERE** (skipped inventory numbers logged, a clear message for a taken
number, catalogue write failures recorded, purchase suggestions matched on entry).

Checks: 45 new tests in three files, 57 mutations — all caught, plus a control
mutation that must pass, and does. Three real defects found by this round's own
mutation testing and manual writing were fixed. Full suite: 1629 passing, 0 failing.

## v2.4.57

**BG:** Най-големият кръг досега — поправени са всичките двайсет и три находки от
двата одита след v2.4.54, а актът за отчисляване е преправен по Наредба № 3.

**АКТЪТ ЗА ОТЧИСЛЯВАНЕ Е ДОКУМЕНТ, А НЕ ЗАПИС В ПРОГРАМАТА.** Дотук „Анулирай“
изпълняваше `DELETE FROM deaccession_acts`, а редовете на акта падаха след него по
каскада. Това противоречеше на Наредбата на три места наведнъж: подписаният
екземпляр в счетоводството остава да съществува (чл. 35 — актът се съставя от
комисия в два екземпляра и се утвърждава от ръководителя); освободеният номер
отиваше на **съвсем друг** акт, тоест се появяваха два различни подписани акта
№ 9/2026, макар чл. 35 да изисква номерата да текат последователно от едно всяка
календарна година; а документацията по отчисляването се съхранява (чл. 39).
Практическата последица беше най-лоша: КДБФ Приложение № 3 за минала година, вече
отпечатано и подписано, при следващ печат излизаше различно. Оттук нататък актът
**не се трие никога** — анулирането само го отбелязва, номерът остава зает
завинаги, снимката по чл. 35, ал. 2 остава, а Приложение № 3 го показва зачертан,
с основанието и с нула в сборовете. Анулирането иска **задължително основание** и
име на анулиралия, защото този текст стои до реда в регистъра и се чете от
проверяващ. Всички шест места, които броят отчислени (КДБФ, таблото,
статистиката два пъти, справките), минават през `revoked_at IS NULL`.

**И затова се появява ПРОЕКТЪТ.** Щом актът е вечен, грешките трябва да имат къде
да се случат преди него — дотук нямаше: един клик върху „Утвърди акта и отчисли“
и сгрешеният акт беше съставен, тоест триенето беше **единствената** поправка, и
точно то се е ползвало. Проектът няма номер, не отчислява нищо, документите
остават във фонда и се заемат нормално; поправя се и се трие свободно. Става акт
при „Утвърди“ — тогава и само тогава се взима номер и се прави снимката.
Утвърждаването и изтриването на проекта падат или минават заедно, за да не остане
утвърден акт и жив проект, от който да се съставѝ втори акт за същите документи.
Липсите от инвентаризация се пренасят в проект с един бутон („Проект за акт от
липсите“, с препратка към протокола) — дотук там пишеше само „Отчислете ги с акт
по чл. 30, т. 6“ и инвентарните номера се въвеждаха наново, един по един.

**Библиотеката можеше да загуби седмица работа и да не разбере.** Автоматичното
копие се правеше **само при пускане на програмата** (едно-единствено извикване в
`main.js`), а в читалището компютърът стои включен, а програмата — отворена:
пусната в понеделник и оставена до петък, единственото копие беше от понеделник
сутрин. Сега копие се прави и по таймер (на 3 часа, само ако базата е пипана —
проверява се и `library.db-wal`, защото при WAL записите с часове не докосват
самия файл) и при затваряне. Провалът на самото **писане** на копие отиваше в
конзолата и екранът показваше зелено; сега се записва, показва се червено
предупреждение в „Настройки“ заедно с възрастта на най-новото копие, и се
известява прозорецът. В целия код нямаше **нито едно** `PRAGMA integrity_check`:
при работа по мрежов дял тихата повреда е класическата повреда и се копираше в
всяко следващо дневно копие, докато здравите падаха от 30-дневната ротация.
Сега се проверява при стартиране и върху всяко прясно записано копие.
Възстановяването слагаше върху базата **какъвто и да е файл** — без проверка на
заглавието, без пробно отваряне, без сравнение на схемата, а диалогът предлагаше
и филтър „Всички файлове“: едно грешно щракване изваждаше програмата от строя, а
екранът за възстановяване вече беше недостъпен. Сега всичко това се проверява
преди подмяната. Некриптираното копие се пишеше направо върху крайното име
(криптираното — не), тоест прекъснат запис оставяше отрязан файл, изглеждащ като
нормално копие; сега и то минава през временен файл с проверка. Добавени са:
незадължителна **втора папка** за копие (USB или друг диск — дотук всичките 30
копия седяха до самата база и един изгорял диск отнасяше всичко), **степенувано
пазене** (дневни 30 дни, седмични 3 месеца, месечни 2 години) и **авариен
прозорец** със списък на копията, когато базата не се отваря — дотук съобщението
искаше от библиотекарката да намери `%APPDATA%\InvLib` и да преименува файл.
Преместването на базата пренася и папката с копията.

**Периодиката влиза във фонда.** Периодичните издания нямаха инвентарен номер и
не влизаха никъде в КДБФ или статистиката — а отпечатаното заглавие на Част № 1
гласи „…книги, **периодични издания** и други материали“, Дневникът Раздел Б има
ред „Периодични издания“, и Наредбата ги брои като библиотечни документи.
Постъпленията и стойността на фонда бяха системно занижени. Сега годишният
комплект се инвентира като един библиотечен документ с един инвентарен номер от
общата поредица, влиза в КДБФ Част № 1 през партида за абонамента, в наличността
и в статистиката. Нищо не се прави със задна дата — инвентирането е изрично
действие за избрана година, иначе хиляди стари броя биха се появили като
постъпления за текущата година.

**Изгубен или невърнат документ — ежедневният случай, който нямаше ход.**
Обезщетение се смяташе единствено по дни просрочие; нямаше замяна, нямаше кратен
размер и нямаше никаква връзка „акт по чл. 30, т. 5 → начисление в читателската
сметка“. Сега заемането се приключва като изгубено с три изхода (обезщетение,
замяна с идентичен, замяна с равностоен), документът получава статус „изгубен“,
начислението влиза в сметката като **отделен вид**, а статистиката спря да брои
изгубеното като върнато. Размерът е **настройка на библиотеката** (кратност
спрямо цената по инвентарната книга; сума за документ без вписана цена): чл. 43,
ал. 2 задължава обезщетяването, но размера го определя настоятелството, не
наредбата — и това пише на екрана. При съставяне на акт по чл. 30, т. 5 се вижда
кой е изгубил документа, какво е уредено и дали обезщетението е събрано.

**Регистрите.** Изтриването от инвентарната книга оставяше следа **само** ако
документът е имал заемания — иначе вписан инвентарен номер изчезваше безследно и
оставяше дупка в регистъра; сега следа се пише винаги, а за вписан документ се
иска второ потвърждение с текст, че такъв ред нормално се маха с акт. Вносът
слагаше днешна дата на вписване мълчаливо — внос на 4 000 стари книги правеше
КДБФ да обяви 4 000 постъпили през текущата година; сега се брои, предупреждава и
има поле за ретро-дата. Инвентарната книга обявява документите без дата на
вписване (както прави КДБФ) и се печата по диапазон вместо винаги цялата.
Читателският картон носеше подпис, но не и декларацията над него — сега е там, с
чл. 47, ал. 2, съгласието по ОРЗД и датата му. КДБФ Част № 2 получи разбивка по
видове документи, Част № 3 — колоната за начина на разпореждане по чл. 36
(полето се въвеждаше и печаташе в акта, но не стигаше до регистъра). Вписана
партида вече може да се поправя, с поименна следа за всяко променено поле.

**Работа и екран.** При две работни места към обща база записът беше „последният
печели“, мълчаливо: първото добавя телефон, второто, с отворена стара форма,
записва адрес — телефонът изчезваше без нищо на екрана. Сега формата получава
отпечатък на реда при отварянето и записът се **отказва** с обяснение, ако
междувременно някой е пипнал същия ред. Нов **„Пълен износ на данните“** — всяка
таблица като CSV в един ZIP, с `PROCHETI-ME.txt`; заемания, актове, постъпления,
периодика, инвентаризации и резервации дотук нямаха никакъв износ, тоест изход
извън програмата нямаше. ЕГН и номерът на личната карта не излизат никога, а при
заключена защита са скрити и адресът, телефонът, имейлът и данните на гаранта.
Действията на реда в списъците се залепват за десния ръб (при 1366 px бутонът „⋯“
в „Читатели“ излизаше 39 px извън таблицата), а страничната лента получи собствено
превъртане със закотвени рамка и подпис — при 768 px и 125 % увеличение ѝ трябваха
1146 px в 614 px налични и 12 раздела изпадаха; покрай това се откри, че блокът
`@media (max-height:780px)` беше **мъртъв** заради реда на правилата. Отделно се
откри стар пропуск (от v2.1.0): линкът към сайта на разработчика в „Настройки“ →
„Помощ и обратна връзка“ не отваряше нищо — прозорецът отказваше всеки външен
адрес без изключение. Сега се пропуска към системния браузър САМО този един,
изрично изброен адрес.

Проверки: 78 нови теста в четири файла, 59 мутации на реалния код, всяка с връщане
и повторно пускане — всичките уловени от именуван тест (четири излязоха живи и за
всяка е добавен тест, докато не падне); плюс контролна мутация, която трябва да
мине, и минава. Пълната поредица: 1584 успешни, 0 неуспешни (UTC и Europe/Sofia); сайтът: 8 сценария +
всички проверки при 15 002 записа.

**EN:** The largest round so far — all twenty-three findings from the two audits
after v2.4.54 are fixed, and the deaccession act has been rebuilt to follow
Наредба № 3.

**THE DEACCESSION ACT IS A DOCUMENT, NOT A DATABASE ROW.** "Revoke" used to run
`DELETE FROM deaccession_acts`. That contradicted the regulation in three places
at once: the signed copy in accounting still exists (art. 35 — the act is drawn
up by a commission in two copies and approved by the director); the freed number
went to a *different* act, producing two distinct signed acts No. 9/2026 even
though art. 35 requires numbers to run consecutively from one each calendar year;
and deaccession documentation must be preserved (art. 39). The practical
consequence was the worst part: КДБФ Appendix No. 3 for a past year, already
printed and signed, came out different on the next print. From now on the act is
never deleted — revoking only marks it, the number stays taken forever, the art.
35(2) snapshot stays, and Appendix No. 3 shows it struck through, with the
reason, counting zero. Revoking now requires a reason and the name of whoever
revoked it. All six places that count deaccessions go through `revoked_at IS NULL`.

**Hence the DRAFT.** If the act is permanent, mistakes need somewhere to happen
before it — and there was nowhere: one click on "Approve and deaccession" and the
faulty act existed, which made deletion the *only* correction, which is exactly
why it was used. A draft has no number, deaccessions nothing, and can be edited
and deleted freely. Approval and draft deletion commit together. Shortfalls found
during an inventory carry into a draft with one button.

**The library could lose a week's work without noticing.** The automatic backup
ran *only at program start* — in a reading room the computer stays on, so a
program started Monday and left until Friday had one backup, from Monday morning.
Backups now also run on a 3-hour timer (only if the database changed — including
`library.db-wal`, since under WAL hours of writes never touch the file itself) and
on close. A failed *write* went to the console while the screen stayed green; it
is now recorded and shown in red along with the age of the newest backup. There
was not a single `PRAGMA integrity_check` anywhere: over a network share silent
corruption is the classic failure and was copied into every subsequent daily
backup while healthy ones aged out of the 30-day rotation. Restore accepted *any*
file — no header check, no trial open, no schema comparison, and the dialog even
offered an "All files" filter, so one wrong click took the program out of service
with the restore screen no longer reachable. Added: an optional second backup
folder, tiered retention (30 days daily, 3 months weekly, 2 years monthly), and an
emergency restore window when the database will not open.

**Periodicals now enter the fund**, as one inventoried annual volume per title and
year, entering КДБФ Part 1 through a subscription batch. **Lost or unreturned
documents** finally have a flow, with compensation as a library setting (art.
43(2) requires compensation but leaves the amount to the library). **Registers**:
deleting from the inventory book always leaves a trace; imports say how many rows
got today's date; the inventory book declares undated documents and prints by
range; the reader card carries the declaration above the signature; Part 2 gained
a breakdown by document type and Part 3 the disposal column; a recorded batch can
be corrected with a per-field trace. **Concurrent editing** from two workstations
is now refused with an explanation instead of silently overwriting, there is a
**full CSV-in-ZIP export**, row actions stick to the right edge, and the sidebar
scrolls on its own. Separately, an old gap (from v2.1.0) surfaced: the link to
the developer's website in Settings → Help & feedback opened nothing — the
window rejected every external address without exception. Now only that one,
explicitly listed address is passed through to the system browser.

Checks: 78 new tests in four files, 59 mutations of the real code, each reverted
and re-run — all caught by a named test (four survived at first and got a test
each until they failed); plus a control mutation that must pass, and does. Full
suite: 1584 passing, 0 failing (UTC and Europe/Sofia); the site: 8 scenarios and all checks at 15 002
records.

## v2.4.56

**BG:** Анонимно отчитане на инсталациите — за да се знае на колко компютъра
реално работи програмата и коя версия ползват. Нищо друго в програмата не е
пипано.

**Защо изобщо.** Броячът на изтеглянията в GitHub брои ИЗТЕГЛЯНИЯ, не
инсталации: читалище, което свали инсталатора на три работни места и веднъж
пак след антивирусна тревога, се брои четири пъти, а библиотека, получила
файла на флашка, не се брои изобщо. Без реално число не може да се прецени
нито докога има смисъл да се пази съвместимост със стара версия, нито дали
автоматичното обновяване изобщо стига до работните места.

**Какво излиза от компютъра — това е целият списък:** случаен номер на
инсталацията, версията на програмата и груб вид на операционната система
(„Windows 11“). Нищо друго. Номерът се тегли от криптографския генератор на
системата (`crypto.randomUUID`) при първото пускане и НЕ е производен на
нищо: не се смята от MAC адрес, сериен номер на диска, име на компютър или
на потребител — обратен път от него към конкретна библиотека няма. Видът на
операционната система е нарочно ГРУБ: точният номер на компилацията стеснява
кръга до шепа машини, а за преценка „още ли се ползва Windows 10“ не носи
нищо повече.

**Какво НЕ излиза, никога:** име на потребител или компютър, имейл, IP
адрес, MAC адрес, сериен номер на диска, какъвто и да е хардуерен отпечатък,
име на библиотеката, пътища по диска, и НИТО ЕДИН ред от базата данни — нито
книга, нито читател, нито заемане. Заковано с тест, който изисква в тялото
на заявката да има ТОЧНО три полета: всяко ново поле чупи теста, вместо да
се промъкне незабелязано при бъдеща промяна.

**Кога.** При първо пускане, при смяна на версията, и после най-много веднъж
на 24 часа. Не при действия на потребителя — програмата се стартира по
няколко пъти на ден и това не е брояч на стартирания.

**При липса на интернет не се случва нищо видимо.** Заявката тръгва СЛЕД
като прозорецът вече е създаден, никой не я чака, таванът ѝ е 4 секунди. При
липса на връзка, прокси, изтекло време или грешка от сървъра остава един ред
в дневника (предупреждение, не грешка — липсата на интернет в читалище не е
повреда на програмата), а опитът се повтаря при следващото стартиране.
Проверено срещу истинската програма при мъртва мрежа: базата се отваря,
резервното копие се прави, прозорецът се показва.

**Къде се пази номерът.** В собствен файл (`installation.json`) в
потребителската папка — нарочно НЕ в `config.json`, защото той носи пътя до
базата данни и вече веднъж е бил изтриван от неуспешен прочит. И нарочно НЕ
в базата: тя често е на мрежов дял, споделен между няколко работни места —
там номерът щеше да е един за цялото читалище, щеше да пътува с резервните
копия и да „възкръсва“ при възстановяване върху друга машина.

**Адрес и изключване.** Адресът на сървъра стои на ЕДНО място в кода
(`install-report.js`) — `https://invlib.com/api/invlib/install`; смяна на
адреса значи смяна само на този ред. Празен низ изключва механизма напълно
(нито заявка, нито дори файл с номер) — това е изходът, ако някога трябва да
се спре от кода. На конкретна машина се изключва с ред
`"installReporting": false` в `config.json`. Работи само в инсталираната
програма, не при разработка и тестове.

**Намерено при прегледа на самата промяна и поправено, преди да излезе:**

- **Новият файл не влизаше в инсталатора** (`build.files`). `require()` щеше
  да хвърли САМО в инсталираната програма — тоест точно там, където никой
  разработчик не гледа — грешката влизаше в общия предпазител на старта и
  вместо отчитане показваше „Стартирането пропадна“: броячът на инсталации
  щеше да СПИРА програмата на всяка библиотека. Хванато от собствения тест
  на проекта (`build-files-coverage.test.js`). Добавен е и втори пояс: цялото
  тяло на свързването е в try/catch. Измерено с нарочно скрит модул — с пояса
  0 диалога и 0 опита за изход, без него: диалог и изход.
- **Заключен файл се четеше като „първо пускане“.** Под Windows антивирусна
  програма държи файл за миг постоянно; при това положение номерът се
  създаваше наново и се записваше ВЪРХУ здравия — едно читалище се броеше за
  две инсталации, и то при всяко улучване. Точно провалът, заради който този
  файл е отделен от config.json. Сега „липсва“ и „не се чете“ са различни
  неща: при нечетим файл не се пипа нищо. Възпроизведено с подменен
  readFileSync, който хвърля EBUSY.
- **Незаписан номер въпреки това се пращаше.** При папка без права всяко
  пускане теглеше нов номер и го изпращаше — един компютър щеше да се брои
  като десетки. Сега при неуспешен запис не се отчита изобщо.
- **Бисквитки.** Заявката вече е с `credentials: 'omit'`: иначе отговор със
  `Set-Cookie` от сървъра би станал ВТОРИ, постоянен белег, при това такъв,
  който преживява подмяната на самия номер — обратното на обещаното.
- **Опит при всяко пускане.** Библиотека без интернет правеше по един
  четирисекунден опит и по ред в дневника при всяко пускане, завинаги. Сега
  след неуспял опит се изчаква час.
- Свързването е изнесено в `setImmediate` — синхронната част (require, четене
  на config.json, при първо пускане и запис) няма работа в тика, който показва
  прозореца.
- Дребно: неуспешно преименуване оставяше файл `.tmp` да лежи завинаги;
  документацията твърдеше „една инсталация = един компютър“, а мярката е
  потребителски профил на Windows (така се и инсталира програмата).

Проверки: 26 нови теста (test/install-report-v2456.test.js), 17 мутации на
реалния код, всяка с връщане и повторно пускане — всичките уловени; плюс
контролна мутация, която трябва да мине, и минава. Пет сценария измерени
срещу ИСТИНСКИЯ main.js: както се разпространява днес (0 заявки, 0 файла),
с мъртва мрежа, с работещ сървър, повторно стартиране след обновяване на
версията (същият номер, нова версия), и с нарочно липсващ модул. Пълната
поредица: 1504 успешни, 0 неуспешни (UTC и Europe/Sofia); сайтът: 8 сценария
+ всички проверки при 15 002 записа.

**EN:** Anonymous installation reporting — to learn how many computers
actually run the program and which version they use. Nothing else in the
program was touched.

**Why.** GitHub's download counter counts DOWNLOADS, not installations: a
library that fetched the installer on three workstations and once more after
an antivirus false alarm counts four times, while one that got the file on a
USB stick does not count at all. Without a real number there is no way to
judge how long compatibility with an old version is worth keeping, or
whether automatic updates reach the workstations at all.

**What leaves the computer — this is the entire list:** a random
installation number, the program version, and a coarse operating-system
label ("Windows 11"). Nothing else. The number comes from the system's
cryptographic generator (`crypto.randomUUID`) on first launch and is derived
from NOTHING: not from a MAC address, disk serial, computer or user name —
there is no path back from it to a particular library. The OS label is
deliberately coarse: an exact build number narrows the field to a handful of
machines and adds nothing to "is Windows 10 still in use".

**What never leaves:** user or computer name, e-mail, IP address, MAC
address, disk serial, any hardware fingerprint, the library's name, disk
paths, and NOT ONE ROW from the database — no book, no reader, no loan.
Locked down by a test requiring EXACTLY three fields in the request body: any
new field breaks the test instead of slipping through unnoticed.

**When.** On first launch, on a version change, and after that at most once
per 24 hours. Not on user actions — the program is started several times a
day and this is not a launch counter.

**With no internet nothing visible happens.** The request starts AFTER the
window exists, nobody waits for it, and it is capped at 4 seconds. On no
connection, a proxy, a timeout or a server error, one line goes to the log (a
warning, not an error — no internet in a village library is not a program
fault) and the attempt repeats on the next launch. Verified against the real
program with a dead network: the database opens, the backup is written, the
window appears.

**Where the number lives.** In its own file (`installation.json`) in the user
folder — deliberately NOT in `config.json`, which carries the path to the
library database and has already once been wiped by a failed read. And
deliberately NOT in the database: it often sits on a network share used by
several workstations, where the number would be one per library regardless of
machine count, would travel with backups, and would "resurrect" when a backup
is restored onto another machine.

**Address and turning it off.** The server address lives in ONE place in the
code (`install-report.js`) — `https://invlib.com/api/invlib/install`; changing
it means changing that one line. An empty string turns the mechanism entirely
off (no request, not even an identifier file) — the escape hatch if it ever
needs stopping from the code. On a given machine it is disabled with
`"installReporting": false` in `config.json`. It runs only in the installed
program, never during development.

**Found while reviewing this very change, and fixed before release:** the new
file was missing from `build.files`, so `require()` would have thrown ONLY in
the installed program — the error reached the startup guard and showed
"Стартирането пропадна" instead of reporting, i.e. the installation counter
would have STOPPED the program at every library (caught by the project's own
`build-files-coverage.test.js`; a second guard now wraps the whole wiring in
try/catch). A locked file (antivirus, `EBUSY` — daily reality on Windows) read
as "first run", minting a new number OVER the healthy one, counting one library
as two — precisely the failure this file is kept separate from `config.json`
for. An unwritable folder still sent a fresh number on every launch, counting
one computer as dozens; now it does not report at all. The request now uses
`credentials: 'omit'`, since a `Set-Cookie` from the server would be a SECOND,
permanent marker surviving replacement of the number itself. A library with no
internet retried on every launch forever; now it waits an hour after a failure.
The call moved into `setImmediate` so the synchronous part stays out of the tick
that shows the window.

Checks: 26 new tests (test/install-report-v2456.test.js), 17 mutations of the
real code, each reverted and re-run — all caught; plus a control mutation that
must pass, and does. Five scenarios measured against the REAL main.js: as
shipped today (0 requests, 0 files), with a dead network, with a working
server, a restart after a version upgrade (same number, new version), and with
the module deliberately missing. Full suite: 1,504 passing, 0 failing (UTC and
Europe/Sofia); site: 8 scenarios + all checks at 15,002 records.

## v2.4.55

**BG:** Преглед на v2.4.54 (документите, които програмата издава) — два
пропуска в тестовете, намерени от собствената мутационна проверка на този
кръг. Реалният код на v2.4.54 е верен — проверих директно — но мутация в него
можеше да мине незабелязана от целия тестов пакет.

**Разделянето на листове по колонни групи нямаше опъвка срещу бъдеща
свръхширока група.** `dnevnikPrintPages()` дели широката таблица по границите
на собствените си колонни групи и никога не реже група по средата — правилно,
но нищо не пазеше, че всяка ДЕЙСТВИТЕЛНА група остава под тавана от 20 колони
на лист. Най-широката днес е 18 („По съдържание (УДК)“) — с малък резерв, не
случайно. Добавен е регресионен тест: утрешна по-широка група пада ВЕДНАГА при
писането на промяната, не при следващото измерване на разпечатан лист. Добавен
е и тест, който заковава самото поведение при пробив на тавана — свръхширока
група излиза на собствен, по-широк лист, цяла, а не срязана или изгубена: това
е съзнателна отстъпка (групите не се режат по средата), не грешка за поправяне.

**Тестовете за анулиране на акт не различаваха верния от разменения ред на
параметрите.** `handlers/deaccession-acts.js` отказва резервациите на
отчислените документи с `cancelHolds.run({ act: actId, book: b.id })` —
верният код. И трите фикстури в `test/docs-v2454.test.js` обаче вмъкват
книгата и акта на едно и също поредно място в свежа база, затова id-тата им
случайно съвпадат: мутация, която размества `act`/`book` в извикването, минава
НЕЗАСЕЧЕНА от всичките 16 теста, защото размяна на две равни числа не променя
нищо. Проверено директно (извън тестовете): при различни id-та размяната
оставя резервацията „чака“ — читателят остава на опашка за документ, който
току-що е отчислен. Новият тест вмъква пет запълващи книги предварително, за
да гарантира различни id-та, и заключва точно тази разлика.

Проверки: 3 нови теста (test/docs-v2455.test.js), 2 мутации на реалния код,
всяка с връщане и повторно пускане (размяна на act/book в cancelHolds,
разширяване на действителна колонна група до тавана) — и двете уловени.
Пълната поредица: 1478 успешни, 0 неуспешни (UTC и Europe/Sofia); сайтът: 8
сценария + всички проверки при 15 002 записа.

**EN:** Review of v2.4.54 (the documents the program issues) — two test-suite
gaps found by this round's own mutation testing. v2.4.54's actual code is
correct — verified directly — but a mutation in it could slip past the entire
test suite unnoticed.

**Splitting the print table by column groups had no tripwire against a future
oversized group.** `dnevnikPrintPages()` splits the wide table along its own
column-group boundaries and never cuts a group in half — correct, but nothing
guarded that every ACTUAL group stays under the 20-column-per-sheet cap. The
widest today is 18 ("by subject (UDC)") — a margin, not a coincidence. A
regression test now fails IMMEDIATELY when a future group grows too wide,
rather than at the next print measurement. A second test locks in the intended
behaviour when the cap is breached: an oversized group gets its own, wider
sheet, whole, rather than being cut or lost — a deliberate trade-off (groups
are never split), not a bug to fix.

**The deaccession-act revocation tests could not tell correct parameter order
from swapped.** `handlers/deaccession-acts.js` cancels reservations on
deaccessioned documents with `cancelHolds.run({ act: actId, book: b.id })` —
the correct code. But all three fixtures in `test/docs-v2454.test.js` insert
the book and the act at the same ordinal position in a fresh database, so
their ids coincidentally match: a mutation swapping `act`/`book` in the call
passes UNDETECTED by all 16 tests, because swapping two equal numbers changes
nothing. Verified directly (outside the tests): with differing ids the swap
leaves the reservation "waiting" — the reader stays queued for a document that
was just deaccessioned. The new test inserts five filler books first to
guarantee differing ids, and locks in exactly that difference.

Checks: 3 new tests (test/docs-v2455.test.js), 2 mutations of the real code,
each reverted and re-run (the act/book swap in cancelHolds, widening a real
column group to the cap) — both caught. Full suite: 1,478 passing, 0 failing
(UTC and Europe/Sofia); site: 8 scenarios + all checks at 15,002 records.

## v2.4.54

**BG:** Кръг върху ДОКУМЕНТИТЕ, които програмата издава — и оказа се, че двата
документа, които напускат сградата и се показват на проверяващия, излизаха от
принтера непълни.

**Близо половината от Дневника на библиотеката и от Годишния статистически
отчет се режеше от принтера.** Измерено в истински браузър на А4 пейзаж:
Дневникът, Раздел А/Б, има полезна ширина 1063 px, а таблицата излиза 2099 px —
868 px, тоест 45 %, остават извън хартията. Годишният отчет (Раздел А и Б):
1047 px полезни срещу 2073 px, 987 px (47 %) отрязани. Отрязаното НЕ се
появяваше никъде — нито на втори лист, нито в прегледа преди печат, който
показваше същия отрязан лист и затова изглеждаше наред. Свиване до листа не
помага: 1063/2099 значи мащаб 0,50, тоест шрифт 3,75 pt.

Поправката е на две части. Първо, таблицата се РАЗДЕЛЯ на листове по границите
на собствените си групи колони („По възраст“, „По образование“, „По занятие“,
„По съдържание (УДК)“ …), както се разгъва хартиена тетрадка: групите никога не
се режат по средата, за да стои отпечатаното „Всичко“ до разбивката, чийто сбор
е. Колоната „Число“ се повтаря на всеки лист, а заглавието носи „лист N от M“ и
имената на групите на този лист. Второ, всеки лист се ЗАКОВАВА за хартията
(`table-layout:fixed` + `colgroup`), защото само разделянето не стигаше — 20
колони пак излизаха 1137 px при 1063 px полезни. Сега ширината не зависи от
съдържанието и никой бъдещ по-дълъг етикет не може да избута колона навън.
Дългото пояснение „от които ползвани в читалня (не влиза в горните сборове)“ е
група от ЕДНА колона и при заковани ширини заглавието ѝ ставаше десет реда
високо — на хартия остава само името на групата, а пояснението слиза под
таблицата като бележка. На екрана пълният етикет остава както си беше. Между
листовете стои маркер, който в прегледа се вижда като линия с надпис „нов лист“
— човекът одобрява точно това, което ще получи. Крайно измерване: 0 px извън
листа и за двата документа.

**Третата карта в „Справки и статистика“ излизаше 393 px извън екрана.** Едно
дълго заглавие от базата („Записки по българските въстания. Том първи, дял
втори…“) разтягаше колоната си и изнасяше числата на „Най-търсени документи“
извън видимото, при това без водоравна лента за плъзгане (тя е на `#view`, а не
на страницата). При 1280 px — 479 px. Причината е, че `1fr` в CSS е съкращение
на `minmax(auto, 1fr)`: долната граница е ширината, при която съдържанието още
не се реже. Същият дефект беше поправен точково за таблото в v2.4.52; сега е
затворен за всички решетки наведнъж (`.grid.g2/.g3/.g4` + `min-width:0` на
картите), защото се повтаря при всяка нова карта с текст от базата. Проверено с
истинските полета във формуляра за документ при 1366 px — нито едно поле не се
свива под 60 px.

**Просрочията в таблото се броят в цели дни.** `julianday('now')` носи и часа,
затова заем с падеж отпреди ТОЧНО 7 дни даваше 7,6 дни разлика и попадаше в
групата „8–30 дни“ — група, чийто етикет твърди, че закъснението е поне осем
дни. Същото на 30 и на 60 („Просрочени над 60 дни“ броеше и заем на точно 60).
При това касата брои ЦЕЛИ дни (`effectiveDaysLate`), тоест таблото и касата
даваха два различни отговора за един и същи заем. Сравнява се дата с дата.

**Анулиран акт за отчисляване вече казва какво остава непоправено.** При
съставяне на акта активните резервации на отчислените документи се отказват —
това е вярно. При анулиране те НЕ се възкресяват и това остава нарочно (решено
в по-ранен кръг: анулирането поправя регистъра, а не връща времето в читалнята;
читател, на когото е казано, че книгата я няма, не бива да се озове пак на
опашка, която не е поставял). Счупеното беше друго: резервацията изчезваше
БЕЗСЛЕДНО. Нищо не помнеше кой акт я е отказал, екранът „Резервации“ показва
само активните, а одитната следа при анулиране казваше единствено „документите
са върнати във фонда“ — библиотекарката научаваше чак ако читателят дойде да
пита. Сега резервацията носи номера на акта и снимка на предишното си състояние,
следата казва колко резервации е отказал актът и че те ОСТАВАТ отказани, а
прозорецът показва жълто предупреждение (не зелено „готово“) с указание да ги
поднови ръчно.

**Рамката на всяко поле за писане и избор вече се вижда.** WCAG 2.1, критерий
1.4.11 иска поне 3:1 за границата, по която се разпознава елемент за
управление. Измерено, `--rule2` върху хартията дава между 1,34:1 и 2,30:1 —
нито една от седемте теми не покриваше прага: полето за инвентарен номер,
падащото меню за отдел и бутоните се сливаха с фона. Въведен е отделен знак
`--field` само за истинските елементи за управление (полета, падащи менюта,
бутони, етикети за УДК), с тон на съответната тема и проверен контраст срещу
`--paper`, `--paper2`, `--paper3` и бяло. `--rule2` остава за разделителни линии
и рамки на карти, където изискване няма.

**Дребни, но истински:** кутийките за отметка бяха 13×13 px (по подразбиране на
браузъра) при 24 px цел по WCAG 2.5.8 — сега са 17 px с отстояние и курсор, който
казва, че се натискат, включително отметките в редовете на регистрите (изборът за
групова редакция и за витрината), които се натискат най-често от всички. `.chk` се задаваше на ДВЕ места в style.css с различен
цвят и без `cursor:pointer`, а `.badge` — на две места, като първото беше без
фон и цвят на текста; побеждаваше второто, тоест първите бяха мъртъв код, който
чакаше някой да размени реда им. И двете са слети в по едно правило. Тестът,
който „пазеше“ дублирането на `.badge`, е поправен да изисква едно правило.

Проверки: 16 нови теста (test/docs-v2454.test.js), 35 мутации на реалния код,
всяка с връщане и повторно пускане — всичките уловени от именуван тест; плюс
контролна мутация, която трябва да мине, и минава. Документите са прерисувани в
истински Chromium и премерени наново: 0 px извън листа. Пълната поредица: 1475
успешни, 0 неуспешни (UTC и Europe/Sofia); сайтът: 8 сценария + всички проверки
при 15 002 записа.

**EN:** A round on the DOCUMENTS the program issues — and it turned out the two
documents that leave the building and are shown to an inspector were coming out
of the printer incomplete.

**Almost half of the library Дневник and of the annual statistical report was
being cut off by the printer.** Measured in a real browser on A4 landscape: the
Дневник, Section A/B, has 1063 px of usable width while the table renders 2099
px — 868 px, i.e. 45 %, falls off the paper. The annual report (Sections A and
B): 1047 px usable against 2073 px, 987 px (47 %) cut. None of it appeared
anywhere — not on a second sheet, not in the print preview, which showed the
same truncated sheet and therefore looked fine. Scaling to fit does not help:
1063/2099 is a 0.50 scale, i.e. a 3.75 pt font.

The fix has two parts. First, the table is SPLIT across sheets along the
boundaries of its own column groups ("by age", "by education", "by occupation",
"by subject (UDC)" …), the way a paper ledger unfolds: groups are never cut in
half, so a printed "Total" always sits next to the breakdown it sums. The "Day"
column repeats on every sheet, and the heading carries "sheet N of M" plus the
names of that sheet's groups. Second, every sheet is PINNED to the paper
(`table-layout:fixed` + `colgroup`), because splitting alone was not enough — 20
columns still came to 1137 px against 1063 px usable. Width no longer depends on
content, so no future longer label can push a column off the page. The long note
"of which used in the reading room (not included in the totals above)" is a
ONE-column group whose heading became ten lines tall under pinned widths — on
paper only the group name remains and the note moves below the table. On screen
the full label is unchanged. A marker sits between sheets, shown in the preview
as a line labelled "нов лист", so what is approved is what is printed. Final
measurement: 0 px off the sheet for both documents.

**The third card in "Reports and statistics" ran 393 px off screen.** One long
title from the database stretched its column and pushed the numbers of "Most
requested documents" out of view, with no horizontal scrollbar (it lives on
`#view`, not the page). At 1280 px it was 479 px. The cause: `1fr` in CSS is
shorthand for `minmax(auto, 1fr)`, whose lower bound is the width at which
content stops being clipped. The same defect was patched for the dashboard alone
in v2.4.52; it is now closed for every grid at once (`.grid.g2/.g3/.g4` plus
`min-width:0` on the cards), because it recurs with every new card that shows
text from the database. Verified against the real document form at 1366 px — no
field shrinks below 60 px.

**Overdue buckets on the dashboard now count whole days.** `julianday('now')`
carries the time of day, so a loan due EXACTLY 7 days ago produced a difference
of 7.6 days and fell into the "8–30 days" bucket — a bucket whose label claims
at least eight days late. Same at 30 and at 60 ("Overdue over 60 days" counted a
loan exactly 60 days late). Meanwhile the fines desk counts WHOLE days
(`effectiveDaysLate`), so the dashboard and the desk gave two different answers
for the same loan. Dates are now compared with dates.

**Revoking a deaccession act now says what it does not undo.** Creating an act
cancels active reservations on the deaccessioned documents — that is correct.
Revoking it does NOT resurrect them, and that stays deliberate (decided in an
earlier round: revoking corrects the register, it does not turn back time in the
reading room; a reader told the book is gone should not find themselves back in
a queue they did not join). What was broken was different: the reservation
vanished WITHOUT TRACE. Nothing recorded which act had cancelled it, the
"Reservations" screen shows only active ones, and the audit entry on revocation
said only "documents returned to the fund" — the librarian found out only if the
reader came asking. Now the reservation carries the act's id and a snapshot of
its previous state, the audit entry states how many reservations the act
cancelled and that they REMAIN cancelled, and the window shows an amber warning
(not a green "done") telling the librarian to reinstate them by hand.

**The border of every input and dropdown is now visible.** WCAG 2.1 SC 1.4.11
requires at least 3:1 for the boundary by which a control is recognised.
Measured, `--rule2` on paper gives between 1.34:1 and 2.30:1 — not one of the
seven themes met the threshold: the inventory-number field, the department
dropdown and the buttons blended into the background. A separate `--field` token
was introduced for genuine controls only (inputs, selects, buttons, UDC chips),
in each theme's own hue and with contrast verified against `--paper`, `--paper2`,
`--paper3` and white. `--rule2` stays for dividers and card borders, where no
requirement applies.

**Small but real:** checkboxes were 13×13 px (the browser default) against the
24 px target of WCAG 2.5.8 — now 17 px with spacing and a cursor that says they
are clickable, including the row checkboxes in the registers (bulk-edit and
showcase selection), the most frequently clicked of all. `.chk` was defined in TWO places in style.css with different
colours and without `cursor:pointer`, and `.badge` in two places, the first
without background or text colour; the later rule won, so the earlier ones were
dead code waiting for someone to swap their order. Both are merged into one rule
each. The test that "protected" the `.badge` duplication was corrected to require
a single rule.

Checks: 16 new tests (test/docs-v2454.test.js), 35 mutations of the real code,
each reverted and re-run — all caught by a named test; plus a control mutation
that must pass, and does. The documents were re-rendered in a real Chromium and
re-measured: 0 px off the sheet. Full suite: 1,475 passing, 0 failing (UTC and
Europe/Sofia); site: 8 scenarios + all checks at 15,002 records.

## v2.4.53

**BG:** Преглед на таблото от v2.4.52 — една истинска грешка, намерена с
мутационна проверка, и два пропуска в собствените тестове на v2.4.52, всичките
извън обхвата на самия патч.

**Заемане от точно преди 84 дни изчезваше от седмичната графика.** Заявката за
последните дванайсет седмици сравняваше `date_out >= date('now', '-84 days')`.
`julianday('now')` носи часа на деня, затова разликата за заемане от ТОЧНО преди
84 дни винаги излиза малко над 84,0 — закръгленото деление на седмица давaше
w=12, а дванайсетелементният масив няма такъв индекс: `loansWeeks[11-12]` е
`loansWeeks[-1]`, странично свойство, което `.reduce()` и графиката никога не
виждат. Заемането изчезваше тихо от спарк-графиката, от седмичния текст и от
сбора — не при рядък ръб, а на ВСЕКИ ден, в който има такова заемане. Границата
е сменена на строго `>`. Възпроизведено директно с better-sqlite3, преди да се
пипне кодът; **самата сума от `.reduce()` не различаваше буболечната версия от
поправената** (двете дават 2 в тестовата фикстура) — хванато едва с изрична
проверка за страничното свойство "-1", добавена при собствената мутационна
проверка на този кръг.

Покрай това — два пропуска в тестовете на v2.4.52, потвърдени с мутация върху
непроменения екран: лентата по тежест (`.sevBar`) проверяваше само сборa на
трите дяла, не и коя стойност отговаря на кой цвят/ширина — размяна на d7/d30
би минала невидяна; темпото „N документа на месец“ по чл. 40 се сверяваше само
по формàта на изречението, не по самото число — грешка в закръглянето (ceil
вместо floor) би минала невидяна.

Проверки: 5 нови теста (test/dash-v2453.test.js), 3 мутации на реалния код,
всяка с връщане и повторно пускане (буболечната `>=` граница, размяна на
d7/d30 в лентата, ceil→floor в темпото) — и трите уловени. Пълната поредица:
1459 успешни, 0 неуспешни (UTC и Europe/Sofia); сайтът: 8 сценария + всички
проверки при 15 002 записа.

**EN:** Review of the v2.4.52 dashboard patch — one real bug found by mutation
testing, and two coverage gaps in v2.4.52's own tests, both outside that
patch's scope.

**A loan taken out exactly 84 days ago silently vanished from the weekly
chart.** The twelve-week query compared `date_out >= date('now', '-84
days')`. `julianday('now')` carries the time of day, so the difference for a
loan from EXACTLY 84 days ago is always just over 84.0 — the rounded
week-bucket division gave w=12, and the 12-element array has no such index:
`loansWeeks[11-12]` is `loansWeeks[-1]`, a stray property `.reduce()` and the
chart never see. The loan disappeared silently from the sparkline, the weekly
text, and the total — on EVERY day such a loan exists, not a rare edge.
Boundary changed to strict `>`. Reproduced directly with better-sqlite3
before touching the code; **the `.reduce()` sum itself did not distinguish
the buggy version from the fixed one** (both give 2 in the test fixture) —
only caught by an explicit check for the stray "-1" property, added during
this round's own mutation testing.

Also, two test-coverage gaps in v2.4.52 confirmed by mutation against the
unchanged screen code: the severity bar (`.sevBar`) only checked the sum of
its three segments, not which value maps to which color/width — a d7/d30 swap
would have gone unnoticed; the Article 40 pace text "N documents a month" was
checked only against the sentence's format, not the number itself — a
rounding-direction bug (ceil vs. floor) would have gone unnoticed.

Checks: 5 new tests (test/dash-v2453.test.js), 3 mutations against the real
code, each reverted and re-run (the buggy `>=` boundary, a d7/d30 swap in the
bar, ceil→floor in the pace text) — all three caught. Full suite: 1,459
passing, 0 failing (UTC and Europe/Sofia); site: 8 scenarios + all checks at
15,002 records.

## v2.4.52

**BG:** Таблото. И трите промени са намерени с ИЗМЕРВАНЕ на екрана в истински
прозорец срещу истинска база (13 349 документа, 400 заети, 240 просрочени, 160
предстоящи връщания), а не с четене на кода.

**Таблото ставаше 9 830 px високо при екран от 768 — над девет екрана
превъртане.** Причината е една: списъкът с предстоящите връщания нямаше лимит, за
разлика от просрочените точно до него (`LIMIT 7`). Всяко предстоящо връщане
получаваше свой ред, при това с най-едрия шрифт на таблото за собствената си
дата — при положение че всички дати са в рамките на три дни, тоест най-силният
акцент отиваше за най-малко важното. Картата разтягаше и съседките си в същия ред.

Сега денят е заглавие на групата („Днес · 40“, „Утре · 40“), заглавието на
документа е главното на реда, показват се шест реда и бутон за останалите.
Обявяват се ВСИЧКИ дни с действителния си брой, дори когато редовете им не се
побират — така се вижда формата на следващите три дни, а не само днешният. Броят
идва от базата (`upcomingCount` и `upcomingByDay`), а не от преброяване на
показаните редове: иначе „Днес · 40“ би било вярно само докато списъкът не е
отрязан. **Измерено: 9 830 → 1 179 px.**

**„240 просрочени“ не казва какво да се направи.** Разликата между три дни и три
месеца е разликата между напомняне и акт по чл. 30. Показателят вече носи
разбивката по дни забава — до 7 дни, от 8 до 30, над 30 — като лента и като
числа. Под „Заети в момента“ застана микрографика на заеманията за последните
дванайсет седмици. И двете са ДОПЪЛНЕНИЕ към числата, не заместител: самите
стойности стоят и като текст, и в описанието за екранен четец, така че работят и
при монохромен екран, и при далтонизъм.

**Изискването по чл. 40, т. 2 е единственото на таблото с краен срок (31
декември), а стоеше на 2 500 px надолу** — последният ред в дъното на „Годината“,
като „0 / 1465“ и празна лента. Тоест виждаше се чак когато вече е късно. Сега е
собствен ред веднага под показателите, с пръстен, състояние спрямо календара
(„изостава“ / „в график“ / „изпълнена“) и, най-важното, темпото: **„Остават 112
дни до 31 декември — по 367 документа на месец, за да бъде изпълнено.“** Прагът е
изминалата част от годината, а не кръгло число: 8% през януари е в график, 60%
през декември — не. От „Годината“ отпадна, за да не стои едно число на две места.

**Покрай това — три неща, които се видяха чак при измерването:**

- **Колоните на таблото можеха да се изяждат една друга.** `1fr` значи
  `minmax(auto, 1fr)`: колона с дълго съдържание расте над своя дял. Дотук нищо на
  таблото не го задействаше; новият списък с групи по ден го задейства веднага —
  измерено при първата редакция на този кръг долният ред излезе 116 / 254 / 253 px
  вместо три по 338, а „Бързи действия“ се смачка до две колони от по 34 px с
  настъпващи един върху друг надписи. Поправено само за редовете на таблото
  (`.grid.g3.dashGrid`) — общият `.grid.g3` се ползва и във формулярите, където
  полетата имат собствена най-малка ширина и заковаването ѝ до нула би ги
  накарало да преливат. Тежестта има значение: правило само с `.dashGrid` е с един
  клас срещу двата на `.grid.g3` и не влиза в сила — точно този капан беше
  заложен, докато мутационната проверка не го извади.
- **Пръстенът се дели със „Справки“, вместо да се рисува втори.** `ringSvg()`
  приема свой цвят, когато „добре“ не значи „високо“, и вече не рисува дъга при
  0% — заоблена шапка с нулева дължина оставяше точка, която прилича на повреда.
  Повикването от „Спазване на сроковете“ е непроменено.
- **Кехлибареното в лентите беше втори, немерен цвят.** `#C98A2E` стоеше зашито в
  `.bar-fill.near`, докато проектът вече има проверен `--amber`. Обединени.

**Махнато, защото не се доказа:** втора проверка за обхвата на седмиците в
JavaScript, при вече отрязани от SQL редове. Мутационната проверка показа, че
премахването ѝ не променя нищо — два предпазителя за едно и също правят и двата
непроверими. Остана този, който освен това пази и от пълно сканиране на таблицата.

Проверки: 14 нови теста, 28 мутации (всички уловени). Пълната поредица: 1454
успешни, 0 неуспешни (UTC и Europe/Sofia); сайтът: 8 сценария + всички проверки
при 15 002 записа.

**EN:** The dashboard, all three changes found by MEASURING the screen in a real
window against a real database (13,349 documents, 400 on loan, 240 overdue, 160
upcoming returns).

- **The dashboard grew to 9,830 px on a 768 px screen** — over nine screens of
  scrolling — because the upcoming-returns list had no limit, unlike the overdue
  list right beside it. Every return got a row, with the largest type on the
  dashboard given to its date, though all dates fall within three days. Now the
  day is the group heading, the title is the row, six rows show, and every day is
  announced with its true count (from the database, not from counting the rows
  shown). **9,830 → 1,179 px.**
- **"240 overdue" does not say what to do.** The figure now carries a breakdown by
  days late — up to 7, 8–30, over 30 — plus a twelve-week sparkline under "on
  loan". Both supplement the numbers rather than replacing them: the values stay
  as text and in the screen-reader description.
- **The Article 40 requirement — the only thing on the dashboard with a deadline —
  sat 2,500 px down** as "0 / 1465" and an empty bar. It now has its own row under
  the metrics, with a ring, a calendar-relative state, and the pace needed:
  "112 days left until 31 December — 367 documents a month."
- Also found while measuring: the dashboard columns could eat each other (`1fr` is
  `minmax(auto, 1fr)`; the new grouped list triggered it — measured 116 / 254 / 253
  instead of three 338s);
  the ring is now shared with Reports instead of a second one being drawn, and no
  longer paints a dot at 0%; and a second, unmeasured amber was folded into the
  project's existing token.

Checks: 14 new tests, 28 mutations (all caught). Full suite: 1,454 passing, 0
failing (UTC and Europe/Sofia).

## v2.4.51

**BG:** Еврото става основната валута на програмата, а таблото се връща на
по-компактната си подредба.

### Еврото е основната валута

От 01.01.2026 г. лицевата валута на страната е еврото и официалните документи по
Наредба № 3 — инвентарната книга, КДБФ, актовете за отчисляване, протоколите от
инвентаризация — се водят в него. Дотук програмата пазеше сумите в **лева** и
смяташе еврото при показване. Разликата не е козметична: **сборът от закръглени
преобразувания не е равен на преобразувания сбор**, тоест инвентарната книга
показваше обща стойност, която не съвпада със сбора на собствените си редове —
точно това проверява регионалната библиотека. Сега всяка сметка се прави във
валутата на записа.

- **Стойностите в базата данни се преобразуват веднъж** при обновяването
  (миграция 15) по фиксирания и необратим курс **1 EUR = 1.95583 BGN** от
  Регламент (ЕС) 2025/1409, със закръгляне до цял евроцент. Преобразуват се
  точно девет колони: цените на документите, обявените стойности на партидите,
  цените в актовете за отчисляване и в протоколите от инвентаризация,
  обезщетенията по заеманията, редовете по сметките на читателите, цените на
  периодичните броеве, тарифата за забава и годишната такса.
- **Три колони НЕ се пипат**, макар да са числа с плаваща запетая: дните
  преустановено заемане (в правилата по категория и в Настройки) и двете
  разстояния в милиметри за листа с етикети. Преобразуването им би счупило
  наказанията и печата на етикети. Списъкът се съставя от самата схема на
  базата, а не по памет — нова парична колона утре ще провали проверката,
  вместо да остане в лева мълчаливо.
- **Показването е с еврото отпред, левът остава в скоби**: „12.00 € (23.47 лв.)“.
  Заварените документи и фактурите отпреди 2026 г. са в лева и хората още смятат
  в тях.
- **Въвеждането приема и двете валути.** Навсякъде, където се вписва сума — цена
  на документ, обща стойност на партида, плащане и начисление по сметка на
  читател, цена на периодичен брой, двете тарифи в Настройки — вече има **две
  полета: в евро и в лева**. Пишете в което ви е удобно, другото се пресмята
  веднага. При стара фактура или опис пишете сумата в дясното поле точно както
  стои на документа. Записва се винаги стойността в евро; полето в лева няма име
  и не стига до базата, тоест нито един канал не се променя заради него.
- Официалните бланки, изнасянето в CSV и одитната следа минаха в евро. В CSV
  общата стойност се смята от записаната валута, не от преобразуваната — иначе
  сборът в Excel не съвпада със сбора в програмата.

**Прегледайте двете тарифи.** Закръгляването до цял евроцент се вижда при
дребните суми: **0.05 лв./ден забава става 0.03 €/ден** (≈ 0.06 лв.), а годишна
такса от 6.00 лв. става 3.07 €. Настройки → „Обслужване“ вече го казва наяве —
задайте стойностите както е решило настоятелството, защото програмата няма как
да знае каква е новата тарифа. Резервното копие отпреди обновяването остава в
папката с копията.

Онлайн каталогът не е засегнат: той никога не е съдържал цени.

### Таблото се върна на по-компактната подредба

„Бързи действия“ отново е карта в долния ред заедно с „Предстоящи връщания“ и
„За днес“, вместо лента на цяла ширина със собствен ред (както беше преди
v2.4.29). Лентата вдигаше таблото със 145 px, без да показва нищо повече —
измерено в истински браузър при 1366×768: **1115 → 970 px височина, а
превъртането 436 → 291 px**. Шестте копчета се редят 2×3 в своята колона;
всичките шест остават.

### Намерени при прегледа на кръга и поправени в него

Шест неща, всяко в код, до който първите проверки не стигаха:

- **Напомнителните писма деляха повторно по курса.** Обезщетението вече е
  записано в евро, а писмото, имейлът и SMS-ът продължаваха да го делят —
  задължение от 2.05 € излизаше като „2.05 лв. (1.05 €)“ в имейла и „2.05 € /
  4.01 лв.“ на хартиеното напомняне. Три различни числа за едно задължение, при
  това в документа, който стига до читателя.
- **Фантомно салдо по погасена сметка.** Закръгляването ред по ред се натрупва:
  +0.05, +0.05, −0.10 лв. (баланс нула) даваше +0.03, +0.03, −0.05 = **+0.01 €**,
  тоест читател, който не дължи нищо, светваше в червено и не можеше да бъде
  изтрит. Сметките вече се преобразуват **кумулативно по читател** — всеки ред се
  смята така, че текущият баланс след него да е точното закръгляне на стария.
- **Обявената стойност се разминаваше със сбора.** Партида от 5 × 2.99 лв. с
  обявени 14.95 лв. (съвпадащи) даваше 7.65 € срещу сбор от преобразуваните цени,
  и печатът добавяше абзаца „обявената стойност се различава от сбора“ върху
  **вече подписан** акт за дарение. Сега партида, в която двете са съвпадали,
  продължава да съвпада; разминаване от самия документ се пази като разминаване.
- Отказът да се изтрие читател с дълг, двете съобщения при въвеждане на сума по
  сметка и грешката за цена на периодичен брой все още казваха „лв.“ за сума,
  която вече е в евро.

### Проверка

Миграцията е проверена срещу **истинска база**, пусната през самия `main.js`:
всяка от деветте колони поотделно, празната цена остава празна (не става 0),
отрицателните редове по сметките се преобразуват вярно и балансът на читателя
пада точно на нула, а не на стотинка остатък; трите непарични колони са
непокътнати. Всяка нова проверка е доказана с мутация: върната поправка →
съответната проверка пада.

Пълната поредица: 1440 успешни, 0 неуспешни (UTC и Europe/Sofia); сайтът: 8
сценария + всички проверки при 15 002 записа. Мутационна проверка: 33 върнати
поправки → 33 паднали проверки, 0 непокрити.

**EN:** The euro becomes the program's primary currency, and the dashboard
returns to its more compact layout. Since 1 January 2026 the country's currency
is the euro and the official records under Ordinance No 3 are kept in it, while
the program still stored amounts in **leva** and converted for display. That is
not a cosmetic difference: the sum of rounded conversions does not equal the
converted sum, so the inventory book showed a total that did not match the sum
of its own rows. Migration 15 converts the stored values once, at the fixed and
irreversible rate of 1 EUR = 1.95583 BGN, rounded to the euro cent — exactly
nine money columns, while three further floating-point columns (suspension days
and two label-sheet measurements in millimetres) are deliberately left alone;
the list is derived from the schema itself rather than from memory. Amounts now
read euro-first with leva in brackets, and every place that takes a sum has
**two fields, euro and leva**, so an old invoice can be typed exactly as
written — only the euro value is stored. Printed forms, the CSV export and the
audit trail moved to euro as well, with CSV totals computed from the stored
currency so the spreadsheet agrees with the program. **Review the two tariffs:**
rounding to the cent is visible on small amounts — 0.05 BGN/day late fee becomes
0.03 EUR/day — and Settings now says so. On the dashboard, "Quick actions" is
once again a card in the lower row rather than a full-width strip on its own row
(the pre-v2.4.29 arrangement): measured in a real browser at 1366×768, the page
went from 1115 px to 970 px, and scrolling from 436 px to 291 px. The migration
was verified against a real database driven through `main.js` itself, including
that empty prices stay empty and a reader's balance settles to exactly zero.
Full suite: 1436 passing, 0 failing (UTC and Europe/Sofia).

## v2.4.50

**BG:** Кръг по външния вид, по поръчка на библиотеката. Шест неща, всяко
измерено в истински браузър преди и след поправката — не преценено на око.

- **Действията на реда.** В „Читатели“ на всеки ред стояха ШЕСТ бутона по 24 px
  височина — при девет реда това са 54 бутона на един екран, а най-видното нещо
  на всеки ред беше червеното „Изтрий“. Остават трите най-често използвани
  („Заемане“, „Редакция“ и „⋯“), вече по 32 px; картонът, читателската карта,
  сметката и изтриването се отварят от „⋯“. В „Библиотечен фонд“ единственото
  действие на реда беше пак червеното „Изтрий“ — четиринайсет червени бутона на
  екран за нещо, което се прави веднъж в годината; и то влезе в „⋯“. Самото
  изтриване не е променяно: пита както преди. Менюто се затваря при Esc, при
  щракване встрани, при превъртане и при преоразмеряване, обхожда се със
  стрелките и връща фокуса на копчето, от което е отворено.
- **Лявата лента се побира.** 24 раздела в 7 групи не се събираха: измерено при
  1366×768 лентата продължаваше 358 px под екрана, тоест „Справки“, „Онлайн
  каталог“, „Баркод етикети“, „Одитна следа“ и „Настройки“ не се виждаха, докато
  някой не се сети да превърти — а нищо на екрана не подсказваше, че има още.
  Сега заглавието на всяка група се натиска и я сгъва, а изборът се помни между
  пусканията. По подразбиране всичко е отворено: при надграждане нищо не изчезва
  под ръцете на човек, който знае къде стои всяко нещо. Сгъната група, в която е
  ТЕКУЩИЯТ раздел, показва него — лявата лента винаги отговаря на въпроса „къде
  съм“. Със сгънати пет групи лентата се побира изцяло (358 px преливане → 0).
- **Един шрифт за цялата програма.** Бутоните и полетата за избор не наследяват
  шрифта на страницата — браузърът им дава системния. Преброено: 72 елемента с
  Arial срещу 186 със Segoe UI, тоест всеки бутон и всяко „— всички отдели —“
  бяха видимо от друга програма. Сега са 0 срещу 258. Полето за избор се изравни
  по височина с полето за търсене (36 px).
- **Основното действие стои на едно и също място.** „+ Нова книга“ и „+ Нов
  читател“ вече са веднага след полето за търсене и в двата регистъра. Дотук
  бяха последни в лентата с инструменти: в „Книги“ лентата се пренасяше и
  бутонът оставаше сам на втори ред, а в „Читатели“ стоеше между филтрите.
- **Без дребен текст в парите и надписите.** Сумата в таблица се изписваше на
  два реда — левовете отгоре, еврото отдолу с 10,5 px, най-дребният текст в
  цялата програма, точно на реда с дължимото обезщетение, който се чете
  най-внимателно. Сега е „12.00 лв. (6.14 €)“ на един ред, еврото — 12 px.
  Надписите за състояние („наличен“, „активен“, „3/5“) минаха от 11 на 12 px.
- **Смяната на раздел вече не лъже.** `route()` сменяше заглавието горе веднага,
  но не пипаше мястото за съдържание: докато данните се теглят, там стоеше
  СТАРИЯТ раздел, а ако тегленето се провалеше, рендерът излизаше тихо
  (`if (!r) return;` в почти всеки раздел) и под новото заглавие оставаше чуждият
  екран — заглавие „Читатели“ над таблицата на книгите. Сега мястото се изчиства
  веднага („Зарежда се…“), а при провал казва наяве какво е станало и предлага
  „Опитай пак“.

Намерени при прегледа на самия кръг и поправени в него — всяко открито с
измерване, не с четене:

- Правилото за трите точки беше **мъртво**: `.rowActs .btn.sm` (три класа)
  надвиваше `.rowMore` (един) и „⋯“ си оставаше 12 px вместо по-едро.
- Сгъната група, в която е текущият раздел, **не се сгъваше изобщо** — щракваш
  по заглавието ѝ и не се променя нищо, а вътре се записва невидимо състояние.
  Копчето изглеждаше счупено. Сега се сгъва като всяка друга, но текущият
  раздел остава видим в нея.
- Скриването на редовете **не работеше в браузър**: `#nav a{display:flex}` е
  по-тежко от браузърското `[hidden]{display:none}` и всичките четири реда на
  сгънатата група си стояха на екрана. В jsdom това не личи — правилото се
  вижда само при истинско изчертаване.
- Сгъването **изпускаше фокуса** в началото на страницата (лентата се
  пресъздава заедно с натиснатото копче), а превъртането до текущия раздел
  дърпаше лентата обратно и изнасяше натиснатото заглавие извън екрана.
- При бързо превключване, докато базата се бави, **закъснелият** рендер лепваше
  червената кутия върху „Зарежда се…“ на СЛЕДВАЩИЯ раздел, който се зарежда
  съвсем нормално.
- Менюто се обявяваше като меню без редове в него (`role="menu"` без
  `role="menuitem"`) и оставаше отворено, когато фокусът излезе от него с Tab
  (проверено в Chromium: `focusin` изобщо не се обажда, когато фокусът падне
  върху `<body>` — слуша се `focusout`).
- **„Изтрий“ в самото меню беше НЕВИДИМО.** `.rowMenuPop .btn` маха червения
  ФОН на `.btn.dgr`, но не пипа `color:#fff` — бели букви върху светло меню,
  измерен контраст **1.01**. Открито върху снимка на екрана, не от тест. Сега
  червеното е в буквите: 6.72–7.10 във всичките седем теми, 5.53 при посочване.

Проверено и НЕ прието за дефект: най-дребният текст в програмата вече не е
еврото, а редът „Създадено от…“ в дъното на лявата лента (10 px) и надписите
върху баркод етикетите; първото е подпис, а вторите се печатат на етикет 38×19
мм и по-едро не се побира. Заглавията на колоните остават 11 px — това е
приетият вид на таблица и не се променя заедно с останалото.

Всяка нова проверка е доказана с мутация: върната поправка → съответната
проверка пада (35 върнати поправки, 35 паднали проверки). Отделно всичките 24
раздела се изчертават срещу ИСТИНСКИТЕ обработчици и истинска база — новото
съобщение за провал не се появява там, където всичко е наред.

Пълната поредица: 1422 успешни, 0 неуспешни (UTC и Europe/Sofia); сайтът: 8
сценария + всички проверки при 15 002 записа.

**EN:** An appearance round requested by the library. Six things, each measured
in a real browser before and after, not judged by eye. Row actions: the readers
list had six 24 px buttons per row (54 on one screen, the red "Delete" the most
prominent thing on every row) — three remain at 32 px and the rest moved into a
"⋯" menu; in the catalogue the row's only action was that same red "Delete", now
also behind "⋯" (the deletion itself is unchanged and still asks). The sidebar
now fits: 24 sections in 7 groups ran 358 px past the bottom of a 1366×768
screen with nothing on screen to suggest more; groups now fold from their
heading, the choice is remembered, everything starts expanded so nothing
disappears on upgrade, and a folded group still shows the section you are in.
One font throughout: buttons and select boxes were drawn in the system font
(measured: 72 elements in Arial against 186 in Segoe UI; now 0 against 258).
The primary button ("+ New book" / "+ New reader") now sits immediately after
the search box in both registers. No more tiny text in money and status labels:
amounts were stacked with the euro at 10.5 px — the smallest text in the
program, on the compensation line of all places — and now read "12.00 лв.
(6.14 €)" on one line at 12 px; status badges went from 11 to 12 px. And
switching sections no longer lies: the content area is cleared at once and says
so plainly when the data does not arrive, instead of leaving the previous
section's screen under the new title. Six defects found while reviewing this
round were fixed inside it, each caught by measurement rather than reading: a
dead CSS rule (three-class selector beating a one-class one), a group header
that toggled invisible state and looked broken, row hiding that did not work in
a browser because `#nav a{display:flex}` outweighs `[hidden]{display:none}`,
focus dropped to the start of the page on folding, a late render stamping an
error over the next section's live placeholder, a menu announced as a menu
with no items in it that stayed open when focus left it, and the "Delete" item
inside that menu rendering white-on-light at a measured contrast of 1.01 —
invisible, and caught on a screenshot rather than by any test. Every new
assertion is proved by mutation (35 reverted fixes, 35 failing assertions), and
all 24 sections are additionally rendered against the real IPC handlers on a real
database. Full suite: 1422 passing, 0 failing (UTC and Europe/Sofia); site: 8
scenarios plus all checks at 15,002 records.

## v2.4.49

**BG:** Преглед на кръга за производителност (v2.4.48). Самите три поправки са
верни — сверени поотделно: отбелязването на липсващите с една заявка дава СЪЩИТЕ
документи (сравнено с независимо изчисление от суровите редове), стеснената
заявка не изпуска поле, което някой чете по-нататък, а сглобеният `katalog.json`
се разчита като точно същия обект — проверено и с кавички, нов ред, табулация,
обратна наклонена черта, емоджи и `</script>` вътре в данните. Върху истинския
`katalog.json` на хранилището: 1092 → 797 КБ, същото съдържание.

Намерени и поправени три неща:

- **Правилото на кръга беше нарушено в самото обхождане, което поправя.** При
  съставянето на акт за отчисляване UPDATE-ът за всеки документ все още се
  сглобяваше наново вътре в обхождането — актът за цял раздел носи хиляди
  номера. Сглобява се веднъж, като другите две.
- **Проверката за това не можеше да го хване.** Тя четеше „600 знака след еди-кой
  си ред“ и разпознаваше само една точна форма; сега отрязва ТЯЛОТО на всяко от
  трите обхождания по балансирани скоби и отказва всеки `db.prepare()` вътре.
  Доказано: с върнатия дефект новата проверка пада, старата минаваше.
- **Ръчното „Извеждане на онлайн каталог“ пишеше по стария начин.** Изведен файл,
  сложен в папката на каталога, връщаше точно разликата от 2 МБ в git, която
  новият формат съществува да избегне. Сега двата пътя пишат еднакво.

Проверено и НЕ прието за дефект: праговете по време в тестовете на кръга (250 и
400 ms) НЕ ловят връщането назад — измерено на тази машина, старият код
приключва за ~158 ms и минава прага. Не са затегнати, защото праг по часовник
зависи от машината и от натоварването ѝ; вместо това е записано наяве в теста
какво пази той и какво не, а истинската преграда е правилото за `db.prepare()`.
Поправени са и две проверки, които не проверяваха нищо: сравнение на обект със
самия себе си и тест за резервния път, който само четеше кода, без да го пуска —
сега функцията се изпълнява върху три товара, включително такъв, който трябва да
падне обратно към стария начин.

Пълната поредица: 1397 успешни, 0 неуспешни (UTC и Europe/Sofia); сайтът: 8
сценария + всички проверки при 15 002 записа.

**EN:** A review of the performance round (v2.4.48). The three fixes themselves
are correct, each verified independently: the single-statement marking of missing
documents produces the same set as an independent computation from raw rows, the
narrowed SELECT drops nothing read downstream, and the hand-built `katalog.json`
round-trips exactly — including quotes, newlines, tabs, backslashes, emoji and
`</script>` inside the data (on this repository's real catalogue: 1092 → 797 KB,
identical content). Three things fixed: the round's own rule was still broken
inside one of the loops it fixed (the per-document UPDATE when creating a
deaccession act); the test meant to catch that read a fixed number of characters
and recognised only one exact shape, and now extracts each loop body by balanced
braces; and the manual catalogue export still wrote the old format, which would
reintroduce the very 2 MB git diff the new format exists to avoid. Checked and
NOT accepted as a defect: the round's wall-clock thresholds do not catch a
regression (measured: the old code closes in ~158 ms against a 250 ms
threshold) — left as a coarse guard, with the test now saying so plainly, since
the real guard is the source rule. Two assertions that asserted nothing were
fixed as well.

## v2.4.48

**BG:** По-бърза работа — намерено с ИЗМЕРВАНЕ на истинската програма върху
истинска база (15 000 документа, 2 000 читатели, 9 400 заемания), а не с четене
на кода. Отварянето на разделите се оказа наред след кръга v2.4.31 (най-бавният
раздел се показва за 128 ms, пускането на програмата отнема 282 ms, а
натискането на клавиш в полето за търсене — под 40 ms). Чакането се оказа на
съвсем други три места, при това с една и съща причина: **`db.prepare()` ВЪТРЕ в
обхождането**, тоест компилиране на един и същ SQL по веднъж на ред.

- **Приключването на пълна инвентаризация: 657 → 174 ms** (при фонд от 15 000 и
  комисия, която още не е стигнала докрай). Отбелязването на всеки липсващ
  документ сглобяваше заявката наново — 14 000 компилации на един и същ ред SQL,
  плюс 14 000 отделни изпълнения. Сега е ЕДНА заявка върху току-що вписаните
  редове. Освен това обхватът се теглеше с `SELECT *` — 38 колони, включително
  анотацията и адреса на кориците, за да се погледнат шест числа; сега се тегли
  само това, което се ползва.
- **Съставяне на акт за отчисляване на 2 000 документа: 223 → 126 ms; анулиране
  на същия акт: 212 → 45 ms.** Същото: дългата заявка за документа (с
  присъединяване и подзаявка) и връщането на предишното състояние се сглобяваха
  наново на всеки инвентарен номер. Актът за цял морално остарял раздел носи
  хиляди номера.
- **Публичният `katalog.json`: 6,01 → 4,05 МБ** при 14 644 заглавия. Файлът не се
  чете от програмата — ТЕГЛИ се от всеки посетител на каталога на сайта, по
  мобилен интернет. Записваше се с разредка по подразбиране, тоест всяко поле на
  свой ред: две трети от файла бяха водещи интервали. Сега всеки ЗАПИС е на свой
  ред — една трета по-малко за посетителя, а разликата в git остава смислена
  (променена книга = един променен ред, а не целият файл). Форматът е валиден
  JSON по същия начин; страницата не се променя.

  Текстът се сглобява на ръка, затова **се проверява, преди да бъде записан**:
  разчита се обратно и се сравнява с оригинала, а при най-малкото разминаване се
  пише по стария начин. Счупен `katalog.json` значи потъмнял каталог на сайта, а
  това не бива да зависи от една запетая. Проверката струва ~30 ms на запис —
  съзнателна размяна: 30 ms в програмата срещу 2 МБ на всяко отваряне на
  каталога от читател.

**Работният поток за VirusTotal НЕ е пипан в това издание.** Кръпката носеше и
негово пренаписване, но междувременно той е преработен на ръка в хранилището и
тази версия е по-скорошна — затова е оставена както си е. Едно наблюдение от
прегледа обаче остава в сила: работният поток тръгва на `release: published`, а
издаването създава release-а **преди** electron-builder да качи файловете в него
— измерено при последните три издания, `.exe` се появява 67, 73 и 83 секунди
СЛЕД публикуването, тоест пускане по този повод може да не намери какво да
провери.

Проверки: 6 нови теста, 13 мутации (всички уловени). Пълната поредица: 1397
успешни, 0 неуспешни (UTC и Europe/Sofia); сайтът: 8 сценария + всички проверки при 15 002 записа.

**EN:** Speed, found by MEASURING the real program against a real database
(15,000 documents, 2,000 readers, 9,400 loans) rather than by reading code.
Opening the sections turned out to be fine after round v2.4.31 (slowest section
128 ms, startup 282 ms, a keystroke in the search box under 40 ms). The waiting
was in three other places, all with the same cause: **`db.prepare()` INSIDE the
loop** — recompiling the same SQL once per row.

- **Closing a full inventory: 657 → 174 ms** at 15,000 documents. Marking each
  missing document recompiled the statement — 14,000 compilations of one line of
  SQL. Now it is a single statement over the rows just written. The scope was
  also read with `SELECT *` — 38 columns to look at six numbers.
- **Creating a deaccession act for 2,000 documents: 223 → 126 ms; revoking it:
  212 → 45 ms.** Same cause.
- **The public `katalog.json`: 6.01 → 4.05 MB** at 14,644 titles. The file is not
  read by the program — it is DOWNLOADED by every visitor of the library's online
  catalogue, over mobile data. Two thirds of it was indentation whitespace. Now
  one RECORD per line: a third smaller for the visitor, while a changed book is
  still one changed line in git. The hand-built text is verified before writing
  (parsed back and compared); on any mismatch it falls back to the old format.

**The VirusTotal workflow is untouched in this release.** The patch also carried
a rewrite of it, but the workflow has since been reworked by hand in the
repository and that version is newer, so it was left alone. One observation from
the review stands and is passed on: it triggers on `release: published`, while
releasing creates the release **before** electron-builder uploads the files —
measured across the last three releases, the `.exe` appears 67, 73 and 83 seconds
after publication, so a run triggered that way may find nothing to scan.

Checks: 6 new tests, 13 mutations (all caught). Full suite: 1,397 passing, 0
failing; site: 8 scenarios plus all view checks at 15,002 records.
## v2.4.47

**BG:** Две заявки от библиотеката за екрана „Настройки“.

- **Менюто вляво (и търсенето в него) вече остава на екрана при превъртане.**
  То беше залепено, но на `top:0` — точно мястото, на което стои и самата горна
  лента. Измерено в браузър при 1366×768: лентата е 89 px, менюто се залепваше
  на 0 px и първите му редове — **полето „Търсене в настройките…“ и първият
  раздел** — стояха скрити зад нея (проверка кой елемент е най-отгоре на това
  място връщаше лентата, не менюто). Сега менюто паркира ПОД лентата, по
  **измерена** нейна височина: тя се променя с темата, с мащаба на Windows и
  когато заглавието се пренесе на два реда, затова числото не е преписано в
  стила. Дълго меню на нисък екран се превърта в себе си, вместо долните
  раздели да станат недостижими. При тесен прозорец (под 1100 px) менюто си
  остава лента над съдържанието, както досега — там вертикалното място е малко.
- **„Календар на библиотеката“, „Резервно копие“ и „Категории (видове
  документи)“ вече се прибират** като останалите рядко пипани настройки. Свитият
  ред казва какво има вътре: „3 вида документи“, „последно: 08.09.2026 · 2
  копия“, „работни дни и затворени дни — празници и отпуск“. Търсенето отваря
  само̀ съвпадналите, а отвореният раздел остава отворен и след запис
  (страницата се пречертава).

Покрай тях, намерено при прегледа и поправено, защото е същият екран:

- **Щракване по раздел в менюто отвеждаше ПОД началото му.** Превъртането
  оставяше 81 px от раздела — заедно със заглавието му — скрити зад лентата
  (измерено). Сега отстоянието се води по същата измерена височина.
- Височината се преизчислява и при **смяна на раздел**, не само при пускане и
  преоразмеряване: дългите заглавия („Книга за движение на библиотечния фонд“)
  пренасят лентата на два реда и я правят 119 px вместо 89 px.
- Менюто получи 3 px отстояние: то вече е изрязваща кутия (за да може да се
  превърта), а пръстенът на фокуса е 2 px с 1 px отстояние и се режеше по
  ръбовете на полето за търсене и на редовете.

Проверено в истински браузър (Chromium), не само с тестове: положението на
менюто при три размера на прозореца и на три места на превъртане, къде застава
всеки раздел при щракване в менюто, височината на лентата при четири раздела, и
че съдържанието на трите прибрани раздела е налице и работи. 11 нови теста,
всеки проверен с мутация. Пълната поредица: 1391 успешни, 0 неуспешни (UTC и
Europe/Sofia).

**EN:** Two requests from the library for the Settings screen. The left menu
(with its search box) now stays on screen while scrolling: it was already
sticky, but at `top:0` — the very place the sticky top bar occupies, so its
first rows (the search field and the first section) sat hidden behind it
(measured in a real browser: an 89 px bar, the menu parking at 0). It now parks
below the bar, using the bar's measured height, and scrolls internally if a
window is too short. Below 1100 px the menu stays a row above the content, as
before. And “Library calendar”, “Backup” and “Categories” now collapse like the
other rarely-touched settings, each showing a one-line summary of what is inside
(counts, last backup date); search opens the ones it matches, and an opened
section stays open across redraws. Found while reviewing the same screen and
fixed with them: clicking a section in the menu scrolled it to 8 px, leaving
81 px of it — its heading included — behind the sticky bar; the bar's height is
now also re-measured on route change (a long view title wraps it to 119 px); and
the menu got 3 px of padding, since making it scrollable also made it clip the
2 px focus ring. 11 new tests, each mutation-checked.

## v2.4.46

**BG:** По искане на библиотеката: **името на библиотеката не се изписва в
страницата за сканиране с телефон.**

Миналият кръг (v2.4.45) го сложи на три места — в лентата под заглавието, в
заглавието на раздела (оттам го взима и иконата на началния екран) и в името на
файла. Заявката беше за файла; на екрана името няма какво да каже — библиотекарят
знае в коя библиотека е, а телефонът се носи из читалището и между хора.

- Махнати са **лентата с името** и името от **заглавието на раздела**: страницата
  пише само „Инвентаризация — сканиране“.
- Остава единствено в **имената на файловете**:
  `inventarizaciya-skener-<библиотека>.html` за самата страница и
  `inventarizaciya-<библиотека>-<дата>.txt` за изнесения списък — заради тях
  беше заявката, за да не се бъркат файловете на две библиотеки в един разговор
  във Вайбър.
- Наръчникът, помощта в програмата и упътването в страницата казват същото.

Проверено с истински браузър: в готовата страница няма нито едно споменаване на
библиотеката, а разчитането на баркод от снимка работи, както преди. Пълната
поредица: 1380 успешни, 0 неуспешни (UTC и Europe/Sofia).

**EN:** At the library's request, the phone scanning page no longer displays the
library name — neither in the bar under the heading nor in the tab title (which
also names the home-screen icon). The previous round put it in three places; the
request had been about the file. It stays only in the file names (the page
itself and the exported list), which is what the original request was for.
Verified in a real browser: the generated page contains no mention of the
library, and barcode reading from a photo still works. 1380 tests passing.

## v2.4.45

**BG:** Сканирането с телефон проговори (по сигнал от библиотеката) + преглед на
поправките от тридесет и третия кръг (v2.4.44).

**Телефонът: камерата мълчеше и никой не казваше защо.**

- **„Пусни камерата“ не питаше за разрешение и не правеше нищо.** Причината не е
  в програмата, а в правилата на браузъра: Chrome пази разрешението за камера
  **по адрес на страницата**. Страницата за сканиране се прехвърля на телефона и
  се отваря оттам като файл (`file://`, а от Вайбър — `content://`) — такъв
  адрес няма къде да запише разрешение, затова заявката се отказва, **без
  телефонът изобщо да попита**. Наръчникът пък казваше „разрешете достъп до
  камерата“ — разрешение, което няма как да се даде. Сега страницата го **казва
  предварително**, а не след натискането, и то с думи, а не с текста на браузъра
  („Permission denied“, а при друг случай — „Cannot read properties of
  undefined“).
- **Добавено е „Снимай баркод“ — и то работи от файл.** Снимката минава през
  самото приложение „Камера“ на телефона, което си има собствено разрешение и не
  зависи от адреса на страницата. Един кадър с два етикета добавя двата, а
  повторенията в него се броят веднъж. Живата камера остава за случаите, в които
  наистина работи: на компютър и когато страницата е отворена по `https://`.
- Проверено в истински браузър (Chromium, Playwright): на `file://` страницата е
  „сигурен контекст“ и `navigator.mediaDevices` СЪЩЕСТВУВА — тоест проверка „има
  ли камера“ не лови случая; решаващ е адресът. Затова проверката е по адрес.

**Телефонът: името на библиотеката вече идва от настройките навсякъде.**

- Дотук то стоеше само в лентата вътре в страницата. Сега влиза и в **заглавието
  на раздела** (оттам го взима иконата, ако страницата се добави на началния
  екран), и в **предложеното име на файла**
  (`inventarizaciya-skener-<библиотека>.html`), и в името на изнесения списък.
  На телефона на библиотекаря стоят и други файлове, а две библиотеки изглеждаха
  еднакво.
- Името се **екранира**, а не се реже: „Читалище Х&Y“ оставаше „Читалище ХY“.
  Заместването вече е с функция — име, съдържащо `$&` или `` $` ``, вкарваше
  части от самата страница в заглавието ѝ. Непопълнени настройки не оставят
  празна лента.

**Преглед на v2.4.44 — три реални дефекта, всеки възпроизведен:**

- **Пазачът срещу двойно вписване пропускаше истинското двойно щракване.** Той
  спираше само две повиквания в един и същ синхронен тик; между две щраквания на
  човек минават 60–150 ms и дотогава записът вече е приключил, а прозорецът се
  маха чак 140 ms след затварянето — тоест бутонът оживяваше **върху още видимия
  прозорец**. Измерено с истинска форма: „Плати“ с 4,50 лв. пращаше `account.pay`
  два пъти при всяка пауза до 140 ms. Собственият тест на кръга щракваше два пъти
  в един тик и затова минаваше и с дупката. Поправено на две места: затварящ се
  прозорец вече не приема натискания (`pointer-events:none`), а пазачът не
  връща към живот бутон в затварящ се прозорец и не пуска ново вписване от
  форма, която си отива (задържан Enter се повтаря на ~30 ms).
- **Прегледът преди печат стана недостъпен с клавиатура.** Новият капан за Tab
  познаваше трите завеси, но не и прегледа, който се отваря ВЪРХУ отворен
  прозорец („Квитанция“ в сметката на читателя): Tab дърпаше фокуса в прозореца
  отдолу и „Печат…“, „Запази PDF…“ и „Отказ“ не се стигаха — в кръга, който беше
  за достъпност.
- **Списъкът с проверките показваше друго число, различно от протокола.**
  Приключването вече пази снимка на проверените срещу обхвата (`scanned_final`),
  но списъкът четеше суровия брой сканирания — до самия бутон „Протокол“, който
  печата поправеното. Текущите проверки и сесиите отпреди снимката се броят
  както досега.
- Махнати са и две функции, останали без нито едно повикване след
  пренаписването на търсенето на дублети — бележката за симетрията стоеше върху
  тях.

Проверено и НЕ прието за дефект: списъкът, копиран от телефона, съдържа само
номера (програмата чете всяка дума като номер) — затова името на библиотеката е
в името на файла, не в съдържанието; и запомнянето на сканираното от `file://`
работи (проверено в Chromium: преживява презареждане).

Проверки: 22 нови теста (общо 1380), всеки проверен с мутация в двете посоки.
Пълната поредица: 1380 успешни, 0 неуспешни (UTC и Europe/Sofia); сайтът: 8
сценария + всички проверки при 15 002 записа.

**EN:** Phone scanning finally explains itself, plus a review of round
thirty-three (v2.4.44). **The camera never asked for permission** — and could
not: Chrome keys camera permission to the page's address, and the scanner page
is transferred to the phone and opened as a local file, which has no address to
grant permission to, so the request is refused without any prompt (the manual
meanwhile said "allow camera access"). The page now says so upfront, in plain
words, and offers **"Снимай баркод"** — a photo taken through the phone's own
Camera app, which carries its own permission and therefore works from a file;
live camera remains for `https://` and desktop. Verified in real Chromium: on
`file://` the page IS a secure context and `navigator.mediaDevices` exists, so a
feature check does not catch this — the address does. **The library name from
settings** now also reaches the page `<title>` (and thus the home-screen icon)
and the suggested file name, is HTML-escaped instead of stripped, and is
substituted with a function so a name containing `$&` cannot inject the page
into its own title. Review findings, each reproduced: the double-submit guard
still allowed a real double click (it only blocked same-tick calls, while the
dialog stays on screen for 140 ms after closing — measured: 4.50 lv. paid
twice); the new Tab trap made the print preview unreachable by keyboard when it
opens over a dialog; and the sessions list showed the raw scan count next to the
button printing the corrected protocol. 22 new tests (1 380 total), each
mutation-checked.

## v2.4.44

**BG:** Пълна проверка на работата — не по код, а по употреба: истински бази при
реален мащаб (15 000 книги, 15 208 различни автора) и истински прозорец в
браузър. Нищо тук не е „намерено при четене“: всяко от изброените е
възпроизведено, преди да бъде поправено, и всеки тест е проверен с мутация.

**Пари и официална статистика: едно щракване значеше две вписвания.** Прозорецът
се маха 140 ms след натискането — през това време бутонът стоеше жив. Измерено:
„Плати“ с 4,50 лв. пращаше `account.pay` ДВА пъти и читателят се кредитираше с
9,00 лв.; „Впиши посещения“ пращаше `visits.add` два пъти, а сборът е сумарен —
50 посещения ставаха 100 в статистиката за общината, без грешка и без второ
съобщение. Същото важеше за всяко записване във фонда, КДБФ, актовете,
краезнанието, МЗС и периодиката. Сложен е пазач около 20-те действия за
записване: второто повикване се пренебрегва, а натиснатият бутон се заключва,
докато първото приключи. Пазачът е и по-долен от бутона: при Enter в поле или
повикване от код фокусът не е върху бутон и работи само той.

**Протоколът по чл. 40 не се събираше.** Обхватът се смята наново при
приключване (документ, отчислен или преместен в друг отдел, докато проверката
тече, вече не е в него), а „проверени“ се печаташе като суров брой сканирания.
Резултат: „в обхвата 9 · проверени 6 · липсващи 4“ — десет от девет, в подписан
документ. Проверените вече се броят СРЕЩУ обхвата и се снимат в базата
(`scanned_final`, миграция 14), както отдавна се прави с `pool_final`; излезлите
от обхвата се съобщават отделно при приключване, вместо да се скриват. Старите
приключени сесии остават с NULL и печатат както досега — подписаният протокол е
това, което е било отпечатано тогава.

**Вносът от файл си измисляше баркодове.** При файл без колона „Баркод“ вносът
слагаше инвентарния номер като баркод. Точно това е сблъсъкът, който проверката
във формата пази: заварен документ с етикет „700“ и внесен документ с инв. № 700
стават неразличими при сканиране и програмата отказва И ДВАТА — седмици по-късно
и далеч от причината. Празното поле вече си остава празно, а вносът минава през
същата проверка, която пази ръчното въвеждане.

**Редакция на изтрит от другаде запис минаваше мълчаливо.** Работата на две
работни места към обща мрежова база е изрично поддържана, тоест изтрит от
другаде ред е нормален случай. Дотук UPDATE-ът просто не намираше какво да
промени, повикването връщаше „записано“, а в одитната следа влизаше редакция,
каквато не се е случвала. Сега отказва с обяснение — при читателите и при трите
раздела на краезнанието.

**„Проверка на данните“ стоеше залепнала при истински фонд.** Хлабавото търсене
на дублирани имена сравняваше всяко име с всяко и смяташе думите наново при
всяка двойка; коментарът в кода твърдеше, че „стойностите са няколкостотин“. При
15 000 книги различните автори са ~15 000, а не няколкостотин. Измерено: 2 мин.
21 сек., през които прозорецът не се прерисува и програмата изглежда увиснала.
Сега се сравняват само имената, които делят поне една пълна дума (а имената само
от инициали — с всички): 706 ms при същите данни, при непроменен резултат.
Покрай това се оказа, че сравнението е било НЕСИМЕТРИЧНО — „Иванов“ ≈
„Г. Иванов“ излизаше вярно, а обратното невярно, тоест дали двата записа изобщо
ще бъдат предложени за сливане, зависеше от това кой от двата има повече книги.

**Бележката при заемане не се виждаше никъде.** Вложеният низ в списъка с
читатели беше с единични кавички: подсказката на значката гласеше буквално
„${esc(r.alert_note)}“. Значката казва само „бележка“ — тоест текстът, заради
който тя съществува, не се четеше нито в списъка, нито от подсказката.

**Кардексът не се опресняваше при ✕ и Esc.** Опресняването висеше на един бутон,
а прозорецът има три изхода: току-що вписан брой продължаваше да се води
закъснял, докато разделът не се отвори наново. Закачено е на самото затваряне.

**Още:** „Баркод етикети“ беше единственият раздел, който гърми при отказ от
базата и оставя заглавието си върху предишния екран; вече въведен автор не се
предлагаше за автодовършване до следващото пускане на програмата (списъкът се
чете веднъж и не се забравяше след запис на книга, внос или сливане).

**Графично и достъпно — измерено, не на око:**

- **Официалните документи излизаха цветни.** `body` носи цвета на темата, а
  „Запази PDF…“ печата фоновете: инвентарната книга, която се прошнурова и
  заверява по чл. 26, ал. 2, излизаше кремава, синкава или розова според това коя
  тема е избрана на екрана. Хартията вече е бяла при всяка тема.
- **Отпечатаната читателска карта не приличаше на прегледа.** Картата носи
  класовете `lbl` и `rcard`, а правилото за `lbl` (центриране — вярното за баркод
  етикет) влиза в `<style>` СЛЕД този файл и при еднаква тежест печели.
  Измерено: цветната лента със заглавието излизаше 64 px на място x=138 вместо
  338 px през цялата карта. Тоест на екрана се одобряваше една карта, а от
  принтера излизаше друга.
- **Пръстенът на фокуса практически го нямаше.** Беше в светло бронзово: между
  1,63:1 и 2,42:1 върху хартията в шест от седемте теми при изискване 3:1 — видим
  само в тъмната лента. Сменен е с тъмно бронзово (най-малко 5,69:1), а в самата
  лента остава светъл, където е обратното.
- **Приглушеният текст в лентата** беше зашит `#8A8168` — 2,67:1 върху темата по
  подразбиране при изискване 4,5:1, а лентата стои на всичките 24 екрана. Вече е
  променлива, еднаква за всички теми, най-лошото 4,71:1; тест я мери за всяка
  тема, за да не се счупи при добавяне на нова.
- **Обходът с Tab излизаше от прозореца в менюто ЗАД затъмнението**, където Enter
  отваря друг раздел, а попълнената форма остава отворена и невидима зад него.
  Обходът се затваря в кръг и в трите слоя (форма, помощен прозорец, въпрос), а
  прозорците се обявяват като диалози и за екранния четец.
- **В Дневника току-що записана клетка нямаше признак на фокус** — „записано“
  идваше след „:focus“ при еднаква тежест и го надвиваше, точно когато човек се
  връща да я поправи. Освен това „записано“ се предаваше единствено със зелен цвят;
  сега носи и отметка, видима при монохромен екран и при далтонизъм.
- **„Намалено движение“ пропускаше три движения** (бързите бутони, картоните в
  „Персоналии“ и „Летопис“, пълзящата лента на заетостта) — настройката иска
  движението да е изключено, а не намалено.
- **Полето „Екземпляр“ в картона на книгата** беше изключено поле, в което
  надписът се режеше с 93 px и се четеше „1 — един инвентарен номер, ед“, без да
  може да се превърти или маркира. Показва се като изречение.

**Махнато, защото не се доказа.** Пропускането на вече слетите двойки при
търсенето на дублети (`find(i) === find(j)`) не издържа мутационната проверка:
измерено при 15 000 автора и 208 имена само от инициали, повикването отнема
706 ms с него и 643 ms без него. Правилото на този проект е да няма непроверена
находчивост в кода.

**Намерено и СЪЗНАТЕЛНО непоправено в този кръг** (изисква решение, не поправка):
(1) страничната лента не се събира на екран 768 px височина при мащаб 125 % —
нужно е решение как да се свива менюто, а не козметика; (2) картонът на книгата
се превърта вътрешно — 31 полета в един прозорец не се побират по друг начин без
да се раздели на страници; (3) бутоните на реда в „Читатели“ излизат извън екрана
при 1366 px — вложеното превъртане работи, но е неудобно; (4) повтарящи се
селектори за `.chk` и `.badge` в стиловете — подредба без разлика на екрана.

Проверки: 24 нови теста, 34 мутации (всички уловени). Пълната поредица:
1358 успешни, 0 неуспешни; сайтът: 8 сценария + всички проверки на изгледа при
15 002 записа.

**EN:** A full working audit — by use, not by reading code: real databases at
real scale (15,000 books, 15,208 distinct authors) and a real browser window.
Nothing here was "spotted while reading": every item was reproduced before it was
fixed, and every test is mutation-checked.

- **Money and official statistics: one click meant two entries.** The dialog is
  removed 140 ms after the press and the button stayed live. Measured: a 4.50 BGN
  payment sent `account.pay` twice (the reader was credited 9.00); "record visits"
  sent `visits.add` twice and the handler sums — 50 visits became 100 in the
  municipal statistics, with no error and no second message. A guard now wraps all
  20 saving actions.
- **The Article 40 inventory protocol did not add up.** The scope is recomputed at
  closing while "checked" printed the raw scan count: "in scope 9 · checked 6 ·
  missing 4" — ten out of nine, in a signed document. Checked is now counted
  against the scope and snapshotted (`scanned_final`, migration 14); items that
  left the scope during the check are reported separately instead of hidden.
- **File import invented barcodes** equal to the inventory number when the file had
  no barcode column — exactly the collision that makes scanning refuse both
  documents, weeks later and far from the cause.
- **Editing a record deleted from another workstation passed silently**, returning
  "saved" and writing an audit-trail entry for an edit that never happened. Two
  workstations against one shared database is an explicitly supported mode.
- **"Data check" froze on a real fund**: loose duplicate search compared every name
  with every other — 2 min 21 s at 15,000 distinct authors. Now 706 ms, same
  result. It was also asymmetric: whether two records were offered for merging at
  all depended on which of them had more books.
- **The lending note was invisible**: single quotes around a nested template made
  the tooltip read `${esc(r.alert_note)}` literally.
- Graphics and accessibility, all measured: official documents printed in the
  theme's colour instead of white; the printed reader card did not match its
  preview (64 px title bar at x=138 instead of 338 px across); the focus ring was
  1.63:1–2.42:1 on paper in six of seven themes; dimmed rail text was 2.67:1;
  Tab escaped the dialog into the menu behind the veil; a just-saved journal cell
  showed no focus and used colour alone; "reduced motion" missed three
  transitions; the "copy" field clipped its own sentence by 93 px.
- **Removed because it did not prove itself**: the already-merged pair skip in
  duplicate search survived mutation testing — 706 ms with it, 643 ms without.
- **Found and deliberately NOT fixed** (needs a decision, not a patch): the rail
  does not fit a 768 px screen at 125 % zoom; the book form scrolls internally
  (31 fields); row buttons in Readers go off-screen at 1366 px; duplicate `.chk`
  and `.badge` selectors (tidying with no visual difference).

Checks: 24 new tests, 34 mutations (all caught). Full suite: 1358 passing, 0
failing; site: 8 scenarios plus all view checks at 15,002 records.

## v2.4.43

**BG:** Преглед на поправките от тридесет и първия кръг (v2.4.42, цялата
таблица на УДК). Дървото и търсенето са верни за огромното мнозинство от
1920-те кода; намерени и поправени два реални дефекта, единият — регресия на
по-стара поправка.

- **Код-диапазон („017/019“, „271/279“) се влагаше като дете на собствения си
  пръв член, вместо да стои над него.** `parentOf()` търси най-дългия
  съществуващ низов префикс — но диапазон като „017/019“ буквално ЗАПОЧВА с
  „017“, а „017“ Е член на диапазона, не негов родител: диапазонът ОБОБЩАВА
  017+018+019, застава РАВНОСТОЙНО на тях, под общия им родител („01“).
  Проверено срещу истинските данни: 102 диапазона получаваха грешен родител —
  обобщаващото заглавие изглеждаше като подраздел на по-тесен свой брат,
  обръщайки самата класификация с главата надолу (и подвеждайки брояча на
  подразделите до него). Съществуващият тест за дървото проверява само че
  детето продължава низово кода на родителя — минаваше и с грешката. Поправено:
  диапазон вече прескача собствения си пръв член при търсене на родител.
- **Регресия: подсказката при Й отново четеше буквата от суровия `basis`,
  вместо от готовото `letter`.** Точно поправката от v2.4.39 („Й се търси от
  буква И“ показваше „-“ вместо „Й“ при заварени данни с воден препинателен
  знак) се беше върнала назад в кода на v2.4.42 — изглежда случайно, при друга
  база за самия diff. Съществуващият регресионен тест за Й не хващаше връщането
  назад, защото ползва чиста фамилия („Йовков“), при която `basis.charAt(0)` и
  `letter` съвпадат и без поправката — точно капанът, за който целият процес на
  прегледа съществува. Добавен нов тест с мръсна фамилия, доказан с
  revert-and-retest.

Проверено и НЕ прието за дефект на този кръг: (1) `udkTap()` чете избрания
надпис през `firstChild.textContent` — би върнал грешен текст (или паднал) при
празно заглавие с непразен списък „Включва:“, но нито един от 1920+17+739-те
реда в сегашните данни няма празно заглавие; (2) `build()` мълчаливо пази само
първото срещане при дублиран код вместо да пада с грешка — в сегашните данни
дублирани кодове няма. И двете нямат данни, върху които поправка да се докаже.

**По искане на библиотеката: лицензът на УДК остава, но по-незабележимо.**
Задължителното посочване на източника (CC BY-SA 3.0 го изисква) остава кратко
в `src/udk.json`/`src/udk.js` и в `README.md`. Махнати са всички линкове
(udcc.org, udcdata.info, creativecommons.org) и по-видимото/по-подробно
споменаване от `README-bibliotekar.md` (наръчника на библиотекаря) — самите
данни и защитата им (тестовете за лиценза и за проверката му) не са пипани.

Отделно: `CHANGELOG.md` носеше записите на v2.4.39 и v2.4.40 в грешен ред
(v2.4.40 под v2.4.39) от разрешаването на конфликт при сливане в предишен
кръг — вече е по хронология.

Само поправки в кода/данните/документацията и нови тестове — без нова
функционалност. Пълната поредица: 1334 успешни, 0 неуспешни (UTC и
Europe/Sofia); сайтът: 8 сценария + всички проверки на изгледа при 15 002
записа.

**EN:** A review of round thirty-one's own work (v2.4.42, the full UDC table).
The tree and search are correct for the vast majority of the 1,920 codes;
found and fixed two real defects, one of them a regression of an older fix.

- **A range code ("017/019", "271/279") was nested as a child of its own first
  member instead of standing above it.** `parentOf()` looks for the longest
  existing string prefix, but a range like "017/019" literally starts with
  "017" — and "017" is a *member* of the range, not its parent: the range
  summarizes 017+018+019 and belongs beside them, under their shared parent
  ("01"). Verified against the real data: 102 ranges had the wrong parent,
  making an umbrella heading look like a subtopic of one of its own narrower
  siblings. The existing tree test only checks that the child textually
  extends the parent, so it passed unchanged. Fixed: a range now skips its own
  first-member length when searching for a parent.
- **Regression: the Й hint again read its letter from raw `basis` instead of
  the ready `letter` field.** The v2.4.39 fix was reverted in v2.4.42's own
  diff, apparently against a different base. The existing regression test used
  a clean surname where both fields agree, so it passed regardless — exactly
  the trap this review process exists to catch. Added a dirty-surname test,
  proven with revert-and-retest.

Checked and NOT treated as a defect this round: two dormant, currently
untriggerable gaps (an unsafe `.firstChild` read with no data that has an
empty title, and a silent last-wins on a duplicate code with no duplicates in
the current data) — left undemonstrated since a fix without data to prove it
against is unverifiable. At the library's request, the UDC license notice
stays but less prominently: the required brief attribution remains in
`src/udk.json`/`src/udk.js` and `README.md`; all links and the more detailed
mention in the librarian manual are removed, without touching the data or its
license tests. Also fixed: a merge-conflict-resolution ordering slip that had
v2.4.40's changelog entry below v2.4.39's. Code/data/docs-only round: 1334
tests passing, 0 failing (UTC and Europe/Sofia).

## v2.4.42

**BG:** Тридесет и първи кръг — **цялата таблица на УДК**. Библиотекарката подаде
пълния съкратен указател, извлечен от официалните страници на UDC Summary
(българска версия) и хармонизиран с националното издание от 2017 г. Досегашните
164 кода стават **1920**, плюс **739 общи определителя** по шестте спомагателни
таблици.

Прозорецът за избор е пренаписан, защото 1920 реда наведнъж са непрегледни:

- **Дърво по самата класификация.** Разгръща се „8 → 82 → 821 → 821.163.2“,
  свито в началото, с брой подраздели срещу всеки клон. Родителят на един код е
  **най-дългият съществуващ код, който стои в началото му** — така дървото следва
  схемата, вместо да се гади по точки или по дължина; отделен тест минава по
  всичките 1911 връзки.
- **Търсенето минава и през списъците „Включва:“.** Това се оказа решаващо:
  думата, която библиотекарката ще напише, често изобщо не е в заглавието на реда.
  „Пчеларство“ го няма в заглавието на `638` („Отглеждане и развъждане на насекоми
  и други членестоноги“) — стои в „Включва“. Само по заглавията половината
  търсения биха връщали „няма намерено“. Показва се и пътят до намереното
  (`6 → 63 → 638`), а самото „Включва“ се разкрива на намерения ред.
- **Съставният код се СГЛОБЯВА.** „94“ + определителя за място „(497.2)“ =
  `94(497.2)`. Изданието нарочно не носи такива кодове наготово — те се правят по
  правилата за комбиниране, и сега програмата го прави наяве, с изписано от какво
  е сглобен кодът и с „Назад“ за последната стъпка. Така се получава и
  `821.163.2-053.2` (българска литература за деца).
- **Бързи препратки** към 17-те кода, които изданието не носи като готови редове,
  а този фонд ползва: `82-93` детска литература, `821.163.2-31` български роман,
  `94(497.2)` история на България, `271.2` Православие, `793` танци и др. Те са
  отбелязани отделно в данните — изданието е едно, добавките на проекта са друго.
  Отделен тест изброява всичките 109 стари кода и пада, ако някой изчезне.

Три неща, поправени покрай новото — и трите намерени, като се погледна
резултатът, а не кодът:

- **Празната лента наследяваше чужд вид.** Класът `.empty` вече е зает от общия
  празен изглед („тук няма записи“) с икона на отворена книга и 36 px отстояние —
  лентата със сглобения код показваше книжка над надписа. Преименуван на
  `.udkBlank`.
- **Залепената лента оставяше ивица, през която минаваше съдържанието.**
  `position:sticky; top:0` в прозорец с `padding:16px` залепва **под** отстоянието,
  не в горния ръб; измерено — лентата стоеше на 100 px при ръб 84 px. Оправено с
  `top:-16px` заедно с отрицателните полета (и двойка стойности за ниските екрани).
- **Кодът в `onclick` минава през `jsq()`.** 69 определителя за време са в кавички
  („19“ = ХХ век) и 41 езикови носят обратен апостроф. Собственият тест на проекта
  срещу обърнатото екраниране `esc(x).replace(/'/g,…)` хвана моя ред — точно
  затова съществува.

**За лиценза.** Подаденият файл твърдеше в главата си „CC BY-NC 4.0, считано от
2026 г.“. Проверено по официалните страници на консорциума — там пише
**CC BY-SA 3.0** и няма следа от промяна към NonCommercial. Записано е CC BY-SA
3.0, а следата от проверката пътува заедно с данните и с правения файл, защото
разликата не е дребна: **NonCommercial е несъвместим с GPL-3.0** и ако лицензът
наистина се смени, таблицата ще трябва да излезе от хранилището и да се внася
отвън, както авторската.

**Запазено от прегледа на предишния кръг (v2.4.41):** генераторът пада с ясна
грешка, ако свободен текст от JSON съдържа „*/“ — това би затворило блоковия
коментар на `src/udk.js` по средата и би оставило суров, изпълним код в готовия
файл. Проверката е пренесена в пренаписания генератор и вече покрива и новото
поле `license_check`.

Данните са в `src/udk.json`, а `src/udk.js` се прави с `node tools/build-udk.js` —
следващото издание се подменя, без да се пипа JavaScript.

Проверки: 18 нови теста (общо 1332), всеки проверен с мутация (29 мутации, всички
уловени). Прозорецът се сглобява за ~30 ms с всичките 1920 кода.

**EN:** Round thirty-one — **the full UDC table**: 1 920 codes and 739 common
auxiliaries, replacing the 164-code selection. The picker is rebuilt as a
collapsible tree following the scheme itself (a code's parent is the longest
existing code that prefixes it), with search that also covers the "Включва:"
(includes) lists — decisive in practice, since the word a librarian types is
usually there and not in the heading ("пчеларство" is absent from 638's heading).
Composite codes are now assembled explicitly ("94" + "(497.2)" = 94(497.2)),
which is how the edition expresses what used to be canned rows; 17 such canned
codes this fund uses are kept as marked shortcuts. Three defects found by looking
at the result: a class-name collision with the global `.empty` state, a sticky bar
that stuck below the dialog's padding and let content show through, and an
unescaped code in an `onclick` (69 auxiliaries contain quotes) caught by the
project's own escaping regression test. On licensing: the supplied file claimed
CC BY-NC 4.0 as of 2026; the UDC Consortium's own pages still say CC BY-SA 3.0, so
that is what is recorded — NonCommercial would be incompatible with GPL-3.0 and
would force the table out of the repository. 18 new tests (1 332 total).

## v2.4.41

**BG:** Преглед на поправките от двадесет и девети кръг (v2.4.40, новата
таблица на УДК). Самите данни и подредбата са верни — build-udk.js прави
`src/udk.js` от `src/udk.json` байт по байт същия като вградения файл,
подредбата съвпада и с `localeCompare('bg')`, а нито един от 109-те стари кода
не липсва.

- **Правенето на `src/udk.js` можеше мълчаливо да пробута суров, изпълним
  JavaScript в готовия файл.** `based_on`/`license_note`/`additions_note` от
  `src/udk.json` отиват СУРОВИ в единствения блоков коментар на header-а.
  Комбинация звезда-наклонена-черта в свободния текст на бележка затваря
  коментара там, а следваща наклонена-звезда по-надолу в същия текст го отваря
  пак — между двете застава суров код в `src/udk.js`, зареждан направо с
  `<script>` без модул, който да го изолира. Доказано с repro: редактиран
  `based_on` с точно такава комбинация оставяше `window.pwn=1;` извън всякакъв
  коментар в изхода. Полетата не идват от читател, а от библиотекаря/
  разработчика, но грешка в свободен текст на бележка не бива да пробутва
  изпълним код в продукцията безшумно. Поправено: генераторът сега пада с ясна
  грешка при правенето, вместо да произведе развален файл — доказано с
  revert-and-retest.

Проверено и НЕ прието за дефект на този кръг: (1) списъкът от 109 стари кода в
регресионния тест носи един допълнителен ред („82-5“), който не е бил в
старата таблица — не пропуска защита (и 109-те истински стари кода са там), а
кодът така или иначе е и в новата подборка, затова тестът минава и с грешния,
и с верния списък; (2) заглавията на класовете (`tip: "клас"`) се разпознават
само от `data.entries`, не и от `data.additions` — в сегашните данни нито едно
допълнение не е клас, затова пролуката не се задейства с нищо в самия файл;
оставена без промяна този кръг, тъй като поправка без данни, които да я
изпитат, е недоказуема.

Само поправка в build-скрипта и тестовете — без промяна в самата таблица или
в екрана. Пълната поредица: 1326 успешни, 0 неуспешни (UTC и Europe/Sofia).

**EN:** A review of round twenty-nine's own fix (v2.4.40, the new UDC table).
The data and its ordering are correct — build-udk.js reproduces `src/udk.js`
byte-for-byte from `src/udk.json`, the ordering matches `localeCompare('bg')`
too, and none of the 109 old codes are missing.

- **Building `src/udk.js` could silently smuggle raw, executable JavaScript
  into the generated file.** `based_on`/`license_note`/`additions_note` are
  interpolated raw into the header's single block comment; a star-slash
  sequence inside that free text closes the comment early, and a later
  slash-star in the same text reopens it — leaving raw code sitting between
  the two in a file loaded directly via `<script>` with no module boundary.
  Confirmed with a repro (an edited `based_on` field left `window.pwn=1;`
  outside any comment in the output). These fields come from the
  librarian/developer, not a reader, but a mistake in free-form note text
  should not silently smuggle executable code into production. Fixed: the
  generator now fails loudly at build time instead of producing a broken
  file — proven with revert-and-retest. Code-only round: 1326 tests passing,
  0 failing (UTC and Europe/Sofia).

## v2.4.40

**BG:** Двадесет и девети кръг — **новата таблица на УДК**. Библиотекарката подаде
работен класификатор по **официалното национално издание на УДК, 2017 г.**
(Национална библиотека „Св. св. Кирил и Методий“ съвместно с UDC Consortium) и
по Multilingual UDC Summary. Той замества досегашната съкратена таблица, писана
на ръка.

- **146 кода от изданието вместо 109 съчинени.** Наименованията вече са тези от
  изданието, а не преразказ: „Етнология. Културна антропология. Етнография.
  Нрави. Обичаи. Традиции. Бит. Фолклор“ вместо „Етнография. Фолклор“.
  Литературите по езици са пълни (германски, романски, славянски, балтийски,
  кавказки групи с подразделите им) — за фонд, в който преводната литература е
  голяма част, това е разликата между „чужда литература“ и точен код.
- **Нито един стар код не е изгубен.** 27 кода от досегашната таблица ги нямаше
  в новата подборка, а се ползват в този фонд: `004` компютри, `271.2`
  Православие, `791` кино, `792` театър, **`793` танци и хореография**,
  `796/799` спорт, `821.163.2-31` български роман, `821.163.2-93` българска
  литература за деца, `94(497.2)` история на България и др. Те се запазват, но
  стоят ОТДЕЛНО в данните и са отбелязани — горното е по изданието (CC BY-SA
  3.0), долното е на проекта. Заварен запис във фонда не остава с код, който
  вече го няма в избора; отделен тест изброява всичките 109 стари кода и пада,
  ако някой изчезне.
- **Класът вече също се избира** — натиска се заглавието му. Дотук „2“ и „8“
  бяха само надписи и такъв код се пишеше на ръка, а книга, класирана само на
  класа, е обичайна.
- **Данните излязоха от кода.** Таблицата живее в `src/udk.json` (един ред на
  код), а `src/udk.js` се ПРАВИ от него с `node tools/build-udk.js` — следващото
  издание се подменя, без да се пипа JavaScript. Тест сравнява правения файл с
  това, което генераторът прави сега, за да не се разминат незабелязано.
- **Подредбата вътре в класа е по УДК**, а не по число или по азбука: „006“
  преди „01“ (чете се знак по знак, не като 6 и 1), „82-93“ преди „82.0“
  (тирето е преди точката), „82“ преди „821“.
- **Лицензът е записан там, където се вижда.** УДК Summary е CC BY-SA 3.0 —
  разпространява се с посочване на източника, затова таблицата ИДВА с
  програмата (за разлика от авторската таблица, която е чуждо издание и се внася
  от библиотеката). Бележката стои в главата на `src/udk.js` и в `README.md`, и
  има тест, който пада, ако отпадне.

Проверки: 11 нови теста (общо 1325), всеки проверен с мутация. Търсенето в
прозореца оставя заглавието на класа видимо — иначе намереното виси без да се
знае в кой клас е.

**EN:** Round twenty-nine — **a new UDC table**. The librarian supplied a
working classifier based on the official Bulgarian national UDC edition (2017,
St. Cyril and St. Methodius National Library with the UDC Consortium) and the
Multilingual UDC Summary, replacing the hand-written short table: 146 edition
codes instead of 109 invented ones, with full language-by-language literature
breakdowns. None of the old codes were dropped — 27 that the selection lacks but
this fund uses (computing, Orthodoxy, cinema, theatre, **dance**, sport,
Bulgarian novel/children's literature, Bulgarian history) are kept, marked
separately as the project's own rather than the edition's. The class heading is
now selectable too. The data moved out of code into `src/udk.json`, with
`src/udk.js` generated by `tools/build-udk.js` and a test that fails if the two
drift apart. UDC Summary is CC BY-SA 3.0, so the table ships with the program
(unlike the author table, which does not) and the attribution is in the file
header, in `README.md`, and in a test. 11 new tests (1 325 total).

## v2.4.39

**BG:** Преглед на поправките от двадесет и седмия кръг (v2.4.38). Самата
логика за Й/И е вярна и добре тествана; една грешна буква в подсказката.

- **Подсказката „Х се търси от буква И“ можеше да показва грешна първа
  буква.** Готовият знак (`mark`) се смята вярно — от нормализирания ключ
  (`keyOf()`, който маха всичко освен кирилски букви). Но самият текст на
  подсказката четеше буквата директно от `s.basis.charAt(0)` — а `basis` пази
  фамилията както е дошла от записа, включително воден препинателен знак от
  заварени данни (напр. „-Йовков“ от лош внос). За такъв ред подсказката
  показваше „- се търси от буква И“ вместо „Й се търси от буква И“ — самата
  ситуация, за която подсказката съществува (да не изглежда като грешен ред),
  ставаше объркваща. Поправено: сървърът връща готовата буква (`letter`,
  изведена от същия нормализиран ключ като знака), а екранът я ползва вместо
  да гадае от суровия текст.

Доказано с revert-and-retest (връщане на реда преди поправката кара новия
тест да гръмне точно с грешката отгоре), с нова проверка в
`test/author-mark.test.js`. Само поправка в кода и тестовете — без нова
функционалност. Пълната поредица: 1314 успешни, 0 неуспешни (UTC и
Europe/Sofia); сайтът: 8 сценария + всички проверки на изгледа при 15 002
записа.

**EN:** A review of round twenty-seven's own fix (v2.4.38). The Й/И search
logic itself is correct and well tested; one wrong letter in the on-screen
hint. The computed mark itself was always correct (derived from the
normalized surname key), but the "letter X is looked up under letter Y" hint
text read its letter straight from the raw `basis` string, which can carry a
leading punctuation character from legacy/dirty data (e.g. "-Йовков") —
showing a nonsensical "- is looked up under И" instead of "Й is looked up
under И", undermining the exact confusion this hint exists to prevent. Fixed by having
the server return the already-normalized letter instead of having the client
re-derive it from raw text. Code-only round: 1314 tests passing, 0 failing.

## v2.4.38

**BG:** Двадесет и седми кръг — **Й се търси от буква И** в авторския знак.
Поправка на v2.4.36 по указание на библиотекаря.

В v2.4.36 всяко име на Й оставаше без предложение („в таблицата няма нито един
ред за буквата Й“) и това беше отчетено като липса в самото издание. Не е
липса: **в авторските таблици Й изобщо не се изписва.** Й-имената се класират
от буква И и там стоят с И — проверено ред по ред в истинската таблица:

    Йовков   → „Иовк“ 77       Найденов → „Наи“ 17
    Йорданов → „Иорд“ 83       Койчев   → „Коич“ 76
    Йонков   → „Ионк“ 80       Стоилов  → „Стоил“ 79
    Йотов    → „Иот“ 85        Бойчев   → „Боич“ 60

В целия файл няма **нито един** ред с Й, а разделите са 28 — без Й и без Ь
(Ь и не започва дума).

Какво е променено:
- **Й се заменя с И в ключа за търсене — навсякъде в думата, не само в
  началото.** Вътрешното Й е по-коварният случай: Й се нарежда СЛЕД И, затова
  без замяната „Райков“ пада на реда „Раич“ (29) вместо на своя „Раи“ (27) —
  тоест мълчаливо ГРЕШЕН знак, а не липсващ. Точно този ред има свой тест.
- **Знакът пази буквата на фамилията.** От И идва числото, не буквата:
  „Йовков“ → **Й 77**, за да стои книгата при другите Й-автори на рафта.
- **Казва се наяве.** Под полето сега пише „фамилия «Йовков» → ред «Иовк»
  *(Й се търси от буква И)* → **Й 77**“, иначе редът „Иовк“ изглежда сгрешен.
- **Ако някое издание все пак има собствен раздел Й, той има предимство** и
  замяна не се прави — решава се веднъж за цялата внесена таблица.
- **В проверката на заварените знаци Й и И се броят за една и съща буква.**
  Една библиотека подписва Йовков с „Й 77“, друга — с „И 77“; и двете са
  редовни навици и не бива да вдигат фалшива тревога. Проверката е за грешки
  при въвеждане, а не за налагане на един от двата.

Проверки: 4 нови теста (общо 1314), всеки проверен с мутация (33 мутации по
целия кръг за авторския знак, всички уловени). Останалото от v2.4.36 и
поправките от v2.4.37 (малката буква в проверката, чипът за вид в каталога) са
непроменени.

**EN:** Round twenty-seven — **Й is looked up under И** in the author sign; a
correction to v2.4.36 on the librarian's instruction. Bulgarian author tables
have no Й section at all: Й names are filed under И and spelled with И there
("Йовков" is "Иовк" 77, "Найденов" is "Наи", "Койчев" is "Коич"), and the real
table contains no Й row whatsoever — 28 sections, no Й and no Ь. Й is therefore
folded to И throughout the search key, not just at the start: internal Й is the
dangerous case, since Й sorts after И, so without folding "Райков" lands on
"Раич" (29) instead of "Раи" (27) — a silently wrong sign rather than a missing
one. The number comes from И but the sign keeps the surname's own letter
("Й 77"), and the hint says so explicitly. A table that does have its own Й
section takes precedence. In the mark audit Й and И count as the same letter,
since both conventions are legitimate. 4 new tests (1 314 total).

## v2.4.37

**BG:** Преглед на поправките от двадесет и четвъртия и двадесет и петия кръг
(v2.4.35 — новата страница на онлайн каталога; v2.4.36 — авторски знак по
фамилията). И двата кръга са добре обмислени и добре покрити; по един реален
пропуск във всеки.

- **Онлайн каталог: чипът за вид на документа не можеше да се маха, след като
  бъде избран.** Броят и лентата с чиповете за вид (книга/видеодокумент/…) се
  смятаха от вече филтрирания резултат, а не от отделно, невлияещо множество
  — за разлика от отдела, който правилно има свой `noDep`. Избран вид свиваше
  резултата до себе си, чиповете падаха до 1 запис и цялата лента (пазена от
  `vidOrder.length>1`) изчезваше — включително чипът, с който изборът се
  маха. Читател, избрал „видеодокумент“, оставаше заклещен без видим изход
  освен „Начало“, което маха и останалите активни филтри и търсенето.
  Поправено със собствен `noVid` набор, огледален на `noDep`.
- **Проверката на авторските знаци пропускаше малки букви.** `author_mark` е
  свободно поле без насилствено главни букви при запис — „г-15“ е също
  толкова валиден ръчен запис, колкото „Г-15“. Проверката в „Настройки →
  Проверка на данните“ търсеше само `/[А-Я]/` (главни): ред с малка буква на
  знака не влизаше нито в „несъответстващи“ (буквата излизаше празна), нито в
  „липсващи“ (полето не е празно) — оставаше невидим и за двете броения.

Всичко доказано с revert-and-retest в двете посоки: новите проверки в
`site/test-page-katalog-view.js` (гърми с TypeError без поправката — вторият
клик по вече изчезналия чип) и `test/author-mark.test.js` не минават без
съответните поправки. Само поправки в кода и тестовете — без нова
функционалност. Пълната поредица: 1310 успешни, 0 неуспешни (UTC и
Europe/Sofia); сайтът: `test-page-katalog.js` 8/8 сценария,
`test-page-katalog-view.js` — всички проверки при 15 002 записа.

**EN:** A review of rounds twenty-four and twenty-five (v2.4.35 — the new
online-catalog page; v2.4.36 — surname-based author mark suggestions). Both
rounds are well-designed and well-tested; one real gap in each. The
document-type filter chip bar in the public catalog counted from the
already-filtered result set instead of a separate, non-filtering set (unlike
the analogous department facet, which already had its own `noDep`) —
selecting a type shrank the chip bar down to one entry and the whole bar
(gated on having more than one) vanished, leaving no on-screen control to
deselect it. Fixed with a mirrored `noVid` set. Separately, the "Проверка на
данните" author-mark-letter audit only matched uppercase Cyrillic, silently
excluding any lowercase-typed mark from both its mismatched and missing
counts. Both fixed and covered by revert-and-retest regression tests.
Code-only round: 1310 tests passing, 0 failing.

## v2.4.36

**BG:** Двадесет и пети кръг — **авторски знак по фамилията**. Досега знакът
(„В-15“ в сигнатурата) се набираше на ръка от печатната авторска таблица за всеки
документ поотделно. Сега програмата може да го **предлага**.

Как работи:
- **Таблицата не идва с програмата.** Авторската таблица е чуждо печатно издание
  и не се разпространява заедно с програмата (тя е под GPL-3.0). Затова числата
  ги няма никъде в кода: библиотеката **внася веднъж своя файл** от
  „Настройки → Фонд → Авторски знак“. Четат се `.docx`, `.odt`, `.xlsx`, `.csv`,
  `.tsv`, `.txt` и записана страница; кирилицата в стари файлове (Windows-1251)
  се разпознава сама.
- **Внасянето минава през преглед.** Първо се казва колко реда и колко букви са
  разчетени, по коя подредба („буквосъчетание, после число“ или обратната) и се
  показва мостра от три различни букви. Чак след изричното „Запиши таблицата“
  нещо влиза в базата. Файл, от който излизат под 50 реда, се отказва с обяснение
  вместо да запише боклук.
- **Правилото е това на таблиците:** взима се редът с **най-голямото
  буквосъчетание, което не надминава фамилията** („Вазов“ → редът „Ваз“ → В-14),
  и се търси само вътре в буквата на фамилията. Без автор се подписва по първата
  дума на заглавието.
- **Копчето „Предложи“ казва ЗАЩО.** До полето „Авторски знак“ във формата на
  документа: „фамилия «Вазов» → ред «Ваз» → **В-14**“. Ако в полето вече има друг
  знак, той не се сменя без изричното „да“.
- **Редовете за конкретен автор се показват, но не се налагат.** Таблицата има и
  редове като „Вазов, И. 15“ — за точно този човек. Те **не** участват в
  търсенето (иначе всеки Вазов би получил знака на Иван Вазов), а се предлагат
  отделно до предложението и се взимат с натискане. Същото важи и за псевдонимите
  („Елин Пелин“): когато името е без запетая, фамилията е предположение и това си
  личи в обяснението.
- **Разделителят се извежда, не се налага.** Една библиотека пише „В-15“, друга
  „В 15“, трета „В15“ — програмата гледа вече въведените знаци (а ако ги няма —
  края на сигнатурата) и следва тях.
- **Групово попълване** — само на **празните** знаци, само като отделно действие
  и само след преглед „ще бъдат попълнени N документа, ето примери“. Вече
  попълнен знак не се пипа никога: заварените знаци са решение на библиотекар.
- **Нова проверка в „Настройки → Проверка на данните“:** знаци, чиято буква не
  отговаря на фамилията. Такъв ред е или грешка при въвеждане, или подписване по
  друго (сборник по съставител, книга *за* някого) — програмата не гадае кое от
  двете, само посочва.

Три неща, които се счупиха при разчитането на истинска таблица и затова имат
свои тестове:
- **Дългите записи отиваха в чужда буква.** Първият разчитач търсеше
  буквосъчетание с най-много 8 букви и режеше „Христович“ до „ристович“ — редът
  се озоваваше под буква Р. Сега текстът се взима **между две числа**, без
  предварителна дължина.
- **Тихо разместване с един ред.** Същият файл, прочетен като „число, после
  буквосъчетание“, събираше всяко число с буквосъчетанието от СЛЕДВАЩИЯ ред:
  цялата таблица излизаше сгрешена, без нищо да изглежда счупено. Сега
  буквосъчетанието и числото трябва да са на **един и същи ред**, а при равен
  резултат печели обичайната подредба.
- **Редовете за конкретен автор отпадаха като шум.** Те стоят там, където е
  човекът, а не по азбучен ред на целия низ („Димитров, Г. 58“ между „Диме 57“
  и „Дими 59“), и проверката за растящи числа ги изхвърляше. Сега минават покрай
  нея — но се приемат само ако числото им е в обхвата на буквата, иначе всяко
  изречение от страницата („Авторски таблици“ с номера на страницата до него) би
  влязло като ред.

Проверки: 21 нови теста (общо 1310). Числата в тестовете са **измислени** —
проверява се механизмът: разчитане на CSV, записана страница, обърнати колони,
`.docx` с разцепени от Word парчета и Windows-1251; правилото за търсене
(точно съвпадение, най-близкото преди, преди първото, буква без редове, без
прескачане в чужда буква); водеща нула („05“ не е 5); изведеният разделител;
внасяне с преглед и отказ; групово попълване при 15 000 документа; и четирите
екрана. Разчитачът е сверен и с истинска авторска таблица: 2 398 реда, 0
отпаднали, а два от записите, които са в програмата, излизат точно както са
въведени от библиотекар — Габе → Г 13 и Славейков → С 42.

**EN:** Round twenty-five — **author sign (Cutter number) from the surname**.
The Bulgarian author table is a third-party print edition, so it ships with the
app nowhere: the library **imports its own file once** (Settings → Fund →
Author sign; `.docx`, `.odt`, `.xlsx`, `.csv`, `.tsv`, `.txt` or a saved page,
Windows-1251 detected automatically), behind a preview that states the row and
letter counts and shows a sample before anything is written. A "Suggest" button
next to the Author sign field then applies the table's own rule — the row with
the greatest prefix not exceeding the surname, within that surname's letter —
and shows **why** ("surname Vazov → row Vaz → V-14"). Rows for one named author
("Vazov, I. 15") are offered beside the suggestion but never applied
automatically. The separator is inferred from the marks already in the fund.
Bulk fill touches only empty marks, behind its own preview. A new data check
lists marks whose letter does not match the surname. 21 new tests (1 310 total);
the parser was validated against a real table (2 398 rows, none dropped).

## v2.4.35

**BG:** Двадесет и четвърти кръг — нова публична страница на онлайн каталога
(`site/page-katalog.html`, страницата в chyavorec.org). Настолната програма
НЕ е променяна в този кръг; сменен е само екранът, който вижда читателят.

Какво не беше наред:
- **Страницата нямаше начало.** Първото на екрана бяха „2143 намерени записа“
  и плосък списък, започващ от произволен запис в реда на постъпване. Читател,
  който не знае какво точно търси — най-честият случай на сайт на читалище —
  нямаше откъде да тръгне: нито нови книги, нито детски, нито краезнание на
  видно място.
- **Всеки ЕКЗЕМПЛЯР беше отделен ред.** Една книга в седем бройки заемаше седем
  еднакви реда с различни инвентарни номера — между които читателят няма как да
  избира. За него това е една книга; важното е „7 екземпляра, 6 налични“.
- **Кориците-заместители бяха шум.** Еднакви бежови правоъгълници с първата
  буква на заглавието заемаха най-силното място на реда, без да носят нищо.
- **Филтрите бяха три падащи менюта без броеве** — не се виждаше колко има в
  „за деца“ или на френски, преди да се избере.
- **Липсваше „и сега какво“** — какво е сигнатурата, която показваме, и какво
  прави читателят с намереното.

Новата страница:
- **Начален изглед** — търсене с примери, числа за фонда (заглавия, екземпляри,
  налични сега, нови), рафт „Нови постъпления“, десет раздела с броеве, витрините
  на библиотекаря от `katalog.json`, азбучник на авторите (буквите без автор са
  изключени) и три стъпки „Как да заемете книга“.
- **Екземплярите се групират по заглавие и автор** — един ред на заглавие с
  „7 екземпляра · 6 налични“; инвентарните номера са в картата на записа, където
  по тях се намира бройката. Търсене по инв. № продължава да намира заглавието.
- **Типографски корици** вместо сиви правоъгълници: корицата се сглобява от
  заглавието и автора, а цветът идва от раздела на УДК — един поглед по рафта
  отличава историята от литературата. Деветте цвята са проверени по WCAG AA
  (бял текст върху цвета: 4,59:1 – 11,32:1). Сканирана корица (поле `cv`) ляга
  върху типографската; мъртъв адрес или еднопикселна картинка от Open Library
  не оставя счупена иконка, а показва цветната отдолу.
- **Филтри с броеве** (наличност, отдел, вид) вместо падащи менюта, подредба и
  „Покажи още“ по 50 заглавия с автоматично дозареждане.
- **Карта на записа** в собствен слой: сигнатурата изрично („по нея се намира на
  рафта“), таблица с всеки екземпляр и състоянието му, „Копирай връзка“, „Още от
  автора“, „Подобни книги“, а при изцяло заета книга — какво да направи читателят.

Запазено непроменено: начинът, по който каталогът СТИГА до страницата — GitHub
raw с jsDelivr като резервен път, двата отделни срока (6 сек. за заглавките,
25 сек. за тялото), кешът в браузъра с изрично предупреждение „кеширани данни“,
вградените демо записи при пълен отказ, скритата диагностика „Защо?“ и връзката
„Опитай отново сега“. Старите споделени връзки (`#q=`, `#vid=`, `#otdel=`,
`#podredba=`, `#vitrina=`, `#zapis=`) работят непроменени; новите изгледи
добавят `#razdel=`, `#avtor=` и `#samo=nalichni`.

Поправено покрай новото:
- **Заглавие на изгледа от самите филтри.** Споделена връзка `#razdel=8` или
  `#avtor=Б` се отваря в чужд прозорец, където името на натиснатата плочка го
  няма — дотук такъв адрес щеше да показва „Целият каталог“ над резултат, който
  не е целият каталог.
- **Променливите на цветовете излязоха на `:root`.** Картата на записа, слоят и
  плаващият бутон се закачат за `document.body`, тоест ИЗВЪН `.kat-page`: там
  `var(--kat-wine)` не се решаваше и бутонът „Копирай връзка“ излизаше бял текст
  върху бял фон.
- **Лентата с търсенето се залепва под навигацията на сайта, не под нея.**
  Навигацията на шаблона е `position:fixed`; височината ѝ се МЕРИ при зареждане
  (`setNavH()`), защото е различна на телефон и се променя при промени в
  шаблона. Признакът „залепнала“ се смята от текущото място на лентата, а не от
  запомнен `offsetTop` — при `position:sticky` той връща вече залепналото място.
- **Страницата се плъзгаше настрани при 320 px** (стар телефон): полето за
  търсене не можеше да се свие под вътрешната си широчина от 20 знака
  (`min-width:0`), а заглавията на разделите не се пренасяха на нов ред.
- Плаващият бутон „към началото“ вече стои над долната навигация на телефона.

Проверки: досегашният `site/test-page-katalog.js` минава НЕПРОМЕНЕН — и осемте
сценария за източници, срокове, кеш и диагностика. Нов `site/test-page-katalog-view.js`
проверява изгледа при 15 000 екземпляра (реален фонд): групиране, начален изглед,
търсене, филтри, „Покажи още“, картата на записа, празен резултат, повреден ред в
`items` — плюс времената (зареждане 0,35 s, филтър 50 ms, „Покажи още“ 41 ms,
отваряне на запис 20 ms в jsdom). Отделно, в истински Chromium: клавиатура
(Enter търси, Enter отваря запис, Esc затваря и връща фокуса), ARIA, „намалено
движение“, липса на хоризонтално плъзгане при 320 px и залепването под
симулирана навигация на сайта. Размер на файла: 71 740 знака при лимит 75 000
за страница в Page Editor.

**EN:** Round twenty-four — a rebuilt public catalog page (`site/page-katalog.html`
on chyavorec.org). The desktop app is unchanged. The old page opened on a flat
list of 2 143 rows in accession order, showed every COPY as its own row (one book
in seven copies filled seven identical rows), used identical grey placeholder
covers, and offered three count-less dropdowns. The new page opens on a landing
view (search with examples, fund figures, new arrivals, ten sections with counts,
the librarian's shelves, an author index, and how to borrow), groups copies by
title ("7 copies · 6 available"), draws typographic covers coloured by UDC class
(all nine WCAG AA verified; a scanned cover overlays it and degrades to it when
the URL is dead), offers count-bearing filter chips, and opens each record in its
own layer with the shelf mark, a per-copy availability table and share/related
actions. The data path is untouched — GitHub raw plus jsDelivr, the two separate
timeouts, the browser cache with its explicit stale warning, the embedded demo
records, and the hidden diagnostics — and every old share link still works. The
existing 8-scenario test passes unchanged; a new view test covers the rendering
at 15 000 copies, alongside keyboard, ARIA, reduced-motion and 320 px checks.

## v2.4.34

**BG:** Преглед на поправките от двадесет и втория кръг (v2.4.33). Самият
askConfirm() е верен и добре покрит; един тестов пропуск и една грешна икона.

- **Тестът за собствения слой на въпросите не проверяваше Esc, само бутона
  „Отказ“.** `askConfirm()` спира разпространението на Esc (`e.stopPropagation()`),
  за да не позволи общия слушател отдолу (bubble фаза) да затвори и формата
  на втория слой, точно както беше поправено за `askText()` в одит v2.4.27
  — но revert-and-retest показа, че премахването на `stopPropagation()`
  минава през целия `test/messages-v2433.test.js` без НИТО един провал.
  Самият код е верен (доказано с repro: без него Esc върху въпроса затваря и
  формата „Правило“ отдолу, губейки незаписаното); добавен е тест, който
  наистина гърми без него.
- **Анонимизирането на лични данни (Настройки → Лични данни) показваше
  иконата на изтриване вместо триъгълника за необратимо действие.**
  `askConfirm()` отгатва вида по текста, ако `kind` липсва —
  `del = /изтри/i.test(text)`. Текстът на `runAnonymize()` започва с
  „НЕОБРАТИМО“, но по-надолу споменава „N стари търсения се изтриват“
  (страничен детайл, не самото действие) — думата „изтри“ съвпада първа и
  печели над „необратим“. Бутонът и фокусът излизаха верни (изтриване и
  необратимо действие делят един и същ червен стил), но иконата — не.
  Другите повиквания с несигурен текст (`authorities.js`, `readers.js`) вече
  подават изричен `kind` по същата причина; сега и това го прави.

Проверено и НЕ прието за дефект на този кръг: същата догадка по текст дава
„необратимо действие“ (триъгълник, червен бутон, фокус на „Отказ“) и на три
по-леки, обратими действия — премахване на логото, спиране на автоматичния
запис на каталога, изключване от обслужване по домовете (текстът му дори
изрично казва „Историята… се пази“). За разлика от анонимизирането, нито
едно от трите не носи собствен, недвусмислен сигнал за какво точно е
предвидено (нито дума „необратимо“ в самия текст) — преценка на тона, не
доказан дефект; оставено без промяна.

Всичко доказано с revert-and-retest в двете посоки и нови проверки в
`test/messages-v2433.test.js`. Само поправки в кода и тестовете — без нова
функционалност. Пълната поредица: 1289 успешни, 0 неуспешни (UTC и
Europe/Sofia); сайтът: 8 сценария.

**EN:** A review of round twenty-two's own fixes (v2.4.33). `askConfirm()`
itself is sound and well covered; one test gap and one wrong icon. The
capture-phase `Esc` handler's `stopPropagation()` — which stops the confirm
dialog's Escape key from also closing an underlying form-in-progress, the
same fix already made for `askText()` in round sixteen — turned out to have
no regression test: removing it passed the entire test suite. The production
code is correct (proven by a direct repro); a test that actually fails
without it has been added. Separately, the GDPR-anonymization confirmation
showed the delete-trash icon instead of the intended irreversible-action
triangle, because its message mentions "old searches are deleted" as an
incidental detail and the auto-detection regex matched that before the
message's own leading "НЕОБРАТИМО" — fixed with an explicit `kind: 'danger'`,
matching the pattern already used at other uncertain-text call sites.
Code-only round: 1289 tests passing, 0 failing.

## v2.4.33

**BG:** Двадесет и втори кръг — графично подобрение на съобщенията: известията
(toast), въпросите за потвърждение, празните състояния и предупредителните
бележки. Снимано в истински Chromium върху база с 15 000 документа преди и
след.

Какво беше не наред:
- **Въпросите за потвърждение минаваха през родния `confirm()` на Electron** —
  системен прозорец с чужд външен вид, бутони „OK“ / „Cancel“ на английски в
  българска програма, без икона, без разлика между „Да изтрия ли тази книга?“
  и „Начисли годишна такса?“, а дългите текстове („РЕДАКЦИЯ НА ЗАПИС В
  ИНВЕНТАРНАТА КНИГА…“, „ПЕЧАТ НА 14 750 ЕТИКЕТА…“) се четяха като едно сиво
  каре. 34 такива въпроса в 21 екрана.
- **Известията бяха плътни цветни плочи** — тъмносиня, зелена, червена — с
  текстови знаци за икони („✓“, „ℹ“), които се рисуват с различен шрифт и
  тежест на всяка машина. Три натрупани грешки бяха три червени плочи върху
  таблото; нямаше вид „предупреждение“ — всичко, което не е успех, беше грешка.
- **Празното състояние** („Няма заявки.“) ползваше емоджи „📄“ с grayscale-
  филтър — цветен системен глиф, различен на всяка машина и мътен от филтъра;
  **предупредителната бележка** (`.note.w`) се различаваше от обикновената само
  по оттенъка на канта.

Какво е направено:
- **`askConfirm(text, opts)` в `core.js`** — прозорец на самата програма:
  икона в кръгче и цвят по вида на действието (изтриване — червено с кошче;
  друго необратимо — червено с триъгълник; внимание — кехлибарено; въпрос —
  основният цвят на темата), заглавие, текстът с неговите редове, „Отказ“ и
  бутон с ИМЕТО на действието („Изтрий“, „Изтрий окончателно“, „Анулирай
  акта“, „Изостави промените“, „Печатай въпреки това“, „Начисли“, „Към
  редакцията“…). Видът се извежда от текста (изтри-/необратим-/анулира-/
  рестартира…), ако не е подаден изрично; първият ред, отделен с празен ред,
  става заглавие и главните букви се свалят („НЕОБРАТИМО“ → „Необратимо“).
  При необратимо действие фокусът е на „Отказ“ — Enter не изтрива по инерция;
  при обикновен въпрос — на потвърждаващия бутон. Esc е отказ. Собствен слой
  (`#veilC`, над двата слоя прозорци и над прегледа преди печат): въпросът от
  бутон вътре във форма (карта на читател → сметка, правило за категория в
  Настройки) не изтрива формата и при „Отказ“ попълненото остава; фокусът се
  връща на бутона, задал въпроса. Всичките 34 повиквания са прехвърлени
  (`if (!await askConfirm(…)) return;`); `confirmManyLabels()` /
  `printLabelSheet()` / `invBookEdit()` / `readerFormToAccount()` станаха
  async, а печатните бутони връщат обещанието, за да може да се изчака.
  Подменен (не-native) `confirm()` — както правят всички тестове на екранния
  слой и `e2e-app.js` — отговаря вместо прозореца, затова 22 тестови файла
  работят непроменени.
- **Известия:** светла картичка в цвета на хартията с цветен кант отляво,
  икона в кръгче, лек оттенък на фона и лентичка-брояч — всичко в един цвят
  по вида (`--tc`), така че четирите вида са една и съща кутийка. Иконите са
  SVG с `currentColor` и `data-kind`. Нов вид **`toast(msg, 'warn')`**
  (кехлибарено, 6 s, горе в центъра като грешките, `role=status`). Местата,
  времената, броячът „×N“, спирането при посочване и бутонът × са както бяха.
- **Празно състояние:** отворена книга като SVG през `mask` (в `currentColor`)
  вместо емоджи. **Предупредителна бележка** `.note.w`: кехлибарен кант и знак
  (триъгълник) — не само цвят. Нов цвят `--amber` в `:root` (5,6:1 върху
  `--paper2`, еднакъв във всичките 7 теми).

Проверки: нов `test/messages-v2433.test.js` (8 теста): четирите вида
известия, местата и ролите им, SVG иконата; `askConfirm` — делегиране към
подменен `confirm()`, прозорецът с вид/заглавие/бутони/фокус, Esc, извеждане
на заглавието от първия ред и изричните opts, собственият слой върху две
отворени форми и връщането на фокуса, z-index между слоевете; проверка по
изходния код, че нито един екран не вика родния `confirm()` и че всяко
`askConfirm()` е с `await`; `printLabelSheet()` връща обещание и `false` при
отказ. `views-ui.test.js`: проверката на иконата е за SVG/`data-kind`.
Мутационна проверка: 25 мутации (warn долу вдясно, без собствен живот, без
`data-kind`, `role=alert`, иконата на грешката; подмененият `confirm`
пренебрегнат, изтриването не е отделен вид, изричният kind пренебрегнат,
Enter изтрива по инерция, Esc не е отказ, главните букви остават, редът-
заглавие се повтаря, въпросът в слоя на формата, фокусът не се връща,
съдържанието остава, слоят под втория, зелен бутон при изтриване, бутон без
име, заглавие без вид, печатът не изчаква, родният `confirm` върнат в МЗС,
`askConfirm` без `await`, warn в червено, бележка без знак, икона без
`aria-hidden`) — всички уловени; 1 равностойна контрола минава. Пълната
поредица: 1287 успешни, 0 неуспешни.

**EN:** Round twenty-two — a visual pass over the app's messages. Confirmation
questions went through Electron's native `confirm()`: a foreign-looking system
box with English "OK / Cancel" buttons in a Bulgarian app, no icon, and no
distinction between deleting a book and charging a fee. Toasts were solid
colour slabs with glyph "icons" that rendered differently per machine, and
there was no warning kind. Now: `askConfirm(text, opts)` — an in-app dialog
with an icon and colour per kind (delete / irreversible / warning / question),
a title (derived from an uppercase first line when present), the message with
its line breaks, "Отказ" and a button named after the action; focus lands on
Cancel for destructive actions, Esc cancels, it lives on its own layer above
both modal layers so a question asked from inside a form never destroys that
form, and focus returns to the triggering button. All 34 call sites converted
to `await askConfirm(…)`; a non-native (stubbed) `confirm()` still answers,
so the existing 22 test files pass unchanged. Toasts are now light cards with
a colour rail, tinted icon circle and progress bar driven by one `--tc`
variable, SVG icons, and a new `warn` kind; empty states use an SVG mask
instead of an emoji; warning notes get an amber rail and a triangle. 8 new
tests, 25 mutations all caught, full suite 1287 passing.

## v2.4.32

**BG:** Преглед на поправките от двадесетия кръг (v2.4.31). Оптимизациите са
верни по идея; намерени и поправени три реални пропуска.

- **Двоен клик върху „Покажи още“ трайно пропускаше реални редове.**
  В прозоречен режим (Книги/Инвентарна книга/Читатели) `loaded` (колко реда
  вече са заредени) се четеше преди изчакването на IPC отговора, без
  предпазител срещу повторно влизане — два бързи клика пращаха ДВЕ заявки
  с ЕДИН И СЪЩ offset. Долепянето на двата отговора даваше блок дублирани
  редове и цяла следваща порция, изтеглена никога: доказано с repro —
  библиотекар, стигнал до „края“ на списък от 900 документа, всъщност
  виждаше 300 повторени и 300 никога недостигнати. Поправено с предпазител
  срещу повторно влизане (задача в движение → следващият клик просто не
  прави нищо) и в трите изгледа.
- **invBook:list (прозоречен режим) нямаше разделител `b.id` в подредбата.**
  `books:list`/`readers:list` вече добавиха такъв в същия кръг — точно защото
  инвентарният номер е nullable (UNIQUE, не NOT NULL) и няколко документа без
  присвоен номер дават равни редове по подредбата, а LIMIT/OFFSET без стабилен
  разделител не гарантира устойчиви страници между отделни запитвания. Само
  Инвентарната книга — законово значим регистър — остана без него.
- **Показателите над Инвентарната книга се смятаха наново без нужда.**
  Две сборни заявки по ЦЕЛИЯ регистър се плащаха при всяко „Покажи още“
  (резултатът никога не се четеше от повикващия код) и при всяка пауза при
  писане в търсенето (показателите не зависят от търсенето и вече бяха на
  екрана от първия рендер) — точно обратното на смисъла на кръга. Сега се
  смятат само при първото зареждане.

Проверено и НЕ прието за дефект на този кръг: `assertUniqueBarcode()` (SQL,
v2.4.31) не разпознава числово баркод с водещо/крайно разстояние (напр.
„ 007“) като съвпадащ с чужд инв. № — по-тесен от случая, поправен в v2.4.30,
защото приложението самò винаги подрязва баркода при запис (`bookPayload()`);
достижимо е само през ред, писан извън програмата, а такъв ред вече е
несканируем по друга причина, независимо от тази проверка. Оставено без
поправка този кръг.

Всичко — доказано с revert-and-retest (връщане на реда преди поправката кара
съответния тест да гръмне) и с нови/поправени проверки в
`test/perf-v2431.test.js`. Само поправки в кода и тестовете — без нова
функционалност. Пълната поредица: 1279 успешни, 0 неуспешни (UTC и
Europe/Sofia); сайтът: 8 сценария. code-review (high) след поправките: без
находки отвъд предложение за общ спомагателен код (не е приложено — риск без
полза точно преди издание).

**EN:** A review of round twenty's own fixes (v2.4.31). The optimizations were
sound in intent; three real gaps found and fixed. A double-click on "Show
more" in windowed Books/Inventory-book/Readers could permanently skip real
rows (two concurrent requests fetched the same offset, duplicating one block
and never fetching the next) — fixed with a re-entrancy guard in all three
views. `invBook:list`'s windowed pagination lacked the `b.id` order
tie-breaker that `books:list`/`readers:list` already gained this same round —
`inv_number` is nullable, so several undocumented-number rows tie, and
untied LIMIT/OFFSET pages are not guaranteed stable. The inventory-book
summary aggregates were recomputed on every "Show more" click and every
search debounce even though neither caller reads the result — now computed
only on first load. All three fixed and covered by revert-and-retest
regression tests. Code-only round: 1279 tests passing, 0 failing.

## v2.4.31

**BG:** Двадесети кръг — задълбочен анализ и оптимизация на бързодействието.
Измервано върху голяма реалистична база (15 000 книги, 3 000 читатели,
100 000 заемания, 33 000 събития, 20 000 записа в дневника на действията)
през истинския `main.js` (време и размер на отговора на всеки IPC канал,
медиана от 5) и през истински Chromium (време до нарисуван екран, DOM,
пренесени байтове). Първо анализ — проследяване на всяка SQL заявка по канал,
профил на процесора в главния процес и в екрана — после само промените, които
измерванията оправдават.

Какво беше бавно и защо:
- **Книги, Инвентарна книга, Читатели теглеха ЦЕЛИЯ регистър при всяко
  отваряне** (5,3 MB / 5,2 MB / 1,9 MB по IPC за 15 000 записа), а екранът
  показваше 300 реда. Всяка буква в търсенето, всеки филтър, всеки запис
  презареждаше всичко. Отгоре на това `readers:list` изпълняваше по две
  корелирани подзаявки на читател (отворени и просрочени), а `invBook:list`
  теглеше и всички инвентаризационни проверки.
- **Годишната статистика** правеше 20+ отделни заявки, повечето без индекс:
  `substr(register_date,1,4) = ?` и `substr(date_out,1,4) = ?` спират
  използването на индексите; „върнати навреме / със закъснение“ бяха два
  отделни прохода през 100 000 заемания; корелираната подзаявка за бройката се
  изчисляваше два пъти на ред (веднъж за броя, веднъж за стойността).
- **Просрочени и напомняния** броят работните дни между две дати —
  `closedDaysBetween()` четеше работните дни и почивните дати от базата и
  обхождаше ден по ден ЗА ВСЯКО просрочено заемане (250 просрочени × до 200 дни).
- **Публичният каталог** се строеше от `SELECT b.*` (всички 40+ колони,
  включително служебните) с корелирана подзаявка за наличността на всеки ред.
- **Преходът между раздели** принуждаваше подредба на СТАРОТО съдържание
  (`void v.offsetWidth`, за да се рестартира CSS анимацията) — при 5 000
  реда в таблицата това е десетки милисекунди чист блокаж преди всеки преход.

Какво е направено:
- **Прозоречен режим в базата** за `books:list`, `invBook:list` и
  `readers:list` — по избор на екрана (`page: {offset, limit, …}`) обработчикът
  връща само порцията + общия брой (+ отделите / показателите за целия
  регистър, изчислени в SQL). Търсене, филтър по отдел/категория/статус и
  „Избери всички“ (`idsOnly`) вървят през базата. Без `page` каналите връщат
  досегашния пълен масив — всички стари повиквания (печат, износ, другите
  екрани, тестовете) работят непроменени. Търсенето в инвентарната книга
  минава през FTS5 (`books_fts`) — `LIKE` сгъва само латиницата, „вазов“ не
  намираше „Вазов“ през базата.
- **Екраните Книги / Инвентарна книга / Читатели** зареждат първата порция,
  „Покажи още“ тегли следващата с `offset`; поколение на списъка (`*_GEN`)
  изхвърля закъсняла порция, ако междувременно търсене или филтър е подменил
  списъка; пълен рендер след запис/изтриване запазва разгърнатия прозорец;
  изтритият документ отпада от избора за групови действия.
- **Статистика, табло, КДБФ, отчет „Фонд по групи“:** агрегиране в SQL
  (`SUM(CASE …)`, `GROUP BY`, `LEFT JOIN inventory` вместо корелирана
  подзаявка), `BETWEEN 'Г-01-01' AND 'Г-12-31'` вместо `substr(…)`, един проход
  за върнати навреме / със закъснение / начислени глоби, „най-търсени“ по
  документ, после по заглавие. Нови индекси `idx_loans_date_out`,
  `idx_loans_reader_open`, `idx_books_register_date`; `+b.register_date` там,
  където предикатът не е селективен (при 15 000 книги индексът правеше пълното
  сканиране ПО-БАВНО — измерено, затова е изключен точно там).
- **Календар:** снимка на работните дни и почивните дати с 3-секунден живот
  (обезсилвана при всяка промяна на календара), а `closedDaysBetween()` е
  аритметика по дни от седмицата + точните почивни дати в интервала, вместо
  обхождане ден по ден.
- **Публичен каталог:** списък от 18-те публични полета +
  `LEFT JOIN (отворени заемания GROUP BY book_id)` за наличността.
- **Читатели:** отворени/просрочени заемания през едно `LEFT JOIN (… GROUP BY
  reader_id)`; `loans:list` подрежда по `+l.date_out` (без излишен индексен
  обход при пълен списък).
- **Гише:** правило, заемания и заявки на читателя се четат успоредно
  (`Promise.all`) — три обиколки по IPC стават една.
- **Преход между раздели:** Web Animations API (`v.animate(...)`) вместо
  `void v.offsetWidth` + CSS анимация; зачита `prefers-reduced-motion`.

Измерено (медиана от 5, същата база; „преди“ = v2.4.30 в същата среда):

| Канал / екран | преди | след |
|---|---|---|
| `books:list` (прозорец 300) | 70 ms · 5,3 MB | 4 ms · 104 KB |
| `books:list` „Избери всички“ | 80 ms · 5,3 MB | 0,6 ms · 77 KB |
| `invBook:list` (прозорец 300) | 49 ms · 5,2 MB | 5,6 ms · 107 KB |
| `invBook:list` търсене | 49 ms · 5,2 MB | 12 ms · 106 KB |
| `readers:list` | 98 ms | 14 ms |
| `loans:overdue` | 26 ms | 1,8 ms |
| `loans:reminders` | 33 ms | 6,3 ms |
| `stats:report` (текуща / минала година) | 178 / 170 ms | 37 / 42 ms |
| `dashboard:full` | 21 ms | 7,7 ms |
| `kdbf:report` | 15 ms | 7,3 ms |
| `catalog:export` (пълен запис на katalog.json) | 227 ms | 110 ms |
| Екран „Книги“ (Chromium, до нарисуван екран) | 7 771 ms | 267 ms |
| Екран „Инвентарна книга“ | 6 488 ms | 311 ms |
| Екран „Читатели“ | 1 811 ms | 396 ms |
| Екран „Статистика“ | 247 ms | 79 ms |
| Екран „Табло“ | 99 ms | 61 ms |

Отбелязано и оставено: `books:list` с търсене + филтър по отдел в прозоречен
режим е ~4 ms по-бавно от стария пълен отговор (три заявки — редове, общ брой,
отдели — срещу една), при 4× по-малък отговор; пълният `loans:list` (33 MB за
100 000 заемания) не се ползва от екраните и е оставен.

Проверки: нов `test/perf-v2431.test.js` (16 теста) — равностойност на
прозоречните отговори с пълните (редове, общ брой, отдели, филтри, `idsOnly`,
показатели), на SQL агрегатите в статистиката/таблото/КДБФ с независимо
JS изчисление за две години, на `closedDaysBetween()` с бавния обход ден по
ден (600+ интервала, с обезсилване на кеша), на публичния каталог с
`SELECT b.*`, на екраните в jsdom (порции, offset, филтри през базата,
задържан фокус, печат с пълния списък, надпревара „Покажи още“ ↔ търсене в
двете посоки). Мутационна проверка: 41 мутации (изхвърлен индекс, махнат
филтър, махнато поколение, сгрешена граница, …) — всички уловени, 1
равностойна контрола минава. Пълната поредица: 1278 успешни, 0 неуспешни.

**EN:** Round twenty — an in-depth performance analysis and optimisation pass,
measured on a large realistic database (15k books, 3k readers, 100k loans)
through the real `main.js` (per-channel IPC latency and payload, median of 5)
and real Chromium (time to painted view). Books / inventory book / readers
views fetched the whole register on every open (5.3 / 5.2 / 1.9 MB) to show
300 rows; the yearly statistics ran 20+ unindexed queries (`substr(date,1,4)`
defeats indexes, correlated subqueries evaluated twice per row); overdue
reminders walked the calendar day by day per loan; the public catalog was
built from `SELECT b.*`; view transitions forced layout of the old content.
Now: opt-in server-side windowing (`page: {offset, limit, …}` → rows + total +
SQL-computed facets, FTS5 search for Cyrillic case folding; the legacy
array response is unchanged when `page` is absent), SQL aggregation with
`BETWEEN` and new indexes (`+col` where an index made a non-selective scan
slower), a cached calendar snapshot with arithmetic `closedDaysBetween()`,
a lean catalog payload with a grouped-join availability, `Promise.all` at the
desk, and a WAAPI view transition. Measured: books window 70 → 4 ms and
5.3 MB → 104 KB, readers 98 → 14 ms, overdue 26 → 1.8 ms, stats 178 → 37 ms,
Books view painted 7.8 s → 0.27 s, Readers view 1.8 s → 0.4 s. 16 new
equivalence/race tests, 41 mutations all caught, full suite 1278 passing.

## v2.4.30

**BG:** Преглед на поправките от осемнадесетия кръг (v2.4.29). Намерени и
поправени два пропуска в новите проверки — самите проверки бяха верни по идея,
но не покриваха всичко, което твърдяха.

- **Баркод „007“ срещу инвентарен № 7 се приемаше при запис.** Новата
  `assertUniqueBarcode()` в `handlers/books.js` вече отказваше баркод, равен
  на ЧУЖД инвентарен номер (в едната посока — с числово сравнение,
  `parseInt`), но обратната проверка (инвентарен номер, равен на ЧУЖД баркод)
  сравняваше низовете буквално (`barcode = '7'`) — баркод „007“ не съвпада с
  „7“ като текст, макар `resolveScannedBook()` (гишето) да ги приема за
  ЕДИН И СЪЩ проблем при сканиране (`CAST('007' AS INTEGER) = 7`). Запис,
  който трябваше да бъде отказан, минаваше — и седмици по-късно сканирането
  на етикета отказваше със същата двусмислена грешка, която проверката беше
  писана да предотврати при самия запис. И двете посоки вече сравняват
  числово, както четецът на гишето.
- **Поправка само на срока за връщане в МЗС отказваше заради СТАРАТА, непипната
  дата на заявката.** `mzs:update`, повикан само с `due_date` (без `date`),
  преповтаряше пълната проверка `assertMzsDates(cur.date, due_date)` върху
  съществуващата дата на реда — а тя можеше да е невалидна на база, заведена
  преди самата тази проверка да съществува (v2.4.29 добави проверката за първи
  път; по-старите записи не са минавали през нея). Библиотекар, който само
  удължава срока на стара заявка, получаваше „Датата на заявката липсва или е
  невалидна“ за поле, което изобщо не пипа. Сега се проверява само подаденото
  ново поле; редът спрямо старата дата се сравнява само ако тя самата е
  валидна.

И двата пропуска — доказани с revert-and-retest (връщане на реда преди
поправката кара новия регресионен тест да гръмне точно с грешката отгоре), с
нови проверки в `test/fixes-audit-v2429.test.js`.

Проверено още при прегледа и НЕ е сметнато за дефект на този кръг (пред-
съществуващо поведение извън обхвата на v2.4.29's собствени твърдения):
масовият внос (`handlers/data-import.js`) не минава през новата
`assertUniqueBarcode()` — дублиран баркод в самия внасян файл не се отказва.
Това е отделен, по-стар път (не е пипан от v2.4.29) — оставено за бъдещ кръг.

Само поправки в кода и тестовете — без нова функционалност. Пълната поредица:
1262 успешни, 0 неуспешни (UTC и Europe/Sofia). code-review (high): без нови
находки след поправките (отбелязана и оставена като приемлива: пълно сканиране
на редовете с баркод в `assertUniqueBarcode()` вместо индексирана заявка —
незначително при мащаба на една читалищна библиотека).

**EN:** A review of round eighteen's own fixes (v2.4.29). Two real gaps found
and fixed in the new checks — the checks were sound in intent but didn't cover
everything they claimed to. `assertUniqueBarcode()` compared a book's
inventory number against other books' barcodes as exact text, missing a
zero-padded barcode (e.g. `"007"` vs. inventory number `7`) that
`resolveScannedBook()` at the circulation desk already treats as the same
ambiguity (`CAST('007' AS INTEGER) = 7`) — a save that should have been
refused went through, only to fail at the scanner weeks later. `mzs:update`
called with only `due_date` re-validated the record's untouched, possibly
invalid legacy `date` field (pre-dating this round's own validation), blocking
a legitimate due-date-only edit. Both fixed and covered by revert-and-retest
regression tests. Code-only round: 1262 tests passing, 0 failing.

## v2.4.29

**BG:** Осемнадесети кръг — пълен тест на работата на програмата през
истинските обработчици и истинския екранен слой (24 екрана снимани в Chromium
върху засята база; e2e и jsdom проверки на всеки регистър), грешки, подобрения и
графични подобрения по останалите екрани.

Грешки и бъгове (обработчици):
- **Дневник → „Предложи от регистрите“**: всяка художествена литература
  (романът 821.163.2-31, поезията 82-1, детската 82-93, сигнатурата „Д“, старата
  таблица 886.7) попадаше в „82/89 Литературознание“, а колоните „Художествена
  литература“ и „Детска художествена л-ра“ никога не се предлагаха; спортът
  794–798 (796 футбол) отиваше в „7 Изкуство“. Определителят в скоби
  (0.053.2) вече не пречи; критиката (82.0, .09, (091), -95) остава в 82.
- **Анонимизиране (GDPR)** стига и до резервациите, предложенията за покупка,
  заявителя в регистъра на МЗС, дневника на напомнянията и посещенията по
  домовете отпреди срока — дотук оставаха в базата и в резервните копия, а
  броячът казваше „няма нищо“. Напомняне за още незавършено просрочие се пази
  (таблото и степента на следващото писмо зависят от него).
- **Периодика**: издание с периодичност „—“ не можеше да се редактира изобщо
  („Непозната стойност за periodicals.freq“ дори при поправка на заглавието);
  брой с невалидна дата („2026-02-30“) гасеше мълчаливо прогнозата за следващия
  брой; празен № и цена „abc“ минаваха; изтриването на брой не оставяше следа;
  връзките от Персоналии/Летопис към изтрито издание оставаха „(изтрит запис)“.
- **Книги**: дублиран баркод се приемаше при запис и редакция, а после четецът
  отказваше всяко сканиране на етикета („един баркод = един екземпляр“); баркод,
  равен на чужд инвентарен номер (и обратното), също се отказва; баркодът се
  записва без интервали; изтриване на книга с аналитични описания „от книга“ ги
  оставяше без източник (сега отказ, преди второто натискане); краеведските
  връзки към изтрита книга се чистят; година/страници, подадени като числа,
  вече не се записват като „2002.0“.
- **Справки**: „Спазване на сроковете“ показваше 100 % при десетки просрочени в
  момента — броят им се показва отделно (към днес), с връзка към „Просрочени“;
  „Най-търсени документи“ броеше по екземпляр (едно заглавие в три реда) — вече
  по заглавие и автор.
- **МЗС**: заявка без дата или с невалидна дата/срок минаваше (регистър без
  дата, разпечатка „Дата на вписване:  г.“) и не можеше да се поправи; полето
  „Дата“ е задължително; изтриването се вписва в следата и не мълчи при
  несъществуващ ред.
- **Внос**: лимитът от „Ограничения“ не важеше за вноса (4 000 реда при лимит
  2 000, после нито един нов документ); свободните места се броят, останалите
  редове се пропускат с видимо предупреждение (предупрежденията от вноса изобщо
  не се показваха на екрана).
- Дневник: отрицателно число в клетка се записваше; посещения „2.5“/„3abc“
  минаваха; затворен ден „2026-5-1“ влизаше в календара, но не съвпадаше с
  нищо; преименуване на витрина, спиране на график по домовете и смяна на
  статус на изтрито предложение мълчаха.

Грешки и бъгове (екранен слой):
- Кардексът на периодиката: „Затвори“ не опресняваше списъка („Броеве“,
  „Следващ очакван брой“), „Добави брой“ не известяваше и пречертаваше и при
  отказ; Enter в „Номер на брой“ и в „Заета книга“ на резервацията (баркод
  четец) не правеха нищо.
- Аналитично описание: „Книга от фонда“ никога не свързваше книга — изборът от
  списъка слагаше целия етикет, а търсенето с него не намираше нищо.
- „Нов читател“ от Таблото оставяше списъка с читатели под заглавие „Табло“.
- Отказан файлов диалог при извеждане (читатели, дневник, каталог) се показваше
  като червена грешка „Отказано от потребителя.“ — вече се преглъща в call().
- Броячът на витрина в каталога, броят „свързани материала“ в Персоналии и
  Летопис оставаха стари до повторно влизане.
- Табло → сканиране: код, който е и документ, и читателска карта, показваше
  само документа; „Сметка“ от формата за редакция губеше незаписаните промени
  без въпрос; „Обхват“ на инвентаризация не показваше ограничението по отдел.

Графични подобрения:
- **Табло**: бързите действия са лента под показателите (дотук колона от шест
  бутона, която удвояваше височината на долния ред); „За днес“ стои до
  „Просрочени“, „Годината“ — до „Предстоящи връщания“.
- **Гише**: без избран читател показва „Днес на гишето“ — заемания и връщания за
  деня и последните операции с час и служител; текстови бутони „Сметка“ / „По
  домовете“ вместо емоджи.
- **Читатели**: нова колона „Заети“ (брой в момента, „!“ при просрочие — дотук
  се разбираше само от гишето); бутоните на реда вече не се пренасят на два
  реда; бележката при заемане е значка с текста ѝ.
- **Инвентарна книга, Справки, Готови справки, Аналитично описание, Внос**:
  показателите са с щрихови SVG икони като менюто и таблото (дотук емоджита
  📗✅📕🔍📚👥🔄🚪, рисувани различно на всяка версия на Windows); таблицата на
  инвентарната книга се събира на 1280 px без отрязан бутон „Редакция“.
- Пари в таблици (Инвентарна книга, Просрочени) — „3.00 лв.“ над „1.53 €“ в
  една клетка вместо четири реда от пренасяне; одитната следа — дата и час на
  два реда, колоните „Служител“/„Действие“ без пренасяне, по-широко търсене;
  „Най-търсени“ носи автора; сумите в „Справки“ не се пренасят.

Тестове: `test/fixes-audit-v2429.test.js` — 33 теста (13 през истинския main.js
върху прясна база, 20 в jsdom), всеки проверен с мутация (68 мутации, всички
уловени); 3 съществуващи теста приведени към новата разметка. Пълната поредица:
1262 успешни, 0 неуспешни. Адверсариален преглед на кръга: 11 находки, всички
отстранени преди пакетиране (напомнянията при живо просрочие, старата УДК
таблица, баркод ≠ инв. №, редът на отказите при изтриване, невидимите
предупреждения от вноса).

**EN:** Round eighteen — a full operational test through the real handlers and
the real renderer (24 screens screenshotted in Chromium on a seeded database),
plus bug fixes, improvements and graphic improvements on the remaining screens.
Fixes: the library diary suggestion filed all fiction under "literary studies"
and sport under "art"; GDPR anonymisation now also covers old holds,
suggestions, ILL requesters, the notice log (except notices for still-open
overdue loans) and housebound visits; periodicals without a frequency could not
be edited and issues accepted invalid dates/prices; duplicate barcodes (and
barcode = another copy's inventory number) are refused at save time; deleting a
book with analytics now refuses; stats show currently-overdue loans and rank
top titles per title; ILL requests require a valid date; imports respect the
record limit and show their warnings; negative diary values, non-integer visits
and malformed closed days are refused; several screens refresh after edits;
cancelled file dialogs are no longer shown as errors. Graphics: dashboard
quick-action strip, "Today at the desk" panel, a loans column in the readers
list, SVG KPI icons instead of emoji, compact money cells and a readable audit
timestamp. 33 new mutation-verified tests; full suite 1262/1262.

## v2.4.28

**BG:** Преглед на поправките от шестнадесетия кръг (v2.4.27). Самите поправки
в кода са добри; един от регресионните тестове не проверяваше нищо.

- **Тестът за кавичка в споделен адрес към каталога (`#zapis=…`) не
  стигаше до поправения ред.** `revealShared()` в `site/page-katalog.html`
  излиза веднага (`if(idx<0)return;`), ако инвентарният номер от адреса не
  съвпада с нито един запис — а точно такъв беше сценарият в шипнатия тест
  (кавичка срещу `inv:1`). CSS.escape() на v2.4.27 никога не се изпълняваше:
  revert-and-retest на самата поправка (връщане на `main.js`-стила
  querySelector без escape) показа, че и осемте сценария на сайта минават
  еднакво — със и без нея. Истинският, макар и рядък, път е повреден запис в
  `katalog.json`, чийто `inv` вече съдържа кавичка, и връзка точно към него.
  Сценарият вече праща `#zapis=` към запис, чийто `inv` действително съдържа
  кавичка (`inv:'1"'`) — сега стига до реда, гърми без CSS.escape() и минава с
  него. Самата поправка в `page-katalog.html` не се променя — вярна е.
- Дребна несъответствие в CHANGELOG-а на v2.4.27: „35 нови теста… (18)… 23
  мутации“ не съвпадаше с действителния брой тестове във файла (19) и с
  commit съобщението (36, 25 мутации) — поправено на място.

**EN:** A review of round sixteen's own fixes (v2.4.27). The production fixes
are sound; one regression test verified nothing. `revealShared()` in
`site/page-katalog.html` returns immediately when the shared `#zapis=` value
matches no record — exactly the case the shipped test used (a lone quote
against `inv:1`) — so the CSS.escape() fix it was meant to cover never ran;
revert-and-retest of that fix showed all 8 site scenarios passing identically
with or without it. The scenario now targets a record whose `inv` itself
contains a quote, so it actually reaches — and fails without — the fix.

## v2.4.27

**BG:** Шестнадесети кръг — **пълен тест на работата**, грешки, подобрения и
преустроени Настройки.

*Пълен тест на работата* — нов харнес (`test/helpers/e2e-app.js`,
`test/e2e-workflows.test.js`): истинският екран (`src/index.html` + всички
изгледи) върху истинските обработчици и истинския `main.js` в прясна база, без
нито един заместител на API. Петнадесет работни потока от край до край — първо
пускане, нов читател, нова книга, заемане/връщане по баркод със забава,
продължение, резервации, партида → КДБФ, акт → анулиране, инвентаризация,
напомняния, каса и квитанция, резервно копие, дневник, проверка на данните,
одитна следа — с проверки по базата и по екрана. Намерени и поправени:
- Всяко сканиране на читателска карта на гишето оставяше `TypeError` и една
  излишна заявка (закъснелият debounce пишеше в откачен елемент).
- „Отвори в пощата“ **не работеше с шаблона по подразбиране** при съвсем
  обичайни данни — кирилицата се кодира по 6 знака и дори един просрочен документ
  надхвърляше границата на `mailto:`. Текстът се копира в буфера, писмото се
  отваря с адресата и темата; регистърът се пипа само тогава.

*Грешки*
- Скритото меню пазеше ускорителите си: **Ctrl+R презареждаше** програмата и
  изтриваше отворената форма или сесията за инвентаризация, Ctrl+Shift+I
  отваряше DevTools. Остават само мащабът (Ctrl+= / Ctrl+- / Ctrl+0).
- Esc в „Вписване на бележка“ и другите въпроси затваряше **и формата отдолу**.
- Преименуван или деактивиран служител продължаваше да подписва одитната следа
  със старото име; изтрит — също (на работното място, където е направена
  промяната; другите станции пазят своя избор).
- Изтичането на резервации при старт можеше да спре стартирането („базата не
  можа да бъде отворена“ при SQLITE_BUSY по мрежов дял).
- При всяко затваряне каталогът се пренаписваше в (мрежовата) папка и
  произвеждаше празен git commit — вече само ако има насрочен запис.
- Мобилното сканиране приемаше същия етикет като „повторен“ след 2 секунди
  задържане; вече — само след като е излязъл от кадъра (три празни кадъра).
- Кавичка в споделен адрес към каталога (`#zapis=…`) заменяше живия каталог с
  демонстрационните записи.
- Грешка преди `try` в асинхронен обработчик оставяше бутона „да не прави
  нищо“ — предпазна мрежа в екрана я показва като известие.
- Наръчникът и съобщението за по-нова база сочеха несъществуващо меню „Помощ“.

*Подобрения*
- **Настройки — преустроени изцяло.** Шест раздела (Библиотека, Обслужване,
  Фонд, Лични данни, Копия и мрежа, Програма) с лява лепкава навигация,
  търсене в настройките, адрес `#setup/<раздел>` (таблото води направо до
  анонимизирането), „Запиши“ във всеки раздел, състояние в заглавието
  (служители, срок, следващ инв. №, защита, копие, версия), рядко пипаните карти
  свити с едноредово обобщение, обясненията зад „Как работи“. Полетата са на
  мястото си („Следващ инвентарен номер“ и „Фонд на свободен достъп“ при
  фонда, SRU при въвеждането на записи). Всички id-та, полета и бутони са
  същите. Позицията се пази при запис; регистрите в карти вече не показват
  датите с 32-пикселови KPI числа.
- Нов документ: инвентарният номер е **предложен** (следващият свободен), и има
  „**Запиши и нов**“ — партидата, датата, отделът, издателството, мястото и
  езикът се пренасят.
- Табло: сканиран читател отваря гишето с него избран; заета книга има „Приеми
  връщането“; ред „Дневник на библиотеката за днес — попълнен / не е попълнен“.
- Списъкът с читатели има „Заемане“ — отваря гишето с този читател.
- При старт без избран служител (а с активни) програмата пита кой работи.
- Лентата вляво е по-плътна и на ниски екрани (1366×768 при 125 %) логото
  отстъпва, за да се виждат повече раздели.

*Тестове:* `test/e2e-workflows.test.js` (17) и `test/fixes-audit-v2427.test.js`
(19) — 36 нови теста; 25 мутации, всичките уловени. Сайтът: 8 сценария.

**EN:** Sixteenth round — a full end-to-end workflow harness (real renderer on
real handlers and real `main.js`, no API mocks; fifteen librarian workflows),
bug fixes (card-scan TypeError, unusable "open in mail" with the default
template, hidden-menu accelerators reloading the app, Esc closing the underlying
form, staff badge not following rename/deactivate, startup blocked by hold
expiry, catalog rewritten on every close, phone re-scan after 2 s, quote in a
share link, unhandled rejections invisible), and a full redesign of Settings
into six sections with sticky navigation, search, deep links and per-section
save — plus prefilled inventory numbers, "Save and new", dashboard actions and
a startup "who is working" prompt.

## v2.4.26

**BG:** Преглед на поправките от петнадесетия кръг (v2.4.25). Една истинска
находка, тясна, но същия клас, който тази поредица кръгове съществува да
затваря: показаното на екрана не съвпадаше с приложеното.

- **Правила за обслужване по категория — заварен срок 0 или отрицателен
  показваше грешен срок.** `circRules:save` от всяка версия ПРЕДИ v2.4.25
  приемаше срока за заемане и дните за продължение без никаква проверка на
  границата — ред, записан тогава с `loan_days = 0` (или отрицателен),
  оставаше си такъв. v2.4.25 добави подразбираща се стойност (`withDefaults()`),
  но само за `NULL`/празно, не и за заварен буквален `0`: екранът на служителите
  показваше „Срок за заемане: 0 дни“, докато `handlers/loans.js` мълчаливо
  прилагаше 30 дни (`s.loan_days || 30`, 0 е falsy) — самото разминаване, което
  v2.4.25 обяви за затворено. Поправено на две места: `withDefaults()` вече
  третира `<= 0` както `NULL`, а нова миграция (13) изчиства заварените редове
  в `circulation_rules` в самата база, не само на екрана.
- Два по-стари теста (v2418, v2419) четяха версията на схемата като преписано
  число вместо от `CURRENT_SCHEMA_VERSION` — гръмваха при всяко вдигане на
  версията, не защото поведението е сгрешено. Проверката вече следва
  константата.

4 нови регресионни теста, всеки проверен с мутация. Цялата пакетна проверка:
1192 теста, 0 провала.

**EN:** A review of v2.4.25's own fix. `circRules:save` accepted an unbounded
loan-term value in every version before v2.4.25; a pre-existing row saved with
`loan_days = 0` (or negative) still showed that value on the staff screen while
checkout code silently fell back to 30 days (`s.loan_days || 30`) — the exact
displayed-vs-applied mismatch this release line exists to close. `withDefaults()`
now treats `<= 0` the same as `NULL`, and a new migration (13) cleans the
pre-existing rows in the database itself. 4 new mutation-verified tests.

## v2.4.25

**BG:** Петнадесети кръг — екранният слой (`src/views`) и поправките от v2.4.24 с
нови очи. 20 находки; общото и този път: **програмата приема, вместо да откаже.**

*Тежки*
- Напомнянето по имейл/SMS (`loans:reminders`) искаше друга сума от печатното
  писмо и от гишето — пропуск в поправката от v2.4.24, която научи другите два
  пътя да добавят начисленото при „Продължи“. Писмото искаше 2,05 лв., имейлът
  0,25 лв.
- Актът за отчисляване се утвърждаваше **без причина** (полето не беше
  задължително) и печаташе „на основание чл. 30, т. null“. Причината е
  задължителна и във формата, и в обработчика.
- Дневникът **губеше мълчаливо** всяка вписана клетка, след като „Подробно за
  днес…“ беше отворено за друг месец: формата презаписваше общата снимка, а
  записът на клетка се отказваше без дума, ако редът не е в нея. Формата вече
  не пипа снимката, а клетката се записва независимо от нея.

*Средни*
- Инвентаризация с изчистена дата се записваше („Днес,  г.“ в протокола,
  сканираното не влизаше в годишната норма) — датата е задължителна и се
  проверява като при акта.
- Редакция на читател без дата на регистрация му слагаше днешната — и той
  ставаше „новорегистриран през 2026“. При редакция празното поле пази
  досегашната стойност (и за категория/състояние).
- „Няма нито един работен ден — библиотеката ще излиза затворена всеки ден“ —
  а програмата правеше всеки ден работен. Празният списък се отказва.
- „Впиши посещения“ приемаше празна дата (фантомен ред, който никоя справка не
  чете) и отрицателни числа; не казваше, че добавя, нито колко е станало. Сега:
  датата и броят се проверяват, формата показва вписаното за деня, има „замени“
  за поправка, отговорът и следата носят общото.
- Инвентарната книга на екрана показваше „наличен“ за липсващи и за
  реставрация.
- CSV-то на одитната следа беше мълчаливо отрязано до 500 реда (`audit:export`
  — без лимит).
- Новата следа „Изтрит ред от сметката“ (v2.4.24) беше извън анонимизирането.
- „Проверка на данните“ съветваше „съставете акт от Отчисляване“ за документ,
  който сканирането там отказваше. Отчислен БЕЗ акт (внесен стар ред) вече
  влиза в акт; отчислен С акт — не.
- Правилата по категория приемаха −1, 1.5 и „abc“: `max_books = -1` правеше
  всяко заемане „Достигнат е лимитът от -1 документа“. Проверка като при общите
  настройки; 0 дни = „общото“. Срокът винаги е число — „Срок за заемане: null
  дни“ при изчистена обща настройка.

*Ниски*
- „Резервацията е отказана.“ за несъществуваща/вече неактивна резервация.
- Връщане по баркод отказваше стар ред с бройка 0 и **едно** заемане.
- Два часа още в UTC: провалено публикуване („06:30 ч.“ за 09:30) и списъкът с
  копия (дата от UTC, час местен).
- SRU: знак извън Unicode от сървъра се докладваше като „няма връзка“; адрес с
  вече наличен „?“ получаваше втори.
- Промени по регистри без следа: преименуване на вид документ, преименуване и
  изтриване на служител, изтриване на правило/затворен ден/предложение.
- „+ Нов читател“ от гишето оставяше библиотекаря в списъка с читатели; сега
  новият читател се избира направо за заемане.
- Съгласуване по число на 18 места: „1-ри“ (1-ви), „забава 1 дни“, „до 1
  продължения“, „1 просрочени“, „ОБЩО 1 документа“ на акта за дарение и
  протокола по чл. 3, „1 върнати заемания губят“, „1 документа останаха без
  вид“ и др.

*Тестове:* `test/fixes-audit-v2425.test.js` — 18 нови теста, всеки проверен с
мутация.

**EN:** Fifteenth audit round, focused on the renderer layer and a fresh look at
v2.4.24. Email/SMS reminders now demand the same amount as the printed letter and
the desk; a deaccession act can no longer be approved without a reason; the daily
log no longer silently drops cell edits after the day form was opened for another
month; blank dates are refused for inventory sessions and visit entries; editing an
undated reader keeps it undated; an empty work-day list is refused; the inventory
book screen shows the real status; the audit CSV exports everything; category
circulation rules are validated; several audit-trail gaps and UTC/local time slips
closed; singular/plural agreement in 18 more strings.

## v2.4.24

**BG:** Четиринадесети кръг — пълен обход на всички домейни. Общото между
най-скъпите находки е едно: **някъде програмата гадаеше, вместо да откаже.**

*Баркод четецът и сканирането*
- Кодът се търсеше с `barcode = ? OR inv_number = CAST(? AS INTEGER)` и `.get()`
  на **шест** места. Числов баркод, който съвпада с ЧУЖД инвентарен номер, връщаше
  просто реда с по-малък rowid — тихо, без предупреждение. Заемаше се, отчисляваше
  се и се завеждаше в протокол за инвентаризация ДРУГА книга. Общото
  `resolveScannedBook()` дава предимство на баркода и **отказва** при двусмислие,
  вместо да гадае; при внос от телефон грешката не спира целия списък, а кодът
  влиза в пропуснатите с причината.

*Обслужване*
- „Продължи“ на просрочено заемане **заличаваше** начисленото: 36 дни забава и
  1.80 лв. изчезваха с едно натискане — бутон, който стои на всеки ред на екрана
  „Просрочени“. Сега продължението първо урежда натрупаното (обезщетение +
  наказание в дни), както прави връщането, и чак тогава мести срока.
- Връщането по баркод вземаше произволното (по rowid) от няколко отворени заемания
  на един ред — чуждо заемане, чужда глоба, чуждо наказание. Сега подрежда по
  падеж и **отказва**, ако не е ясно кой връща.
- Глобата и падежът се четат ВЪТРЕ в транзакцията и при двата пътя за връщане.
- Заемането по бутон (`loans:checkout`) не спазваше нито лимита от документи за
  читател, нито отчисления статус, и записваше заемане **без срок** — а всяка
  справка за просрочие пита `date_due IS NOT NULL`, тоест такова заемане никога не
  ставаше просрочено. Сега двата пътя за заемане имат едни правила.

*Резервации*
- Заделената бройка не е свободна: третият читател получаваше „свободен е —
  заемете го направо“, а заемането веднага след това отказваше — не можеше нито да
  я вземе, нито да се нареди на опашката.
- Отмяната и изтичането на заделена резервация не викаха следващия по ред.
  `holds:cancel` и `expireStaleHolds` вече са в транзакция и повикват следващия;
  „непотърсена над 3.0 дни“ отново е „3 дни“.

*Фонд и официални документи*
- Един и същи инв. № можеше да влезе в **два акта за отчисляване** (филтърът живее
  в сканирането и остарява, докато формата е отворена) — КДБФ отчиташе два
  документа и двойна стойност, а наличността към 01.01. излизаше завишена.
- Документ, изтрит от другото работно място, се пропускаше мълчаливо и актът
  излизаше от библиотеката с едно по-малко от обявеното.
- Анулирането връщаше всеки документ на „наличен“ — включително „липсващ“,
  установен от инвентаризация: физически липсваща книга се появяваше в публичния
  каталог и ставаше резервируема. Състоянието вече се снима в реда на акта.
- Анулирането вписваше в дневника **вътрешния rowid** вместо номера на акта, и
  „анулираше“ несъществуващи актове с ok:true.
- Инвентаризацията обявяваше документите „за реставрация“ (при подвързвача, по
  определение несканируеми) за **липсващи** и презаписваше състоянието им наведнъж
  — три книги при подвързвача пращаха библиотекаря по реда на чл. 51 – 53. Сега се
  извиняват като заетите, а протоколът ги обявява отделно и **се събира**:
  в обхвата = проверени + заети + за реставрация + липсващи.
- Изтриването на партида (вписване в Част № 1 на КДБФ) не оставяше следа, не беше
  в транзакция и освобождаваше номера мълчаливо.
- Следата за постъпление вписваше суровите полета на формуляра, не вписаните
  („партида № 007 — 12бр бр.“ за партида № 7 с 12 бр.).

*Читатели и лични данни*
- „Бележка при заемане“ **никога не се е записвала** — полето липсваше в
  `READER_FIELDS`, тоест единственото предупреждение, замислено да изскочи на
  гишето, не се появяваше никога.
- Служебният запис „— анонимизирани заемания —“ се виждаше в списъка като читател
  и с два клика заличаваше цялата анонимизирана история (ON DELETE CASCADE) —
  тоест точно статистиката, която анонимизирането съществува да запази.
- „Анонимизиране“ се водеше само по заеманията: библиотека, компютризирана през
  2020 г. и започнала да заема през 2023 г., четеше „нищо за анонимизиране“,
  докато стотици имена, адреси и телефони стояха в одитната следа и в търсенията.
  Сега броячът покрива и трите неща.
- Смяната на паролата за защита на ЕГН/№ ЛК се проваляше **завинаги**, ако един
  ред не се разчита — със сурово английско съобщение и без изход, макар отключването
  нарочно да търпи същите редове. Нечетимата стойност се оставя както си е и се
  вписва в следата.
- Следата за неразчитаеми записи се вписваше при **всяко** прерисуване на списъка
  с читатели (тоест при всяко натискане на клавиш в търсачката) и то незащитено —
  по мрежов дял SQLITE_BUSY превръщаше отварянето на списъка в грешка.
- Проверката при отключване броеше всеки читател по два пъти („2 от проверените 6“
  вместо 1 от 3).

*Настройки и напомняния*
- Изчистено числово поле се записваше като **празен низ**, а не като NULL:
  `remind2_days = ''` правеше всяко напомняне **ниво 3** („достъпът ще бъде
  преустановен“) още от първия ден забава, а `extensions_count = ''` махаше лимита
  от продължения. Нормализира се при запис, а миграция 12 изчиства заварените.
- Писмото по подразбиране казваше „Молим да **ги** върнете“ и за един документ.

*Справки и отчети*
- „Движение на фонда“ печаташе 0,00 лв. за всяка партида без обявена стойност —
  а КДБФ Част № 1 печата вписаната. Дарение от 30 книги по 8 лв. излизаше като
  „30 бр., 0,00 лв.“ в годишния отчет.
- „Читатели по възрастови категории“ пренебрегваше избраната година в главното си
  число: препечатана през 2026 г. справка за 2024 г. показваше днешните 312
  читатели под заглавие „2024“.
- Одитната следа показваше часа в **UTC**, като че е местно време: действие в 00:40
  на 4 януари се четеше „22:40 на 3 януари“ — в друг ден, в документа, който
  съществува, за да възстанови какво се е случило.
- CSV-то на дневника озаглавяваше „в заемна за дома“ като „по домовете“ — съвсем
  друго и много по-малко число, в файл, който се подава нагоре.
- Внос със колона „Състояние“ = „отчислен“ създаваше документ, отчислен **без акт**:
  таблото и инвентарната книга не го броят, КДБФ и справките го броят — един и същи
  „библиотечен фонд“ с две числа в едно и също меню. Вносът вече не приема този
  статус (текстът отива в забележката и се брои в отчета за вноса), а заварените
  редове се показват в „Проверка на данните“ с изричен изход.

*Каса, периодика, каталог, резервни копия*
- Изтриването на ред от сметката не оставяше следа (единственият път, по който
  касов запис изчезва) и „изтриваше“ несъществуващ ред с ok:true.
- Плащане под стотинка минаваше и отпечатваше квитанция за 0.00 лв. за подпис.
- Изтриването на периодично издание с празен кардекс **заличаваше източника** на
  всяко аналитично описание към него (ON DELETE SET NULL) — краеведските статии
  оставаха с източник „—“, безвъзвратно и без следа.
- Автоматичното публикуване (на 5 минути) и бутонът „Публикувай сега“ пускаха git
  в едно и също работно копие без разделяне — резултатът беше сурово английско
  „index.lock: File exists“ или съвет да се изпълни „git pull“ за хранилище, което
  не е изостанало.
- `katalog.json` се пишеше без временен файл: прекъсване насред записа на няколко
  мегабайта оставяше пресечен JSON и публичният каталог тъмнееше.
- Включването на защитата криптира само ДНЕШНОТО копие — картата обявяваше
  „🔒 копията се криптират“, докато 29 некриптирани пълни регистъра с лични данни
  стояха на споделения дял. Числото вече се показва и в това състояние.
- Предпазното копие отпреди възстановяване се записваше като пълна база в **чист
  текст**, трайно, в папката с копията; сега се криптира със сесийната парола
  (и се разшифрова при връщане назад).

*Съгласуване в единствено число* — „1 документа“, „1 записа“, „1 резервации“,
„1 вписани работни ден“, „1 начисления“, „1 пропуснати“ и още, включително върху
акта за отчисляване, протокола по чл. 40 и одитната следа.

*Два вътрешни прегледа на самите поправки* (кръгът и този път съдържаше собствени
дефекти — по традиция от предишните тринадесет):
- Продължението **добавяше** начисленото, а двата пътя за връщане го
  **присвояваха**: след продължение падежът е в бъдещето, забавата е 0 и
  връщането заличаваше точно начисленото. Сега и двата пътя натрупват, а гишето
  иска ЦЯЛОТО дължимо (`fine`), не само днешната част (`fineNow`).
- „Просрочени“ и напомнителното писмо също презаписваха прочетеното `fine` —
  писмото искаше 0,25 лв. по чл. 43, ал. 2, а гишето после 2,05 лв.
- Отказът при връщане по баркод първо се задействаше при **всеки** втори отворен
  заем и правеше гишето неизползваемо за всяко заглавие с втора бройка; после се
  мереше спрямо единица и пропускаше 3 заемания срещу 2 бройки. Мери се спрямо
  бройките: `отворени заемания > налични бройки`.
- Протоколът от инвентаризация броеше „за реставрация“ два пъти (сканирана или
  заета книга при подвързвача) — 101 документа „в обхвата 100“.
- „Читатели по категории“ първо се ограничаваше по **пререгистрацията**, което
  изхвърляше точно активните през старата година (1 вместо 3); а
  „новорегистрирани“ нямаше филтър по състояние и надхвърляше общия брой.
  Читателите без вписана дата на регистрация вече се обявяват отделно.
- Продължението налагаше наказание, а екранът показваше само зеленото „Срокът е
  продължен“; отмяната на резервация повикваше следващия читател мълчаливо;
  отказът при двусмислен код се сливаше с „няма такъв документ“.
- Предпазните копия отпреди възстановяване не се прекриптираха при смяна на
  паролата и оставаха заключени завинаги; сега влизат в прекриптирането, броят им
  се показва отделно и **не** се предлага изтриването им, а диалогът за
  възстановяване казва предварително с коя парола ще бъдат заключени.
- Начисленото по още невърнато заемане се отчита отделно („начислени по
  незавършени заемания“), вместо да изчезне от справките.

*Схема:* `user_version` 12 — `inventory_sessions.at_binder`, изчистване на
числовите настройки, записани като празен низ; `deaccession_items.status_before`
се добавя при нужда.

*Тестове:* `test/fixes-audit-v2424.test.js` — 32 нови теста, всеки проверен с
мутация на продукционния код (30 мутации, всичките уловени).

**EN:** Fourteenth audit round, across every domain. Common thread: the program
guessed instead of refusing. Scan resolution now refuses ambiguous barcode/
inventory-number collisions; renewing an overdue loan no longer erases the accrued
fine and suspension; holds promote the next reader on cancel/expiry; a document
cannot be written off twice and revoking an act restores the previous status; the
inventory protocol excuses (and discloses) documents at the binder and now adds up;
the reader "checkout alert" note is finally saved; changing the PII password no
longer fails forever on one corrupt row; blank numeric settings are stored as NULL;
the audit trail shows local time instead of raw UTC; several reports stop printing
0.00 or the wrong year; backups disclose pre-existing plaintext copies and the
pre-restore safety copy is encrypted. Schema `user_version` 12.

## v2.4.23

**BG:** Тринадесети кръг — поправките по 13-те останали находки от одита на
v2.4.20 (единадесети кръг; четиринадесетата, правилото за екземплярите, е
v2.4.21, а v2.4.22 е прегледът ѝ от другата сесия).

*Защита на личните данни* — общата причина за двете тежки находки:
- Решението „ключът на сесията вече не е ключът на базата“ се извеждаше
  **статистически** („цялата партида не се чете“) и три поредни кръга го
  намираха грешен в различна посока: един повреден запис + търсене по името му
  на гишето (партида от един ред) заключваше защитата за **всички** читатели, а
  картонът и сканирането на карта (единичен ред, без статистика) никога не
  научаваха за сменена от друго работно място парола и печатаха „въведете
  наново“ за здрави ЕГН-та. Сега решението е по **проверителя** в базата:
  сменената отвън парола сменя `pdp_verifier`, и ако той вече не се отваря с
  ключа на сесията — ключът е сменен (stale); ако се отваря — редът е просто
  повреден (unreadable). Еднозначно, за всеки ред, независимо от партидата.
- Оттук всяко състояние на картона има точно едно значение и изпълнимо
  указание: при stale данните са непокътнати и се връщат с отключване; при
  unreadable защитата е отключена и стойността се въвежда наново веднага.
  Числото е съгласувано за едно и за две скрити полета.
- Плейсхолдър с интервал отзад вече не се криптира като ЕГН (сравнение по
  изчистена стойност и по начало).

*Пазачът за по-нова база*
- Грешка между двата пазача върху по-нова база (например преименувана колона в
  бъдеща миграция) падаше в общия диалог „преименувайте library.db … възстановете
  копието“ — съветът, срещу който пазачът съществува. Сега `.catch` отваря базата
  само за четене, пита версията и прекласифицира.
- Късният отказ вече не обещава „не е записала ваши данни“ — сервизната част на
  стартирането е записала (измерено); диалогът казва точно какво и защо базата
  все пак не бива да се пипа. Тестът проверява и `untouched === false`.
- Мрежовостта се определя по **истинската** папка, не по наличието на ред
  `dbFolder`: след „Работи с локална база“ локалният файл вече не получава съвет
  да се трие `dbFolder`. Диалогът назовава кой файл е по-новият.
- Версията на схемата се чете веднъж (пазачът я връща); `busy_timeout` е преди
  първото четене.

*Регистри и износ*
- Номерът на партида, акт, протокол и заявка за МЗС минава през общ
  `parseRegisterNo`: цяло положително число или ясна грешка. Дотук „0“ в
  протокола ставаше мълчаливо MAX+1, „-3“ се записваше, „1.5“ и „1e3“ ставаха 1.
- Език „друг“ (стойност по подразбиране) вече не ражда бележка „Език: друг“ в
  UNIMARC 300 и dc:description; търсенето на кода е без значение на главни букви
  („Английски“ → eng).

*Наръчник* — заглавието следва версията; предупреждението за по-нова база вече
не твърди безусловно „не е записала нищо“ и дава изхода през `dbFolder` само за
мрежова база.

**Прегледът на самите поправки** намери пет дефекта в тях, всичките поправени
в същото издание: (1) **записът** още вярваше на остарелия ключ — станция с
отворена форма можеше да презапише прекриптирания от другата станция ред с
мъртвия си ключ, преди да е прочела каквото и да е; сега и записът пита
проверителя; (2) нечетими настройки (BUSY по мрежов дял) се тълкуваха като
„сменена парола“ с невярна одитна следа; (3) одитната следа от четящ път можеше
да превърне четенето на един читател в грешка; (4) един тест твърдеше нещо,
което е вярно и без пазача; (5) една фикстура сама слагаше плейсхолдъра на
документа.

13 нови теста; поправени пет по-стари теста, чиито фикстури симулираха „сменена
парола“ като „повреден ред при непроменен проверител“ — точно разминаването,
което правеше партидната евристика да изглежда вярна. 19 мутации, всяка убита.

**EN:** Thirteenth round — the 13 remaining findings from the audit of v2.4.20.
Personal-data masking now decides "session key no longer matches the database"
by checking the stored verifier instead of batch statistics (a one-row search
could lock every reader; the single-row card path never learned of a remote
password change). The newer-schema guard reclassifies any startup error on a
newer database, tells the truth about what the late refusal already wrote,
detects network databases by the resolved folder, reads the schema version once,
and sets busy_timeout first. Register numbers are validated by a shared
parseRegisterNo; language "друг" no longer emits a note; the manual is current.
11 new mutation-verified tests.

## v2.4.22

**BG:** Преглед на поправката от v2.4.21 („един инвентарен номер = един
екземпляр“). Две находки, и двете в handlers/books.js:

- **`normalizeQuantity()` отхвърляше бройка над 1, но мълчаливо приемаше 0** —
  точно стойността, която `books:setLendable` и „Проверка на данните“
  съществуват да откриват и оправят, защото прави документа невидим за всеки
  сбор на фонда. Дупка в единствената врата към бройката от картона. Изрична
  бройка 0 вече се отказва при създаване и при редакция със същото основание;
  редът остава достижим само през целенасочените инструменти.
- **Разделянето на стар неразделен запис копираше статуса, датата на статуса и
  бележката непроменени върху всеки нов екземпляр.** Тези три полета описват
  състоянието на ЕДИН физически екземпляр (напр. status „липсващ“ или бележка
  „скъсана корица, липсва том 2“) — стар запис с 3 бройки и такава бележка я
  носеше най-много за един от трите след разделяне, а получаваше я и за трите.
  Ръчният път „+ Още екземпляр“ вече нулираше тези полета за новия запис;
  автоматичното разделяне сега прави същото — оригиналният ред остава
  непроменен с каквото си е имал.

Наръчникът (3.1 и нов раздел 12.3 „Проверка на данните“, с последващо
преномериране на 12.3 – 12.5 → 12.4 – 12.6) и DOCX презентацията отразяват
новия бутон „+ Още екземпляр“ и новия екран; и трите останали изречения в
DOCX-а, които все още говореха за „свободни бройки“, са поправени.

5 нови регресионни теста, всеки проверен с мутация (2 мутации, всяка убива
поне един тест); един тест е контролен и е проверено, че остава зелен. Цялата
пакетна проверка: 1125 теста, 0 провала.

**EN:** A review of v2.4.21's own fix ("one inventory number = one copy").
`normalizeQuantity()` refused a copy count above 1 but silently accepted an
explicit 0 — the exact value the release's own repair tools exist to find and
fix, since it hides the record from every fund total. And `books:splitCopies`
copied a legacy record's status/status-date/description onto every new split
copy unchanged, even though those fields describe a single physical copy's
condition — a note like "missing volume 2" ended up on every resulting copy,
not just the one it actually applied to; the manual "+ Another copy" path
already reset those fields for the new record, and the automatic split now
does the same. 5 new mutation-verified tests.

## v2.4.21

**BG:** **Един инвентарен номер отговаря на един екземпляр.** Правилото е
потвърдено от библиотеката, а програмата дотук учеше на обратното на три места
едновременно: полето „Налични бройки“ в картона приемаше свободно число, двата
наръчника изрично инструктираха библиотекаря да впише там броя екземпляри, а
коментарът на самия тригер в схемата говореше за „легитимни втори бройки“. Върху
този случай стоеше цял слой аритметика Σ(бройки).

- Полето за бройка **отпада** от картона: книгата е един екземпляр. Стойност над
  1 се **отказва** (не се сплесква мълчаливо), а непратена бройка при редакция
  **се запазва** — стар неразделен запис, отворен за поправка на правописна
  грешка, не губи документи.
- Нов бутон **„+ Още екземпляр“** в картона: създава нов запис със следващия
  свободен инвентарен номер и вече попълнено описание, цена и партида в КДБФ.
  Баркодът остава празен нарочно — етикетът се лепи на конкретния екземпляр.
- Нов раздел **Настройки → „Проверка на данните“**. Намира записите с бройка,
  различна от 1 (внесена стара база): тези с повече от една се разделят на
  отделни инвентарни номера, тези с нула се връщат на 1 — **броят документи и
  стойността на фонда не се променят**. Отчислените записи не се пипат (нов ред
  без дата на отчисляване би нараснал фонда). Разделянето отказва, докато има
  повече от едно незавършено заемане. Същият екран най-после показва и
  дубликатите на баркод: каналът за тях стоеше без интерфейс от миграция v4.
- README-bibliotekar.md, docs/narachnik.html и коментарът в схемата са поправени
  (PDF/DOCX наръчникът трябва да се регенерира от docs/narachnik.html).
- Разпечатките спират да твърдят, че един инвентарен номер може да обхваща
  няколко екземпляра: колоната „Бр.“ в актовете и предупреждението в
  инвентарната книга излизат само ако базата наистина носи неразделен запис.

Аритметиката Σ(бройки) остава като предпазна мрежа — при редовни данни тя е
равна на броя редове, а библиотека с още неразделена стара база не бива да види
как фондът ѝ тихо намалява.

Това издание преиздава изгубената кръпка v2.4.18 (сблъсък на версии с осмия
кръг), с три дефекта, намерени при прегледа ѝ: сплескване при редакция на стар
запис, разделяне на отчислен запис, и бройка 0 като избираемо състояние.

20 нови теста, всеки проверен с мутация (26 мутации в production кода).

**EN:** **One inventory number = one copy.** The rule was confirmed by the
library; the program had been teaching the opposite in three places. The copies
field is gone from the record form (values above 1 are refused; an omitted value
on update is preserved), a "+ Another copy" button creates a proper second record
with its own inventory number, and a new Settings → "Data check" screen finds and
repairs legacy records with a copy count other than 1 without changing the fund's
document count or value. Printouts no longer claim an inventory number can cover
several copies. 20 new mutation-verified tests.

## v2.4.20

**BG:** Десети кръг — преглед на поправките от деветия. Тежката находка е
огледалният образ на предишната.

- **Пазачът срещу по-нова база — на двете места, не на едното.** v2.4.19 премести
  проверката в началото на стартирането (за да не се докосва базата), но САМО я
  премести — и отвори обратния процеп: в деня на обновяването другото, вече
  обновено работно място може да мигрира общата база в секундите, в които това
  стартиране тече, СЛЕД проверката при отварянето. Възпроизведено детерминирано с
  истинската програма: версията на схемата скача по средата на стартирането и
  програмата отваряше пълна работна сесия срещу по-новата база — записваща стари
  формати в схема, която ги чете другояче. Проверката вече се повтаря и преди
  миграциите (както беше във v2.4.18), като при този късен отказ диалогът НЕ
  твърди „нищо не е записано“ — казва само каквото е вярно: спряно е, преди да се
  отвори работна сесия.
- **Диалогът съчиняваше мрежова папка.** Абзацът с изхода („изтрийте реда
  dbFolder от config.json … базата е обща (мрежова папка)“) се печаташе
  безусловно — включително за чисто локална база (пуснат по-стар инсталатор върху
  вече мигрирани данни), където такъв ред изобщо няма. Невярна инструкция на
  екрана, чийто смисъл е точното упътване. Вече се показва само когато редът
  наистина съществува.
- **„Данните са запазени“ на картона беше обещание, което не винаги се
  изпълнява.** Състоянието „ключът не разчита нито един ред“ настъпва и когато
  единствените криптирани редове в базата са повредени — тогава отключването
  отказва (нарочно), а не връща данните. Бележката на картона вече дава верните
  стъпки и за двата случая, без обещанието: първо отключване с актуалната парола;
  въвеждане наново — само ако и отключването откаже.
- Общите тестови опори (catalogSetup, pdpSetup, jsdom харнесът) са изнесени в
  helpers/audit-fixtures.js — дотук всеки кръг ги копираше дословно, а
  разминаващи се копия на тестови двойници вече веднъж струваха увиснал пакет
  (v2.4.15).

5 нови регресионни теста, всеки проверен с мутация (3 мутации, всяка убива поне
един тест); два са контролни и е проверено, че остават зелени. Цялата пакетна
проверка: 1100 теста, 0 провала.

**EN:** Tenth round — a review of the ninth round's own fixes. Moving the
newer-schema guard to open time (v2.4.19) silently dropped the late check it
replaced, so a shared database migrated by the other workstation *while startup
was already past the open-time check* was accepted and written to in the old
format — reproduced deterministically and now refused by re-checking before
migrations, with the dialog claiming only what is true for that late path. The
same dialog also no longer invents a network folder (the `dbFolder` escape hatch
is shown only when the line actually exists), and the reader card's "data is
preserved" promise — false when the only encrypted rows are corrupt — is replaced
by steps that are correct in both cases. Shared test fixtures extracted to
helpers/audit-fixtures.js. 5 new mutation-verified tests; 1100 total, 0 failures.

## v2.4.19

**BG:** Девети кръг — преглед на поправките от осмия. Кръгът, в който бяха
поправени чужди дефекти, остави свои; тежкият е от най-неприятния вид.

- **Пазачът срещу по-нова база позволяваше точно това, срещу което съществува.**
  Проверката стоеше в `runMigrations()` — тоест след превключването на журналния
  режим, след схемата, след всички добавяния на колони и след старите еднократни
  попълвания в `initDb()`. Измерено с истинската програма срещу здрава база от
  по-нова версия: контролната сума на файла се сменяше, датата на съгласието на
  читател се пренаписваше от празна на дата, базата се преобразуваше в WAL и до
  нея оставаха работни файлове. А диалогът уверяваше библиотекаря, че „не ѝ е
  направено нищо“. Проверката вече е **първото нещо след отварянето на файла** и
  е измерено, че базата остава байт за байт същата.
- **Съобщението не сочеше изход.** Прозорецът изобщо не се отваря, тоест
  „Настройки“ → „Работа в мрежа“ е недостижимо: работно място, насочено към
  общата папка, нямаше как да се върне към локална база през самата програма.
  Съобщението вече назовава пътя (редът `dbFolder` в `config.json`, с пълния път
  до файла) — заедно с предупреждението, че така компютърът работи със собствена
  база.
- **Смяна на паролата за лични данни от друго работно място се обявяваше за
  загубени данни.** Разделянето на причините от миграция v2.4.18 сля това
  състояние с „стойността не се разчита“ — и картонът инструктираше библиотекаря
  да въведе наново ЕГН-та, които са напълно здрави и се връщат с едно отключване
  с новата парола. Обратната грешка на поправяната. Състоянието вече е отделно и
  документът казва точно него.
- **Бележката за непознат език изместваше анотацията** в износа Dublin Core:
  извеждаше се преди нея, а „друг“ е стойност по подразбиране в номенклатурата на
  езиците — тоест бележката излизаше на съвсем обикновени записи и приемаща
  система, която взима първата бележка, показваше „Език по описание: друг“ на
  мястото на анотацията.
- Премахнато е състояние „mixed“ при скритите лични данни: то не може да настъпи
  (причината зависи от сесията, не от полето), а картонът носеше готов текст за
  него.

7 нови регресионни теста, всеки проверен с мутация (5 мутации, всяка убива поне
един тест); два от тях са контролни и е проверено, че остават зелени. Цялата
пакетна проверка: 1094 теста, 0 провала.

**EN:** Ninth round — a review of the eighth round's own fixes. The serious one:
the guard added in v2.4.18 to stop an older installation from touching a
newer-schema database sat inside `runMigrations()`, i.e. after the journal mode
switch, the schema, the column additions and the old one-off backfills in
`initDb()`. Measured against a healthy newer database, the file's checksum
changed, a reader's consent date was rewritten, the database was converted to WAL
and left sidecar files behind — while the dialog told the librarian nothing had
been done to it. The check is now the first thing after opening the file, and the
database is verified to stay byte-for-byte identical. The message also names the
only way out for a station pointed at the shared folder, since no window opens.
Separately: a password changed on another workstation is no longer reported as
lost data (unlocking with the new password restores it), and the unknown-language
note no longer displaces the abstract in the Dublin Core export.

## v2.4.18

**BG:** Осми кръг — преглед на поправките от седмия. Двете тежки находки са от
един и същ род: и двете се проявяват при **две работни места към обща мрежова
база** (изрично поддържан режим) и всяка подкопава точно гаранцията, която
v2.4.17 обяви за установена.

- **Номерът на протокола по чл. 40 можеше да се повтори.** Предлагаше се с
  MAX(№)+1, а коментарът в кода твърдеше, че проверката се повтаря при записа —
  такава проверка нямаше, нито транзакция. Две станции получаваха един и същ
  номер и издаваха ДВА протокола № N/година; ръчно въведен вече зает номер
  минаваше също така мълчаливо. Сега номерът се избира и проверява в една
  транзакция с право на запис — същият модел като при партидите и актовете.
- **По-стара версия отваряше без възражение база, мигрирана от по-нова.**
  Миграция 11 от v2.4.17 обръща смисъла на празната стойност в партида (0 вече
  означава „обявена нула“, а не „непопълнено“). Станция, която още не е
  обновена, продължаваше да пише 0 за непопълнено поле — и обновената станция
  после печаташе „Обща стойност по документа: 0.00 лв.“ като обявена нула върху
  подписан счетоводен документ. Обновяването на работните места едно по едно е
  нормалното състояние в деня на обновяването, тоест това не е рядък случай.
  Сега програмата спира със свое собствено съобщение и **не докосва базата** —
  съветите от общия диалог за повредена база („възстановете резервно копие“) са
  опасни тук и вече не могат да се появят: базата е здрава, а възстановяването
  би изтрило работата на другите станции.
- **Читателският картон обясняваше скритите лични данни винаги с „защитата е
  заключена — отключете и отпечатайте наново“.** При несъвпадаща парола
  отключването не помага: библиотекарят изпълняваше указанието, печаташе пак и
  получаваше същия картон, а подписваният документ назоваваше грешна причина.
  Причината вече идва от самата защита и документът я казва точно, заедно с
  единствения път за поправка (въвеждане наново).
- **Износ:** датата в задължителното поле UNIMARC 801 $c се изнасяше като
  „2026-09-01“, а подполето е дата без разделители — стриктният валидатор, заради
  когото полето изобщо беше добавено, отхвърляше точно него. Отделно `dc:language`
  в Dublin Core още изнасяше „японски“ дословно: поправката на кодираното поле от
  v2.4.17 беше направена за UNIMARC и пропусната тук. Непознат език вече дава
  `und` и в двата износа, а наименованието се пази в бележка.
- Дребно: списъкът с проверки показваше „null“ в колоната „В обхвата“ за
  наследен ред без записан обхват.

Проверена и отхвърлена находка: таванът от 1900 знака за писмото до читател не е
регресия. Ограничението е на **Windows** (обработчикът на `mailto:` получава
адреса през командния ред и го реже около 2000 знака), а програмата се издава
само за Windows — тоест важи за всеки пощенски клиент там, включително
Thunderbird. Отказът сочи работеща алтернатива („Копирай текста“), а мълчаливо
отрязаното писмо се вписваше като изпратено.

11 нови регресионни теста, всеки проверен с мутация (7 мутации в production кода,
всяка убива поне един тест); два от тестовете са контролни — те трябва да
ОСТАНАТ зелени при мутация и това е проверено изрично.

**EN:** Eighth round — a review of the seventh round's own fixes. The two serious
findings both affect the supported two-workstation shared-database mode: the
чл. 40 inventory protocol number could be issued twice (no transaction and no
duplicate re-check, despite a code comment claiming otherwise), and an older
installation would silently open a database already migrated by a newer one —
significant because v2.4.17's migration 11 inverted the meaning of a zero
acquisition value, so the older station kept writing zeros that the newer one
then printed as a declared zero on a signed accounting document. Startup now
stops with its own message and leaves the database untouched. Also: the reader
card no longer blames a locked data protection when the real cause is a
mismatched password (unlocking does not help there), UNIMARC 801 $c now uses the
ISO 8601 basic form YYYYMMDD, and Dublin Core gets the same `und` language
fallback UNIMARC received. 11 new mutation-verified tests.

## v2.4.17

**BG:** Седми кръг на одита — този път с един-единствен предмет: **документите,
които програмата издава**. Не какво прави програмата, а какво пише на листа,
който излиза от нея и отива подписан в счетоводството, връчва се на гражданин
или се подава нагоре като официално число. Прегледани са всичките 22 разпечатки
и 5 износа.

Поправено:

*Актове и протоколи по Наредба № 3*
- Актът за дарение и протоколът по чл. 3, ал. 2 печатаха **комисията от живите
  Настройки**, а всеки утвърден акт за отчисляване ги презаписва — препечатан акт
  от януари назоваваше комисията от март. Партидата вече пази собствена снимка;
  старите партиди се печатат с празни редове за подпис, не с чужди имена.
- Същите два документа твърдяха „Общ брой документи: 50“ над таблица, изброяваща
  3, без нито дума. Разминаването вече се изписва с двете числа и разликата.
- Непопълнената обща стойност влизаше в базата като 0 и разпечатката печаташе
  **изчисления сбор** под надписа „Обща стойност по документа“. Схемата пази NULL
  („не е обявена“), документът казва откъде идва числото, а изрична нула вече е
  възможна и се печата като нула.
- Актът за отчисляване получи колона „Бр.“: редът ОБЩО беше Σ(цена × бройка), а
  колоната над него печаташе гола единична цена — вътрешно противоречие в
  заместващ първичен счетоводен документ.

*МЗС*
- **Входящата** заявка се печаташе на нашата бланка, под заглавие „ЗАЯВКА ЗА
  МЗС“ и с подпис „Библиотекар / Ръководител“ — библиотеката подписваше като
  своя чуждата заявка. Сега излиза като извлечение от регистъра, с подпис за
  предаване.
- Номерът се печаташе като „№ 4 / 12.03.2026“, а регистърът брои по (година, №).

*КДБФ*
- Част № 1 брои по годината на **партидата**, Част № 2 — по годината на
  **вписване**. Партида от 30.12 с документи, инвентирани на 05.01, стоеше в
  двете части за различни години и разминаването беше необяснимо. Сега двете
  части носят сборове и точна бележка за съгласуване (crossIn/crossOut).
- Документ без дата на вписване не влиза нито в постъпленията, нито (при NULL) в
  наличността. **Числото не е променено** — справката вече го обявява заедно с
  указание какво да се поправи.
- Част № 3 печаташе номера и датата на акта по два пъти в три колони, а наборът
  ѝ не съвпадаше с екрана. Подредена е и е получила ред ОБЩО.

*Инвентарна книга*
- Разпечатката (документ по чл. 26, който се прошнурова и заверява) казваше само
  „записи: N“ — редове, отчислените включително. Сега главата разграничава
  вписвания / налични / отчислени и дава фонда в документи и стойност; таблицата
  има колони „Бр.“ и „Състояние“.
- **„Отчислен“ вече не се предлага** в падащото меню на картона: отчисляването е
  формален акт по чл. 30 – 39. Вече отчислен документ показва състоянието си като
  текст и го носи в скрито поле — иначе записването на картона му би го върнало
  „наличен“ без анулиране на акт.

*Дневник и годишен отчет*
- Раздели А и Б имаха по няколко колони, озаглавени само „Всичко“, без нищо, което
  да казва към коя разбивка се отнасят. Добавен е групиращ ред — и той обявява
  двете суми, които не са сбор на видимите до тях колони.
- CSV износът започваше с „a_prof_agrospec;b_cat_793;…“ и нямаше двата
  обобщителни реда. Вече е с човешки имена и със сборовете; вписва се в одита.
- Годишният отчет А/Б печаташе нули без обяснение, когато дневникът не е воден —
  предупреждението стоеше само на екрана. Вече е и на хартия, с покритието в дни.
- Справка без готова разпечатка издаваше **празен подписан формуляр**; сега се
  отказва.

*Износ към други библиотечни системи*
- UNIMARC 001 и dc:identifier падаха към вътрешния rowid при документ без
  инвентарен номер и можеха да съвпаднат с чужд инвентарен номер — приемащата
  система презаписва записа с вече срещнат 001.
- Износът пращаше и **отчислените**, и служебния отдел; сега важат същите
  изключения като за онлайн каталога, а броят на пропуснатите се съобщава.
  Запис с NULL статус НЕ се губи — пренос към COBISS не е публичен каталог.
- Непознат език влизаше дословно в кодираното поле 101 $a → вече `und`, а
  наименованието се пази в бележка 300. Добавено е задължителното поле 801
  (източник на записа). Поле 225 вече не се строи без заглавие на поредица —
  томът върви в 200 $h.
- `fond.csv` няма колона за бройки (сборът на цените в Excel беше занижен с всеки
  втори екземпляр) и не оставяше следа в одита. Поправено и двете.

*Краеведски разпечатки и квитанция*
- Летописът, персоналиите и аналитичното описание излизаха на бланка, с подпис и
  без нито дума, че съдържат само това, което филтърът е оставил. Обхватът вече
  се обявява винаги.
- Годините в летописа се подреждаха азбучно („878“ след „1878“). Сега — по число.
- Персоналиите изпускаха източниците на сведенията; вече ги носят, а липсата се
  обявява.
- Квитанцията нямаше номер и не казваше какво остава да се дължи.

**Прегледът на самите поправки** (както във всеки предишен кръг) намери осем
дефекта в тях и те също са поправени в същото издание:
- Флагът за скрити лични данни беше по РЕД, а не по поле: вдигаше се при първото
  маскирано поле и се изтриваше при следващото успешно — читател с нечетим ЕГН и
  редовен № на лична карта пак получаваше „Защитени данни“ на картона си. В
  обратната посока — ЕГН на открит текст плюс криптиран № на карта — картонът
  скриваше и наличното ЕГН. Сега е по поле, а бележката назовава точно скритото.
- Читателският КАРТОН (за разлика от картата) продължаваше да печата баркод на
  вътрешния номер на реда при липсващ номер на карта — същият дефект, пропуснат
  на второто място.
- Трите пояснения в акта можеха да излязат едновременно, всяко озаглавено
  „Забележка:“. Вече са „Относно стойността / броя / описа“ и „Забележка по
  партидата“.
- Актът за дарение печаташе „Обща стойност (изчислена по инвентираните
  документи): 0.00 лв.“ точно над бележката, че инвентирани документи няма.
- Бележката в КДБФ твърдеше, че документите без дата „не участват в справката“ —
  вярно само за част от тях; сега казва точно кое число къде липсва.
- Разпечатката на инвентарната книга наричаше сбора „наличен фонд“, а в него
  влизат и „липсващ“ и „за реставрация“ — на лист, който се прошнурова и
  заверява по чл. 26, ал. 2. Сега е „фонд по инвентарната книга (без
  отчислените)“, а състоянията се изброяват.

33 нови регресионни теста, всеки проверен с мутация (33 мутации в production
кода, всяка убива поне един тест). Миграции 10 и 11.

**EN:** Seventh audit round, on a single subject: **the documents the program
issues** — all 22 printouts and 5 exports. Fixes across the Наредба № 3 acts and
protocols (committee snapshot instead of live settings, declared-vs-listed
counts, declared value no longer silently replaced by the computed sum, quantity
column in the deaccession act), the interlibrary-loan request (incoming requests
no longer printed as ours), the fund movement register (Part 1/Part 2
reconciliation, undated documents disclosed rather than silently dropped), the
inventory book printout, the daily register and annual report (column grouping,
readable CSV headers with totals, no blank signed form), and the UNIMARC/Dublin
Core/CSV exports (unique 001, deaccessioned records excluded, coded language
field, field 801, series field, copy counts). 33 new mutation-verified tests.

## v2.4.16

**BG:** Шести кръг на одита. Този път бяха отворени три области, които
предишните не бяха гледали: поправките, направени СЛЕД независимия преглед на
v2.4.14 (тях никой не беше преглеждал), целият екранен слой, и съответствието
на официалните документи с Наредба № 3.

**Дефект в собствената поправка от v2.4.14 (най-тежкото).** Защитата на лични
данни се обявяваше за негодна при ПЪРВИЯ ред, който не се разчита, докато
проверката при отключване нарочно толерираше частична повреда. Двете се оказаха
в противоречие и резултатът беше по-лош от изходния дефект: отключването
успяваше, първото изчертаване на списъка срещаше единствения повреден ред,
сесията умираше — и при следващото изчертаване ВСИЧКИ останали, напълно четими
ЕГН-та също излизаха с надпис „ключът не съвпада“. Заключване и отключване
наново повтаряше цикъла безкрайно. Сега един повреден ред се отбелязва само за
себе си и полето остава редактируемо (това е пътят за поправка), а сесията се
заключва само когато НИТО ЕДИН ред от партида не се разчита — подписът на
наистина несъвпадащ ключ. Засегнатите записи влизат в одитната следа.

**Инвентаризация (чл. 40).** Протоколът, който двата бутона обещаваха („Приключи
и състави протокол“), никъде не се съставяше — от 22 разпечатки в програмата
нито една не беше този документ, а той е това, което се предава при проверка.
Вече се отпечатва, с комисията, обхвата, вида на проверката и поименния списък
на липсващите. „Прекрати“ питаше „Прекратяване без запис?“, а всяко сканиране
вече е в базата — и изоставената сесия ставаше недостижима, защото редовете в
списъка нямаха нито един бутон: оставаше отворена завинаги и продължаваше да
брои към годишната норма. Сега излизането е честно, а сесията се отваря отново
с „Продължи“. Годишният напредък броеше едно и също проверено документа по
веднъж за всяка сесия — същата поправка беше направена за Таблото във v2.4.14,
но не и тук. Екранът вече не нарича броя инвентарни номера „Библиотечен фонд“ —
това е името, с което Таблото нарича броя екземпляри, и двете числа се
разминаваха пред проверяващия.

**Загуба на данни в екрана.** Смяната на филтър в „Книги“ оставяше стария избор
въоръжен: отмяташ 200 детски книги, сменяш филтъра, отмяташ още три и груповата
редакция пренаписва отдела на всичките 203 — от които 200 не се виждат никъде на
екрана. Отчислен документ вече не се изтрива (чл. 39): редът в `books` е това,
върху което КДБФ смята наличността за всяка МИНАЛА година, тоест изтриването
променяше със задна дата вече отпечатани и подписани отчети.

**Официални документи и цитати.** Актът отпечатваше чл. 30, т. 7 отрязан, без
„които нямат статута на културна ценност“ — а това е цялата предпазна мярка
срещу отчисляване на културна ценност. Напомнителното писмо приписваше размера
на обезщетението на чл. 43, ал. 2, който такъв размер не съдържа: той се определя
от Правилата на самата библиотека. Полето „Л.К. издадена от“ по чл. 42, ал. 3
липсваше във формата, макар колоната да съществува и картонът да я ПЕЧАТА — на
всеки картон стоеше многоточие. КДБФ разпечатката излизаше с голи заглавни
редове при година без движение и не показваше наличността към 01.01.

**Дефекти в останалите поправки от v2.4.14.** „Забележката“ в протокола за
придобиване се появяваше на около една от всеки три партиди заради плаваща
запетая — с два ОТПЕЧАТАНИ ЕДНАКВИ израза от двете страни на „се различава от“;
сравнението вече е в стотинки. Разделителят на изявления четеше CASE…END вътре в
тригер за край на блока (тригерът срещу двойно заемане изчезваше, а остатъкът от
тялото му се изпълняваше върху живата база), приемаше `end_date` за ключовата
дума и се задавяше с апостроф в блоков коментар. Файлът за антивирусните
изключения носеше `-ExecutionPolicy Bypass` — ключ без ефект при
`-EncodedCommand`, но точно подписът, по който антивирусните разпознават
замаскиран PowerShell, в единствения файл, чиято цел е да оцелее пред тях.

**Дребни.** Печатът на Летопис пропускаше активното търсене. Провалена справка
оставяше „Зареждане…“ и печаташе предишната под новото заглавие. Изтриването на
МЗС заявка съобщаваше успех след провал. Читателският картон отрязваше на 14
заемания без дума. Изтриването на брой от кардекса не питаше. Напомнителните
писма се вписваха със сутрешната степен. Второто пускане на програмата не
показваше още скрития прозорец.

**Тестове.** +17, всеки проверен с мутация (17 мутации → 17 почервенявания).
1042 теста минават.

## v2.4.15

**BG:** По желание на потребителя програмата вече се **отваря на цял екран**.
Прозорецът е максимизиран, а не „kiosk“ — заглавната лента и лентата на
задачите остават достъпни, прозорецът може да се възстанови, премести и
преоразмери както преди. „Възстанови надолу“ дава 1280×800, както досега.

Прозорецът се показва чак когато съдържанието е готово за рисуване, за да не
се вижда за миг по-малък прозорец, който след това подскача до цял екран. Ако
съдържанието по някаква причина не се зареди, предпазен таймер показва
прозореца въпреки това — програмата не може да остане невидима.

**EN:** At the user's request the program now opens **full screen** — a
maximized window, not kiosk mode: the title bar and taskbar stay available and
the window can still be restored, moved and resized. „Restore Down“ gives
1280×800 as before. The window is shown only once its content is ready to
paint, so there is no visible jump from a smaller window to full screen; a
safety timer shows it anyway if the content never becomes ready.

## v2.4.14

**BG:** Четвърти и пети кръг на одита — този път бяха отворени три области,
които предишните прегледи не бяха пипали: схемата и миграционният път,
сигурността в дълбочина, и качеството на самия тестов пакет.

**Лични данни (критично).** При две работни места върху обща мрежова база
беше възможно ЕГН да бъде **унищожено безвъзвратно**. Станция Б отключва
защитата сутринта; станция А сменя паролата и базата се прекриптира; ключът
на Б остава в паметта ѝ и вече е грешен. Разкриптирането се проваляше,
полето получаваше надписа „Защитени данни“ — низ, който програмата не
различаваше от истинска стойност — а `pdp:status` продължаваше да казва
„отключено“, тоест полето стоеше редактируемо. Първият запис на този читател
криптираше самия надпис върху истинското ЕГН и нито една от двете пароли не
го връщаше. Сега има три отделни ключалки: неуспешно разкриптиране обявява
сесията за негодна (интерфейсът заключва полетата), надписът никога не се
записва, каквото и да е състоянието, и отключването проверява не само
паролата, но и че с този ключ наистина се чете реален ред от базата. Същата
последна проверка спира и подменени отвън настройки на защитата.

**Резервни копия.** Всяко криптирано копие оставяше за кратко **пълна база в
чист текст** в самата папка с копията — папката, която по документиран
сценарий е споделена в мрежата. Временният файл вече отива в локалната
временна папка. Форматът на копията получи версия на параметрите
(`INVBAK02`) и по-скъпо извеждане на ключа; вече направените копия
(`INVBAK01`) продължават да се отварят както преди. Стара или кратка парола
за защита на личните данни вече води до еднократна подсказка да бъде сменена.

**Официални числа.** Екранът, на който се съставя актът за отчисляване,
броеше **заглавия**, а самият акт — **документи**: три заглавия по три
екземпляра се утвърждаваха с надпис „3 документа, 30 лв.“ и отиваха при
счетоводителя като 9 документа за 90 лв. Сега двете страни броят едно и също,
а всеки ред носи означение „N ×“. Протоколът за придобиване (заместващ
първичен счетоводен документ по чл. 3, ал. 2) получи колона за бройка — редът
„ОБЩО“ вече е равен на сбора на собствената си колона. Изпълнението на
нормата по **чл. 40** се брои по различни документи, а не по сканирания: един
документ, проверен в пролетна и в есенна инвентаризация, се броеше два пъти.
Служебният запис на анонимизирането спря да се брои за нов читател.

**Загуба на данни.** Изтриването на читател отнасяше мълчаливо касовия му
дневник (включително плащания от приключени години); сега неплатеният баланс
спира изтриването, а предупреждението изброява всичко, което ще бъде
заличено. Дневникът записва само променените колони — дотук второто работно
място връщаше на нула вписаното от първото. Сканирането с телефон вече спазва
отдела на инвентаризацията и отказва отчислени документи, както прави
настолната програма, и съобщава кои номера е пропуснало и защо. Същото при
групово добавяне във витрина. Изтриването на категория казва предварително
колко документа ще останат без вид и се вписва в одитната следа.

**Сигурност.** Файлът с изключения за Windows Defender се пуска като
администратор и се сглобяваше така, че съдържание от базата можеше да смени
смисъла на команда (или тихо да изключи друга папка). Стойности, невъзможни в
истински Windows път, вече се отхвърлят; файлът е чист ASCII и отчита честно
колко изключения са минали, вместо да пише „Готово“ безусловно. Правилото за
пакетиране можеше да вкара живата база на разработчика в инсталатора.
Вносът приема само таблици, а не произволен файл. Адресът на библиографския
сървър се проверява и по подразбиране е https. Страницата за сканиране с
телефон екранира прочетения баркод.

**Схема и бързина.** Един липсващ индекс струваше **6,6 секунди** при първото
стартиране след обновяване и по ~0,9 s при всяко следващо (измерено при 15 000
книги). Сканиранията при инвентаризация получиха уникален индекс — дотук две
станции можеха да запишат един и същ документ два пъти. Четири колони с
документиран набор от стойности получиха пазач. Схемата вече не спира изцяло
при една грешка, а доизпълнява каквото може след допълването на колоните.

**Тестове.** Одитът на самия тестов пакет показа, че екранният слой е
практически непокрит: цялата поправка на официалните разпечатки от v2.4.13
можеше да бъде върната, без нито един от 981 теста да почервенее. Добавени са
38 теста, всеки от които е проверен с мутация — включително такива, които
четат самия HTML на акта и на протокола. Тестовете на публичната каталожна
страница вече се пускат от CI.

**Дефекти, намерени в самите поправки** (независим преглед след тях, четвърти
такъв кръг в този проект). Опитът да се направи файлът за антивирусните
изключения „чист ASCII“ беше по-лош от проблема, който решаваше: записът с
тази кодировка маскира всеки знак до 7 бита, а „К“ (Каталог, Книги, Копия)
става байтът за КРАЙ НА BATCH ФАЙЛ и отрязва скрипта, докато „Ц“ става `&` —
тоест самото маскиране връщаше метазнаците обратно, под проверката, която ги
отхвърля. Сега целият полезен товар е PowerShell скрипт в base64, тоест
файлът е ASCII по построение, а пътищата стигат непокътнати, каквато и азбука
да ползват. Проверката при отключване на личните данни гледаше един-единствен
запис и заключваше библиотекаря завинаги извън собствената му база, ако точно
той е повреден — сега се проверяват няколко и отказът е само когато нито един
не се чете. Успешната смяна на паролата не връщаше сесията в изправност.
Уникалният индекс се създаваше от `schema.sql`, тоест ПРЕДИ изчистването на
дубликатите — всяко надграждане падаше в резервната пътека. Разделителят на
изявления разкъсваше тригера, който пази срещу двойно заемане. Новите пазачи
за стойности стигаха само до нови инсталации. Дневникът за грешки мълчаливо
изхвърляше пет от седемте си съобщения, включително „Стартирането пропадна“.
Одитната следа за отчисляване продължаваше да брои заглавия. Новата колона за
бройки в протокола изкара наяве разминаване с обявената обща стойност — сега
редът ОБЩО е сборът на собствената си колона, а разликата е изписана.

## v2.4.13

**BG:** Трети кръг поправки след одита — независим враждебен преглед намери
дефекти в поправките от втория кръг (пуснати с v2.4.9).

**Официални документи.** Отпечатаният акт за отчисляване вече брои
**библиотечни документи**, както КДБФ и списъкът „Отчисляване“ — дотук актът
броеше заглавия, тоест два подписани документа за едно и също отчисляване
можеха да се разминават трикратно. Същото за картата на партидата в
„Постъпления“: „Инвентирани“ и „Остават“ вече броят документи, а не заглавия.
Актовете, съставени преди v2.4.9, получават бройките си еднократно при
стартиране — без това КДБФ спираше да се връзва между годините („Наличност
01.01“ не съвпадаше с отпечатаната наличност 31.12 на предходната година).
Отчисляване на документ с изрично въведени **0 бройки** вече снима 0, а не 1.

**Надеждност.** Смяната на папката на базата вече записва настройката, преди
да затвори връзката: при нечетим `config.json` (антивирусна програма държи
файла) програмата оставаше със затворена база под съобщение „базата остава на
старото място“ и всеки следващ екран гърмеше до ръчно спиране. Надомното
посещение се записва неделимо — при провалено събитие не оставаше записано
посещение, което повторният опит дублираше. Прекриптирането на резервните
копия пише разшифрования междинен файл във временната папка на компютъра, а
не до самите копия — те обикновено стоят в споделена мрежова папка, а файлът
съдържа ЕГН и № на лична карта на всички читатели.

**Дребни.** Документ без попълнен статус (стар внос) вече не се приема мълчаливо
във витрината на онлайн каталога, за да не излиза празна без обяснение.
Обезличаването по ОРЗД маха името от касовите записи, но запазва сумата —
тя е част от отчетността, не е личен данни. Провалено вписване на напомняне
показва едно ясно съобщение вместо две.

**EN:** Third round of audit fixes — an independent adversarial review found
defects in the second round (shipped as v2.4.9). The printed deaccession act
and the acquisition batch card now count library documents (copies), matching
KDBF; acts created before v2.4.9 are backfilled once at startup so the KDBF
balance reconciles across years. Changing the database folder now writes the
setting before closing the connection. Housebound visits are atomic. Backup
re-encryption writes its plaintext intermediate to the local temp folder
rather than beside the backups on a shared network drive.

## v2.4.12

**BG:** По изрична молба на потребителя: терминологията за пренасяне на данни
навсякъде в програмата вече е „извеждане“/„въвеждане“, вместо предишната смес
от „износ“/„внос“ и заемки като „експорт“/„импорт“ — един последователен чифт
термини за едно и също нещо, а не три различни думи на различни екрани.
Засегнати са бутони, заглавия на прозорци за избор на файл, съобщения и
записите в одитната следа за: извеждане на читателите/дневника/фонда в CSV,
извеждане в UNIMARC/MARCXML и Dublin Core, извеждане/публикуване на онлайн
каталога, въвеждане на данни от друга библиотечна система (АБ/iLib/Excel),
въвеждане на сканирания от телефон при инвентаризация и SRU въвеждане на MARC
запис. Само видим текст — самите функции работят по същия начин.

**EN:** At the user's explicit request: the app's terminology for moving data
in and out is now a single consistent pair — „извеждане“ (output/extract) and
„въвеждане“ (input/enter) — everywhere, instead of a mix of native and
borrowed words used inconsistently across screens. Buttons, file-dialog
titles, messages and audit-log entries are affected; the underlying features
are unchanged.

## v2.4.11

**BG:** Инсталаторът и десктоп името вече също казват „InvLib“ — изпълнимият
файл (`InvLib.exe`), инсталационният файл (`InvLib-Setup-X.Y.Z.exe`), записът
в „Приложения“ на Windows и преките пътища в Старт менюто/Работния плот.
Видимият текст в самото приложение е бил преименуван още в v2.4.3; сега се
довършва и последната част, оставена нарочно предпазливо непроменена тогава.

Проверено внимателно преди пускането: вътрешният идентификатор на програмата
пред Windows (`appId`) не се пипа, затова обновяването на вече монтирани
библиотеки **преименува** съществуващите преки пътища на място, вместо да
създава нова, дублирана икона — прегледана е директно логиката на
electron-builder/NSIS (не само документацията ѝ), а нов тест
(`fixes-productname-invlib.test.js`) пази точно това условие за напред.
Папката с данните на библиотеката не се пипа и не се мести — тя винаги е
зависела от отделно, невидимо техническо име, а не от името на екрана.

Отделно, при прегледа на документацията за тази промяна бяха поправени и
няколко отдавна неточни места в `README-bibliotekar.md`/`README.md`/
`docs/ARCHITECTURE.md`, които твърдяха, че папката с данни и програмната
папка се казват „Инвентар“ — на практика те винаги са били `inventar-desktop`
(вътрешното техническо име), не видимото име на програмата.

**EN:** The installer and desktop name now also say „InvLib“ — the
executable (`InvLib.exe`), the installer file (`InvLib-Setup-X.Y.Z.exe`), the
Windows „Apps“ entry, and the Start Menu/Desktop shortcuts. The app's own
on-screen text was renamed back in v2.4.3; this finishes the one piece left
deliberately untouched at the time out of caution.

Verified carefully before shipping: the app's internal Windows identifier
(`appId`) is untouched, so updating an already-installed library **renames**
the existing shortcuts in place instead of creating a duplicate icon — the
actual electron-builder/NSIS logic was traced directly (not just its docs), and
a new test locks this guarantee in going forward. The data folder is
unaffected — it has always depended on a separate, invisible technical name,
not the on-screen product name.

## v2.4.10

**BG:** Бутон „Запиши настройките“ вече стои и в самата карта „Библиотека“ в
„Настройки“, не само на дъното на дългата страница (Библиотека / Обслужване /
Постоянна комисия / Правила по категория читатели / Календар...). Библиотекар,
който промени само наименованието или адреса на библиотеката най-отгоре, вече
не се налага да скролва до края, за да разбере, че въобще има бутон за запис.
И двата бутона записват едно и също — цялата форма, не само картата
„Библиотека“.

**EN:** A „Save settings“ button now also sits right inside the „Library“
card in Settings, not only at the bottom of the long page. Both buttons save
the same thing — the whole form, not just that one card.

## v2.4.9

**BG:** Поправки по всички останали находки от одита, плюс дефектите, които
независим реодит намери в самите поправки.

**Числата в официалните отчети.** Фондът вече брои **библиотечни документи, а не
заглавия**: 40 заглавия по 3 екземпляра са 120 документа, не 40. Промяната е
проведена докрай през всички екрани, които показват едно и също число — КДБФ,
Таблото, Справките, Постъпленията, Отчисляването, инвентарната книга и колоната
„По вид“ — за да не си противоречат. Бройките в акта за отчисляване се **снимат**
при съставянето му, така че отпечатан КДБФ за минала година не се променя със
задна дата. Целта по чл. 40 остава по заглавия (сканира се по инв. №) и вече
съвпада между Таблото и „Инвентаризация“. Показателят „Посещения“ спря да
показва броя заемания, когато посещения не са вписвани. Заемания, закрити от акт
за отчисляване, вече не се броят за „върнати със забава“. Продължаването на
просрочено заемане дава срок в бъдещето. Трите реда „Всичко“ на Раздел Б от
Дневника се събират — липсваха езикознание (81) и приложните науки (65-68), а
заемане на книга без УДК вече се отчита изрично.

**Надеждност.** Неуспешен прочит на `config.json` вече не може да изтрие пътя до
базата; записът е атомарен, а при повреден файл програмата казва какво става,
вместо да отвори празна локална база. При смяна на паролата се прекриптират и
по-старите резервни копия — а прекриптирането пази съдържанието на всяко копие,
вместо да го замени с днешната база. Връщането на книга (и по бутон, и по
баркод) е неделимо: или минават всички записи, или нито един. Анонимизирането по
GDPR обезличава и одитната следа и изтрива старата история на търсенията.
Съобщението при повреда на базата вече не съветва действие, което трие данни.

**Тихи провали.** Напомняне не се вписва като изпратено, ако не е тръгнало;
копирането в буфера не твърди успех при провал; неуспешното автоматично
публикуване на каталога вече се вижда на екрана.

**Публичният каталог.** Таймаутът покрива и изтеглянето на файла — сървър, който
се обади и после замълчи, вече не оставя страницата да виси безкрайно; сроковете
за отговор и за самия файл са отделни, за да не се къса бавно, но работещо
изтегляне. Датата от файла се екранира.

**EN:** Fixes for all remaining audit findings, plus the defects an independent
re-audit found in those fixes. Fund reports now count copies, not titles,
consistently across every screen; deaccession quantities are snapshotted so past
ledgers cannot change retroactively. Visits no longer fall back to the loan
count. Config, backups, returns, GDPR anonymization and the corruption dialog are
hardened. Silent failures in reminders, clipboard and catalog publishing now
surface. The public catalog's timeout covers the body download, with separate
header and body deadlines.

## v2.4.8

**BG:** Поправки след задълбочен одит, всичките в слоя, добавен от v2.4.1 нататък.
(1) **Контраст на бутоните.** `--brass` се ползва като фон под бял текст (главния
бутон „Запиши“, класирането в Таблото, днешния ден в Дневника, етикета
„краезнание“). В тема **InvLib** това даваше 3.01:1 — под изискването на WCAG AA
от 4.5:1 — а от v2.4.5 тъкмо тя е темата по подразбиране за всяка нова
инсталация. Тонът е затъмнен до 4.62:1. Същата проверка откри и два по-стари
пропуска: **Бронз** (4.40:1) и избраният текст в **Бордо** (4.13:1) — и двата
коригирани с по един тон. Точният брандов Teal остава в логото и в страничната
лента. (2) **Логото в горната лента се вижда.** Прагът, под който то се скрива,
беше 1280px, а прозорецът се отваря на 1280px външна ширина — тоест логото не се
показваше никога при размера, с който програмата тръгва. Сега се смалява, вместо
да изчезва, и отстъпва едва под 1000px. (3) **Тестовият пакет е зелен.** Един
тест сверяваше срещу закована дата, защото вносът на данни ползваше собствен
часовник вместо инжектирания — пакетът щеше да е червен всеки ден след
21.08.2026. (4) Дребният текст в „Авторитетни данни“ мина на `--brassD`.

**EN:** Fixes from a deep audit, all in the layer added from v2.4.1 onward.
(1) **Button contrast.** `--brass` is used as a background under white text; in
the **InvLib** theme that was 3.01:1, below the WCAG AA threshold of 4.5:1 — and
since v2.4.5 that is the default theme for every new install. Darkened to
4.62:1. The same check caught two older misses: **Бронз** (4.40:1) and selected
text in **Бордо** (4.13:1), both corrected. (2) **The top-bar logo is actually
visible.** Its hide threshold was 1280px while the window opens at 1280px outer
width, so it never showed at the size the program starts at; it now scales down
instead of disappearing. (3) **The test suite is green again** — one test
compared against a hardcoded date because the data import used its own clock
instead of the injected one. (4) Small text in Authority data moved to `--brassD`.

## v2.4.7

**BG:** Логото на InvLib (пълният хоризонтален вариант — икона, „InvLib“,
„Library Management System“ и „Инвентар — библиотечна система“) вече стои
центрирано в горната лента, над съдържанието на всеки раздел. Лентата стана
решетка от три колони, за да е логото на едно и също място във всеки раздел;
при трите най-дълги заглавия („Книга за движение на библиотечния фонд“,
„Готови справки“, „Авторитетни данни“) заглавието се пренася на два реда на
екрани под Full HD. В прозорец, по-тесен от 1280px, логото се скрива и
лентата се връща точно на старото си подреждане, за да не се губи място.
Логото е с прозрачен фон, така че ляга правилно върху всяка от 7-те теми.

**EN:** The InvLib logo (the full horizontal lockup — icon, "InvLib",
"Library Management System", and the Bulgarian subtitle) now sits centered in
the top bar. The bar became a three-column grid so the logo stays in exactly
the same place in every section; on sub-Full-HD screens the three longest
section titles wrap to two lines. Below 1280px the logo is hidden and the bar
reverts to its previous layout. The logo has a transparent background so it
sits correctly on all 7 themes.

## v2.4.6

**BG:** Логото на InvLib (реалната икона — книга, преминаваща в дигитални
пиксели) вече стои центрирано най-отгоре в страничната лента. Рамката под
него, преди с твърдо вписано „ИНВЕНТАР / Библиотечна система“, вече показва
действителното наименование на библиотеката, въведено в „Настройки“ →
„Наименование на библиотеката“ (с пад към „Организация“, ако то не е
попълнено) — така рамката остава вярна за всяка библиотека, а не само за
тази, за която е поръчано приложението. Само визуалният слой на страничната
лента е засегнат.

**EN:** The InvLib logo (the real icon — a book dissolving into digital
pixels) now sits centered at the very top of the sidebar. The frame below it,
previously showing a hardcoded "ИНВЕНТАР / Библиотечна система", now displays
the library's actual name, taken from Settings → "Library name" (falling
back to "Organization" if that field is empty) — so the frame stays accurate
for any library, not only the one the app was originally built for. Sidebar
visual layer only.

## v2.4.5

**BG:** Нова инсталация тръгва с цветовата тема **InvLib** (тъмно
синьо/тюркоаз) вместо предишната „Бронз“. Засяга само наистина нова база
данни — вече съществуваща инсталация пази досегашния си избор на тема
непроменен, каквато и да е тя. Смяна на темата по всяко време си остава
възможна от „Настройки“ → най-долу, между и седемте налични теми.

**EN:** A new installation now starts with the **InvLib** color theme
(navy/teal) instead of the previous "Bronze". This only affects a genuinely
fresh database — an already-existing installation keeps whatever theme it
already has selected, unchanged. The theme can still be switched at any time
from Settings, among all seven available themes.

## v2.4.4

**BG:** Описанието на програмата вече назовава изрично и трите вида
библиотеки, за които е предвидена — читалищни, общински **и училищни** —
навсякъде, където досега споменаваше само първите две: заглавната страница на
README, картата „Помощ и обратна връзка“ в „Настройки“, лицензионния текст и
документа „InvLib — представяне на функциите“. Без промяна във
функционалността — програмата е била и продължава да е еднакво универсална
за всеки от трите вида още от самото начало (виж „Данни на библиотеката
(универсалност)“ в `electron-app/README.md`).

**EN:** The program's description now explicitly names all three kinds of
libraries it targets — chitalishte, municipal, **and school** libraries —
everywhere it previously mentioned only the first two: the README title, the
"Help and feedback" card in Settings, the license text, and the "InvLib —
Features" document. No functional change — the program has always been
equally universal for all three kinds from the start.

## v2.4.3

**BG:** Видимият текст на програмата вече казва **InvLib** навсякъде, вместо
предишното „Инвентар“ — заглавието на прозореца, съобщението при повреда на
базата при стартиране, темата на писмото „Съобщи за грешка…“, документацията
(README, наръчник за библиотекаря, архитектура) и коментарът, вграждан в
изнесените UNIMARC/MARCXML файлове. Инсталационният идентификатор (`appId`),
папката с данните на библиотеката и `productName` в конфигурацията на
инсталатора умишлено НЕ са пипнати — вижте „Работа в локална мрежа“ в
`docs/ARCHITECTURE.md` защо смяната им носи риск за вече инсталирани
библиотеки. Заради това преките пътища, инсталационният файл и записът в
„Приложения“ на Windows продължават да казват „Инвентар“.

**EN:** The program's visible text now says **InvLib** everywhere instead of
the previous "Инвентар" — the window title, the startup database-error
dialog, the bug-report email subject, the documentation (README, librarian's
manual, architecture doc), and the comment embedded in exported
UNIMARC/MARCXML files. The install identifier (`appId`), the library's data
folder, and the installer's `productName` are intentionally untouched — see
`docs/ARCHITECTURE.md` for why changing them risks orphaning data for
already-installed libraries. Because of that, shortcuts, the installer file,
and the Windows "Apps" listing still say "Инвентар".

## v2.4.2

**BG:** Уебсайтът на програмата (Настройки → „Помощ и обратна връзка“) вече
сочи към новия адрес **invlib.com**, вместо предишния `inventar-two.vercel.app`.
Само линкът е сменен — имейлът за връзка с разработчика е същият.

**EN:** The program's website link (Settings → "Help and feedback") now
points to the new address **invlib.com** instead of the previous
`inventar-two.vercel.app`. Only the link changed — the developer contact
email is unchanged.

## v2.4.1

**BG:** Нова визуална идентичност — InvLib. Иконата на приложението (`icon.ico`)
е обновена по новия дизайн (отворена книга, преминаваща в дигитални пиксели —
физическа библиотека → дигитална библиотека). Добавена е и 7-ма цветова тема
„InvLib“ (тъмно синьо/тюркоаз) в „Настройки“, с точните цветове от бранд
спецификацията. Име на продукта, идентификатор на инсталацията (`appId`) и
папката с данните на библиотеката не са пипани — само визуалният слой.

**EN:** New visual identity — InvLib. The application icon is updated to the
new design (an open book dissolving into digital pixels — physical library →
digital library), and a 7th color theme "InvLib" (navy/teal) is added under
Settings, using the exact brand palette. Product name, install identifier
(`appId`), and the library's data folder are untouched — visual layer only.

## v2.4.0

**BG:** Трети задълбочен одит — 26 намерени дефекта, всичките отстранени, плюс
2 допълнителни, намерени при повторна (враждебна) проверка на самите поправки.

**Най-важното за библиотекаря:**

- **По-сигурна работа в мрежа.** Заемане, връщане, продължаване на срок,
  номериране на актове за отчисляване и заделяне на резервация вече взимат
  правото на запис ПРЕДИ да проверят дали действието е възможно. При две
  станции, натискащи бутона за едно и също нещо в един и същи момент, това
  затваря два реални пропуска, доказани с тестове с два действителни процеса:
  рядка сурова грешка „database is locked“ вместо ясно българско съобщение, и
  дублиран ред за една и съща резервация при двоен опит. Печели точно един от
  двата едновременни опита, а другият вижда разбираемо съобщение защо е
  отказан — виж „Работа в локална мрежа“ в наръчника.
- **Непотърсена резервация вече не блокира завинаги.** „Заделена“ книга,
  чакаща свален от рафта екземпляр, се отказва автоматично след 3 дни, ако
  читателят не се яви — редът се освобождава за следващия чакащ, а действието
  се вписва в „Дневник“ като „Изтекла резервация“.
- **Датите се проверяват, преди да влязат в базата.** Заемане, връщане и
  съставяне на акт за отчисляване вече отказват явно невалидна или липсваща
  дата (напр. случайно поле, оставено с текст вместо дата), вместо тихо да я
  запишат както е.
- **Отчисляването вече отказва чакащите резервации на самия документ.**
  Активна резервация върху книга, която впоследствие се отчислява, оставаше
  „чака“/„заделена“ завинаги — читателят никога не разбираше, че книгата вече
  не е част от фонда. Сега се отказва изрично при отчисляването (и записът в
  „Дневник“ показва колко резервации са засегнати).
- **Записът на онлайн каталога вече не пропада мълчаливо.** Когато записът на
  `katalog.json` след отчисляване е спрян (напр. фондът излиза празен) или
  реално се провали (напр. затворена мрежова папка), библиотекарят вижда
  ясно предупреждение в „Дневник“ вместо само в конзолата, която не се вижда.
- **Търсенето вече е гарантирано пълно от самото начало.** При първо
  стартиране на две станции едновременно срещу обща (мрежова), още празна
  база, индексът за търсене вече се изгражда по официално документирания,
  безопасен за повторение начин — документ, вкаран точно тогава, повече не
  може да остане ненамираем чрез търсачката.

**Други поправки от одита:** validация на статуса на документ преди запис
(отказва невалидна стойност вместо тиха несъответствие); статус на книга при
редакция вече не се презаписва неволно; сканиран баркод с невидими контролни
знаци вече се разпознава коректно; празно поле за сканиране вече не води до
фалшиво съвпадение; дублиран баркод в „Инвентарна книга“ вече може да бъде
намерен през нов инструмент; заявките за инвентаризация вече броят коректно
книги с липсващ (NULL) статус; дневното резервно копие вече се прави чрез
безопасно вградено снимане на базата (`serialize`), а не чрез копиране на
файла в движение; страницата на онлайн каталога (chyavorec.org) вече показва
ясна лента, когато показва последно запазено копие вместо живи данни, заедно
с датата му; CI вече пуска целия тестов пакет и в часова зона Europe/Sofia, не
само UTC.

**EN:** Third in-depth audit — 26 findings fixed, plus 2 more caught by an
adversarial self-review of the fixes themselves. Highlights: writes that check
availability before acting (checkout, renewal, deaccession-act numbering,
holds) now take the write lock first, closing two real two-station race
conditions proven with real dual-process tests (a raw "database is locked"
error, and a duplicate reservation row on a double-click); an unclaimed
"ready for pickup" hold now auto-expires after 3 days instead of blocking the
queue forever; dates are validated before reaching the database in
checkout/return/deaccession acts; deaccessioning a book now explicitly
cancels any active holds on it; a failed or blocked online-catalog write is
now visible in the audit log instead of only the console; the FTS5 search
index is now populated via SQLite's official, restart-safe `rebuild` command
so a book added during a two-station first-launch race is always findable.
Plus: status validation on save, barcode control-character stripping, a
duplicate-barcode finder, NULL-status handling in inventory sessions, a
safer `serialize()`-based daily backup, a staleness banner on the public
catalog page, and CI now running the full suite in both UTC and
Europe/Sofia.

## v2.3.1

**BG:** Довършва трите неща, отбелязани като отложени във v2.3.0 — всичките за
скорост при голям фонд.

- **Списъците вече не мъкнат целия фонд по вътрешната връзка.** „Книги" и
  „Инвентарна книга" получаваха всички полета на всеки документ — включително
  анотацията, ключовите думи, забележката и адреса на корицата, които тези
  екрани изобщо не показват. Измерено при 15 000 документа: товарът падна от
  20,63 МБ на 4,81 МБ („Книги") и от 21,27 МБ на 6,74 МБ („Инвентарна книга"),
  а времето — съответно от 479 на 146 мс и от 431 на 158 мс. Формата за
  редакция не е засегната: тя дърпа целия запис отделно.
- **Още пет екрана вече рисуват по порции** — „Просрочени", „Аналитично
  описание", „Летопис", „Персоналии" и КДБФ част 1. Дотогава чертаеха всички
  редове наведнъж: „Аналитично описание" при 4 000 описания правеше 2,3 МБ
  разметка за 2,5 секунди; сега 170 КБ за под 0,2 секунди. Търсенето и
  филтрите остават пълен рендер, а броячът казва колко от колко се виждат.
  Приемането на върната книга вече не свива разгърнатия списък с просрочени.
- **Етикетите се сглобяват чак след потвърждението.** Въпросът „наистина ли
  14 750 етикета?" се задаваше, след като целият документ вече е бил построен;
  при отказ това време беше изгубено напразно. Сега отказът връща управлението
  за милисекунди вместо за над половин секунда.

**EN:** Completes the three items deferred in v2.3.0, all about performance at
scale. List screens no longer ship every column over IPC (20.63 MB → 4.81 MB for
Books at 15 000 records; the edit form is unaffected, it fetches the full record
separately). Five more screens render in windows instead of all at once
(Overdue, Analytics, Chronicle, Persons, Acquisitions). Labels are built only
after the librarian confirms, not before.

## v2.3.0

**BG:** Втори задълбочен одит — 29 намерени дефекта, всичките отстранени, плюс
10 допълнителни, намерени при повторна проверка на самите поправки.

**Най-важното за библиотекаря:**

- **Програмата вече казва защо не се отваря.** При повредена база или изключен
  мрежов диск дотогава не се случваше нищо — нито прозорец, нито съобщение, а
  невидим процес оставаше да виси и заключва файла. Сега излиза разбираемо
  съобщение с какво да се направи, а второ стартиране само изважда напред вече
  отворения прозорец.
- **Едно и също обезщетение навсякъде — този път наистина.** Екранът
  „Просрочени" и Таблото смятаха дните сами, по календарни дни, докато касата
  вадеше затворените. Сега и трите места ползват една сметка.
- **Резервацията вече не заключва целия фонд.** Заглавие с няколко екземпляра:
  една резервация спираше всички свободни бройки, а притежателят не можеше да
  продължи срока си. Сега резервацията важи срещу свободните бройки.
- **Читателските карти се побират на листа.** Три колони по 90 мм не се събират
  в A4 и всяка трета карта се режеше — сега броят колони се намалява сам.
- **Печатът на много етикети вече не блокира програмата.** „Всички" при 15 000
  документа строеше 64 МБ разметка и я вкарваше два пъти; прозорецът замръзваше
  за около 37 секунди, а паметта не се освобождаваше. Сега документът влиза
  веднъж, паметта се връща при затваряне, а при много етикети програмата пита.
- **„Покажи още" не се забавя с всяко натискане** — разгръщането на целия фонд
  падна от ~4 минути на секунди, а разметката — 26 пъти по-малко.
- **„Постъпления" се отваря 146 пъти по-бързо** (липсваше индекс).
- **Годишният отчет вече не показва събрани пари, които никой не е плащал.**
  Плащанията се разнасят по задълженията по реда на възникването им.
- **Наказанието при забава** вече не може да стане над две години заради нула
  в полето „Таван", нито да се скъси при ново просрочие.
- **МЗС заявка** може да се поправи (номер и дата дотогава се игнорираха
  мълчаливо); **аналитичното описание** вече не къса връзката с фонда при
  редакция; **сметката** не остава червена с „0.00 лв. (дължи)".
- **Резервните копия:** смяната на паролата вече преправя днешното копие с
  новата, а картата в Настройки показва истинското състояние на файла, не
  намерението — включително когато криптирането се е провалило и защо.
- **Видът на инвентаризацията** (пълна / представителна) се записва и се вижда
  в списъка — дотогава двете изглеждаха еднакво.
- **Изтриване на запис с история** вече иска изрично потвърждение с дословно
  предупреждение, вместо повторно натискане на същия безобиден въпрос.

**Тестове:** от 647 на 776. Одитът показа, че 14 от 30 умишлено вкарани дефекта
минават незабелязано; причината бяха тестове, които преписваха продукционни
константи вместо да ги взимат (осем от девет вече бяха се разминали) и цели
файлове без нито един тест. Сега `main.js` и `preload.js` се тестват, всички
общи стойности идват от продукцията, а покритието по дати включва есенната
смяна на часа, високосния ден и границата на годината.

**EN:** Second in-depth audit — 29 defects found and fixed, plus 10 more found
by re-auditing the fixes themselves. Highlights: the app now reports why it
cannot start instead of hanging invisibly; overdue compensation is finally
identical across the counter, the Overdue screen and the Dashboard; a single
hold no longer blocks all free copies of a multi-copy title; reader cards fit
the A4 sheet; printing many labels no longer freezes the window for ~37 s or
leaks memory; "Show more" is no longer quadratic; a missing index made
Acquisitions 146× faster; the annual report no longer counts money nobody paid.
Test suite grew from 647 to 776, closing the systemic blind spots that let 14 of
30 injected defects pass unnoticed.

## v2.2.2

**BG:** Вътрешният идентификатор на програмата за Windows вече е неутрален.

Досега програмата се представяше пред Windows като `org.chyavorec.inventar` —
идентификатор, зашит за домейна на една конкретна библиотека, макар самата
програма да е универсална. Вече е `bg.inventar.app`.

Идентификаторът не се вижда никъде в интерфейса; Windows го ползва, за да
разпознае дали програмата вече е инсталирана. Затова **инсталаторът на тази
версия премахва старата инсталация автоматично** — иначе на компютъра щяха да
останат две икони и два записа в „Програми и компоненти“.

**Данните не се засягат по никакъв начин.** Папката с базата данни се извежда
от друго поле (`name`), не от този идентификатор, и остава същата. Старият
деинсталатор по построение не пипа тази папка. Въпреки това, както винаги
преди обновяване: направете резервно копие.

**EN:** The Windows application identifier is now neutral.

`build.appId` changed from `org.chyavorec.inventar` (tied to one specific
library's domain) to `bg.inventar.app`. Because Windows treats a different
appId as a different application, the installer now silently removes the
previous installation via a `customInit` hook in `build/installer.nsh`, so
users are not left with two entries. **No data is affected** — the user-data
folder derives from the package `name`, not from `appId`, and the old
uninstaller is built with `deleteAppDataOnUninstall: false`.

## v2.2.1

**BG:** Довършва трите неща, оставени отворени в v2.2.0.

- **Влаченето на файл за внасяне отново работи.** От Electron 32 нататък
  прозорецът вече не вижда пътя на провлачен файл; сега той се чете през
  моста към главния процес. Досега влаченето или мълчеше (до v2.1.0), или
  само съветваше да се ползва бутонът (v2.2.0).
- **Състоянието на автоматичното резервно копие се вижда в „Настройки“.**
  Картата „Резервно копие“ вече казва дали дневното копие е криптирано, а
  ако не е — защо и какво да се направи (бутон към защитата на личните
  данни). Дотогава предупреждението стигаше само до одитната следа, където
  библиотекарят на практика не поглежда. Съобщението се обновява веднага
  щом защитата бъде включена, отключена или заключена.
- **„Спазване на сроковете“ се брои по година на връщане**, а не на
  заемане — както вече е при обезщетенията. Книга, заета през декември и
  върната със забава през февруари, е събитие от новата година; отчетът за
  миналата вече е предаден и не бива да се променя със задна дата. В същата
  карта се показват вече и начислените, и събраните обезщетения, с
  пояснение каква е разликата.

**EN:** Completes the three items deliberately left open in v2.2.0.

Drag-and-drop file import works again (Electron 32+ removed `File.path`;
the path now comes through the preload bridge). The automatic-backup
encryption status — and what to do about it — is now visible in Settings →
Backup instead of only in the audit trail. "Deadline compliance" statistics
are now counted by year of return rather than year of loan, matching the
compensation figures, and the card shows charged and collected amounts
separately.

## v2.2.0

**BG:** Голяма поправка по целия код след задълбочен одит — 30 намерени
дефекта, всичките отстранени, плюс изчистване на програмата от всякакви
следи на конкретна библиотека.

**Най-важното за библиотекаря:**

- **Внасянето на данни от друга система отново работи.** От v1.70.0 насам
  всеки внос на CSV/XLSX (АБ, iLib, Excel) отказваше всички редове с
  „0 добавени“ заради липсващо поле — вносът беше напълно неизползваем.
- **Инвентаризацията вече пита какъв е видът ѝ.** При „Приключи и състави
  протокол“ се избира *представителна* (10% по чл. 40, т. 2 — несканираното
  НЕ се пипа) или *пълна* (несканираното става „липсващ“). Досега винаги се
  изпълняваше пълният вариант, затова библиотекар, сканирал точно
  нормативните 10%, получаваше протокол с 90% липси и презаписани статуси
  на почти целия фонд.
- **Втората бройка от заглавие вече се заема.** Заглавие с 2 екземпляра
  отказваше второто заемане с „вече е зает“, макар таблото да показва
  „налично 1/2“.
- **Падежите не губят ден през смяната на лятното часово време.** Заемане
  на 5 март с 30-дневен срок даваше падеж 3 април вместо 4 април; същото при
  продължение на срока и при наказанията.
- **Едно и също обезщетение навсякъде.** Напомнителното писмо, екранът
  „Просрочени“ и касата даваха три различни суми за едно просрочие, а
  писмото — и различна според часа на отпечатване.
- **Двойно натискане на „Приеми“ вече не удвоява наказанието** на читателя.
- **Таванът на наказанието важи за общото натрупано**, а не за всяко
  връщане поотделно (три книги накуп при таван 90 дни даваха 270 дни).
- **Изтриване на читател или книга с активни заемания се отказва** — досега
  триеше мълчаливо и самите заемания заедно с цялата им история.
- **Грешка при запис вече не изтрива попълнената форма** (засягаше около 10
  форми — при дублиран инвентарен номер се губеха всички въведени полета).
- **Справките за минали години са достъпни.** Падащото меню за година в
  КДБФ, Дневника, Справките и Статистиката показваше само текущата година,
  затова годишният отчет за отминала година беше недостижим от интерфейса.
- **Търсенето в списъците вече не губи фокуса** при всяка пауза (Книги,
  Читатели, Одитна следа, Аналитично, Персоналии, Летопис).
- **Разписката при заемане вече не изчезва** веднага след сканирането.
- **Напомнянето се отбелязва като изпратено само след реален печат**, а не
  още при отварянето на прегледа.
- **Онлайн каталогът не показва липсващи книги като налични.**
- **Номерата на актовете не се дублират** при две работни места към една
  мрежова база.
- **Резервните копия и защитата на личните данни са по-сигурни:**
  автоматичното копие се криптира, когато защитата на ЕГН е включена;
  паролата за защита вече е минимум 10 знака с по-висока цена на ключа
  (съществуващите бази се отключват непроменени).

**Чиста инсталация:** в кода на програмата вече не фигурира нито една
библиотека поименно. Нова инсталация тръгва с напълно празни настройки и
празни таблици — попълва се само от „Настройки“. Остават единствено общите
номенклатури (видове документи, отдели, езици), еднакви за всяка българска
библиотека.

**EN:** Major post-audit release — 30 defects found and fixed, plus removal
of every trace of a specific library from the program's code.

Highlights: data import from other systems works again (completely broken
since v1.70.0); inventory sessions now ask whether the check is
representative (art. 40) or full, instead of always marking the entire
unscanned fund as missing; second copies of a title can be borrowed; due
dates no longer shift by a day across the DST change; overdue compensation
is now identical in the reminder letter, the on-screen report and at the
desk; double-clicking "Accept" no longer doubles the reader's suspension,
and the suspension cap now applies to the accumulated total; deleting a
reader or book with open loans is refused instead of silently cascading; a
failed save no longer discards the filled-in form; year pickers in the
statutory reports expose past years; list search keeps keyboard focus;
automatic backups are encrypted when PII protection is on. A clean install
now starts completely empty.

## v2.1.0

**BG:** Настройки → „Помощ и обратна връзка“ — линк към уебсайта на програмата.

Картата „Помощ и обратна връзка“ вече показва и линк към уебсайта на
програмата (`inventar-two.vercel.app`), до имейла за връзка с разработчика.
Отваря се в системния браузър, не в прозореца на приложението.

**EN:** Settings → "Help and feedback" — link to the program's website.

The "Help and feedback" card now also shows a link to the program's website
(`inventar-two.vercel.app`), next to the developer's contact email. It opens
in the system browser, not inside the application window.

## v2.0.0

**BG:** Версия 2.0 — без промяна по кода.

Само номерът на версията се вдига до 2.0.0, по избор на автора — програмата
е узряла достатъчно през многобройните издания на версия 1.x (инвентарна
книга, каталогизация, заемане, баркод етикети, отчисляване, инвентаризация,
онлайн каталог, автоматични резервни копия и още), в реална ежедневна
употреба. Функционалността, базата данни и файловият формат остават
напълно съвместими с v1.73.0 — обновяването е безопасно и не изисква нищо
допълнително от библиотекаря.

**EN:** Version 2.0 — no code changes.

Only the version number moves to 2.0.0, at the author's discretion — the
application has matured sufficiently across the many v1.x releases
(accession book, cataloging, circulation, barcode labels, deaccession,
stocktaking, online catalog, automatic backups, and more), in real daily
use. Functionality, the database, and the file format remain fully
compatible with v1.73.0 — the update is safe and requires nothing extra
from the librarian.

## v1.73.0

**BG:** Настройки → „Помощ и обратна връзка“ — имейл за съобщаване на грешки.

Нова карта в „Настройки“ показва имейла за връзка с разработчика
(`plam4o.4o@outlook.com`) и бутон **„Съобщи за грешка…“**, който отваря
пощенския клиент с попълнена тема и текст (версия на програмата, име на
библиотеката, операционна система) — остава само да се опише какво се е
случило. До имейла има и бутон „Копирай имейла“ за библиотекари, които
предпочитат да пишат от телефона си. Програмата се ползва вече и от други
читалищни библиотеки освен НЧ „Васил Левски 1922“ — Яворец, затова
директен канал за съобщаване на грешки помага на всички. Писмото изрично
напомня да не се прилагат файлът на базата данни или лични данни на
читатели.

**EN:** Settings → "Help and feedback" — bug-report contact email.

A new card in "Settings" shows the developer's contact email
(`plam4o.4o@outlook.com`) with a **"Report a bug…"** button that opens the
user's mail client with a pre-filled subject and body (app version, library
name, operating system) — the librarian only has to describe what happened.
A "Copy email" button is included as well. The letter explicitly reminds
not to attach the database file or readers' personal data.

## v1.72.0

**BG:** „Запази PDF…“ в прегледа преди печат + мащабиране на прегледа.

Системният прозорец за печат на Windows не визуализира съдържание от
Electron приложения („Това приложение не поддържа визуализация на
печата“) — библиотекарят виждаше документа в прегледа на програмата, но
след „Печат…“ отново оставаше на сляпо. Нов бутон **„Запази PDF…“** в
прегледа записва документа директно като PDF файл (през същия печатен
механизъм — размери, полета и баркоди едно към едно) и го **отваря
веднага** в PDF четеца, където визуализацията е пълна, страница по
страница, и откъдето може да се печата с истински преглед. Предложеното
име на файла е името на документа, папката по подразбиране — „Документи“;
записът се вписва в одитната следа.

Самият преглед е разширен: почти цял екран, листът се побира автоматично
по ширината на прозореца, бутони − / % / + за мащабиране (процентният
бутон връща „по ширина“).

**EN:** "Save as PDF…" in the print preview + preview zoom.

Windows' system print dialog cannot render Electron content, so after the
in-app preview the librarian still printed blind. A new **"Запази PDF…"**
button saves the document straight to a PDF file (via the same print
pipeline — sizes, margins and barcodes are identical to the printer
output) and opens it immediately in the default PDF viewer, where a full
page-by-page preview is available and printing works with real preview.
The preview itself is now near-fullscreen with fit-to-width by default and
− / % / + zoom controls.

## v1.71.1

**BG:** Заглавна част на баркод етикета за фонда — три реда.

По изрично искане етикетът за фонд вече показва заглавната част на три
реда: „Библиотека при“ (фиксиран свързващ текст), после организацията
(напр. читалището) от „Настройки“ → „Организация“, после населеното място
от „Населено място“. Само свързващият текст е вграден в кода — самата
организация и мястото си остават изцяло настройваеми, така че етикетът
важи за коя да е библиотека, не само за тази, за която е поискана тази
подредба. Ако „Организация“ не е попълнена (самостоятелна библиотека извън
читалищна структура), етикетът пада се към предишното едноредово
наименование от „Наименование на библиотеката“, както досега.

**EN:** Fund barcode label header — three lines.

Per explicit request, the fund label header now prints three lines: the
fixed connector text "Библиотека при" ("Library at"), then the
organisation (e.g. the reading-community chitalishte) from Settings →
"Организация", then the settlement from "Населено място". Only the
connector text is hard-coded — the organisation and place remain fully
settings-driven, so the label stays correct for any library using this
software, not only the one that requested this layout. When "Организация"
is empty (a standalone library outside a chitalishte), the label falls
back to the previous single-line name from "Наименование на
библиотеката", as before.

## v1.71.0

**BG:** Преглед преди печат за всички документи + печат на карта за отделен
читател + редакция на книга само от Инвентарната книга, с изрично
потвърждение.

**Преглед преди печат — навсякъде.** Системният печатен диалог на Windows не
може да визуализира съдържанието на Electron прозорец — панелът за преглед
показваше „Това приложение не поддържа визуализация на печата“ и
библиотекарят натискаше „Печат“ на сляпо, без да вижда какво излиза. Сега
всеки бутон „Печат“ първо показва документа НА ЕКРАНА: бял „лист“ с точния
размер и полета на страницата (A4, пейзаж или размера на ролковия етикет),
заглавната част, таблиците и подписите — и чак след изричното „Печат…“
се отваря системният диалог. „Отказ“ или Esc затварят прегледа без печат.
Важи за всички ~14 печатни документа: инвентарна книга, протоколи, актове,
картони, напомнителни писма, разписки, квитанции, летопис, персоналии,
аналитично описание, баркод етикети, етикети за сигнатура и читателски
карти.

**Карта за отделен читател.** Досега читателските карти се печатаха
единствено всичките наведнъж, а на практика нова карта трябва най-често на
един новозаписан читател. В списъка „Читатели“ на всеки ред има нов бутон
„Карта“ — печата (с преглед) картата само на този читател.

**Редакция на книга — само от „Инвентарна книга“, с изрично потвърждение.**
По изрично искане: списъкът „Книги“ вече няма бутон „Редакция“ на ред — там
остават търсенето, филтрите, груповата редакция и добавянето на нови
документи. Редакцията на вече вписан документ става от раздел „Инвентарна
книга“ (нов бутон „Редакция“ на всеки ред), където преди отваряне на
формата се показва изрично съобщение, назоваващо конкретния запис и
напомнящо, че инвентарната книга е официалният регистър на фонда по
Наредба № 3 — формата се отваря само след потвърждение.

**EN:** Print preview everywhere + single reader card printing + book
editing restricted to the Inventory book with an explicit confirmation.

Windows' system print dialog cannot render Electron windows ("This app
doesn't support print preview"), so the librarian printed blind. Every
print button now first shows the document ON SCREEN — a white "sheet" with
the exact page size and margins — and the system dialog opens only after an
explicit "Print…". Applies to all ~14 printable documents including labels
and reader cards. The Readers list gains a per-row "Карта" button printing
just that reader's card. Book row editing moved from the Books list to the
Inventory book, guarded by an explicit confirmation naming the exact record
(the inventory book is the official fund register under Наредба № 3);
search, filters, bulk edit and new-book creation stay in Books.

**531 теста, 0 провалени / 531 tests, 0 failed**, под/under `TZ=UTC` и
`TZ=Europe/Sofia` (8 нови теста, всичките проверени да падат срещу стария
код преди промяната).

## v1.70.1

**BG:** Поправка на печата на баркод етикети и читателски карти при ролков
лейбъл принтер (Zebra/Brother QL/Dymo и др.) — открита веднага след v1.70.0
при преглед на раздел „Баркод етикети“.

`printLabelSheet()` изваждаше зададеното „Поле на листа“ ДВА пъти от размера
на самия етикет — веднъж чрез `@page margin`, веднъж и от ширината/височината
на етикета. За малка ролка (напр. 20 × 10 мм) с подразбиращото се поле от
8 мм резултатът беше `height:-6mm` — невалидна CSS стойност, която браузърът
тихо пренебрегва вместо да покаже грешка, и етикетът излизаше празен или
раздут при печат. Читателската карта минава през СЪЩАТА функция и споделя
настройката за режим на печат с етикетите за фонда — библиотека, избрала
ролков режим заради книжните етикети, автоматично печаташе и картите смалени
(74 × 44 мм вместо стандартните 90 × 60 мм).

Поправено: полето „Поле на листа“ важи само за печат на A4 лист (както вече е
и при броя колони/разстоянието между етикетите) — ролковите принтери сами
калибрират собствения си печатаем участък, затова `@page margin` при ролков
печат вече е 0, а етикетът/картата заемат пълния зададен размер.

**Второ, независимо поправено в тази версия:** сканиране на читателска карта
или баркод на документ понякога „не намираше“ съществуващ запис — докладвано
на живо с картата „B00108“. Баркод четецът се държи като физическа клавиатура
и въвежда декодирания текст буква по буква, без да знае коя клавиатурна
разредба е активна в момента в Windows. При активна кирилска (фонетична)
разредба буквите от баркода (Code 39 — само 0-9, A-Z, НИКОГА кирилица)
пристигат превърнати: „B00108“ става „Б00108“, защото Windows превежда
физическия клавиш през активната в момента разредба, не през тази, за която
е калибриран четецът. Ново `normalizeScanCode()` (`security-utils.js`) връща
кирилските букви от фонетичната разредба обратно към латиница преди всяко
търсене по баркод/инв. № /читателска карта — приложено в осемте засегнати
IPC маршрута: читателски карти, баркод на книга (Табло, Заемане и връщане,
Резервации, Инвентаризация, Отчисляване, Витрини в каталога, телефонно
сканиране).

**EN:** Fixed roll label printer output (Zebra/Brother QL/Dymo, etc.) for
both book barcode labels and reader cards — found right after v1.70.0 while
reviewing the "Barcode labels" section.

`printLabelSheet()` subtracted the configured page margin from the label's
own size TWICE (once via `@page margin`, once from the label's own
width/height). For a small roll label (e.g. 20×10mm) with the default 8mm
margin this produced an invalid negative CSS value, which the browser
silently ignores — the label printed blank or malformed. Reader cards go
through the same function and share the print-mode setting with fund
labels, so a library using roll mode for book labels also printed
undersized cards (74×44mm instead of the standard 90×60mm).

Fixed: the margin setting now applies only to A4-sheet printing (same as
column count/gap already did); roll printers calibrate their own printable
area, so `@page margin` is now 0 in roll mode and the label/card fills the
full configured size.

**Second, unrelated fix in this version:** scanning a reader card or a book
barcode sometimes reported "not found" for a record that did exist —
reported live with card "B00108". A USB barcode scanner behaves like a
physical keyboard, typing the decoded text letter by letter without knowing
which OS keyboard layout is active. With the Bulgarian phonetic layout
active, letters from the barcode (Code 39 — only 0-9, A-Z, never Cyrillic)
arrive translated: "B00108" becomes "Б00108", because Windows translates the
physical key through whichever layout is currently active, not the one the
scanner is calibrated for. A new `normalizeScanCode()` (`security-utils.js`)
maps phonetic-layout Cyrillic letters back to Latin before every lookup by
barcode/inv. number/reader card — applied across the eight affected IPC
routes (reader cards, book barcode lookups in Dashboard, Circulation, Holds,
Inventory sessions, Deaccessioning, Catalog shelves, and mobile scanning).

**523 теста, 0 провалени / 523 tests, 0 failed**, под/under `TZ=UTC` и
`TZ=Europe/Sofia` (11 нови теста общо за двете поправки в тази версия,
всичките проверени да падат срещу стария код преди поправката).

## v1.70.0

**BG:** Голям пакет подобрения от задълбочен преглед на четири области —
графика, функции, документи (защитата остава извън обхвата на тази версия,
съзнателно оставена за отделен преглед).

**Графика.** Класовете `.hint`/`.note`, ползвани из целите изгледи за
подсказки и предупредителни рамки, никога не бяха имали базов стил извън
модалните прозорци — сега имат постоянен вид навсякъде. Цветът `--ink3`
(сив текст за дати и подсказки) не покриваше WCAG AA контраст (само
~2.9–3.4:1 при изисквани 4.5:1) — потъмнен до ≥4.68:1 във всичките 6 теми,
без да изглежда толкова тъмен, колкото основния текст. Текстовите инв. №/УДК
кодове и датите в Персоналии/Летопис (`--brass` като цвят на текст) също не
покриваха контраста в две от темите — минаха на вече съществуващата
по-тъмна `--brassD`. Задължителните полета вече имат видима звездичка до
етикета (не само невидимия HTML атрибут `required`, който програмата и без
това не проверяваше — виж по-долу). Иконите на таблото минаха от емоджи на
същите контурни SVG икони, които навигацията получи в v1.69.0 — еднакви на
всяка версия на Windows, боядисани от цветовата тема. Картите в Персоналии и
Летопис вече се активират и с клавиатура (Enter/Space), не само с мишка.
Натискане на Ctrl+P извън раздел с подготвен печатен документ вече показва
съобщение вместо празна страница.

**Функции.** Поправена несъответстваща глоба при връщане: бутонът
„Върни“ изобщо не пресмяташе и не пазеше глоба в базата (полето `fine`
оставаше 0 дори при просрочие), а връщането чрез сканиране на баркод
пресмяташе закъснението с голи календарни дни — различно от затворените
дни (неделя, официални празници), изключени при пресмятането на
наказанието-в-дни в СЪЩАТА функция. И двата пътя вече минават през една
обща сметка. Книгите получиха ново поле „Поредица“ (+ № в поредицата) —
за многотомни и номерирани издания; полето участва в автоматичното
допълване, обединяването на дубликати и CSV износа на фонда. Списъците
Книги и Читатели вече имат филтри (по отдел/категория за книгите, по
категория/състояние за читателите) — филтрирането е изцяло на вече
изтегления списък, без ново запитване към базата. Задължителните полета
вече се проверяват реално преди запис (books, постъпления, актове за
отчисляване, МЗС) чрез нова обща функция `firstMissingRequired()` — преди
това по няколко форми проверяваха само 1-2 от действително задължителните
полета, а останалите минаваха без грешка.

**Документи.** Заемането вече има печатна разписка (бутон „Разписка“ след
успешно сканиране при заемане) — досега единственият печатен документ в
цялото заемане беше квитанцията за платен членски внос. Персоналии и
Аналитично описание получиха бутон „Печат / PDF“ (Летопис вече имаше).
Читателите вече могат да се изнесат в CSV („Износ CSV“ в раздел Читатели)
— справочен документ без ЕГН/№ на лична карта (тези остават единствено
зад защитата на личните данни, ако е зададена).

**Извън обхвата на тази версия, съзнателно:** промените в раздела
„Защита“ от прегледа (истинска автентикация с парола, криптиране на базата
по подразбиране, криптирани резервни копия) — оставени за отделен преглед
по изрично указание. Също така извън обхвата: бюджет/наличности по фондове,
срокове/лимити на резервации, гратисен период при просрочие, интеграция със
SMS/имейл шлюз за напомняния, обвързване на МЗС с активното заемане —
всяко от тях е самостоятелна по-голяма подсистема, а някои изискват външна
услуга.

**EN:** Large improvement pass from a deep review across four areas —
graphics, functions, documents (security stays out of scope for this
release, deliberately deferred to a separate pass).

Graphics: `.hint`/`.note` classes now have base styling everywhere, not just
inside modals; `--ink3` and text-mode `--brass` now clear WCAG AA contrast
in all 6 themes; required fields show a visible asterisk; Dashboard icons
switched from emoji to the same SVG icon set as navigation; Персоналии/
Летопис cards are keyboard-activatable; Ctrl+P outside a print-ready screen
shows a message instead of a blank page.

Functions: `loans:return` now computes and stores a fine (it silently never
did before), and both return paths (button vs. barcode scan) now compute
overdue days identically (closed-day-adjusted); books gained a "series"
field; Books/Readers lists gained client-side filters (department/category,
category/status) with no extra IPC round-trip; required-field validation is
now real (`firstMissingRequired()`) across several forms that previously
checked only 1-2 of their actually-required fields.

Documents: loans now print a receipt slip; Персоналии and Аналитично
описание gained a "Print / PDF" button (Летопис already had one); readers
can now be exported to CSV (excluding EGN/ID-card numbers by design).

Deliberately out of scope: the "Security" section of the review (real
password authentication, database encryption by default, encrypted
backups) — deferred per explicit instruction. Also deferred: budget/fund
tracking, hold expiry/limits, overdue grace periods, SMS/email notification
gateway integration, MZS-to-circulation linkage — each is its own larger
subsystem, and some require an external service.

**512 теста, 0 провалени / 512 tests, 0 failed**, под/under `TZ=UTC` и
`TZ=Europe/Sofia` (18 нови теста спрямо v1.69.0, всичките проверени да
падат срещу стария код преди поправката).

## v1.69.0

**BG:** Обновяване на външния вид — по-забележими съобщения и по-плавен
интерфейс, по предложенията от прегледа на визуалния слой.

**Съобщенията са изцяло преработени.** По-големи (15px, с едра икона ✓/✕),
с бутон × за затваряне и лентичка-брояч, показваща колко време остава.
Грешките вече излизат **горе в центъра** — там, където е погледът при работа
с форма — и стоят 10 секунди (успехите — долу вдясно, 3.5 сек). При посочване
с мишката времето спира. Повторно еднакво съобщение не трупа втора кутийка,
а вдига брояч „×N“. Влизането е с леко „пружиниране“, излизането — с плъзгане
надолу; всичко е само transform/opacity (GPU), без риск за скоростта.

**Навигацията е с нови SVG икони** вместо емоджи: боядисват се от цветовата
тема и изглеждат еднакво на всяка версия на Windows (емоджитата се рисуват
различно от системния шрифт и не се оцветяват).

**По-плавен интерфейс:** лек преход при смяна на раздел (само при истинска
навигация — вътрешните обновявания след запис не мигат); прозорците се
затварят с кратка огледална анимация; след запис на книга/читател редът ѝ
в таблицата светва в зелено и избледнява — вижда се не само „записано“, а и
КЪДЕ; индикаторът „Запазено“ в страничната лента пулсира при всеки запис.

**Звуков сигнал при сканиране** в „Заемане и връщане“ (изключва се от
„Настройки“ → „Външен вид“): кратък висок тон при успех, двоен нисък при
отказ, забава или заделена книга. При работа с баркод четец очите са върху
книгата, не върху екрана — звукът е обратната връзка, която се забелязва
(както в касовите системи и в Koha).

Всички анимации уважават системната настройка за намалено движение
(prefers-reduced-motion); лентичката-брояч остава — тя носи информация.

**EN:** Visual refresh — more noticeable notifications and a smoother UI,
following the visual-layer review.

Notifications are fully reworked: bigger (15px, bold ✓/✕ icon), with a close
button and a countdown strip. Errors now appear **top-center** — where the
librarian is looking — and stay 10 seconds (successes bottom-right, 3.5s);
hovering pauses the timer; duplicate messages merge into one box with an
“×N” counter. Entry has a slight spring, exit slides down; all animation is
transform/opacity only (GPU-composited).

Navigation gets SVG icons instead of emoji (theme-tinted, identical across
Windows versions). Section switches get a subtle transition (real navigation
only — post-save rerenders don't flicker); modals close with a mirrored
animation; after saving a book/reader its table row flashes green so you see
not just “saved” but WHERE; the “Saved” indicator pulses on every save.

Optional scan sounds in circulation (Settings → Appearance): short high tone
on success, double low tone on refusal/overdue/held item — with a barcode
scanner your eyes are on the book, not the screen. All animations respect
the OS reduced-motion setting.

**494 теста, 0 провалени / 494 tests, 0 failed**, под/under `TZ=UTC` и `TZ=Europe/Sofia`
(9 нови в `test/views-ui.test.js`, всичките проверени да падат срещу стария код).

## v1.68.2

**BG:** Две малки, но конкретни добавки от анализ на кое още от Koha (софтуерът
за библиотеки, вдъхновил доста от съществуващите модули — вижте „Koha“ в
CHANGELOG историята) би пасвало на мащаба на читалищна библиотека.

„За днес" на таблото вече показва по-точен ред за напомнянията: досега броеше
всички просрочени ЗАЕМАНИЯ (`overdueCount`), без значение дали читателят вече
е получил напомняне за тях. Сега брои различни ЧИТАТЕЛИ, за които **няма**
логнато напомняне (`notice_log`) от началото на текущото им просрочие — точно
списъкът, който реално изисква действие днес. КПИ картата най-горе продължава
да показва общия брой просрочени заемания (различна, също вярна метрика —
„колко голям е проблемът", не „какво остава да се свърши").

„Периодика" вече предвижда следващия очакван брой от периодичността и датата
на последния постъпил (олекотен вариант на Koha-та „serials prediction
pattern" — само дата, без пълен календар от броеве и без рекламации). Нова
колона в таблицата показва датата, с оцветен бадж при закъснение; изданията
без периодичност (например „нередовно") или без нито един вписан брой
умишлено остават без предвиждане, вместо да показват подвеждащ шум. Броят на
закъснелите издания се появява и в „За днес".

Предвиждането смята месеците с притискане към края на месеца. SQLite прелива
при обикновено събиране — `date('2026-01-31','+1 month')` връща **3 март**, а
не 28 февруари — така месечно издание с брой от 31-ви щеше да „прескача“ цял
месец и закъснението му да излиза с дни закъснение. Проверено и за 31 март
(→ 30 април, не 1 май) и за 29 февруари в година + 1 (→ 28 февруари).

**EN:** Two small, targeted additions from reviewing what else from Koha (the
library software that inspired several existing modules — see "Koha" through
the CHANGELOG history) would still fit the scale of a reading-community
library.

The dashboard's "For today" list now shows a more precise reminder count:
it used to count every overdue LOAN (`overdueCount`), regardless of whether
the reader had already been reminded. It now counts distinct READERS with
**no** notice logged (`notice_log`) since their current overdue period began
— the actual action list for today. The top KPI card still shows the total
count of overdue loans (a different, equally valid metric — "how big is the
problem", not "what's left to do").

"Periodicals" now predicts the next expected issue from a title's frequency
and its last recorded issue date (a lightweight take on Koha's serials
prediction pattern — a date only, no full issue calendar and no claims
workflow). A new table column shows that date, flagged when overdue; titles
with an unpredictable frequency (e.g. "irregular") or with no issue recorded
yet intentionally show no prediction rather than misleading noise. The count
of overdue titles also surfaces on the dashboard's "For today" list.

Month arithmetic is clamped to the end of the target month: SQLite overflows
on plain addition — `date('2026-01-31','+1 month')` yields **March 3**, not
February 28 — which made a monthly title issued on the 31st skip a month and
report its delay days late.

485 теста, 0 провалени / 485 tests, 0 failed, под/under `TZ=UTC` и `TZ=Europe/Sofia`.

## v1.68.1

**BG:** „Покажи още“ в „Книги“ и „Читатели“ вече не праща едни и същи данни
наново. Досега всяко натискане на бутона извикваше пълното изчертаване на
раздела, а то тегли целия списък от базата отново — при 15 000 документа
разгръщането страница по страница пращаше едни и същи хиляди редове толкова
пъти, колкото пъти е натиснат бутонът. Измерено в истински Electron: едно
такова прехвърляне на 15 000 реда струва **75 ms** (медиана от шест
измервания), а „Книги“ правеше **три** такива на всяко натискане (списък,
категории, история на търсенето), „Читатели“ — две. Сега бутонът само
показва следващите редове от вече изтегления списък: **нула** нови
извиквания. Пълното презареждане остава там, където данните наистина може да
са различни — ново търсене или смяна на подредбата.

Същото важи и за „Избери всички“ в „Книги“ — то също презареждаше целия
фонд, за да отбележи чекбоксовете.

Поправена и празна ивица под таблиците: лентата с бутона „Покажи още“ е
постоянна и при библиотека под 300 записа стоеше празна, но пак заемаше
място — измерено в Chromium точно 14 px под всяка таблица. Вече се скрива,
когато е празна.

471 теста, 0 провалени, под `TZ=UTC` и `TZ=Europe/Sofia`.

**EN:** "Show more" in Books and Readers no longer re-fetches the same data.
Each click used to re-run the full view render, which pulls the entire list
from the database again — paging through 15,000 records resent the same
thousands of rows once per click. Measured in real Electron, one such
transfer of 15,000 rows costs **75 ms** (median of six runs), and Books did
**three** of them per click (list, categories, search history), Readers two.
The button now just reveals more of the already-fetched list: **zero** new
calls. A full re-fetch remains only where the data can actually differ — a
new search or a sort change. The same applied to "select all" in Books.

Also fixed a blank 14 px strip under the tables: the "show more" bar is a
permanent container that sat empty (but still took space) in libraries with
fewer than 300 records; empty bars are now hidden.

## v1.68.0

**BG:** „Инвентарна книга“ вече не се задавя при голям фонд. Досега екранът
чертаеше **всички** редове наведнъж, а полето за търсене пререндираше пълния
списък при всяко натискане на клавиш. Измерено в истински Chromium при фонд
от 15 000 записа:

| | преди | сега |
|---|---|---|
| първо отваряне на раздела | 1272 ms | **36 ms** |
| HTML в таблицата | 7,0 МБ | **140 КБ** |
| писане на осем знака в търсенето | 2298 ms блокиран интерфейс (~287 ms на знак) | **0 ms** по време на писането |

Двете причини са различни и са лекувани поотделно: в таблицата вече се
чертаят по **300 реда** наведнъж (бутон „Покажи още (N от общо M)“ за
следващите), а търсенето изчаква **300 ms** след последния клавиш, преди да
пресметне — точно както вече работят „Книги“, „Читатели“ и „Одитна следа“.
Търсенето пипа само таблицата, а не целия екран, затова курсорът остава в
полето, докато библиотекарят пише.

**Печатът не е променен** — разпечатката на инвентарната книга съдържа
винаги целия списък, независимо какво се вижда на екрана. Тя е меродавният
документ по чл. 26 от Наредба № 3 и не бива да зависи от търсенето.

Поправени са и два теста с твърдо записани календарни дати, които тихо
изтичаха с времето: тестът за „наближаващи падежи“ се проваляше от
05.08.2026 г. без никакъв дефект в кода, а още два щяха да се счупят на
05.09.2026 г. и на 01.01.2030 г. Датите вече се смятат динамично.

**EN:** The inventory book screen no longer chokes on a large fund. It used
to render **every** row at once and re-render the whole list on every
keystroke in the search box. Measured in real Chromium with 15,000 records:
first render 1272 ms → **36 ms**, table HTML 7.0 MB → **140 KB**, typing
eight characters 2298 ms of blocked UI → **0 ms** while typing. Two separate
causes, treated separately: the table now draws **300 rows** at a time (with
a "show more" button) and the search is **debounced by 300 ms** — the same
pattern already used by Books, Readers and the audit trail. The search
repaints only the table, so the caret stays in the input. **Printing is
unchanged**: the printed inventory book always contains the full list, since
it is the authoritative document under art. 26 of Ordinance No. 3.

Also fixed two tests with hard-coded calendar dates that silently expired —
the "upcoming due dates" test had been failing since 2026-08-05 with no
defect in the code at all; two others would have broken on 2026-09-05 and
2030-01-01. Dates are now computed from the current clock.

## v1.67.1

**BG:** Поправено: **„Витрини в каталога“ не работеха изобщо.** Бутонът
„+ Нова витрина“ не правеше нищо — без прозорец, без съобщение, без грешка
на екрана, така че витрина не можеше да бъде създадена, а без витрина и
останалото в раздела е безсмислено. Причината: кодът питаше за името през
`window.prompt()`, а Electron **не поддържа** `window.prompt()` — вместо
прозорец извикването хвърля грешка право в бутона и действието умира тихо.
Проверено с истинския Electron 43 от инсталатора: старият код дава
`Error: prompt() is not supported.` и прозорец не се появява; след
поправката витрината се създава.

Вместо това вече се отваря обикновен прозорец на самата програма (какъвто
се ползва навсякъде другаде): Enter потвърждава, Esc отказва. Същият дефект
убиваше още две места и те също са поправени — **„Нова резервация“** (питаше
за читател и за книга) и вписването на **посещение по домовете** (бележка
към посещението).

Добавени три проверки, за да не се върне: в изгледите вече не се допуска
`prompt()`; тестовата среда се държи като Electron (по-рано тя връщаше
`null` вместо да хвърля и точно това скриваше дефекта); и функционална
проверка, че „+ Нова витрина“ стига до записа, а отказът с Esc не оставя
програмата да чака вечно.

**EN:** Fixed: **catalog showcases ("Витрини") were completely unusable.**
"+ New showcase" did nothing at all — no window, no message, no visible
error. The cause: the code asked for the name via `window.prompt()`, which
Electron does not support — the call throws inside the button handler and
the action dies silently (verified against the real Electron 43 that ships
in the installer). Replaced with the app's own modal dialog (Enter confirms,
Esc cancels). The same defect also broke "New hold" and recording a
housebound visit; both fixed. Three new guards keep it from returning: no
view may call `prompt()`, the jsdom test harness now throws exactly like
Electron (it previously returned `null`, which is what hid the bug), and a
functional test drives the new dialog end to end.

## v1.67.0

**BG:** Официалните празници влизат в „Календар на библиотеката“
автоматично. При всяко стартиране програмата проверява дали празниците за
текущата **и за следващата** година са вписани в затворените дни и ги
допълва, ако липсват (следващата година се засява отрано нарочно — заемане
през декември получава падеж през януари, и той трябва да прескочи 1 януари
още от днес). Списъкът следва чл. 154 от Кодекса на труда: десетте
фиксирани празника, четирите Великденски дни (Великден се изчислява по
алгоритъма на Меус за православния календар — проверен срещу известните
дати 2024–2028 г.) и заместващите почивни дни по ал. 2 — падне ли празник
в събота или неделя, първият следващ работен ден също е неприсъствен, вкл.
двойния декемврийски случай като през 2022 г. (27 **и** 28 декември).
Всяка година се засява точно веднъж и с „добави само липсващото“: изтрие ли
библиотекарят празник (работят на този ден) или запише своя причина за
същата дата, решението му не се презаписва при следващо стартиране.
Добавянето се отбелязва в одитния дневник.

Проверен е и обменът на данни („Библиотечни формати за обмен“): нов тест
`test/catalog-export-roundtrip.test.js` изнася фонд с нарочно неудобни
данни (кирилица, `&`, `<`, `>`, кавички, управляващи знаци, празни полета,
заглавие-формула `=SUM(…)`) и чете файловете обратно. UNIMARC/MARCXML и
Dublin Core се разчитат със строг XML парсер и всички стойности се връщат
едно към едно (вкл. по едно поле 606/dc:subject на ключова дума и разделяне
„Вазов, Иван“ → фамилия/име в 700); JSON каталогът се разчита обратно
идентично; CSV-то пази BOM за Excel, 17 колони на всеки ред, удвоените
кавички и защитата от изпълнение на формули. Дефекти не бяха открити —
форматите работят коректно.

**EN:** Official Bulgarian public holidays are now seeded into the library
calendar automatically. On every start the app ensures the closed-day list
contains the holidays for the current **and next** year (next year is seeded
early so December loans get correct January due dates). The list follows
art. 154 of the Labour Code: the ten fixed holidays, the four Easter days
(Orthodox Easter computed via Meeus' Julian algorithm, verified against the
known 2024–2028 dates) and the substitute days of para. 2 — a holiday
falling on a weekend moves the day off to the next working day, including
the double December case as in 2022 (Dec 27 **and** 28). Each year is
seeded exactly once with INSERT OR IGNORE, so librarian deletions and
manual entries are never overwritten; seeding is recorded in the audit log.

The "Library exchange formats" data exchange was verified end-to-end: a new
round-trip test exports a fund with deliberately hostile data (Cyrillic,
XML-special characters, control characters, NULL fields, a `=SUM(…)`
formula title), re-parses every file with a strict XML parser and a
quote-aware CSV reader, and checks all values survive the round trip
(UNIMARC 606/700/995 structure, Dublin Core fields, JSON catalog, CSV BOM /
17 columns / formula-injection guard). No defects found — the exchange
formats work correctly.

## v1.66.0

**BG:** По молба на библиотекаря — в прозореца за нов документ редът
„Том / част · ISBN / ISSN · Страници · Език“ вече не дели ширината на равни
четвъртинки. „Том / част“ и „Страници“ побират по два-три знака, а полето за
ISBN носи и двата бутона („Търси“ и „SRU…“), затова оставаше притиснато:
измерено в Chromium, самото поле за въвеждане беше **103 px** — по-малко от
един пълен ISBN с тирета. Сега двете числови полета се свиват, а
освободеното място отива при ISBN: при обичайна ширина на прозореца полето
за въвеждане става **311 px** (три пъти повече), а „Том / част“ и „Страници“
падат от 231 на 121 px. Проверено на ширини от 700 до 1180 px — пълен
13-цифрен ISBN с тирета се вижда изцяло, а двата бутона не преливат при нито
една от тях.

Добавена и обща проверка (`test/views-regressions.test.js`): всеки клас за
решетка, ползван в изгледите, трябва да има правило в `style.css`. В този
CSS няма общо правило за `.grid` — всеки клас носи собствено `display:grid`,
затова изтрит или преименуван клас разсипва реда във вертикална колона тихо,
без грешка никъде. Проверено е, че тестът наистина пада при махане на класа.

**EN:** At the librarian's request — in the new-document window, the row
"Volume · ISBN/ISSN · Pages · Language" no longer splits the width into
equal quarters. "Volume" and "Pages" hold two or three characters, while the
ISBN field also carries both lookup buttons ("Търси" and "SRU…") and was left
cramped: measured in Chromium, the input itself was **103 px** — narrower
than a single hyphenated ISBN. The two numeric fields now shrink and the
freed space goes to ISBN: at a typical window width the input becomes
**311 px** (three times more), while Volume and Pages drop from 231 to
121 px. Verified at widths from 700 to 1180 px — a full 13-digit hyphenated
ISBN is fully visible and the two buttons never overflow at any of them.

Also added a general guard (`test/views-regressions.test.js`): every grid
class used in the views must have a rule in `style.css`. This CSS has no
shared `.grid` rule — each class carries its own `display:grid` — so a
deleted or renamed class collapses the row into a vertical column silently,
with no error anywhere. Verified the test does fail when the class is
removed.

## v1.65.0

**BG — осем поправки след цялостен одит за грешки и сривове.** Всяка е
проверена емпирично (истински Chromium за поведението на HTML парсера,
истинска SQLite база за заявките) и всяка е покрита с регресионен тест,
за който е проверено, че пада срещу стария код. Нито един от осемте
дефекта не идва от разбиването на `app.js` в v1.64.0 — всички са
по-стари.

**1. Падежите се изчисляваха с един ден по-рано, при всяко заемане.**
`handlers/calendar.js` четеше датата като `"…T00:00:00"` — тоест МЕСТНА
полунощ — а я записваше обратно през `toISOString()`, което е UTC. При
UTC+2/+3, тоест в България, където програмата реално работи, това връща
предишния ден и проверява грешния ден от седмицата: срокът за връщане
излизаше с ден по-рано, а падеж в събота се местеше НАЗАД в петък вместо
напред в понеделник. Същото засягаше и броенето на затворени дни в
наказанието за забава. Дефектът остана невидим, защото целият тестов
пакет се изпълняваше под `TZ=UTC`, където двете скàли съвпадат — под
`TZ=Europe/Sofia` собственият тест на хранилището падаше. Всички дати вече
се смятат изцяло в UTC (`T00:00:00Z`, `getUTCDay`, `setUTCDate`), а тестът
минава явно през пет часови зони от двете страни на UTC.

**2. Защитата на ЕГН/№ ЛК не можеше да бъде отключена — изобщо.**
`loadPdpBox()` вкарваше `<form id="pdpUnlockF">` в `#pdpBox`, който стоеше
вътре във `<form id="stF">`. Вложена `<form>` е грешка според алгоритъма за
парсване на HTML и таговете просто се ИЗХВЪРЛЯТ (полетата остават,
формата — не), затова `$('#pdpUnlockF')` беше `null` и бутонът „Отключи“
хвърляше `TypeError` без никакво съобщение. Библиотекарят въвежда паролата,
натиска бутона и не се случва нищо, а ЕГН/№ ЛК остават нечетими завинаги.
Картата вече стои извън главната форма — с което отпада и вторият
страничен ефект: въведената парола попадаше в `formData('#stF')` и пътуваше
към `settings:update`.

**3. Книга без попълнен „Отдел“ изчезваше от онлайн каталога.** Условието
беше `department != 'служебен'`, а в SQL сравнение с NULL дава NULL, не
истина — редът отпада. Полето не е задължително при въвеждане, затова това
ставаше тихо: книгата стои в инвентарната книга, но липсва в
`katalog.json`, в брояча „публикувани“ и при добавяне към витрина. И на
четирите места вече е `COALESCE(department,'')`.

**4. Недостъпна мрежова папка създаваше тихо нова, празна база.**
`resolveDbDir()` проверяваше дали настроената папка съществува и при
неуспех се връщаше към локалната, където веднага се създаваше празна база.
На екрана изглежда като пълна загуба на данни, а по-опасното идва после —
въведеното в тази база никога няма да се срещне с общата. Сега програмата
пита изрично: „Опитай отново“, „Работи с локална база“ (с ясно
предупреждение какво значи) или „Изход“. Решението живее в новия
`db-folder.js` без зависимост от Electron, за да е тестваемо.

**5. Квитанцията след плащане не се отпечатваше.** `savePayment()`
викаше `accountModal()` без `await` и веднага след това
`printReceiptLine()`, която търси реда в `window._ACC_LINES` — списък,
който `accountModal` тепърва щеше да презапише. Търсенето падаше в стария
списък, не намираше новия ред и функцията излизаше мълчаливо.

**6. Апостроф в име чупеше бутоните.** `esc()` вече превръща `'` в
`&#39;`, затова всяко `esc(x).replace(/'/g, …)` след него беше мъртъв код;
парсерът връща `&#39;` като истински апостроф точно преди тялото на
handler-а да се компилира, което го чупи със `SyntaxError`. Бутон до запис
с апостроф в името („Жана д'Арк“ — витрина, категория) или до резервно
копие с апостроф в пътя просто не правеше нищо. Нов помощник `jsq()` в
`core.js` екранира първо за JavaScript, чак после за HTML; проверен е през
истински Chromium, включително с `<script>`-подобни стойности.

**7. Колона „Състояние“ проваляше ЦЕЛИЯ внос.** В наследените таблици
(АБ, стар Excel) тази колона почти винаги описва физическото състояние на
екземпляра — „добро“, „скъсана корица“ — но се съпоставяше към
`books.status`, където тригерът допуска само четирите статуса. Резултат:
нула добавени реда при иначе напълно годни данни. Сега непозната стойност
не губи нито реда, нито информацията — статусът пада към „наличен“, а
оригиналният текст се дописва към забележката. Досегашният тест не го
хващаше, защото не прилагаше тригерите, докато `main.js` ги прилага при
всяко стартиране.

**8. Прекъснато възстановяване оставяше програмата без база.**
`performRestore` затваряше базата ПРЕДИ да копира резервното копие върху
активния файл; провал на копирането (пълен диск, прекъснат мрежов дял)
оставяше `db === null` и вероятно отрязан файл. Сега копието се записва
настрани, докато базата още работи, и чак тогава се затваря и се прави
преименуване — атомарна операция на едно и също устройство. При провал
предишната база се връща на място и се съобщава къде е предпазното копие.

**17 нови теста, общо 445, 0 провалени** — пакетът се пуска и под
`TZ=UTC`, и под `TZ=Europe/Sofia`. Нови файлове: `db-folder.js`,
`test/db-folder.test.js`, `test/views-regressions.test.js`.

**EN — eight fixes from a full audit for errors and crashes.** Each was
verified empirically (real Chromium for HTML-parser behaviour, a real
SQLite database for the queries) and each is covered by a regression test
that was checked to fail against the old code. None of the eight came from
the v1.64.0 `app.js` split — all predate it.

**1. Due dates were computed one day early, on every loan.**
`handlers/calendar.js` parsed dates as `"…T00:00:00"` (LOCAL midnight) but
formatted them back with `toISOString()` (UTC). At UTC+2/+3 — Bulgaria,
where the program actually runs — that returns the previous day and tests
the wrong weekday: due dates landed a day early, and a Saturday due date
moved BACKWARDS to Friday instead of forward to Monday. The same applied to
counting closed days in the overdue penalty. It stayed invisible because
the whole suite ran under `TZ=UTC`, where the two scales coincide; under
`TZ=Europe/Sofia` the repository's own test failed. All date arithmetic is
now UTC throughout, and the test explicitly sweeps five timezones on both
sides of UTC.

**2. The ЕГН / ID-card protection could never be unlocked.**
`loadPdpBox()` injected `<form id="pdpUnlockF">` into `#pdpBox`, which sat
inside `<form id="stF">`. A nested `<form>` is a parse error and the tag is
DROPPED (the fields survive, the form does not), so `$('#pdpUnlockF')` was
`null` and the "Unlock" button threw a `TypeError` with no visible message.
The card now lives outside the main form, which also stops the typed
password from being swept into `settings:update` by `formData('#stF')`.

**3. Books with an empty "department" vanished from the public catalog.**
`department != 'служебен'` yields NULL, not true, for a NULL department, so
the row drops out. The field is optional on entry, so this happened
silently. Now `COALESCE(department,'')` in all four places.

**4. An unreachable network folder silently created a new, empty
database.** `resolveDbDir()` fell back to the local default folder, where an
empty database was created on the spot — looking like total data loss, and
worse, inviting data entry that would never reach the shared database. The
program now asks explicitly (Retry / Work locally / Quit). The decision
lives in the new `db-folder.js`, free of Electron, so it is testable.

**5. The payment receipt was never printed.** `savePayment()` called the
async `accountModal()` without `await`, so `printReceiptLine()` searched the
pre-payment `_ACC_LINES` and silently found nothing.

**6. An apostrophe in a name broke the buttons.** `esc()` already turns `'`
into `&#39;`, making every following `esc(x).replace(/'/g, …)` dead code;
the parser turns `&#39;` back into a real apostrophe just before the handler
body is compiled, breaking it with a `SyntaxError`. New `jsq()` helper in
`core.js` escapes for JavaScript first, HTML second — verified in real
Chromium.

**7. A "Състояние" (condition) column failed the ENTIRE import.** In legacy
tables that column describes physical condition, but it mapped to
`books.status`, where the enum trigger allows only four values — zero rows
imported from otherwise perfectly good data. An unknown value now costs
neither the row nor the information: status falls back to "наличен" and the
original text is appended to the note.

**8. An interrupted restore left the program with no database.**
`performRestore` closed the database BEFORE copying over the active file.
The new copy is now staged beside it while the database is still open, and
only then closed and renamed (atomic on the same device); on failure the
previous database is put back.

**17 new tests, 445 total, 0 failing** — the suite runs under both `TZ=UTC`
and `TZ=Europe/Sofia`. New files: `db-folder.js`, `test/db-folder.test.js`,
`test/views-regressions.test.js`.

## v1.64.0

**BG:** Разбива бившия `src/app.js` (5441 реда, монолитен от самото начало на
Electron версията) на `src/views/*.js` — по един файл на раздел от
интерфейса, огледално на `handlers/*.js` в главния процес (Фаза 4). Тази
задача стоеше отложена изрично по избор на автора (предпочетена бе Фаза 5 —
документация — пред нея, когато последно бе предложена).

Механизъм: `src/index.html` зарежда всеки `views/*.js` файл като отделен
класически `<script>` таг (НЕ ES modules, без bundler) — класическите
`<script>` тагове споделят общ глобален лексикален обхват за `let`/`const`,
затова редът между повечето файлове е без значение. Едно изключение:
`views/bootstrap.js` (нов файл — съдържа `RENDERERS`, `route()` и
`window.addEventListener('hashchange', route)`, извадени от предишната обща
секция "Навигация", плюс истинския стартов код) трябва да е ПОСЛЕДНИЯТ
зареден файл — обяснено подробно в коментар в началото на самия файл и в
`docs/ARCHITECTURE.md`. Причината: `RENDERERS`-литералът прави еднократен,
незабавен прочит на ~23 имена на render-функции при самото си дефиниране —
безопасно в един монолитен файл (function hoisting важи за целия файл), но
не и през отделни `<script>` тагове (hoisting е само в рамките на всеки таг),
а стартовият код вика `route()` вътре в промис `.then()`, който браузърът
обработва като microtask веднага след текущия `<script>`, преди следващия —
ако не е последен, може да извика render-функция от файл, който още не се е
заредил.

Преди разбиването `src/app.js` нямаше НИКАКВО тестово покритие. Изграден е
`test/views-smoke.test.js` (4 теста) ПРЕДИ самото разбиване — зарежда
истинския `index.html` в jsdom, вмъква всеки `views/*.js` файл като реален
`<script>` елемент в точния ред от `index.html` (не през `window.eval()` —
`eval()` дава лъжливи "not defined" грешки, защото `let`/`const` в eval НЕ
се качват в споделения глобален обхват, за разлика от истински `<script>`
тагове), после рутира към всеки от над 20-те раздела в менюто и проверява
липса на изключение. Именно този safety net улови и находката за
`RENDERERS` по-горе, докато все още беше поправима евтино. `window.api` е
мокнат с generic "safe default" Proxy обект (връща себе си верижно за
произволна дълбочина, държи се като празен масив/0/'' при опит за
преобразуване) — над 150 различни `window.api.*` извиквания из файловете
правят ръчно моделиране на всяка форма данни непропорционално усилие за
smoke тест, чиято цел е да хване регресии от реда на файловете, не от
бизнес логиката.

**Разширен `test/build-files-coverage.test.js` (добавен в v1.63.0) с три
проверки за интерфейса** — при прилагането на това разбиване стана ясно, че
онзи тест пазеше само главния процес (`require()`), а интерфейсът се зарежда
през `<script src>` в `index.html` и затова оставаше извън обхвата му. Точно
това е класът бъг, който счупи v1.59.0 – v1.62.0, а сега файловете на
интерфейса станаха 39. Добавени: (1) всеки `<script>` от `index.html`
съществува и влиза в `build.files`; (2) всеки файл в `src/views/` реално се
зарежда от `index.html` (файл, забравен в `index.html`, е мъртъв раздел);
(3) `views/bootstrap.js` е последният зареден скрипт — единственото истинско
ограничение на реда, което дотогава се пазеше само от коментар. Всяка от
трите е проверена, че наистина пада при нарушение (местене на `bootstrap.js`
и добавяне на файл извън `index.html`), а не минава винаги.

Обновени: `docs/ARCHITECTURE.md` (нов раздел "Renderer процесът"),
`electron-app/README.md` (структурата на проекта, "как да добавя нова
таблица"), `db/enum-triggers.js` (препратки към новите файлове). `jsdom`
добавен като devDependency (само за теста, не се пакетира в `.exe`).
425 теста (421 + 4 нови), 0 провалени.

**EN:** Splits the former `src/app.js` (5441 lines, monolithic since the
Electron version's inception) into `src/views/*.js` — one file per UI
section, mirroring `handlers/*.js` in the main process (Phase 4). This work
had been explicitly deferred by the author's own choice (documentation —
Phase 5 — was preferred over it when last offered).

Mechanism: `src/index.html` loads each `views/*.js` file as a separate
classic `<script>` tag (no ES modules, no bundler) — classic `<script>` tags
share a common top-level lexical scope for `let`/`const`, so load order
between most files doesn't matter. One exception: `views/bootstrap.js` (new
file — holds `RENDERERS`, `route()`, and
`window.addEventListener('hashchange', route)`, extracted from the former
combined "Навигация" section, plus the real startup code) must be the LAST
file loaded — explained in full in a comment at the top of that file and in
`docs/ARCHITECTURE.md`. Reason: the `RENDERERS` object literal does a
one-time, immediate read of ~23 render-function names at the moment it's
defined — safe in one monolithic file (function hoisting spans the whole
file) but not across separate `<script>` tags (hoisting is per-tag only),
and the startup code calls `route()` inside a promise `.then()`, which the
browser processes as a microtask right after the current `<script>`, before
the next one — if not last, it could call a render function from a file
that hasn't loaded yet.

Before the split, `src/app.js` had NO test coverage whatsoever.
`test/views-smoke.test.js` (4 tests) was built BEFORE the split itself —
loads the real `index.html` in jsdom, inserts each `views/*.js` file as a
real `<script>` element in the exact order from `index.html` (not via
`window.eval()` — `eval()` gives false "not defined" errors, since
`let`/`const` inside eval do NOT get promoted to the shared global scope,
unlike real `<script>` tags), then routes to each of the 20+ menu sections
and checks for no exception. This exact safety net caught the `RENDERERS`
finding above while it was still cheap to fix. `window.api` is mocked with a
generic "safe default" Proxy object (chainable to any depth, behaves like an
empty array/0/'' when coerced) — over 150 distinct `window.api.*` calls
across the files would make hand-modeling every data shape disproportionate
effort for a smoke test whose goal is catching file-order regressions, not
business-logic bugs.

Updated: `docs/ARCHITECTURE.md` (new "Renderer process" section),
`electron-app/README.md` (project structure, "how to add a new table"),
`db/enum-triggers.js` (pointers to the new files). `jsdom` added as a
devDependency (test-only, not packaged into the `.exe`). 425 tests (421 +
4 new), 0 failing.

## v1.63.0

**BG — спешна поправка: програмата изобщо не стартираше след инсталиране
(v1.59.0 – v1.62.0).** Инсталираната програма падаше веднага при пускане с
`A JavaScript error occurred in the main process — Cannot find module
'./db/enum-triggers'`. Причина: v1.59.0 добави `db/enum-triggers.js` и
`main.js` го изисква при стартиране, но списъкът `build.files` в
`package.json` изброяваше от папката `db/` само `db/schema.sql` — затова
новият файл не влизаше в `app.asar` и липсваше на компютъра на
потребителя. Нито един от 418-те теста не хвана това, защото тестовете се
пускат от изходния код, където файлът очевидно съществува; счупен беше
само опакованият инсталатор. Поправено: `db/schema.sql` → `db/**/*`, така
че всеки бъдещ файл в `db/` влиза автоматично. По същия повод е добавен и
`icon.ico` — `main.js` го подава на прозореца (`BrowserWindow`), но и той
липсваше в списъка; това не чупеше нищо (Electron мълчаливо ползва иконата
по подразбиране), затова не е личало.

**Нов регресионен тест** `test/build-files-coverage.test.js` (3 теста, общо
421): обхожда реалните `require()` в `main.js`/`preload.js`/`handlers/*.js`
плюс файловете, четени по време на работа (`db/schema.sql`,
`src/mobile-template.html`, `src/index.html`, `icon.ico`), и проверява, че
всеки от тях е покрит от някой шаблон в `build.files`. Проверено е, че
тестът наистина пада със стария (счупен) списък и посочва точно виновния
файл — иначе не би пазил от нищо. Третият тест пази самия matcher от това
да почне да връща „покрито“ за всичко.

**EN — urgent fix: the installed program did not start at all (v1.59.0 –
v1.62.0).** It crashed immediately on launch with `Cannot find module
'./db/enum-triggers'`. Cause: v1.59.0 added `db/enum-triggers.js`, required
by `main.js` at startup, but the `build.files` list in `package.json`
included only `db/schema.sql` from the `db/` folder — so the new file never
made it into `app.asar`. None of the 418 tests caught this, because tests
run from the source tree where the file plainly exists; only the packaged
installer was broken. Fixed: `db/schema.sql` → `db/**/*`, so any future
file in `db/` is included automatically. The same audit found `icon.ico`
missing from the list as well — `main.js` passes it to `BrowserWindow`, but
its absence merely made Electron fall back to the default icon, so it never
surfaced.

**New regression test** `test/build-files-coverage.test.js` (3 tests, 421
total): walks the real `require()` calls across `main.js`/`preload.js`/
`handlers/*.js` plus the files read at runtime, and asserts each is covered
by some `build.files` pattern. Verified that the test does fail against the
old (broken) list and names the offending file — otherwise it would guard
nothing. A third test keeps the pattern matcher itself from silently
degrading into "everything matches".

## v1.62.0

**BG:** Довършва Фаза 5 (документация): физическо разделяне на
`electron-app/README.md` на два отделни файла по аудитория, вместо един
файл от 1308 реда с раздели, редуващи се между библиотекари и разработчици
(отбелязано като оставащо в бележките към `patches-batch8`/`patches-batch9`).
Новият `electron-app/README-bibliotekar.md` съдържа „Данни на библиотеката
(универсалност)“, „Цифров подпис и антивирусни програми“ и „Раздели“ —
всичко за библиотекари, без нужда да прелистват build/схема на базата
данни. `electron-app/README.md` остава чисто разработческият документ
(структура на проекта, инсталация, build, версии, автоматично обновяване,
език на инсталатора, схема на базата данни, „как да добавя…“ примери) с
обновено съдържание в началото, което сочи към новия файл. Обновени и
кръстосаните препратки в `README.md` (корен) и
`docs/naredba-3-karta.md`, които сочеха към раздели, преместени в новия
файл. Само документация — няма промяна в поведението на програмата.
418 теста, без промяна в броя.

**EN:** Completes Phase 5 (documentation): physically splits
`electron-app/README.md` into two separate files by audience, instead of
one 1308-line file with sections alternating between librarian- and
developer-facing content (flagged as remaining work in the
`patches-batch8`/`patches-batch9` notes). The new
`electron-app/README-bibliotekar.md` holds "Library data (universality)",
"Code signing and antivirus programs", and "Sections" — everything a
librarian needs, without wading through build/database-schema material.
`electron-app/README.md` is now the purely developer-facing document
(project structure, installation, build, versions, auto-update, installer
language, database schema, "how to add..." examples), with an updated
table of contents pointing to the new file. Cross-references in the root
`README.md` and `docs/naredba-3-karta.md` that pointed at sections now
living in the new file were updated accordingly. Documentation only — no
behavior change. 418 tests, no change in count.

## v1.61.0

**BG:** Изравнява лицензионната формулировка навсякъде към
**GPL-3.0-or-later** — решение, взето от автора, след разминаване, отбелязано
при писането на документацията (Фаза 5): `package.json` → `"license"` вече
отдавна декларираше `"GPL-3.0-or-later"`, докато README текстовете, кредитния
надпис в самата програма и `package.json` → `"copyright"` говореха само за
„GPL-3.0“ (без „or later“) — реално разминаване в избора на лиценз, не само в
текста. Поправено: `electron-app/README.md` (пет места, плюс нова изрична
бележка „This program is free software...“ по образеца на GPL), кредитният
надпис в програмата (`src/app.js` → `APP_CREDIT_TEXT`, вижда се долу вляво в
менюто и в „Настройки“), и `package.json` → `"copyright"`.
`LICENSE.bg.md` НЕ е пипнат — той е превод на самия текст на GPL версия 3 и
остава коректен независимо от избора „или по-нова версия“, който е решение
на носителя на авторските права, не свойство на самия текст на лиценза.
Няма промяна в поведението на програмата — само текст.

**EN:** Aligns the license wording everywhere to **GPL-3.0-or-later** — a
decision made by the author, after a mismatch flagged while writing the
documentation (Phase 5): `package.json` → `"license"` had long declared
`"GPL-3.0-or-later"`, while the README prose, the in-app credit line, and
`package.json` → `"copyright"` all said only "GPL-3.0" (without "or later")
— a real mismatch in the license election itself, not just wording. Fixed:
`electron-app/README.md` (five spots, plus a new explicit "This program is
free software..." notice following the standard GPL template), the in-app
credit text (`src/app.js` → `APP_CREDIT_TEXT`, shown bottom-left in the nav
and in "Settings"), and `package.json` → `"copyright"`. `LICENSE.bg.md` was
NOT touched — it is a translation of the GPL version 3 text itself and
remains accurate regardless of the "or later" election, which is the
copyright holder's choice, not a property of the license text. No behavior
change — text only.

## v1.60.0

**BG:** Отделен bug-fix commit (както беше препоръчано в бележките към
v1.58.0/`patches-batch6`): поправя стария бъг във вноса на данни от други
системи (`import:run`, `handlers/data-import.js`). При по-задълбочена
проверка на всичките 28 полета от `BOOK_FIELDS` срещу payload литерала се
оказа, че липсват НЕ едно, а **три** полета — `permanent_location`,
`status_date` и `cn_sort` — само първото (по реда в `BOOK_FIELDS`) стигаше
до съобщението `Missing named parameter`, докато не се поправеше;
поправянето само на `permanent_location` би довело до същата грешка на
следващото липсващо поле. Резултатът досега: better-sqlite3 хвърляше тази
грешка за ВСЕКИ ред при всеки внос — функцията "Приемане на данни от
други системи" не е работила изобщо, откакто `permanent_location` е
добавено към `BOOK_FIELDS`. Поправка: `permanent_location` е `null`
(незадължително поле, огледало `bookPayload()` в `handlers/books.js` за
нов запис), `status_date` е днешна дата (`today()`, вече подаван като
зависимост от `main.js`), `cn_sort` се смята от сигнатурата чрез
`cnSortKey()` (също подадена зависимост), ако е налична. Тестът, който
преди документираше счупеното поведение
(`test/handlers-data-import.test.js`), сега е регресионен тест, който
проверява, че редът реално се записва с очакваните стойности. Общо 418
теста (без промяна в броя — старите два теста са заменени, не добавени).

**EN:** A dedicated bug-fix commit (as recommended in the v1.58.0/
`patches-batch6` notes): fixes the long-standing data-import bug
(`import:run`, `handlers/data-import.js`). A closer check of all 28
fields in `BOOK_FIELDS` against the payload literal found that NOT one
but **three** fields were missing — `permanent_location`, `status_date`,
and `cn_sort` — only the first (by `BOOK_FIELDS` order) ever surfaced in
the `Missing named parameter` message, so fixing only
`permanent_location` would have hit the same error on the next missing
field. The result until now: better-sqlite3 threw this error for EVERY
row on every import — the "data import from other systems" feature had
not worked at all since `permanent_location` was added to `BOOK_FIELDS`.
Fix: `permanent_location` is `null` (an optional field, mirroring
`bookPayload()` in `handlers/books.js` for a new record), `status_date` is
today's date (`today()`, now passed in as a dependency from `main.js`),
and `cn_sort` is computed from the call number via `cnSortKey()` (also a
passed-in dependency) when available. The test that used to document the
broken behavior (`test/handlers-data-import.test.js`) is now a regression
test verifying the row is actually inserted with the expected values. 418
tests total (unchanged count — the two old tests were replaced, not
added to).

## v1.59.0

**BG:** Последната точка от "евтините поправки" на Фаза 4 анализа:
"CHECK/authority на enum-подобните TEXT колони". Истински SQLite `CHECK`
constraint не може да се добави с `ALTER TABLE` към съществуваща таблица —
изисква пълно пресъздаване (нова таблица + копиране на данните + `DROP` +
`RENAME`), рисковано върху вече работеща база с непозната „мръсна“
история (същата причина, поради която v4 нарочно НЕ сложи `UNIQUE` на
`books.barcode`). Затова тук — по образец на вече съществуващия
`trg_loans_capacity` в `db/schema.sql` — нов модул `db/enum-triggers.js`
(споделен и от миграцията, и от тестовете, по образец на
`BOOKS_FTS_SETUP_SQL`) добавя само `BEFORE INSERT`/`UPDATE` тригери, които
ограничават единствено БЪДЕЩИ записи; нищо съществуващо не се пипа.
Приложено (миграция v5) за 16 колони в 11 таблици: `books.status`,
`readers.status`, `holds.status`, `suggestions.status`,
`account_lines.kind`, `mzs_requests.direction/status`,
`links.from_kind/to_kind`, `analytics.source_kind`, `chronicle.category`,
`acquisitions.how`, `events.kind`, `notice_log.channel`,
`housebound_profiles.frequency`, `periodicals.freq`. Всеки списък
стойности е извлечен от истинския избор в `src/app.js`, НЕ от
коментарите в `db/schema.sql` — двете вече се бяха разминали на две
места: `books.status` в коментара нямаше „отчислен“ (задава се от
`handlers/deaccession-acts.js`), а `chronicle.category` в коментара нямаше
„юбилей“ (`CHR_CATS` в `src/app.js`). Нарочно ИЗКЛЮЧЕНИ (не са рутинен
fixed enum): `readers.category` (обвързана с редактируемата от
библиотекаря `circulation_rules.category`; `handlers/gdpr.js` пише
буквално „—“ за анонимизирания служебен читател), `books.department`/
`language` и `periodicals.department` (управляват се от
`authorised_values`, разширяема номенклатура), `inventory_sessions.scope`
(обикновено текстово поле). Нов тест: `test/db-enum-triggers.test.js` (6
теста, покриват всички 16 колони) — общо 418 теста (бяха 412).

**EN:** The last item from Phase 4's "cheap fixes" analysis:
"CHECK/authority on enum-like TEXT columns". A real SQLite `CHECK`
constraint can't be added to an existing table via `ALTER TABLE` — it
requires a full table rebuild (new table + copy data + `DROP` +
`RENAME`), risky on a live database with unknown "dirty" legacy history
(the same reason v4 deliberately did NOT add a `UNIQUE` constraint on
`books.barcode`). So, following the existing `trg_loans_capacity` pattern
in `db/schema.sql`, a new module `db/enum-triggers.js` (shared by both the
migration and the tests, the same reuse pattern as
`BOOKS_FTS_SETUP_SQL`) adds only `BEFORE INSERT`/`UPDATE` triggers that
constrain only FUTURE writes; nothing existing is touched. Applied
(migration v5) to 16 columns across 11 tables: `books.status`,
`readers.status`, `holds.status`, `suggestions.status`,
`account_lines.kind`, `mzs_requests.direction/status`,
`links.from_kind/to_kind`, `analytics.source_kind`, `chronicle.category`,
`acquisitions.how`, `events.kind`, `notice_log.channel`,
`housebound_profiles.frequency`, `periodicals.freq`. Every value list was
extracted from the real choices in `src/app.js`, NOT from the comments in
`db/schema.sql` — the two had already drifted apart in two places:
`books.status`'s comment was missing `"отчислен"` (set by
`handlers/deaccession-acts.js`), and `chronicle.category`'s comment was
missing `"юбилей"` (`CHR_CATS` in `src/app.js`). Deliberately EXCLUDED
(not a routine fixed enum): `readers.category` (tied to the
librarian-editable `circulation_rules.category`; `handlers/gdpr.js`
writes the literal `"—"` for the anonymised placeholder reader),
`books.department`/`language` and `periodicals.department` (driven by
`authorised_values`, an extensible nomenclature), `inventory_sessions.scope`
(a plain text field). New test file: `test/db-enum-triggers.test.js` (6
tests, covering all 16 columns) — 418 tests total (up from 412).

## v1.58.0

**BG:** Завършва разбиването на `main.js` по домейни (Фаза 4, стъпка 36 —
последната планирана партида): "Приемане на данни от други системи" (стар
АБ/iLib/Excel внос) е изнесено в `handlers/data-import.js`
(`import:load/choose/run`, вътрешно ползва `require('../importers')` пряко,
както при `backup-crypto` в `handlers/backup.js`); "Мобилно сканиране"
(страница за телефон вместо RFID четец) — в `handlers/mobile.js`
(`mobile:generate`, `inventorySessions:importScans`); "Помощ срещу
антивирусни блокировки" (генериране на `.bat` с изключения за Windows
Defender) — в `handlers/security-exclusions.js`
(`security:exclusionInfo/writeExclusionScript`). И трите модула четат
`BOOK_FIELDS` по референция от по-рано извадения `handlers/books.js`. IPC
поведението е напълно непроменено. Нови тестове:
`test/handlers-data-import.test.js` (8), `test/handlers-mobile.test.js` (6),
`test/handlers-security-exclusions.test.js` (6) — общо 412 теста (бяха
392).

С това `main.js` вече съдържа само трайна инфраструктура, а не отделни
домейни: жизненият цикъл на приложението (`app.whenReady`,
`window-all-closed`, `app:setUser/getUser/getVersion/
checkForUpdates/installUpdate/openLogsFolder`), автообновяването,
инициализацията/миграциите на базата данни (`initDb`, `ensureColumns`,
`MIGRATIONS`), `createWindow()`, помощните функции `run`/`logAudit`/
`diffFields`/`friendlyDbError`, както и вече установените изключения от
общото правило за преместване, поддържани заради TDZ капана:
`logEvent`, `scheduleCatalogWrite`/`flushCatalogWrite`/`buildCatalogPayload`
и `settings:noticeDefaults`. С това Фаза 4 (разбиването на монолита
`main.js` на модули по домейн под `handlers/`) е завършена.

**ВАЖНО — открит стар бъг, НЕ въведен от това разбиване:** докато пишех
тестовете за `import:run`, установих (и потвърдих чрез `git log -p --
follow -S"permanent_location"`), че полето `permanent_location` е добавено
към `BOOK_FIELDS` в по-стар commit, но обектът с данните за внос никога не
е бил обновен да го включва. Резултатът: SQL заявката за вмъкване очаква
именуван параметър `permanent_location`, който липсва — better-sqlite3
хвърля грешка `Missing named parameter "permanent_location"` за ВСЕКИ ред
при всеки внос, тихо прихваната от try/catch на реда и записана като
грешка за него. С други думи функцията "Приемане на данни от други
системи" не работи изобщо от момента на добавянето на това поле. По
правилото "без промяна на поведението по време на механично изнасяне" не
го поправих тук — запазих го точно както си е, с подробен коментар в
`test/handlers-data-import.test.js`, документиращ бъга. Нужен е отделен,
самостоятелен commit само за тази поправка.

**EN:** Completes splitting `main.js` by domain (Phase 4, step 36 — the
last planned batch): "data import from other systems" (legacy АБ/iLib/
Excel import) moves to `handlers/data-import.js`
(`import:load/choose/run`, internally `require('../importers')` directly,
same pattern as `backup-crypto` in `handlers/backup.js`); "mobile
scanning" (a phone page instead of an RFID reader) moves to
`handlers/mobile.js` (`mobile:generate`, `inventorySessions:importScans`);
"antivirus exclusion help" (generates a `.bat` with Windows Defender
exclusions) moves to `handlers/security-exclusions.js`
(`security:exclusionInfo/writeExclusionScript`). All three modules read
`BOOK_FIELDS` by reference from the earlier-extracted `handlers/books.js`.
IPC behavior is fully unchanged. New test files:
`test/handlers-data-import.test.js` (8), `test/handlers-mobile.test.js`
(6), `test/handlers-security-exclusions.test.js` (6) — 412 tests total (up
from 392).

With this, `main.js` now holds only permanent infrastructure, not
individual domains: app lifecycle (`app.whenReady`, `window-all-closed`,
`app:setUser/getUser/getVersion/checkForUpdates/installUpdate/
openLogsFolder`), auto-update, database init/migrations (`initDb`,
`ensureColumns`, `MIGRATIONS`), `createWindow()`, the shared helpers
`run`/`logAudit`/`diffFields`/`friendlyDbError`, and the already-
established exceptions to the move-everything rule kept in place because
of the TDZ hazard: `logEvent`, `scheduleCatalogWrite`/
`flushCatalogWrite`/`buildCatalogPayload`, and `settings:noticeDefaults`.
With this, Phase 4 (splitting the `main.js` monolith into per-domain
modules under `handlers/`) is complete.

**IMPORTANT — pre-existing bug found, NOT introduced by this split:**
while writing tests for `import:run`, I found (and confirmed via `git log
-p --follow -S"permanent_location"`) that `permanent_location` was added
to `BOOK_FIELDS` in an older commit, but the import payload object was
never updated to include it. Result: the INSERT statement expects a named
parameter `permanent_location` that's missing — better-sqlite3 throws
`Missing named parameter "permanent_location"` for EVERY row on every
import, silently caught by that row's try/catch and recorded as a
per-line error. In other words, the "data import from other systems"
feature has not worked at all since that field was added. Per the "no
behavior change during mechanical extraction" rule, I did not fix it here
— preserved exactly as-is, with a detailed comment in
`test/handlers-data-import.test.js` documenting the bug. A separate,
dedicated commit is needed just for that fix.

## v1.57.0

**BG:** Продължава разбиването на `main.js` след "големите пет" (Фаза 4,
стъпка 35): "Защита на лични данни: ЕГН/№ ЛК" (обща парола, AES-256-GCM) е
изнесено в `handlers/pdp.js` — 5 handler-а: `pdp:status/setup/unlock/lock/
changePassword`. `maskReaderRow`/`maskReaderRows`/`preparePiiForWrite` се
връщат обратно към `main.js`, защото `handlers/readers.js` (извадено
по-рано) вече ги ползва по референция. `PDP_KEY` (ключът, отключен само за
текущата сесия на процеса, никога на диск) остава изцяло вътрешно състояние
на новия модул. Премахнат е и неизползваният вече `const pii = require(...)`
в горната част на `main.js`. IPC поведението е напълно непроменено. Нов
тест: `test/handlers-pdp.test.js` (11 теста) — общо 392 теста (бяха 381).

**EN:** Continues splitting `main.js` past the "big five" (Phase 4, step
35): the "personal data protection: EGN/ID card number" domain (shared
password, AES-256-GCM) moves to `handlers/pdp.js` — 5 handlers:
`pdp:status/setup/unlock/lock/changePassword`. `maskReaderRow`/
`maskReaderRows`/`preparePiiForWrite` are returned back to `main.js`, since
`handlers/readers.js` (extracted earlier) already depends on them by
reference. `PDP_KEY` (the key, unlocked only for the current process
session, never written to disk) stays entirely internal to the new module.
Also removed the now-unused `const pii = require(...)` near the top of
`main.js`. IPC behavior is fully unchanged. New test file
`test/handlers-pdp.test.js` (11 tests) — 392 tests total (up from 381).

## v1.56.0

**BG:** Продължава разбиването на `main.js` (Фаза 4, стъпка 34 — последният
от "големите пет"): "Книги" (фондът) и вложеният в същата секция "Лимит на
броя записи" са изнесени в `handlers/books.js` — 9 handler-а
(`books:list/get/byBarcode/create/update/delete/bulkUpdate/addCheck/checks`)
плюс `limits:usage/update`. `BOOK_SELECT`/`BOOK_FIELDS`/`checkRecordLimit` се
връщат обратно към `main.js`, защото по-рано извадени модули
(`acquisitions.js`, `deaccession-acts.js`, `loans.js`, `catalog.js`,
`readers.js`) вече ги ползват по пряка референция в обект, подаден на техния
`require()`, изпълнен СЛЕД мястото на `handlers/books.js` — същият модел на
връщане напред, установен за `LOAN_SELECT`/`firstActiveHold`. IPC
поведението е напълно непроменено. Нов тест: `test/handlers-books.test.js`
(11 теста) — общо 381 теста (бяха 370).

С това всичките "големи пет" (заемания, каталог, справки, настройки, книги)
и всички по-малки домейни от първоначалния план са извадени от `main.js` —
остават само дневникът/краеведските модули (вече извадени в предишни
версии), внасянето от други системи и мобилният импорт на сканирано (виж
статуса на Фаза 4 в предишните записи).

**EN:** Continues splitting `main.js` (Phase 4, step 34 — the last of the
"big five"): the "books" (fund) domain, along with the "record count limit"
sub-section nested in the same block, moves to `handlers/books.js` — 9
handlers (`books:list/get/byBarcode/create/update/delete/bulkUpdate/
addCheck/checks`) plus `limits:usage/update`. `BOOK_SELECT`/`BOOK_FIELDS`/
`checkRecordLimit` are returned back to `main.js`, since previously
extracted modules (`acquisitions.js`, `deaccession-acts.js`, `loans.js`,
`catalog.js`, `readers.js`) already depend on them by direct reference in
an object passed to their `require()`, which runs AFTER
`handlers/books.js`'s position — the same forward-return pattern already
established for `LOAN_SELECT`/`firstActiveHold`. IPC behavior is fully
unchanged. New test file `test/handlers-books.test.js` (11 tests) — 381
tests total (up from 370).

With this, all of the "big five" (loans, catalog, reports, settings, books)
and every smaller domain from the original plan have been extracted from
`main.js` — what remains is the journal/local-history cluster (already
extracted in earlier versions), data import from other systems, and the
mobile phone-scan import (see the Phase 4 status in earlier entries).

## v1.55.0

**BG:** Продължава разбиването на `main.js` (Фаза 4, стъпка 33, един от
"големите пет"): "Настройки" (без шаблоните за напомняне по подразбиране)
е изнесено в `handlers/settings.js` — 7 handler-а: `settings:get/update/
updateNotices/updateLabelFormat/chooseLogo/clearLogo/updateTheme`.
`settings:noticeDefaults` умишлено ОСТАВА в `main.js`: чете
`DEFAULT_NOTICE_*`/`NOTICE_PLACEHOLDERS`, върнати от `handlers/notices.js`,
чийто `require()` стои по-нататък в `main.js` от мястото на
`handlers/settings.js` — преместването му би било същият TDZ капан като при
`logEvent`. `LOGO_MIME`/`LOCAL_PHOTO_MAX_BYTES` се връщат обратно към
`main.js`, защото `handlers/local-photo.js` (require()-нат по-нататък) вече
ги ползва по референция. IPC поведението е напълно непроменено. Нов тест:
`test/handlers-settings.test.js` (10 теста) — общо 370 теста (бяха 360).

**EN:** Continues splitting `main.js` (Phase 4, step 33, one of the "big
five"): the "settings" domain (excluding the default reminder templates)
moves to `handlers/settings.js` — 7 handlers: `settings:get/update/
updateNotices/updateLabelFormat/chooseLogo/clearLogo/updateTheme`.
`settings:noticeDefaults` deliberately STAYS in `main.js`: it reads
`DEFAULT_NOTICE_*`/`NOTICE_PLACEHOLDERS` returned from `handlers/notices.js`,
whose `require()` sits further down in `main.js` than
`handlers/settings.js` — moving it would hit the same TDZ trap as
`logEvent`. `LOGO_MIME`/`LOCAL_PHOTO_MAX_BYTES` are returned back to
`main.js` since `handlers/local-photo.js` (required further down) already
depends on them by reference. IPC behavior is fully unchanged. New test
file `test/handlers-settings.test.js` (10 tests) — 370 tests total (up
from 360).

## v1.54.0

**BG:** Продължава разбиването на `main.js` (Фаза 4, стъпка 32, един от
"големите пет"): "Онлайн каталог" (публикуване през GitHub) и "Експорт в
библиотечни формати" (UNIMARC/MARCXML, Dublin Core) са изнесени в
`handlers/catalog.js` — 11 handler-а: `catalog:status/remoteCheck/updateGh/
chooseFolder/disconnectFolder/gitPublishNow/writeNow/exportMarc/exportDc/
export/exportCsv`. `scheduleCatalogWrite`/`flushCatalogWrite`/
`buildCatalogPayload` умишлено ОСТАВАТ hoisted в `main.js` (по същата
причина като `logEvent`): по-рано извадени модули (`deaccession-acts.js`,
`loans.js`) вече ги ползват по пряка референция в обект, подаден на техния
`require()`, изпълнен преди мястото на `handlers/catalog.js` — преместването
им би било същият TDZ капан. `startAutoPushTimer`/`stopAutoPushTimer` (нова
функция, заменя пряката работа с `AUTO_PUSH_TIMER` в `window-all-closed`) се
връщат обратно към `main.js`, защото се викат само вътре в отложени
callback-и (`app.whenReady()`/`window-all-closed`) — редът там няма
значение. IPC поведението е напълно непроменено. Нов тестов файл
`test/handlers-catalog.test.js` (17 теста, с фалшив `execFile`, за да не
зависи от инсталиран git/мрежа) — общо 360 теста (бяха 343).

**EN:** Continues splitting `main.js` (Phase 4, step 32, one of the "big
five"): the "online catalog" (GitHub publishing) and "library format
exports" (UNIMARC/MARCXML, Dublin Core) domains move to
`handlers/catalog.js` — 11 handlers: `catalog:status/remoteCheck/updateGh/
chooseFolder/disconnectFolder/gitPublishNow/writeNow/exportMarc/exportDc/
export/exportCsv`. `scheduleCatalogWrite`/`flushCatalogWrite`/
`buildCatalogPayload` deliberately STAY hoisted in `main.js` (same reason as
`logEvent`): previously extracted modules (`deaccession-acts.js`,
`loans.js`) already depend on them by direct reference in an object passed
to their `require()`, which runs before `handlers/catalog.js`'s position —
moving them would hit the same TDZ trap. `startAutoPushTimer`/
`stopAutoPushTimer` (a new function replacing direct `AUTO_PUSH_TIMER`
manipulation in `window-all-closed`) are returned back to `main.js`, since
they're only invoked inside deferred callbacks (`app.whenReady()`/
`window-all-closed`) — load order there doesn't matter. IPC behavior is
fully unchanged. New test file `test/handlers-catalog.test.js` (17 tests,
using a fake `execFile` so tests don't depend on installed git/network) —
360 tests total (up from 343).

## v1.53.0

**BG:** Продължава разбиването на `main.js` (Фаза 4, стъпка 31): краеведският
клъстер "аналитично описание, персоналии, летопис, снимки, връзки" е изваден
в пет отделни модула — `handlers/analytics.js`, `handlers/persons.js`,
`handlers/chronicle.js`, `handlers/local-photo.js`, `handlers/links.js`.
Всеки подмодул е самостоятелен: `linkLabel()` в `links.js` чете направо от
съответните таблици по `getDb()`, без препратки към другите извадени
модули. `local-photo.js` получава `mainWindow` през `getMainWindow()` getter
(както `handlers/backup.js`) и `LOGO_MIME`/`LOCAL_PHOTO_MAX_BYTES` — стойности,
дефинирани по-рано в `main.js` (при логото на читалището), подадени по
референция. IPC поведението е напълно непроменено. Нови тестови файлове:
`test/handlers-analytics.test.js` (6), `test/handlers-persons.test.js` (5),
`test/handlers-chronicle.test.js` (6), `test/handlers-local-photo.test.js` (7),
`test/handlers-links.test.js` (7) — общо 343 теста (бяха 312).

**EN:** Continues splitting `main.js` (Phase 4, step 31): the local-history
("краеведски") cluster — analytical description, persons, chronicle,
photos, and cross-links — moves into five separate modules —
`handlers/analytics.js`, `handlers/persons.js`, `handlers/chronicle.js`,
`handlers/local-photo.js`, `handlers/links.js`. Each submodule is
self-contained: `linkLabel()` in `links.js` reads directly from the
relevant tables via `getDb()`, with no cross-references to the other
extracted modules. `local-photo.js` receives `mainWindow` through a
`getMainWindow()` getter (same pattern as `handlers/backup.js`) and
`LOGO_MIME`/`LOCAL_PHOTO_MAX_BYTES` — values defined earlier in `main.js`
(for the institution's logo) — passed by reference. IPC behavior is fully
unchanged. New test files: `test/handlers-analytics.test.js` (6),
`test/handlers-persons.test.js` (5), `test/handlers-chronicle.test.js` (6),
`test/handlers-local-photo.test.js` (7), `test/handlers-links.test.js` (7) —
343 tests total (up from 312).

## v1.52.0

**BG:** Продължава разбиването на `main.js` на модули по домейн (Фаза 4,
стъпка 30): "Дневник на библиотеката" (Раздел А/Б) е изваден в
`handlers/dnevnik.js` — `dnevnik:getMonth`, `dnevnik:saveDay`,
`dnevnik:suggest` (с таблиците за съпоставяне вид/език/УДК/възраст) и
`dnevnik:exportCsv`. `dnevnikSumRow` (годишните/месечните тотали) се връща
обратно към `main.js`, защото `handlers/stats.js` (изваден в предишна
версия) вече го ползва по референция за готовата справка "Годишен
статистически отчет" — редът на зареждане в `main.js` е запазен така, че
константата вече да е присвоена, преди `stats.js` да я поиска. IPC
поведението е напълно непроменено. Нов тестов файл
`test/handlers-dnevnik.test.js` (8 теста) — общо 312 теста (бяха 304).

**EN:** Continues splitting `main.js` into per-domain modules (Phase 4, step
30): the "library journal" (Section A/B) domain moves to
`handlers/dnevnik.js` — `dnevnik:getMonth`, `dnevnik:saveDay`,
`dnevnik:suggest` (with its type/language/UDK/age lookup tables), and
`dnevnik:exportCsv`. `dnevnikSumRow` (the month/year-to-date totals
function) is returned back to `main.js`, since `handlers/stats.js`
(extracted in a previous version) already depends on it by reference for
the "annual statistical report" built-in report — load order in `main.js`
is preserved so the constant is assigned before `stats.js` needs it. IPC
behavior is fully unchanged. New test file `test/handlers-dnevnik.test.js`
(8 tests) — 312 tests total (up from 304).

## v1.51.0

**Промени — двайсет и девети извлечен домейн от main.js (Фаза 4, стъпка 29), без промяна в поведението:**
- "Справки и статистика" + "Готови справки" (8 IPC канала: stats:report,
  reports:list/run) изведени в `handlers/stats.js`. Зависи от `value`
  (стабилна функция в main.js) и `dnevnikSumRow` (hoisted function
  declaration от все още неизвадения домейн "Дневник на библиотеката") —
  и двете по референция.
- IPC поведението непроменено. Нов тестови файл (10 нови теста, общо 304).

**Changes — twenty-ninth domain extracted from main.js (Phase 4, step 29), no behavior change:**
- "Statistics and reports" (8 IPC channels: stats:report, reports:list/run)
  extracted into `handlers/stats.js`. Depends on `value` (a stable
  function in main.js) and `dnevnikSumRow` (a hoisted function declaration
  from the still-unextracted "Library journal" domain) — both by
  reference.
- IPC behavior unchanged. New test file (10 new tests, 304 total).

## v1.50.0

**Промени — три извлечени домейна от main.js (Фаза 4, стъпка 28), без промяна в поведението:**
- "Одитна следа" (audit:list) изведени в `handlers/audit.js`.
- "История на търсенията" (searchHistory:log/suggest) изведени в
  `handlers/search-history.js`. `getCurrentUser` е getter (по същия модел
  като getDb/setDb), тъй като `CURRENT_USER` е мутируемо `let` в main.js,
  сменяно от `app:setUser`.
- "Посещения" (visits:add) изведени в `handlers/visits.js`.
- Три самостоятелни, малки домейна — без връзка помежду си, обединени в
  едно издание.
- IPC поведението непроменено. Три нови тестови файла (12 нови теста, общо 294).

**Changes — three domains extracted from main.js (Phase 4, step 28), no behavior change:**
- "Audit trail" (audit:list) extracted into `handlers/audit.js`.
- "Search history" (searchHistory:log/suggest) extracted into
  `handlers/search-history.js`. `getCurrentUser` is a getter (same pattern
  as getDb/setDb), since `CURRENT_USER` is a mutable `let` in main.js,
  changed by `app:setUser`.
- "Visits" (visits:add) extracted into `handlers/visits.js`.
- Three independent, small domains — unrelated to each other, bundled into
  one release.
- IPC behavior unchanged. Three new test files (12 new tests, 294 total).

## v1.49.0

**Промени — двайсет и шести извлечен домейн от main.js (Фаза 4, стъпка 27), без промяна в поведението:**
- "МЗС" (междубиблиотечно заемане — 5 IPC канала: mzs:list/nextNo/create/
  update/delete) изведени в `handlers/mzs.js`. Зависи само от `getDb`,
  `run`, `logAudit`, `yearOf`.
- IPC поведението непроменено. Нов тестови файл (6 нови теста, общо 282).

**Changes — twenty-sixth domain extracted from main.js (Phase 4, step 27), no behavior change:**
- "MZS" (inter-library loan — 5 IPC channels: mzs:list/nextNo/create/
  update/delete) extracted into `handlers/mzs.js`. Depends only on
  `getDb`, `run`, `logAudit`, `yearOf`.
- IPC behavior unchanged. New test file (6 new tests, 282 total).

## v1.48.0

**Промени — двайсет и пети извлечен домейн от main.js (Фаза 4, стъпка 26), без промяна в поведението:**
- "Периодика" (7 IPC канала: periodicals:list/get/create/update/delete,
  periodicalIssues:add/delete) изведени в `handlers/periodicals.js`.
  Зависи само от `getDb`, `run`, `logAudit`, `today`.
- IPC поведението непроменено. Нов тестови файл (10 нови теста, общо 276).

**Changes — twenty-fifth domain extracted from main.js (Phase 4, step 26), no behavior change:**
- "Periodicals" (7 IPC channels: periodicals:list/get/create/update/
  delete, periodicalIssues:add/delete) extracted into
  `handlers/periodicals.js`. Depends only on `getDb`, `run`, `logAudit`,
  `today`.
- IPC behavior unchanged. New test file (10 new tests, 276 total).

## v1.47.0

**Промени — двайсет и четвърти извлечен домейн от main.js (Фаза 4, стъпка 25), без промяна в поведението:**
- "Просрочени: напомняния" (3 IPC канала: loans:reminders/mailto,
  notices:log) изведени в `handlers/notices.js`. Зависи от `LOAN_SELECT`
  (loans.js), `EUR_RATE` (по стойност), `isValidEmail` (стабилен модулен
  export от `security-utils.js`), `shell` (Electron) и `today`.
- `DEFAULT_NOTICE_SUBJECT`/`DEFAULT_NOTICE_BODY`/`DEFAULT_NOTICE_SMS`/
  `NOTICE_PLACEHOLDERS` се връщат обратно към main.js (по същия модел като
  LOAN_SELECT/circRule), защото ги ползва все още неизвадената "Настройки"
  (`settings:noticeDefaults`).
- IPC поведението непроменено. Нов тестови файл (7 нови теста, общо 266).

**Changes — twenty-fourth domain extracted from main.js (Phase 4, step 25), no behavior change:**
- "Overdue reminders" (3 IPC channels: loans:reminders/mailto,
  notices:log) extracted into `handlers/notices.js`. Depends on
  `LOAN_SELECT` (loans.js), `EUR_RATE` (by value), `isValidEmail` (a stable
  module export from `security-utils.js`), `shell` (Electron), and `today`.
- `DEFAULT_NOTICE_SUBJECT`/`DEFAULT_NOTICE_BODY`/`DEFAULT_NOTICE_SMS`/
  `NOTICE_PLACEHOLDERS` are returned back to main.js (same pattern as
  LOAN_SELECT/circRule), since the still-unextracted "Settings" domain
  depends on them (`settings:noticeDefaults`).
- IPC behavior unchanged. New test file (7 new tests, 266 total).

## v1.46.0

**Промени — двайсет и трети извлечен домейн от main.js (Фаза 4, стъпка 24), без промяна в поведението:**
- "Инвентаризация" (6 IPC канала: inventorySessions:list/requirement/
  start/get/scan/close) изведени в `handlers/inventory-sessions.js`.
  Зависи от `pctRequired`/`naturalLoss` (стабилни function declarations в
  main.js) и getDb/run/logAudit.
- `inventorySessions:importScans` (внасяне на сканирано с телефон) остава
  засега в main.js — физически принадлежи към отделна секция за мобилно
  сканиране, не към основния маркер "Инвентаризация"; ще се изведе с
  бъдещия домейн "mobile".
- IPC поведението непроменено. Нов тестови файл (8 нови теста, общо 259).

**Changes — twenty-third domain extracted from main.js (Phase 4, step 24), no behavior change:**
- "Inventory sessions" (6 IPC channels: inventorySessions:list/
  requirement/start/get/scan/close) extracted into
  `handlers/inventory-sessions.js`. Depends on `pctRequired`/`naturalLoss`
  (stable function declarations in main.js) and getDb/run/logAudit.
- `inventorySessions:importScans` (importing phone-scanned codes) stays in
  main.js for now — it physically belongs to a separate mobile-scanning
  section, not the main "Инвентаризация" marker; it will move out with a
  future "mobile" domain.
- IPC behavior unchanged. New test file (8 new tests, 259 total).

## v1.45.0

**Промени — двайсет и втори извлечен домейн от main.js (Фаза 4, стъпка 23), без промяна в поведението:**
- "Табло" (2 read-only IPC канала: dashboard:stats/full) изведени в
  `handlers/dashboard.js`. Зависи от `LOAN_SELECT` (holds/loans.js),
  `isWorkDay` (calendar.js), `pctRequired`/`yearOf` (стабилни функции/
  конст в main.js) и `today`.
- IPC поведението непроменено. Нов тестови файл (5 нови теста, общо 251).

**Changes — twenty-second domain extracted from main.js (Phase 4, step 23), no behavior change:**
- "Dashboard" (2 read-only IPC channels: dashboard:stats/full) extracted
  into `handlers/dashboard.js`. Depends on `LOAN_SELECT` (from
  loans.js), `isWorkDay` (calendar.js), `pctRequired`/`yearOf` (stable
  functions/consts in main.js), and `today`.
- IPC behavior unchanged. New test file (5 new tests, 251 total).

## v1.44.0

**Промени — двайсет и първи извлечен домейн от main.js (Фаза 4, стъпка 22), без промяна в поведението — един от "големите пет":**
- "Заемания" (10 IPC канала: list/overdue/byReader/byBook/overdueByReader/
  checkout/return/extend/checkoutByCode/returnByCode, плюс events:localuse)
  изведени в `handlers/loans.js`. Ползва почти всичко вече извадено:
  `circRule`/`readerCategory` (circ-rules.js), `nextWorkDay`/
  `closedDaysBetween` (calendar.js), `firstActiveHold`/
  `consumeHoldOnCheckout`/`activateHoldOnReturn` (holds.js), `BOOK_SELECT`
  (по стойност, от все още неизвадения домейн "Книги") и
  `scheduleCatalogWrite` (по референция, hoisted по-долу в main.js).
- `logEvent` **остава** hoisted function declaration в main.js (не се мести
  в модула) — `handlers/housebound.js` вече го изисква по референция
  по-рано във файла (стъпка 8); местенето му в `handlers/loans.js` би
  минало през `const` присвояване по-късно във файла и би счупило по-ранния
  достъп (TDZ). `applySuspension`/`checkSuspended` (вътрешни, без пряк IPC)
  се преместиха изцяло в модула, тъй като никой друг домейн не ги ползва.
- `LOAN_SELECT` се връща обратно към main.js (по същия модел като
  calendar.js/circ-rules.js/holds.js), защото го ползват все още
  неизвадените домейни "Табло" и "Просрочени: напомняния".
- IPC поведението непроменено. Нов тестови файл (15 нови теста, общо 246).

**Changes — twenty-first domain extracted from main.js (Phase 4, step 22), no behavior change — one of the "big five":**
- "Loans" (10 IPC channels: list/overdue/byReader/byBook/overdueByReader/
  checkout/return/extend/checkoutByCode/returnByCode, plus events:localuse)
  extracted into `handlers/loans.js`. Consumes nearly everything extracted
  so far: `circRule`/`readerCategory` (circ-rules.js), `nextWorkDay`/
  `closedDaysBetween` (calendar.js), `firstActiveHold`/
  `consumeHoldOnCheckout`/`activateHoldOnReturn` (holds.js), `BOOK_SELECT`
  (by value, from the still-unextracted "Books" domain), and
  `scheduleCatalogWrite` (by reference, hoisted further down in main.js).
- `logEvent` **stays** a hoisted function declaration in main.js (not moved
  into the module) — `handlers/housebound.js` already requires it by
  reference earlier in the file (step 8); moving it into
  `handlers/loans.js` would turn it into a `const` assigned later in the
  file and break that earlier access (TDZ). `applySuspension`/
  `checkSuspended` (internal, no direct IPC surface) moved into the module
  entirely, since no other domain uses them.
- `LOAN_SELECT` is returned back to main.js (same pattern as
  calendar.js/circ-rules.js/holds.js), since the still-unextracted
  "Dashboard" and "Overdue reminders" domains depend on it.
- IPC behavior unchanged. New test file (15 new tests, 246 total).

## v1.43.0

**Промени — двайсети извлечен домейн от main.js (Фаза 4, стъпка 21), без промяна в поведението:**
- "Резервации" (3 IPC канала: holds:list/add/cancel) изведени в
  `handlers/holds.js`. `firstActiveHold`/`consumeHoldOnCheckout`/
  `activateHoldOnReturn` се връщат обратно към main.js (по същия модел като
  `handlers/calendar.js`/`handlers/circ-rules.js`), защото ги ползва
  домейнът "Заемания", който все още е в main.js и е следващият за
  извличане — той е плътно свързан с резервациите (при заемане/връщане
  трябва да провери/задели активна резервация).
- IPC поведението непроменено. Нов тестови файл (9 нови теста, общо 231).

**Changes — twentieth domain extracted from main.js (Phase 4, step 21), no behavior change:**
- "Holds" (3 IPC channels: holds:list/add/cancel) extracted into
  `handlers/holds.js`. `firstActiveHold`/`consumeHoldOnCheckout`/
  `activateHoldOnReturn` are returned back to main.js (same pattern as
  `handlers/calendar.js`/`handlers/circ-rules.js`), since the still-
  unextracted "Loans" domain — next in line, and tightly coupled to holds
  (checkout/return must check/promote an active hold) — depends on them.
- IPC behavior unchanged. New test file (9 new tests, 231 total).

## v1.42.0

**Промени — три извлечени домейна от main.js (Фаза 4, стъпки 18-20), без промяна в поведението:**
- "Читателска сметка" (Koha: accountlines — 4 IPC канала: get/charge/pay/
  deleteLine) изведени в `handlers/account.js`.
- "Предложения за покупка от читатели" (Koha: suggestions — 4 IPC канала:
  list/create/setStatus/delete) изведени в `handlers/suggestions.js`.
- "Лични данни: анонимизиране" (Koha: pseudonymization — 2 IPC канала:
  gdpr:candidates/gdpr:anonymize) изведени в `handlers/gdpr.js`.
- И трите зависят само от `getDb`, `run`, `logAudit` (и `today` за account/
  suggestions) — самостоятелни домейни без връзка помежду си, обединени в
  едно издание.
- IPC поведението непроменено. Три нови тестови файла (21 нови теста, общо 222).

**Changes — three domains extracted from main.js (Phase 4, steps 18-20), no behavior change:**
- "Reader account" (Koha: accountlines — 4 IPC channels: get/charge/pay/
  deleteLine) extracted into `handlers/account.js`.
- "Reader purchase suggestions" (Koha: suggestions — 4 IPC channels:
  list/create/setStatus/delete) extracted into `handlers/suggestions.js`.
- "Personal data anonymization" (Koha: pseudonymization — 2 IPC channels:
  gdpr:candidates/gdpr:anonymize) extracted into `handlers/gdpr.js`.
- All three depend only on `getDb`, `run`, `logAudit` (and `today` for
  account/suggestions) — independent domains bundled into one release.
- IPC behavior unchanged. Three new test files (21 new tests, 222 total).

## v1.41.0

**Промени — шестнайсети извлечен домейн от main.js (Фаза 4, стъпка 17), без промяна в поведението:**
- "Читатели" (7 IPC канала: list/get/byCard/create/update/clearSuspension/
  delete) изведени в `handlers/readers.js`. Зависи по референция от
  `maskReaderRow`/`maskReaderRows`/`preparePiiForWrite` (затворени над
  мутируемото PDP_KEY състояние за защита на ЕГН/№ ЛК), `diffFields`,
  `checkRecordLimit`, `ftsQuery` (стабилен модулен export от
  `search-fts.js`) и `today`/`logAudit`.
- `readers:delete` беше физически разположен в main.js след секцията за
  GDPR анонимизиране — преместен в `handlers/readers.js` заедно с
  останалите читателски handlers, без промяна в поведението.
- IPC поведението непроменено. Нов тестови файл (10 нови теста, общо 201).

**Changes — sixteenth domain extracted from main.js (Phase 4, step 17), no behavior change:**
- "Readers" (7 IPC channels: list/get/byCard/create/update/
  clearSuspension/delete) extracted into `handlers/readers.js`. Depends by
  reference on `maskReaderRow`/`maskReaderRows`/`preparePiiForWrite`
  (closed over the mutable PDP_KEY state protecting national ID fields),
  `diffFields`, `checkRecordLimit`, `ftsQuery` (a stable module export from
  `search-fts.js`), and `today`/`logAudit`.
- `readers:delete` was physically located in main.js after the GDPR
  anonymization section — moved into `handlers/readers.js` alongside the
  other reader handlers, with no behavior change.
- IPC behavior unchanged. New test file (10 new tests, 201 total).

## v1.40.0

**Промени — петнайсети извлечен домейн от main.js (Фаза 4, стъпка 16), без промяна в поведението:**
- "КДБФ — книга за движение на фонда" (единственият справочен, read-only
  `kdbf:report`) изведен в `handlers/kdbf.js`. Зависи само от `getDb`, `run`
  и `yearOf` (по стойност) — не пише нищо, само агрегира постъпления,
  отчисления и наличност към края на годината.
- IPC поведението непроменено. Нов тестови файл (6 нови теста, общо 191).

**Changes — fifteenth domain extracted from main.js (Phase 4, step 16), no behavior change:**
- "KDBF — fund movement ledger" (a single read-only report handler,
  `kdbf:report`) extracted into `handlers/kdbf.js`. Depends only on
  `getDb`, `run` and `yearOf` (by value) — writes nothing, only aggregates
  acquisitions, deaccessions, and year-end stock levels.
- IPC behavior unchanged. New test file (6 new tests, 191 total).

## v1.39.0

**Промени — четиринайсети извлечен домейн от main.js (Фаза 4, стъпка 15), без промяна в поведението:**
- "Отчисляване" (актове — 6 IPC канала) изведени в
  `handlers/deaccession-acts.js`. Зависи от `BOOK_SELECT` (по стойност) и
  `scheduleCatalogWrite` (по референция — отчислените документи изчезват
  от онлайн каталога).
- IPC поведението непроменено. Нов тестови файл (5 нови теста, общо 185).

**Changes — fourteenth domain extracted from main.js (Phase 4, step 15), no behavior change:**
- "Deaccessioning" (acts — 6 IPC channels) extracted into
  `handlers/deaccession-acts.js`. Depends on `BOOK_SELECT` (by value) and
  `scheduleCatalogWrite` (by reference — deaccessioned books disappear
  from the online catalog).
- IPC behavior unchanged. New test file (5 new tests, 185 total).

## v1.38.0

**Промени — тринайсети извлечен домейн от main.js (Фаза 4, стъпка 14), без промяна в поведението:**
- "Постъпления" (партиди — 5 IPC канала) изведени в
  `handlers/acquisitions.js`. Първи домейн, зависим от `BOOK_SELECT`
  (споделената SQL заготовка на все още неизвадения домейн "Книги") —
  подаден по стойност (низ, `const`, никога не се преприсвоява), не като
  getter.
- IPC поведението непроменено. Нов тестови файл (8 нови теста, общо 180).

**Changes — thirteenth domain extracted from main.js (Phase 4, step 14), no behavior change:**
- "Acquisitions" (batches — 5 IPC channels) extracted into
  `handlers/acquisitions.js`. First domain depending on `BOOK_SELECT` (the
  shared SQL fragment from the still-unextracted "Books" domain) — passed
  by value (a `const` string, never reassigned), not as a getter.
- IPC behavior unchanged. New test file (8 new tests, 180 total).

## v1.37.0

**Промени — дванайсети извлечен домейн от main.js (Фаза 4, стъпка 13), без промяна в поведението:**
- "Инвентарна книга" (Приложение № 4 — 1 read-only IPC канал) изведена в
  `handlers/inv-book.js`. Само `getDb()`/`run`.
- IPC поведението непроменено. Нов тестови файл (3 нови теста, общо 172).

**Changes — twelfth domain extracted from main.js (Phase 4, step 13), no behavior change:**
- "Inventory ledger" (Appendix No. 4 — 1 read-only IPC channel) extracted
  into `handlers/inv-book.js`. Only `getDb()`/`run`.
- IPC behavior unchanged. New test file (3 new tests, 172 total).

## v1.36.0

**Промени — единайсети извлечен домейн от main.js (Фаза 4, стъпка 12), без промяна в поведението:**
- "Контролирани номенклатури" (отдел, език, постоянно място — 3 IPC
  канала) изведени в `handlers/av.js`. Само `getDb()`/`run`/`logAudit`.
- IPC поведението непроменено. Нов тестови файл (7 нови теста, общо 169) —
  включително проверка, че повторен `av:save` изцяло ЗАМЕСТВА предишния
  списък, не добавя към него.

**Changes — eleventh domain extracted from main.js (Phase 4, step 12), no behavior change:**
- "Controlled nomenclatures" (department, language, permanent location —
  3 IPC channels) extracted into `handlers/av.js`. Only
  `getDb()`/`run`/`logAudit`.
- IPC behavior unchanged. New test file (7 new tests, 169 total) —
  including a check that a repeat `av:save` fully REPLACES the previous
  list rather than appending to it.

## v1.35.0

**Промени — десети извлечен домейн от main.js (Фаза 4, стъпка 11), без промяна в поведението:**
- "Контрол на авторитетните данни" (автодовършване + откриване/сливане на
  дублирани стойности като автор/издателство — 5 IPC канала) изведен в
  `handlers/authorities.js`. Само `getDb()`/`run`/`logAudit`.
- IPC поведението непроменено. Нов тестови файл (11 нови теста, общо 162):
  покрива и стриктния, и "хлабавия" режим на откриване на дубликати
  (съкратени имена като „И. Вазов“ = „Иван Вазов“, но „Димитър Колев“ ≠
  „Димитър Костов“).

**Changes — tenth domain extracted from main.js (Phase 4, step 11), no behavior change:**
- "Authority data control" (autocomplete + finding/merging duplicate
  values like author/publisher — 5 IPC channels) extracted into
  `handlers/authorities.js`. Only `getDb()`/`run`/`logAudit`.
- IPC behavior unchanged. New test file (11 new tests, 162 total): covers
  both the strict and "loose" duplicate-detection modes (abbreviated names
  like "И. Вазов" = "Иван Вазов", but "Димитър Колев" ≠ "Димитър Костов").

## v1.34.0

**Промени — девети извлечен домейн от main.js (Фаза 4, стъпка 10), без промяна в поведението:**
- "Търсене по ISBN" (Google Books + Open Library) и "SRU" (внасяне на MARC
  записи) — 2 IPC канала, изцяло самостоятелна мрежова/парсинг логика —
  изведени в `handlers/isbn-lookup.js`. Само `net` (Electron) и `getDb()`
  инжектирани.
- IPC поведението непроменено. Нов тестови файл (12 нови теста, общо 151):
  `net.fetch` е подменен с фалшива реализация, покрива Google
  Books/Open Library merge логиката и реален MARCXML parsing (заглавие,
  автор, издател, година, ISBN).

**Changes — ninth domain extracted from main.js (Phase 4, step 10), no behavior change:**
- "ISBN lookup" (Google Books + Open Library) and "SRU" (MARC record
  import) — 2 IPC channels, entirely self-contained network/parsing logic
  — extracted into `handlers/isbn-lookup.js`. Only `net` (Electron) and
  `getDb()` injected.
- IPC behavior unchanged. New test file (12 new tests, 151 total):
  `net.fetch` is replaced with a fake implementation, covering the Google
  Books/Open Library merge logic and real MARCXML parsing (title, author,
  publisher, year, ISBN).

## v1.33.0

**Промени — осми извлечен домейн от main.js (Фаза 4, стъпка 9), без промяна в поведението:**
- "Местоположение на базата данни" (3 IPC канала: четене, избор на нова
  папка/мрежов диск, връщане към стандартната) е изваден в
  `handlers/db-location.js`. Същия DI модел като `backup.js` (db/mainWindow
  като getter/setter). `readConfig`/`writeConfig`/`resolveDbDir`/
  `resolveDbPath` остават в main.js по референция — ползва ги и `initDb()`.
- IPC поведението непроменено. Нов тестови файл (9 теста, общо 139),
  включително сценария "папката вече има library.db — питай потребителя".

**Changes — eighth domain extracted from main.js (Phase 4, step 9), no behavior change:**
- "Database location" (3 IPC channels: read, choose a new/network folder,
  reset to default) extracted into `handlers/db-location.js`. Same DI model
  as `backup.js` (db/mainWindow as getter/setter). `readConfig`/
  `writeConfig`/`resolveDbDir`/`resolveDbPath` stay in main.js by
  reference — `initDb()` also uses them.
- IPC behavior unchanged. New test file (9 tests, 139 total), including the
  "folder already has a library.db — ask the user" scenario.

## v1.32.0

**Промени — седми извлечен домейн от main.js (Фаза 4, стъпка 8), без промяна в поведението:**
- Кодът за "Обслужване по домовете" (график и дневник на посещения при
  читатели, които не могат да идват сами — 5 IPC канала) е изваден от
  `main.js` в нов файл `handlers/housebound.js`.
- Първи случай, в който се инжектира функция, дефинирана ПО-ДОЛУ във
  файла: `logEvent` (в домейна "Заемания", все още неизваден) се подава по
  референция и работи коректно, защото е `function` декларация — тя се
  "hoist"-ва в началото на модула от JavaScript, независимо от текстовата
  ѝ позиция във файла, така че вече е напълно дефинирана в момента, в който
  main.js регистрира housebound handler-ите.
- IPC каналите (`housebound:get/save/remove/addVisit/list`) и поведението
  им са напълно непроменени.
- Добавен нов тестови файл `test/handlers-housebound.test.js` (7 нови
  теста, общо вече 130) — включително проверка, че `logEvent` реално се
  извиква с правилните аргументи при добавяне на посещение (не само че
  редът се появява в базата).
- Продължение на "внимателно, малка стъпка по стъпка" — остават: книги,
  заемания, читатели, каталог/git публикуване, настройки, и няколко
  по-малки домейна (МЗС, предложения за покупка, читателска сметка и др.).

**Changes — seventh domain extracted from main.js (Phase 4, step 8), no behavior change:**
- The "Housebound service" code (schedule and visit log for readers who
  can't come to the library themselves — 5 IPC channels) has been
  extracted from `main.js` into a new file `handlers/housebound.js`.
- The first case where an injected function is defined FURTHER DOWN in the
  file: `logEvent` (in the "Loans" domain, not yet extracted) is passed by
  reference and works correctly because it's a `function` declaration —
  JavaScript hoists it to the top of the module regardless of its textual
  position, so it's already fully defined by the time main.js registers
  the housebound handlers.
- The IPC channels (`housebound:get/save/remove/addVisit/list`) and their
  behavior are completely unchanged.
- Added a new test file `test/handlers-housebound.test.js` (7 new tests,
  130 total now) — including a check that `logEvent` is actually called
  with the right arguments when a visit is added, not just that the row
  appears in the database.
- Continuing "carefully, small step by step" — remaining: books, loans,
  readers, catalog/git publishing, settings, and a few smaller domains
  (interlibrary loans, purchase suggestions, reader accounts, etc.).

## v1.31.0

**Промени — шести извлечен домейн от main.js (Фаза 4, стъпка 7), без промяна в поведението:**
- Кодът за "Категории" (на книгите — 4 IPC канала: списък, добавяне,
  редакция, изтриване) е изваден от `main.js` в нов файл
  `handlers/categories.js`.
- Най-простият случай досега: само `getDb()`/`run`, без `logAudit`, без
  нито една върната функция назад. Други места в `main.js` (внос на данни,
  справки), които четат таблицата `categories` директно през своя `db`,
  продължават да го правят непроменено — модулът не пази състояние, само
  регистрира IPC handler-и.
- IPC каналите (`categories:list/create/update/delete`) и поведението им
  са напълно непроменени.
- Добавен нов тестови файл `test/handlers-categories.test.js` (5 нови
  теста, общо вече 123) — покрива и 10-те начални категории, засети от
  `schema.sql` (наред с новосъздадените, не вместо тях).
- Продължение на "внимателно, малка стъпка по стъпка" — остават: книги,
  заемания, читатели, каталог/git публикуване, настройки.

**Changes — sixth domain extracted from main.js (Phase 4, step 7), no behavior change:**
- The "Categories" code (for books — 4 IPC channels: list, create, update,
  delete) has been extracted from `main.js` into a new file
  `handlers/categories.js`.
- The simplest case so far: only `getDb()`/`run`, no `logAudit`, nothing
  returned back. Other places in `main.js` (data import, reports) that read
  the `categories` table directly through their own `db` continue to do so
  unchanged — the module holds no state, it only registers IPC handlers.
- The IPC channels (`categories:list/create/update/delete`) and their
  behavior are completely unchanged.
- Added a new test file `test/handlers-categories.test.js` (5 new tests,
  123 total now) — covers the 10 default categories seeded by `schema.sql`
  (alongside newly created ones, not instead of them).
- Continuing "carefully, small step by step" — remaining: books, loans,
  readers, catalog/git publishing, settings.

## v1.30.0

**Промени — пети извлечен домейн от main.js (Фаза 4, стъпка 6), без промяна в поведението:**
- Кодът за "Служители" (4 IPC канала: списък, добавяне, редакция,
  изтриване) е изваден от `main.js` в нов файл `handlers/employees.js`.
- Най-простият случай досега: обикновено CRUD над една таблица, само
  `getDb()`/`run`/`logAudit` — никакви функции не се връщат обратно към
  main.js, защото никой друг домейн не вика код от този.
- IPC каналите (`employees:list/create/update/delete`) и поведението им са
  напълно непроменени.
- Добавен нов тестови файл `test/handlers-employees.test.js` (8 нови теста,
  общо вече 118) — покрива и частичното обновяване (само някои полета
  подадени), реда на сортиране (активни преди неактивни), и дубликат по
  уникалното име.
- Продължение на "внимателно, малка стъпка по стъпка" — остават: книги,
  заемания, читатели, каталог/git публикуване, настройки, и няколко
  по-малки самостоятелни домейна (категории, правила за календара вече
  готови).

**Changes — fifth domain extracted from main.js (Phase 4, step 6), no behavior change:**
- The "Employees" code (4 IPC channels: list, create, update, delete) has
  been extracted from `main.js` into a new file `handlers/employees.js`.
- The simplest case so far: plain CRUD over a single table, only
  `getDb()`/`run`/`logAudit` needed — nothing is returned back to main.js
  since no other domain calls into this one.
- The IPC channels (`employees:list/create/update/delete`) and their
  behavior are completely unchanged.
- Added a new test file `test/handlers-employees.test.js` (8 new tests, 118
  total now) — covers partial updates (only some fields provided), sort
  order (active before inactive), and a duplicate-name conflict.
- Continuing "carefully, small step by step" — remaining: books, loans,
  readers, catalog/git publishing, settings, and a few smaller standalone
  domains.

## v1.29.0

**Промени — четвърти извлечен домейн от main.js (Фаза 4, стъпка 5), без промяна в поведението:**
- Кодът за "Правила за обслужване по категория читатели" (circulation_rules
  — 4 IPC канала) е изваден от `main.js` в нов файл
  `handlers/circ-rules.js`, по същия модел като `handlers/calendar.js`.
- Функциите `circRule(category)` и `readerCategory(readerId)` се връщат
  обратно към `main.js`, защото ги ползва и домейнът "Заемания" (все още
  неизваден) — за да изчислява реалния срок/лимит на конкретния читател,
  вместо винаги глобалните настройки. Всяко поле в `circulation_rules`,
  оставено `NULL`, пада обратно към глобалната стойност от `settings` —
  логиката е напълно непроменена.
- IPC каналите (`circRules:list/save/delete/effective`) и поведението им
  са напълно непроменени.
- Добавен нов тестови файл `test/handlers-circ-rules.test.js` (10 нови
  теста, общо вече 110) — покрива и връщаните помощни функции директно,
  включително частично `NULL` презаписване (само някои полета зададени за
  дадена категория, останалите падат към глобалните).
- Продължение на "внимателно, малка стъпка по стъпка" — остават: книги,
  заемания, читатели, каталог/git публикуване, настройки.

**Забележка за синхронизацията**: тази версия е построена върху коригираната
основа след пач `d31a64c` (реален CAST-фикс за индекса на баркода — виж
v1.25.0 в changelog-а), приложен от другата сесия между предишната и тази
доставка. `handlers/shelves.js` от v1.27.0 е поправен да отразява същия
CAST-на-параметъра фикс в `shelves:addBook` (беше пропуснат при първото
извличане, защото домейнът е бил изваден преди фикса да пристигне upstream).

**Changes — fourth domain extracted from main.js (Phase 4, step 5), no behavior change:**
- The "Circulation rules by reader category" code (circulation_rules — 4
  IPC channels) has been extracted from `main.js` into a new file
  `handlers/circ-rules.js`, following the same pattern as
  `handlers/calendar.js`.
- The functions `circRule(category)` and `readerCategory(readerId)` are
  returned back to `main.js`, because the "Loans" domain (not yet
  extracted) also uses them — to compute the actual loan period/limit for
  a specific reader instead of always the global settings. Any field in
  `circulation_rules` left `NULL` falls back to the global value in
  `settings` — logic completely unchanged.
- The IPC channels (`circRules:list/save/delete/effective`) and their
  behavior are completely unchanged.
- Added a new test file `test/handlers-circ-rules.test.js` (10 new tests,
  110 total now) — covers the returned helper functions directly, including
  partial `NULL` overrides (only some fields set for a category, the rest
  falling back to global).
- Continuing "carefully, small step by step" — remaining: books, loans,
  readers, catalog/git publishing, settings.

**Sync note**: this version is built on the corrected base after patch
`d31a64c` (a real CAST fix for the barcode index — see v1.25.0 in this
changelog), applied by the other session between the previous delivery and
this one. `handlers/shelves.js` from v1.27.0 has been fixed to carry the
same cast-the-parameter fix in `shelves:addBook` (it was missed on first
extraction because that domain was pulled out before the fix landed
upstream).

## v1.28.0

**Промени — трети извлечен домейн от main.js (Фаза 4, стъпка 4), без промяна в поведението:**
- Кодът за "Календар на библиотеката" (работни дни, официални/затворени
  дати — 4 IPC канала) е изваден от `main.js` в нов файл
  `handlers/calendar.js`.
- По-особен случай от предишните две стъпки: функциите `workDaysSet`,
  `isWorkDay`, `nextWorkDay`, `closedDaysBetween` се ползват и от домейна
  "Заемания" (все още неизваден от main.js) — за изместване на падеж към
  следващия работен ден и за изчисляване на дните закъснение без затворените
  дни. Затова модулът ги ВРЪЩА обратно към main.js, вместо да ги пази само за
  себе си (за разлика от `autoBackupIfNeeded`, който се ползва еднократно при
  стартиране, тези остават в текуща активна употреба от друг код).
- IPC каналите (`calendar:get/saveWorkDays/addClosed/removeClosed`) и
  поведението им са напълно непроменени.
- Добавен нов тестови файл `test/handlers-calendar.test.js` (8 нови теста,
  общо вече 100) — покрива и четирите връщани помощни функции директно
  (конкретни дати/уикенди/затворени дни), не само IPC каналите.
- Продължение на "внимателно, малка стъпка по стъпка" — остават: правила за
  обслужване (circRules — следваща стъпка, същия модел на "връщане назад"
  като календара), книги, заемания, читатели, каталог/git публикуване,
  настройки.

**Changes — third domain extracted from main.js (Phase 4, step 4), no behavior change:**
- The "Library calendar" code (work days, holidays/closed dates — 4 IPC
  channels) has been extracted from `main.js` into a new file
  `handlers/calendar.js`.
- A more involved case than the previous two steps: the functions
  `workDaysSet`, `isWorkDay`, `nextWorkDay`, `closedDaysBetween` are also
  used by the "Loans" domain (not yet extracted from main.js) — for shifting
  a due date to the next work day and for computing days-late excluding
  closed days. So the module RETURNS them back to main.js, rather than
  keeping them private (unlike `autoBackupIfNeeded`, which is used once at
  startup, these stay in active ongoing use by other code).
- The IPC channels (`calendar:get/saveWorkDays/addClosed/removeClosed`) and
  their behavior are completely unchanged.
- Added a new test file `test/handlers-calendar.test.js` (8 new tests, 100
  total now) — covers the four returned helper functions directly (specific
  dates/weekends/closed days), not just the IPC channels.
- Continuing "carefully, small step by step" — remaining: service rules
  (circRules — next step, same "return functions back" pattern as calendar),
  books, loans, readers, catalog/git publishing, settings.

## v1.27.0

**Промени — втори извлечен домейн от main.js (Фаза 4, стъпка 3), без промяна в поведението:**
- Кодът за "Витрини в онлайн каталога" (тематични списъци като „Лято 2026",
  показвани на сайта като бутони — 8 IPC канала) е изваден от `main.js` в нов
  файл `handlers/shelves.js`, по същия модел като `handlers/backup.js`.
- По-лек случай от резервните копия: тук се инжектират само `getDb()` и три
  вече дефинирани функции от main.js по референция — `run`, `logAudit`,
  `scheduleCatalogWrite` — без нужда от `mainWindow`/`dialog`/`app`.
- IPC каналите (`shelves:list/items/create/rename/delete/addBook/addBooks/
  removeBook`) и поведението им са напълно непроменени.
- Добавен нов тестови файл `test/handlers-shelves.test.js` (8 нови теста,
  общо вече 92) — тества директно извадения модул с реалната схема на базата
  данни (foreign keys, отчислени/служебни документи се подминават коректно).
- `handlers/**/*` вече беше в `package.json` → `build.files` от v1.26.0, така
  че новият файл се пакетира автоматично.
- Продължение на "внимателно, малка стъпка по стъпка" — остават: книги,
  заемания, читатели, каталог/git публикуване, настройки.

**Changes — second domain extracted from main.js (Phase 4, step 3), no behavior change:**
- The "Online catalog shelves" code (curated thematic lists like "Summer
  2026", shown on the site as buttons — 8 IPC channels) has been extracted
  from `main.js` into a new file `handlers/shelves.js`, following the same
  pattern as `handlers/backup.js`.
- A lighter case than the backups domain: only `getDb()` and three already-
  defined functions from main.js are injected by reference — `run`,
  `logAudit`, `scheduleCatalogWrite` — no `mainWindow`/`dialog`/`app` needed.
- The IPC channels (`shelves:list/items/create/rename/delete/addBook/
  addBooks/removeBook`) and their behavior are completely unchanged.
- Added a new test file `test/handlers-shelves.test.js` (8 new tests, 92
  total now) — tests the extracted module directly against the real
  database schema (foreign keys, deaccessioned/staff-only books correctly
  skipped).
- `handlers/**/*` was already in `package.json` → `build.files` since
  v1.26.0, so the new file is packaged automatically.
- Continuing "carefully, small step by step" — remaining: books, loans,
  readers, catalog/git publishing, settings.

## v1.26.0

**Промени — начало на разбиването на main.js на модули (Фаза 4, стъпка 2), без промяна в поведението:**
- Кодът за "Резервни копия" (списък, ръчно копие, възстановяване, автоматично
  дневно копие) е изваден от `main.js` в самостоятелен файл
  `handlers/backup.js`. Избран е като първи кандидат, защото е напълно
  самостоятелен — никой друг домейн (книги/заемания/читатели) не вика
  функциите му и обратно.
- Използва се инжектиране на зависимости (dependency injection) вместо голи
  споделени променливи: `db` и `mainWindow` се подават като getter/setter
  функции (`getDb()`/`setDb()`/`getMainWindow()`), защото и двете се
  преприсвояват по време на изпълнение (`mainWindow` при пресъздаване на
  прозореца, `db` — само веднъж при иницилизация, и после `null` точно преди
  рестартиране след възстановяване от копие).
- IPC каналите (`backup:list`, `backup:now`, `backup:restoreFromList`,
  `backup:restoreBrowse`) и поведението им са напълно непроменени — това е
  чисто структурно преместване на код, не нова функционалност.
- Добавен нов тестови файл `test/handlers-backup.test.js` (9 нови теста) —
  възможност, която този рефакторинг отключва за пръв път, защото `main.js`
  самият той никога не може да се зареди директно в тестова среда (той е
  Electron main процес). Общо тестовете вече са 84 (бяха 75).
- `handlers/**/*` добавен в списъка с пакетирани файлове
  (`package.json` → `build.files`) — без това инсталаторът за Windows би
  паднал при стартиране с грешка "Cannot find module".
- Това е стъпка 1 от няколко за разбиването на монолита — оставащите домейни
  (книги, заемания, читатели, каталог/git публикуване, настройки) предстоят в
  следващи версии, по изричното желание на библиотекаря да се прави
  "внимателно, малка стъпка по стъпка".

**Changes — start of splitting main.js into modules (Phase 4, step 2), no behavior change:**
- The "Backups" domain code (list, manual backup, restore, daily auto-backup)
  has been extracted from `main.js` into a standalone file
  `handlers/backup.js`. Chosen as the first candidate because it's fully
  self-contained — no other domain (books/loans/readers) calls into it, and
  it doesn't call into them.
- Uses dependency injection rather than bare shared variables: `db` and
  `mainWindow` are passed as getter/setter functions
  (`getDb()`/`setDb()`/`getMainWindow()`), because both are reassigned during
  the process lifetime (`mainWindow` when the window is recreated, `db` only
  once at init time and then `null` right before relaunching after a
  restore).
- The IPC channels (`backup:list`, `backup:now`, `backup:restoreFromList`,
  `backup:restoreBrowse`) and their behavior are completely unchanged — this
  is a pure structural code move, not new functionality.
- Added a new test file `test/handlers-backup.test.js` (9 new tests) — a
  testing capability this refactor unlocks for the first time, since
  `main.js` itself can never be loaded directly in a test environment (it's
  the Electron main process). Total tests are now 84 (were 75).
- `handlers/**/*` added to the packaged-files list (`package.json` →
  `build.files`) — without this the Windows installer would fail at startup
  with "Cannot find module".
- This is step 1 of several for splitting up the monolith — the remaining
  domains (books, loans, readers, catalog/git publishing, settings) are
  planned for future versions, per the librarian's explicit preference to do
  this "carefully, small step by step".

## v1.25.0

**Промени — два нови индекса в базата данни (Фаза 4, първа част):**
- **Индекс на баркода на документите** — сканирането на баркод (в таблото,
  при заемане/връщане) вече използва индекс вместо пълно сканиране на фонда.
  Нарочно БЕЗ ограничение за уникалност — съществуващи инсталации може вече
  да имат дублирани баркодове от по-стари данни или ръчна грешка; налагането
  на уникалност би счупило стартирането на програмата при първо обновяване,
  без предварителна проверка от библиотекаря. Само индекс за скорост, засега.
- **Композитен индекс за "тази книга заета ли е в момента"** — тази проверка
  се прави за ВСЕКИ ред от списъка с книги (при всяко отваряне на „Книги“);
  новият индекс я прави директна, вместо да сканира заеманията на книгата.
- **Поправка при прилагането**: самите заявки за търсене по баркод/инв. №
  (8 места в кода) сравняваха `CAST(inv_number AS TEXT) = ?` — CAST върху
  колоната пречи на SQLite да ползва какъвто и да е индекс по нея, което на
  практика правеше новия индекс на баркода безполезен. Пренаписани да CAST-ват
  параметъра вместо колоната (`inv_number = CAST(? AS INTEGER)`); проверено с
  `EXPLAIN QUERY PLAN`, че сега планът е `MULTI-INDEX OR` по двата индекса.
  Страничен ефект (подобрение): вече съвпада и инв. номер, сканиран/въведен с
  водещи нули (напр. „000123“), което старата текстова форма пропускаше.

**Changes — two new database indexes (Phase 4, part one):**
- **Barcode index** — scanning a barcode (dashboard, loans/returns) now uses
  an index instead of a full table scan. Deliberately WITHOUT a uniqueness
  constraint — existing installations may already have duplicate barcodes
  from older data or manual entry mistakes; enforcing uniqueness would break
  the app's startup on first upgrade, without the librarian first checking
  for and resolving duplicates. Index only, for speed, for now.
- **Composite index for "is this book currently on loan"** — this check runs
  for EVERY row of the books list (every time "Books" is opened); the new
  index makes it direct instead of scanning that book's loan history.
- **Applied-on-merge fix**: the actual barcode/inv.-no. lookup queries (8
  places) compared `CAST(inv_number AS TEXT) = ?` — casting the column
  prevents SQLite from using any index on it, which made the new barcode
  index effectively dead weight in practice. Rewritten to cast the parameter
  instead (`inv_number = CAST(? AS INTEGER)`); verified with `EXPLAIN QUERY
  PLAN` that the plan is now `MULTI-INDEX OR` across both indexes. Side
  effect (improvement): an inventory number scanned/typed with leading zeros
  (e.g. "000123") now matches too, which the old text-based comparison
  missed.

## v1.24.0

**Промени — ъпгрейд на Electron (Фаза 3, втора част):**
- **Electron 31 → 43** (и придружаващите `electron-builder` 24 → 26,
  `@electron/rebuild` 3 → 4) — версия 31 отдавна е извън поддръжка;
  разработчикът поддържа само последните три версии (в момента 41–43).
  Скокът е голям (12 версии), затова тази промяна е в собствена версия,
  отделно от останалите поправки — по-лесно за връщане назад, ако нещо
  изненада при истинското Windows пакетиране (GitHub Actions при таг).
  `electron-updater` остава 6.8.9 (вече беше най-новата версия).
  Прегледът на кода не намери употреба на премахнати/остарели Electron API
  (`remote`, `<webview>`, `protocol.registerFileProtocol` и т.н. — не се
  ползват); `npm install` с новите версии премина чисто, а `better-sqlite3`
  се прекомпилира без проблем — но истинската проверка е следващото реално
  издание (v1.24.0), затова инсталационния файл си заслужава по-внимателно
  ръчно изпробване преди да се разчита изцяло на автоматичното обновяване.
- **`better-sqlite3` 11 → 12** — първият опит за Windows build с Electron 43
  показа, че версия 11 не се компилира срещу новия V8 двигател (променени
  `v8::External::Value` / `PropertyCallbackInfo` API-та). Версия 12.11.1
  поддържа новите API-та; интерфейсът към базата данни е непроменен и
  всичките 74 теста минават.
- Задължителна проверка на подписа при автоматично обновяване
  (`verifyUpdateCodeSignature`) остава изключена, както досега — съзнателно
  решение, докато не е сигурно, че всяко бъдещо издание ще бъде подписано.

**Changes — Electron upgrade (Phase 3, part two):**
- **Electron 31 → 43** (with matching `electron-builder` 24 → 26,
  `@electron/rebuild` 3 → 4) — version 31 has long been out of support; only
  the latest three majors (currently 41–43) are maintained. This is a big
  jump (12 majors), so it ships as its own version, separate from the other
  fixes — easier to roll back if the real Windows packaging (GitHub Actions
  on tag) turns up a surprise. `electron-updater` stays at 6.8.9 (already
  current). A code review found no use of removed/deprecated Electron APIs
  (`remote`, `<webview>`, `protocol.registerFileProtocol`, etc. — none are
  used); `npm install` with the new versions resolved cleanly and
  `better-sqlite3` recompiled without issue — but the real test is the next
  actual release (v1.24.0), so the installer is worth a more careful manual
  try before fully trusting the auto-updater with it.
- **`better-sqlite3` 11 → 12** — the first Windows build attempt against
  Electron 43 showed that version 11 does not compile against the new V8
  engine (changed `v8::External::Value` / `PropertyCallbackInfo` APIs).
  Version 12.11.1 supports the new APIs; the database interface is unchanged
  and all 74 tests pass.
- Mandatory signature verification on auto-update
  (`verifyUpdateCodeSignature`) stays off, as before — a deliberate choice
  until every future release is guaranteed to be signed.

## v1.23.0

**Промени — заздравяване на сигурността (Фаза 3, първа част):**
- **Прозорецът вече отказва непредвидена навигация/нови прозорци** —
  приложението никога легитимно не отваря нов прозорец или не напуска
  заредения екран; сега това е и наложено технически (`setWindowOpenHandler`,
  guard за навигация), а не просто "не се случва в момента".
- **По-стегната политика за съдържание (CSP)** — добавени `object-src`,
  `base-uri` и `form-action`, без да се пипа нищо във визуалния интерфейс.
- **Защита срещу CSV formula injection при експорт на фонда** — заглавие,
  автор или друго текстово поле, започващо с `=`, `+`, `-` или `@` (напр.
  случайно или нарочно въведено „=cmd|…“), вече не може да се изпълни като
  формула/команда при отваряне на експортирания CSV в Excel/LibreOffice.
- **Валидация на имейл адреса** при изпращане на напомняне по имейл от
  „Заемане и връщане“.
- **Граници на XLSX импортера** — файл над 60 MB, архив с необичайно много
  вътрешни части или компресирана част, която би заела над 150 MB разопакована
  (класически „zip bomb“), вече се отказват веднага с ясно съобщение, вместо
  да рискуват да запълнят паметта на компютъра при внасяне на повреден файл.
- **Автоматични тестове при всеки push/PR** — нов GitHub Actions workflow
  пуска пълния тестов пакет (74 теста) автоматично, независимо от клона —
  досега тестовете тръгваха само ако разработчикът се сети да ги пусне
  локално.

**Changes — security hardening (Phase 3, part one):**
- **The window now refuses unexpected navigation/new windows** — the app
  never legitimately opens a new window or navigates away from the loaded
  screen; this is now technically enforced (`setWindowOpenHandler`, a
  navigation guard), not just "doesn't happen today by coincidence".
- **Tighter Content-Security-Policy** — added `object-src`, `base-uri`, and
  `form-action`, with no visible change to the interface.
- **CSV formula-injection protection on catalog export** — a title, author,
  or other text field starting with `=`, `+`, `-`, or `@` (e.g. an
  accidentally or deliberately entered "=cmd|…") can no longer execute as a
  formula/command when the exported CSV is opened in Excel/LibreOffice.
- **Email validation** when sending a reminder email from "Loans".
- **XLSX importer limits** — a file over 60 MB, an archive declaring an
  unreasonable number of internal parts, or a compressed part that would
  inflate past 150 MB (a classic "zip bomb"), are now rejected immediately
  with a clear message instead of risking exhausting the computer's memory
  when importing a corrupted file.
- **Automated tests on every push/PR** — a new GitHub Actions workflow runs
  the full test suite (74 tests) automatically on every branch — until now
  tests only ran if a developer remembered to run them locally.

## v1.22.0

**Промени — по-плавни списъци при голям фонд/списък с читатели (Фаза 2, продължение):**
- **Прозоречен рендер на „Книги“ и „Читатели“** — при библиотека с хиляди
  документи/читатели екраните вече изчертават списъка на части (по 300 реда),
  с бутон „Покажи още“ за следващите, вместо да чертаят всичко наведнъж —
  избягва забележимото замръзване на интерфейса при 5 000–15 000+ записа.
  Търсенето, подредбата и груповите действия върху книги ("Групова
  редакция…", "Във витрина…") работят както досега, върху пълния резултат от
  търсенето — не само върху заредената в момента част.
- **По-леко търсене в публичния онлайн каталог** — полето за търсене на
  сайта вече изчаква кратка пауза в писането (150мс), преди да филтрира
  списъка, вместо да го прави при всяка буквичка.

**Changes — smoother lists with a large catalog/reader list (Phase 2, continued):**
- **Windowed rendering for "Books" and "Readers"** — with thousands of
  documents/readers, these screens now draw the list in chunks (300 rows at
  a time) with a "Show more" button for the rest, instead of drawing
  everything at once — avoids the noticeable interface freeze at
  5,000–15,000+ records. Search, sorting, and bulk actions on books ("Bulk
  edit…", "Add to shelf…") still work as before, across the full search
  result — not just the currently-loaded chunk.
- **Lighter search on the public online catalog** — the site's search box
  now waits for a brief pause in typing (150ms) before filtering the list,
  instead of doing it on every keystroke.

## v1.21.0

**Промени — по-бързо търсене и по-плавна работа при голям фонд (началото на Фаза 2):**
- **Поправка на дефект в търсенето по кирилица** — търсенето по заглавие/автор
  (книги) и по име (читатели) вече намира резултат независимо от регистъра —
  напр. „белият“ вече намира „Белият вятър“. Досега търсенето пропускаше
  такива съвпадения заради ограничение на SQLite при сравнение по регистър на
  кирилски букви. Търсенето по баркод/ISBN/инв. № остава непроменено.
  Причината е нов индекс за пълнотекстово търсене (FTS5), който едновременно
  премахва пълното сканиране на фонда при всяко търсене — по-бързо е и при
  голям брой документи/читатели.
- **По-плавна работа при масови операции** — записът на публичния каталог
  (`katalog.json`) вече не се пресъздава синхронно при всяка отделна промяна
  (нова книга, заемане, връщане и т.н.), а се насрочва веднъж, кратко време
  след последната промяна в поредица от бързи действия. Ръчните действия
  („Публикувай сега“, свързване на папка) продължават да записват веднага.
  Полезно най-вече при по-голям фонд, където файлът е няколко MB.
- **По-лека проверка при сканиране от таблото** — разпознаването на сканиран
  баркод в началния екран вече не тегли цялата история на заеманията само за
  да провери дали конкретна книга в момента е заета.

**Changes — faster search and smoother operation at scale (start of Phase 2):**
- **Fixed a Cyrillic search bug** — searching by title/author (books) or by
  name (readers) now finds matches regardless of letter case — e.g. "белият"
  (lowercase) now finds "Белият вятър" (capitalized). This used to be missed
  because of a SQLite limitation in case-comparing Cyrillic letters. Barcode/
  ISBN/inventory-number search is unchanged. This comes from a new full-text
  search index (FTS5), which also removes the full table scan on every
  search — faster with a large catalog/reader list.
- **Smoother bulk operations** — the public catalog file (`katalog.json`) is
  no longer rewritten synchronously on every single change (new book, loan,
  return, etc.); it's now scheduled once, shortly after the last change in a
  burst of quick actions. Manual actions ("Publish now", connecting a folder)
  still write immediately. Most noticeable with a larger catalog, where the
  file is several MB.
- **Lighter dashboard scan lookup** — recognizing a scanned barcode on the
  home screen no longer pulls the entire loan history just to check whether
  one particular book is currently on loan.

## v1.20.0

**Промени — защита на ЕГН и № на лична карта на читателите:**
- **Криптиране на лични данни в базата данни** — ЕГН и № на лична карта на
  читателите вече се съхраняват криптирани (AES-256-GCM) в базата данни,
  вместо в чист текст, съгласно чл. 32 от GDPR и изискванията на ЗЗЛД.
- **Обща парола за защита** — защитата се задава от „Настройки → Защита на
  ЕГН / № лична карта" с една обща парола, която работи еднакво на всички
  компютри, споделящи една и съща мрежова база данни (без обвързване с
  конкретен компютър).
- **„Защитени данни" при заключена защита** — докато защитата е заключена
  (или паролата не е въведена на този компютър), екраните на читателите
  показват „Защитени данни" вместо действителното ЕГН/№ ЛК; данните остават
  непроменени в базата, докато не отключите защитата отново с правилната
  парола.
- **Съществуващи записи** — при първото задаване на парола всички вече
  въведени ЕГН/№ ЛК на читатели се криптират автоматично; при смяна на
  паролата всички записи се прекриптират наново, а старата парола спира
  да важи.
- **Важно** — паролата не се съхранява никъде в четим вид и не може да бъде
  възстановена от екипа на програмата; ако бъде забравена, криптираните
  ЕГН/№ ЛК на читателите не могат да бъдат прочетени отново (останалите
  данни за читателя не се засягат).

**Changes — encryption of readers' national ID (ЕГН) and ID card number:**
- **PII encryption at rest** — readers' national ID number (ЕГН) and ID
  card number are now stored encrypted (AES-256-GCM) in the database
  instead of in plain text, per GDPR Article 32 and Bulgarian data
  protection law (ЗЗЛД).
- **Shared password** — protection is enabled from „Settings → Защита на
  ЕГН / № лична карта" with one shared password that works identically on
  every computer sharing the same network database (not tied to a single
  machine).
- **"Protected data" placeholder while locked** — while protection is
  locked (or the password hasn't been entered on this computer), reader
  screens show "Защитени данни" instead of the actual ЕГН/ID card number;
  the underlying data is left untouched until protection is unlocked again
  with the correct password.
- **Existing records** — the first time a password is set, all readers'
  existing ЕГН/ID card numbers are encrypted automatically; changing the
  password re-encrypts every record and invalidates the old password.
- **Important** — the password is not stored anywhere in readable form and
  cannot be recovered by the program's authors; if it is forgotten, readers'
  encrypted ЕГН/ID card numbers cannot be read again (the rest of the
  reader's data is unaffected).

## v1.19.0

**Промени — основи за надеждност (без видими промени в екрана):**
- **Поправка на риск от загуба на данни** — при смяна на папката на базата
  данни (`Настройки → Местоположение на базата данни`), ако избраната папка
  вече съдържа `library.db` (обичайно споделена мрежова база от друг
  компютър в библиотеката), програмата вече пита изрично дали да я ползва
  непроменена, или да я презапише — вместо да я презапише мълчаливо.
- **Постоянен дневник на грешки** — грешки, които досега се губеха безследно
  в инсталираната програма, вече се записват във файл (папка `logs`, до 30
  дни назад), достъпна и чрез нов бутон в настройките за прикачване при
  заявка за поддръжка.
- **Версия на схемата на базата данни** — въведена е рамка с номерирани
  миграции (`PRAGMA user_version`) за по-безопасно бъдещо развитие на
  структурата на базата данни; съществуващите инсталации не са засегнати.
- **Тестова рамка** — добавени са автоматични тестове (криптиране на
  резервни копия, внасяне на CSV/XLSX файлове, инициализация на базата
  данни), които ще пазят от бъдещи регресии.

**Changes — reliability foundations (no visible changes on screen):**
- **Data-loss fix** — when changing the database location (`Settings →
  Database location`), if the chosen folder already contains a `library.db`
  (typically a shared network database used by another library computer),
  the program now asks explicitly whether to use it as-is or overwrite it,
  instead of silently overwriting it.
- **Persistent error log** — errors that used to vanish without a trace in
  the installed program are now written to a file (a `logs` folder, kept for
  30 days), also reachable via a new button in Settings for attaching to a
  support request.
- **Database schema versioning** — a numbered migration framework
  (`PRAGMA user_version`) was introduced for safer future schema changes;
  existing installations are unaffected.
- **Test suite** — automated tests were added (backup encryption, CSV/XLSX
  import, database initialization) to guard against future regressions.

## v1.18.0

**Промени — диференца в одитната следа и история на търсенията:**
- **Диференца в одитната следа** — при редакция на документ във фонда или на
  читател одитната следа вече показва **точно кои полета** са се променили
  (старата и новата стойност), не само че е имало редакция. ЕГН и номер на
  лична карта нарочно не се показват в диференца.
- **История на търсенията** — полетата за търсене в „Книги“ и „Читатели“ вече
  предлагат последните завършени търсения (не всяко натискане на клавиш) за
  бързо повторно търсене.

**Changes — audit trail diffs and search history:**
- **Audit trail diffs** — editing a book or a reader now shows **exactly which
  fields** changed (old and new value), not just that an edit happened.
  National ID number and ID card number are intentionally excluded from the
  diff.
- **Search history** — the search fields in "Books" and "Readers" now suggest
  recent completed searches (not every keystroke) for quick re-searching.

## v1.17.1

**Промени:**
- **Смяна на авторското име** — навсякъде в програмата (страничното меню,
  „Настройки“) и в придружаващите файлове вече пише „Създадено от Пламен
  Христов - Пачо“ вместо предишното изписване. Само технически без промяна:
  полето, което трябва да съвпада буква по буква със сертификата за подпис
  на кода, остава непроменено.

**Changes:**
- **Author name update** — the credit shown throughout the program (side
  menu, "Settings") and in the accompanying files now reads "Created by
  Plamen Hristov - Pacho" instead of the previous wording. One technical
  field is left unchanged on purpose: the one that must match the code
  signing certificate letter-for-letter.

## v1.17.0

**Промени — правила по категория, календар, бележки, сметка, предложения:**
- **Правила за обслужване по категория читатели** — Настройки → „Правила по
  категория читатели": срок за заемане, максимум документи, продължения и
  наказание в дни вече могат да са различни за дете, специалист и т.н. Празно
  поле = общата стойност от „Обслужване"; действащото правило се вижда в
  „Заемане и връщане" при избран читател.
- **Календар на библиотеката** — работни дни от седмицата + конкретни
  затворени дати (официални празници, отпуск) в Настройки. Падеж, паднал се в
  затворен ден, се измества автоматично към следващия работен ден; затворените
  дни вече не се броят в наказанието за забава.
- **Бележка при заемане** — нов ред в картона на читателя, който изскача
  открояващо се в „Заемане и връщане", щом бъде избран — напр. „носи още
  старата книга на брат си".
- **Читателска сметка** — начисления (годишна такса, обезщетение) и плащания
  за всеки читател, с печат на квитанция. Нова готова справка „Приходи от
  такси и обезщетения" за годишния отчет.
- **Предложения за покупка от читатели** — нов раздел „Предложения за
  покупка": заявено → одобрено → поръчано → получено (по избор — закачено към
  партида в „Постъпления") / отказано, с незадължително уведомяване на
  читателя по имейл при получаване.

**Changes — per-category rules, calendar, patron notes, accounts, suggestions:**
- **Circulation rules by reader category** — Settings → "Rules by reader
  category": loan period, max items, renewals, and suspension-days penalty
  can now differ for children, specialists, etc. An empty field falls back
  to the "Circulation" global default; the effective rule is shown in
  "Checkout/return" once a reader is selected.
- **Library calendar** — weekly working days plus specific closed dates
  (public holidays, time off) under Settings. A due date that falls on a
  closed day is automatically shifted to the next working day; closed days
  no longer count toward the suspension-days penalty.
- **Checkout alert note** — a new field on the patron record that pops up
  prominently in "Checkout/return" once that reader is selected — e.g.
  "still holding their brother's book too".
- **Patron account** — charges (annual fee, damages) and payments per
  reader, with receipt printing. New ready-made report "Fee and damages
  income" for the annual report.
- **Reader purchase suggestions** — new "Purchase suggestions" section:
  requested → approved → ordered → received (optionally linked to an
  acquisitions batch) / declined, with an optional email notification to the
  reader once received.

## v1.16.0

**Промени — надграден онлайн каталог (програма + страница на сайта):**
- **Витрини в каталога** — ръчно подбрани тематични списъци („Лято 2026",
  „Краезнание"…), управлявани в „Онлайн каталог" → „Витрини в каталога".
  Книги се добавят по инв. №/баркод или групово от „Книги" (отметките →
  нов бутон „Във витрина…"). На сайта витрините се показват като бутони над
  резултатите. Отчислена или служебна книга отпада от витрината автоматично.
- **„Нови постъпления" на сайта** — всеки запис в katalog.json вече носи
  датата си на постъпване; страницата сама показва зелен бутон
  „✦ Нови постъпления" (последните 60 дни) и значка „нова" на скорошните
  записи, подредени от най-новите надолу.
- **Умни филтри на сайта** — падащите менюта „вид" и „отдел" вече се строят
  от самите данни, а не от закован списък: публичните надписи от
  номенклатурите (v1.15.0) и всеки бъдещ нов отдел се появяват сами, без да
  се пипа страницата.
- Обновената страница е в `site/page-katalog.html` в хранилището; работи и
  със стар katalog.json (без витрини/дати) — новите елементи просто не се
  показват, така че редът на качване няма значение.

**Changes — upgraded online catalog (app + website page):**
- **Catalog showcases** — hand-picked thematic lists ("Summer 2026", "Local
  history"…), managed under "Online catalog" → "Showcases". Books are added
  by inv. no./barcode or in bulk from "Books" (checkboxes → new "To
  showcase…" button). The site shows showcases as buttons above the results.
  Withdrawn or staff-only books drop out of showcases automatically.
- **"New arrivals" on the site** — every katalog.json record now carries its
  accession date; the page itself shows a green "✦ New arrivals" button
  (last 60 days) and a "new" badge on recent records, sorted newest first.
- **Smart site filters** — the "type" and "department" dropdowns are now
  built from the data itself instead of a hardcoded list: public labels from
  the authorised values (v1.15.0) and any future department appear on their
  own, with no page edits.
- The upgraded page lives at `site/page-katalog.html` in the repository; it
  also works with an old katalog.json (no showcases/dates) — the new
  elements simply stay hidden, so upload order doesn't matter.

## v1.15.0

**Промени — голяма партида подобрения по модела на Koha ILS:**
- **Желязна защита срещу двойно заемане** — правилото „активните заемания не
  надвишават наличните бройки" вече се пази на ниво база данни (тригер), а не
  само в интерфейса. Отчита правилно заглавия с няколко екземпляра.
- **Поток от събития** — всяко заемане, връщане, подновяване, ползване в
  читалня и посещение по домовете се записва в регистър на събитията. Нов
  бутон „⚡ Предложи от регистрите" във формуляра за ден от Дневника попълва
  празните полета (Раздел Б по вид/език/съдържание, посещения) с изведени от
  регистрите числа — ръчно въведеното никога не се презаписва, официалният
  формуляр остава меродавен. Нов бутон „📖 Читалня +1" в „Заемане и връщане"
  отбелязва ползване на място.
- **Три степени на напомнянията + наказание в дни** — степента (1/2/3) расте
  с давността на просрочието (прагове в Настройки), текстът се покачва по тон,
  а всяко отпечатано/копирано/изпратено напомняне се регистрира, за да се
  вижда „последно: № 2 · 12.05". По желание: N дни без право на заемане за
  всеки ден забава (с таван) — по-приложимо за читалищна библиотека от глоба
  в стотинки; наказанието се вижда и се сваля от картона на читателя.
- **Номенклатури** — контролирани списъци за отдел, език и постоянно място
  (Настройки → „Номенклатури"), с незадължителен публичен надпис за онлайн
  каталога (вътрешно „краеведски", публично „Краезнание").
- **Правилно сортиране на сигнатури** — „Ч-9" вече се нарежда преди „Ч-84";
  нов избор на подредба (заглавие/сигнатура/инв. №) в „Книги".
- **Датирани статуси и „последно видяна"** — смяната на състояние помни
  датата си; сканирането при инвентаризация попълва „последно видяна" за
  всеки екземпляр (заварените данни се пренасят от минали инвентаризации).
  Ново поле „Постоянно място" пази рафта при временно преместване на витрина.
- **Лични данни (ЗЗЛД/GDPR)** — съгласията на читателите вече са с дата;
  върнати заемания, по-стари от зададен срок, се анонимизират с бутон
  (остава „категория · година", името изчезва). Изключено по подразбиране.
- **Обслужване по домовете** — график (ден/честота) и дневник на посещенията
  за читатели, които не могат да идват сами; посещенията влизат автоматично
  в предложенията за колоната „В заемна за дома" на Дневника.
- **„За днес" на таблото** — работният списък на библиотекаря: наближаващи
  падежи, дължими пререгистрации, просрочия над 60 дни (кандидати за
  „липсваща"), читатели с наказание, записи за анонимизиране.

**Changes — a large batch of Koha-ILS-inspired improvements:**
- **Hard double-checkout protection** — "active loans never exceed available
  copies" is now enforced at the database level (trigger), not just in the
  UI. Correctly handles multi-copy titles.
- **Event stream** — every checkout, return, renewal, reading-room use and
  home visit is recorded in an append-only event log. A new "⚡ Suggest from
  records" button in the daily journal form fills empty fields (Section B by
  type/language/content, visits) with derived numbers — manually entered
  values are never overwritten. A new "📖 Reading room +1" button logs
  on-site use.
- **Three-level notices + suspension days** — the notice level (1/2/3) grows
  with the age of the overdue (thresholds in Settings), the tone escalates,
  and every printed/copied/emailed notice is logged so you can see
  "last: #2 · 12.05". Optional: N days of suspended borrowing per day late
  (capped) — more practical for a village library than tiny fines; the
  suspension is visible and removable from the reader's record.
- **Authorised values** — controlled lists for department, language and
  permanent location (Settings → "Nomenclatures"), with an optional public
  label used by the online catalog.
- **Proper call-number sorting** — "Ч-9" now sorts before "Ч-84"; new sort
  selector (title/call number/inv. no.) in "Books".
- **Dated statuses and "last seen"** — status changes remember their date;
  inventory scanning stamps "last seen" per copy (backfilled from past
  inventory sessions). New "permanent location" field preserves the shelf
  during temporary display moves.
- **Personal data (GDPR)** — reader consents now carry dates; returned loans
  older than a configurable threshold can be anonymized with a button
  (leaving "category · year", the name disappears). Off by default.
- **Housebound service** — a schedule (day/frequency) and visit log for
  readers who cannot come in person; visits feed the journal's
  "home lending" column suggestions automatically.
- **"For today" on the dashboard** — the librarian's working list: upcoming
  due dates, re-registrations due, 60+ day overdues (candidates for "lost"),
  currently suspended readers, records awaiting anonymization.

## v1.14.3

**Промени:**
- **Групова редакция на книги** — в „Книги" вече може да маркирате няколко записа
  (отметки в първата колона, „избери всички" в заглавието) и да смените едно поле
  (отдел/местонахождение, състояние, категория или език) на всички едновременно —
  вместо да отваряте всеки запис поотделно. Изрично изключено от груповата редакция:
  смяна на състояние на „отчислен" — отчисляването минава само през формален акт
  (раздел „Отчисляване"), а вече отчислени документи не се засягат от груповата
  редакция дори да са маркирани.
- **Готови справки** — нов раздел „Готови справки" в „Отчети": списък с
  предварително подготвени, избираеми от падащо меню отчети, всеки готов за печат/PDF —
  годишен статистически отчет (Раздел А и Б, обобщение на дневника на библиотеката),
  фонд по отдели/категории/езици, читатели по възрастови категории, движение на фонда
  (постъпления и отчисления по вид/причина) и обобщение на междубиблиотечното заемане.
  Отчетите съответстват на данните, които читалищна библиотека реално подава към
  регионалната библиотека и Министерството на културата.

**Changes:**
- **Batch book editing** — "Books" now supports selecting multiple records (checkboxes
  in the first column, a "select all" box in the header) and changing one field
  (department/location, status, category, or language) on all of them at once, instead
  of opening each record individually. Deliberately excluded from batch editing: setting
  status to "written off" — write-offs go through a formal act only (the "Deaccession"
  section), and already written-off items are skipped by batch edits even if selected.
- **Ready-made reports** — a new "Ready-made reports" section under "Reports": a
  dropdown-selectable list of pre-built, print/PDF-ready reports — the annual statistical
  report (Sections A and B, aggregated from the library's daily journal), fund breakdown
  by department/category/language, readers by age category, fund movement (acquisitions
  and write-offs by type/reason), and an inter-library loan summary. These match what a
  library actually submits to the regional library and the Ministry of Culture.

## v1.14.2

**Промени:**
- **Гарант за читатели под 14 г.** — формулярът за читател показва поле за
  родител/настойник (име, отношение, телефон) при избрана категория
  „дете до 14 г.“; задължително при запис. Гарантът се вижда в „Заемане и
  връщане“ до името на детето и на разпечатания читателски картон.
- **Редактируеми шаблони за напомняния** — писмото, темата и SMS текстът за
  просрочени материали вече се редактират в Настройки → „Шаблони за
  напомняния“, с плейсхолдъри като `{reader}`, `{library}`, `{list}`,
  `{fine_line}`. Празен шаблон = текстът по подразбиране (без промяна за
  инсталации, които не са го пипали); бутон връща стойностите по подразбиране.
- **Внасяне на MARC записи през SRU** — нов бутон „SRU…“ до търсенето по
  ISBN в „Книги“ изтегля истински библиотечен MARC запис (заглавие, автор,
  издателство, година, страници, език, предметни рубрики) вместо търговски
  метаданни. По подразбиране ползва публичния каталог на Library of
  Congress (без регистрация); адресът на SRU сървъра се сменя в Настройки
  — готово да проработи веднага, ако библиотеката получи достъп до
  SRU/Z39.50 на НБКМ или COBISS (изискват подписано споразумение,
  недостъпно засега за автоматично внасяне).

**Changes:**
- **Guarantor for readers under 14** — the reader form shows a
  parent/guardian field (name, relation, phone) when category "child under
  14" is selected; required on save. The guarantor shows up in
  "Circulation" next to the child's name and on the printed reader card.
- **Editable notice templates** — the overdue-notice email subject, body,
  and SMS text are now editable under Settings → "Notice templates", with
  placeholders like `{reader}`, `{library}`, `{list}`, `{fine_line}`. An
  empty template falls back to the previous default text (no change for
  installs that never touch it); a button resets to defaults.
- **MARC record import via SRU** — a new "SRU…" button next to the ISBN
  search in "Books" imports a real library MARC record (title, author,
  publisher, year, pages, language, subject headings) instead of
  commercial metadata. Defaults to the public Library of Congress catalog
  (no signup); the SRU server address is configurable in Settings — ready
  to work immediately if the library gets SRU/Z39.50 access to the
  Bulgarian national library or COBISS (both require a signed agreement,
  not available for automatic import yet).

## v1.14.1

**Промени:**
- **Резервации на заети книги** — читател чака книга, която в момента е заета:
  „Заемане и връщане" → „Резервирай заета книга…". При връщането ѝ програмата
  предупреждава изрично „НЕ връщайте на рафта" и показва за кого е заделена;
  екземплярът не се предлага за ново заемане, докато чакащият не я вземе или
  резервацията не бъде отказана. Нов раздел „Резервации" в „Заемане и
  връщане" показва цялата опашка; ново поле на таблото при активни
  резервации.
- **Подновяване с брояч и лимит** — заемането пази колко пъти е продължавано;
  настройката „Брой удължавания" в Настройки (вече съществуваше) сега реално
  ограничава бутона „Продължи", вместо да е без значение. Продължение е
  невъзможно, ако книгата е резервирана от друг читател.

**Changes:**
- **Holds on checked-out books** — a reader can wait for a book that is
  currently on loan: "Circulation" → "Reserve a checked-out book…". On
  return, the app explicitly warns "DO NOT reshelve" and names who it's
  held for; the copy isn't offered for checkout again until the waiting
  reader picks it up or the hold is cancelled. A new "Holds" tab under
  "Circulation" lists the full queue; a new dashboard tile appears when
  holds are active.
- **Renewals with a counter and a cap** — a loan now tracks how many times
  it has been renewed; the existing "renewal count" setting now actually
  limits the "Renew" button instead of being ignored. Renewal is blocked if
  the book is held for another reader.

## v1.14.0

**Промени — цялостно графично освежаване:**
- Горната лента със заглавието остава залепена при превъртане, с бронзова
  чертица под заглавието на раздела.
- Единен бронзов фокус за всички полета за писане и клавиатурна навигация.
- Плавни преходи и леко „повдигане“ при посочване на бутони, бързи
  действия и картички; натиснатият бутон реагира осезаемо.
- Таблиците с леки редуващи се редове („зебра“) за по-лесно четене на
  дългите регистри, заоблена рамка и мека сянка.
- Прозорците се отварят с кратка анимация, имат бронзов кант отгоре и
  замъглен фон зад себе си; бутонът за затваряне е с ясно поле.
- Известията се появяват с плъзгане и имат цветен кант по вида си.
- Стилизирани скролбари и в светлата част (тъмните в менюто са от 1.13.9).
- Заглавията на картичките в таблото с малък бронзов маркер.
- Всичко стъпва на цветовите променливи — важи за шестте теми.

**Changes — app-wide visual refresh:**
- Sticky top bar with a brass underline beneath the section title.
- Unified brass focus ring for all text inputs and keyboard navigation.
- Smooth transitions and a subtle hover lift on buttons, quick actions and
  cards; pressed buttons respond tactilely.
- Tables get zebra striping for long registers, rounded borders and a soft
  shadow.
- Modals open with a short animation, carry a brass top accent and blur
  the background; the close button has a clear hit area.
- Toasts slide in and carry a colored accent per type.
- Styled scrollbars in the light area too (dark rail ones shipped in 1.13.9).
- Dashboard card headings get a small brass marker.
- Everything uses the theme variables — consistent across all six themes.

## v1.13.9

**Промени:**
- Обновено странично меню: икона пред всеки раздел, заоблени редове с
  плавен преход при посочване, по-отчетлив активен раздел с бронзов кант,
  разделителна линия след заглавието на всяка група и дискретен тъмен
  скролбар в лентата. Работи и в шестте цветови теми.

**Changes:**
- Refreshed sidebar menu: an icon for every section, rounded rows with a
  smooth hover transition, a clearer active item with a brass accent,
  a divider line after each group heading, and a subtle dark scrollbar in
  the rail. Works across all six color themes.

## v1.13.8

_(Тагът `v1.13.7` остана със заклещено празно издание в GitHub заради
надпревара между два едновременни build-а и не може да бъде презаписан от
тази сесия — вижте бележката по-долу. Съдържанието по-долу е идентично с
това, което трябваше да излезе като 1.13.7.)_

_(The `v1.13.7` tag ended up with a stuck empty GitHub Release due to a race
between two simultaneous builds, and this session cannot overwrite it — see
note below. The content below is identical to what was meant to ship as
1.13.7.)_

**Промени:**
- Общ преглед на README вече и на английски език, в допълнение към
  българския.
- Лицензът (GPL-3.0) вече има и неофициален превод на български —
  `LICENSE.bg.md`; оригиналният, юридически меродавен текст на английски
  остава недокоснат в `LICENSE`.
- Описанието на всяко бъдещо издание в GitHub Releases вече се попълва
  автоматично от този файл.

**Changes:**
- The README overview is now available in English in addition to
  Bulgarian.
- The license (GPL-3.0) now has an unofficial Bulgarian reference
  translation — `LICENSE.bg.md`; the original, legally authoritative
  English text remains unchanged in `LICENSE`.
- Every future release's GitHub Releases description is now filled in
  automatically from this file.

## v1.13.6

**Промени:**
- Лицензът е сменен от собственически на GNU GPL-3.0, за да отговаря на
  условията за безплатно подписване на код чрез SignPath Foundation.
- Премахнат Azure Trusted Signing (акаунт, кука, стъпки в build workflow-а)
  след неуспешна организационна проверка на самоличността.
- Оправени всички остатъчни текстове „Всички права запазени“ в
  `package.json`, README и footer текста в самата програма.

**Changes:**
- License changed from proprietary to GNU GPL-3.0, to meet the
  requirements for free code signing via SignPath Foundation.
- Removed Azure Trusted Signing (account, build hook, workflow steps)
  after the organization identity validation failed.
- Fixed all remaining "all rights reserved" text in `package.json`, the
  README, and the in-app footer credit.
