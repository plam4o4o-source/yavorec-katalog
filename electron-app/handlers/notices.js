// Просрочени: напомняния — извадени от main.js в отделен модул (Фаза 4,
// стъпка 25). Текстовете се сглобяват тук, за да са еднакви на всички
// работни места, а изпращането остава ръчно: библиотекарят преглежда и
// решава. Зависи от LOAN_SELECT (връщано от handlers/loans.js), EUR_RATE
// (по стойност), isValidEmail (стабилен модулен export от
// security-utils.js), shell (Electron, стабилен) и today.
/* Приспадането на вече платеното се взима ГОТОВО от handlers/loans.js, а не се
   преписва тук (v2.4.65) — виж дългата бележка при unpaidOverdueFines там.
   Екранът „Просрочени“, печатното писмо по чл. 43 и напомнянето по пощата/SMS
   трябва да искат едно и също число; всеки път, когато това пресмятане е било на
   две места, е давало две различни суми за едно задължение (виж бележките при
   loans:reminders по-долу — тъкмо това поправиха v2.4.24 и v2.4.25). */
const { overdueForRows, spreadUnpaidFine } = require('./loans');
const { authorTitleText } = require('../security-utils'); // Ф7 (v2.4.71) — без двойна точка след инициал
const { NOTICE_CHANNEL_APP } = require('../db/enum-triggers');
const { insertReaderMessage, MESSAGE_TEXT_MAX } = require('../online-access');

/* РЕГИСТЪР НА НАПОМНЯНИЯТА (v2.4.96, Н7 — идеята е от Koha 26.11 „Notices
   management“, bug 33260: списък на генерираните известия с преглед, повторно
   изпращане и печат).
   (а) КАКВО СТАВАШЕ ДОТУК. notice_log пазеше само „кога, на кого, коя степен,
       по какъв канал, колко документа“. Какво е ПИШЕЛО в писмото, не знаеше
       никой: то се сглобява от текущите просрочени заемания и от сумата към
       деня, тоест след седмица същото писмо вече не може да се сглоби наново.
       Нито кой служител го е пратил.
   (б) ЗАЩО Е ЛОШО. Напомнянето по чл. 43 от Наредба № 3 е документът, с който
       библиотеката после иска обезщетение и спира заемането. Когато читателят
       каже „не съм получавал такова писмо“ или „там пишеше друга сума“,
       библиотекарката трябва да може да покаже ТОЧНО текста — не днешно
       преизчисление, което вече е различно. А „кой го прати“ е въпросът, който
       проверяващият задава първо.
   (в) ЗАЩО ТОЧНО ТАКА. Всяко вписване (печат, имейл, копиране, SMS, приложение)
       носи `body` — текста, както е отпечатан или изпратен (екранът го подава,
       защото библиотекарката може да е редактирала писмото преди изпращане), —
       и `employee`, който се взима ТУК от текущия служител (deps.getCurrentUser),
       а не от екрана. Каналите notices:list/get дават списъка и текста;
       повторният печат е от ЗАПИСАНИЯ текст. Текстът носи името на читателя и
       заглавия — затова „Забрави“ (ОРЗД), анонимизирането и „Пълен износ“ при
       заключена защита го покриват (handlers/gdpr.js, handlers/export-all.js). */
/* Таван на записания текст — далеч над всяко истинско писмо (третото напомняне
   с трийсет заглавия е около 4 000 знака); пази базата от случайно подаден
   мегабайт, без да реже писма. */
const NOTICE_BODY_MAX = 100000;
/* Заглавието на личното съобщение в приложението — едно и също за всяко
   напомняне, за да го разпознава читателят в списъка си. */
const APP_NOTICE_TITLE = 'Напомняне за просрочени документи';
const NOTICE_LIST_LIMIT = 500;
const NOTICE_CHANNELS = ['печат', 'имейл', 'копиране', 'SMS', NOTICE_CHANNEL_APP];

/* ПИСМОТО В ПРИЛОЖЕНИЕТО Е НАЙ-МНОГО 2 000 ЗНАКА (договорът с моста).
   Писмото по подразбиране е 600–1 500 знака, но при двайсетина просрочени
   заглавия минава тавана. Отрязване по средата на реда би оставило „• Под иг“
   и би изхвърлило сумата и подписа — тоест точно частите, заради които
   писмото е писмо. Затова се махат РЕДОВЕТЕ ОТ СПИСЪКА („• …“) отзад напред,
   докато текстът се побере, а на мястото им остава ред „… и още N документа“
   (заемането и сроковете читателят вижда и в самото приложение). Ако шаблонът
   е пренаписан без такъв списък и пак е дълъг — реже се на граница на ред и
   се казва, че текстът е съкратен. И в двата случая обработчикът КАЗВА на
   екрана, че е съкратил (shortened/dropped), а в регистъра остава точно
   изпратеният текст. */
/** @param {string} text @param {number} max @returns {{ text: string, shortened: boolean, dropped: number }} */
function fitAppText(text, max) {
  if (text.length <= max) return { text, shortened: false, dropped: 0 };
  const lines = text.split('\n');
  const bullets = [];
  lines.forEach((l, i) => { if (/^\s*•/.test(l)) bullets.push(i); });
  for (let keep = bullets.length - 1; keep >= 1; keep--) {
    const dropped = bullets.length - keep;
    const drop = new Set(bullets.slice(keep));
    const note = '• … и още ' + dropped + (dropped === 1 ? ' документ' : ' документа')
      + ' — пълният списък е в библиотеката; заетите документи и сроковете им виждате и в приложението.';
    const out = [];
    lines.forEach((l, i) => {
      if (!drop.has(i)) out.push(l);
      else if (i === bullets[keep]) out.push(note);
    });
    const t = out.join('\n');
    if (t.length <= max) return { text: t, shortened: true, dropped };
  }
  const suffix = '\n…\n[Текстът е съкратен — пълното напомняне е в библиотеката.]';
  let cut = text.slice(0, max - suffix.length);
  const nl = cut.lastIndexOf('\n');
  if (nl > max / 2) cut = cut.slice(0, nl);
  return { text: cut.trimEnd() + suffix, shortened: true, dropped: 0 };
}

/** @param {any} ipcMain @param {HandlerDeps} deps */
module.exports = function registerNoticesHandlers(ipcMain, deps) {
  const { getDb, run, today, LOAN_SELECT, EUR_RATE, isValidEmail, shell, effectiveDaysLate } = deps;
  /* Служителят идва от main.js (CURRENT_USER — getter, защото се сменя от
     лентата горе). Отделните тестове на модула може да не го подават — тогава
     редът остава без служител (NULL), както заварените. */
  const currentEmployee = () => {
    const who = typeof deps.getCurrentUser === 'function' ? String(deps.getCurrentUser() || '').trim() : '';
    return who || null;
  };
  const audit = typeof deps.logAudit === 'function' ? deps.logAudit : () => {};
  /* Онлайн достъпът (Н7, „Изпрати и в приложението“): вратата е кодът за
     активация в handlers/online-access.js. Без подадена зависимост (по-стар
     main.js, отделни тестове) — все едно е изключен: бутонът не се показва,
     каналът отказва. */
  const onlineOn = () => {
    try { return typeof deps.onlineActivated === 'function' && !!deps.onlineActivated(); }
    catch (e) { return false; }
  };

  const DEFAULT_NOTICE_SUBJECT = 'Просрочени материали от {library}';
  const DEFAULT_NOTICE_BODY =
`Уважаем(а) {reader},

Според регистъра на {library} при Вас има {count_phrase}:

{list}
{fine_line}
{level_line}Молим да {it_them} върнете при първа възможност или да заявите удължаване на срока.

С уважение,
{librarian_line}{library}{place_line}`;
  const DEFAULT_NOTICE_SMS = '{library_short}: имате {count_phrase}{fine_sms}. Моля, върнете {it_them}.';
  /** @type {Array<[string, string]>} двойки [ключ, обяснение] */
  const NOTICE_PLACEHOLDERS = [
    ['reader', 'до кого е писмото — читателят, а при читател под 14 г. родителят/настойникът'],
    ['library', 'име на библиотеката'],
    ['library_short', 'скъсено име (за SMS, до 40 знака)'],
    ['count', 'брой просрочени (само числото)'],
    ['count_phrase', 'напр. „3 просрочени документа“'],
    ['it_them', '„го“ или „ги“, според броя'],
    ['list', 'списък на просрочените документи'],
    ['fine', 'ОСТАВАЩОТО за плащане обезщетение, напр. „0.63 € (1.23 лв.)“'],
    ['fine_line', 'ред с обезщетението (или празно, ако не се дължи нищо)'],
    ['fine_sms', ', обезщетение ... € (или празно, ако не се дължи нищо)'],
    /* v2.4.65 — вече платеното по сметката се приспада от {fine}; двата нови
       заместителя позволяват на библиотека, пренаписала си шаблона, да покаже и
       начисленото. По подразбиране {fine_line} казва и трите числа само когато
       наистина има платено — иначе писмото би обяснявало нещо, което не се е
       случило. */
    ['fine_accrued', 'общо НАЧИСЛЕНО обезщетение, преди да се приспадне платеното'],
    ['fine_paid', 'вече платеното по начислените обезщетения (или празно, ако няма)'],
    ['librarian', 'име на библиотекаря'], ['librarian_line', 'библиотекар + нов ред (или празно)'],
    ['place', 'населено място'], ['place_line', 'нов ред + място (или празно)'],
    ['date', 'днешна дата'],
    ['level', 'степен на напомнянето: 1, 2 или 3'],
    ['level_line', 'ред „Това е ВТОРО/ТРЕТО напомняне…“ (празно при първо)']
  ];

  /* Тонът се покачва със степента: първото напомняне е любезна подкана, третото
     предупреждава за преустановяване на заемането. Степента идва от давността на
     най-старото просрочие (праговете remind2_days/remind3_days в Настройки). */
  const LEVEL_LINES = {
    1: '',
    2: 'Това е ВТОРО напомняне.\n\n',
    3: 'Това е ТРЕТО напомняне. При ново неизпълнение достъпът до заемане ще бъде временно преустановен.\n\n'
  };
  function fillTemplate(tpl, vars) {
    return tpl.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  }
  const bgDate = (d) => d ? String(d).split('-').reverse().join('.') : '';
  /* ЗА ЧИТАТЕЛ ПОД 14 ГОДИНИ ПИШЕМ НА РОДИТЕЛЯ/НАСТОЙНИКА (v2.4.61).
     =====================================================================
     КАКВО СТАВАШЕ ДОТУК. Напомнянето се вадеше с r.phone/r.email на самия
     читател и започваше с „Уважаем(а) <име на детето>“, а при трета степен —
     „При ново неизпълнение достъпът до заемане ще бъде временно преустановен.“
     Тоест библиотеката пращаше искане за обезщетение по чл. 43 и предупреждение
     за санкция на седемгодишно дете, при това на телефон, който то по правило
     няма. Формата за читател казва обратното с думи: „За читатели под 14 г.
     отговорността за връщане на заетите документи и контактът при просрочие са
     на родителя/настойника, не на детето“ — и точно затова има полета за име,
     отношение и телефон на гаранта. Те просто не участваха никъде.
     КАКВО ПРАВИ ПОПРАВКАТА. Писмото се адресира до гаранта, „чрез“ когото се
     води детето (името на детето остава в текста — иначе родителят няма да
     разбере за кого е), а телефонът за SMS е неговият. Имейлът остава този от
     картона на читателя: полето е едно и при дете то и без това се попълва с
     пощата на родителя.
     ГРАНИЦАТА е категорията „дете до 14 г.“ (същата, по която се иска гарант във
     формата и по която дневникът брои по възраст), а не самото наличие на
     гарант: ученик или възрастен с вписан гарант получава писмото на СВОЕ име —
     той отговаря сам за заетите документи. */
  const CHILD_CATEGORY = 'дете до 14 г.';
  /* ИМЕЙЛЪТ НА ДЕТЕТО НЕ Е ИМЕЙЛ НА РОДИТЕЛЯ (v2.4.69, находка Г11).
     (а) КАКВО СТАВАШЕ ДОТУК. Писмото започваше с „Уважаем(а) Петя Детска
         (родител на Ани Детска)“, а „Отвори в пощата“ го пращаше на
         ani.kid@example.bg — пощата от картона на ДЕТЕТО (тестер № 2, сценарий
         8в). Бележката по-горе приемаше, че при дете полето „по правило“ носи
         пощата на родителя; пробата показа, че не е така, а картонът няма как
         да каже чия е.
     (б) ЗАЩО Е ГРЕШНО. Напомнянето по чл. 43 иска пари и при трета степен
         предупреждава за преустановяване — адресирано е до родителя и не бива
         да стига до седемгодишно дете, докато родителят не знае нищо.
     (в) ЗАЩО ТОЧНО ТАКА. Отделно поле за имейла на родителя/настойника в
         базата още няма (колоната е промяна в схемата — поискана в доклада);
         щом се появи като `guarantor_email`, писмото отива там. Дотогава
         имейлът на детето НЕ се ползва за писмо до родителя: `email` остава
         празен, а `email_note` казва защо и какво да се направи — екранът
         показва „няма записан“ вместо чужд адрес, а SMS-ът и печатното писмо
         си отиват до родителя както досега. */
  function noticeAddressee(r) {
    const guardian = (r.category === CHILD_CATEGORY && r.guarantor_name) ? String(r.guarantor_name).trim() : '';
    if (!guardian) return { to: r.name, viaGuarantor: null, phone: r.phone, email: r.email };
    const gEmail = String(r.guarantor_email || '').trim();
    return {
      to: guardian,
      viaGuarantor: (r.guarantor_relation || 'родител/настойник'),
      // Телефонът на гаранта, ако го има; иначе остава записаният при читателя —
      // по-добре стар номер, отколкото никакъв начин да се съобщи.
      phone: r.guarantor_phone || r.phone,
      email: gEmail || null,
      emailNote: gEmail || !r.email ? null
        : 'Имейлът в картона (' + r.email + ') е на детето — напомнянето до родителя/настойника не се праща '
          + 'там. Изпратете го по SMS или с печатното писмо.'
    };
  }
  function reminderTexts(r, s) {
    const lib = s.lib_name || s.org || 'библиотеката';
    const list = (r.loans || []).map(l =>
      `• ${authorTitleText(l.author, l.title)} (инв. № ${l.inv_number ?? '—'}), срок ${bgDate(l.date_due)}`
    ).join('\n');
    const fine = Number(r.fine || 0);
    /* НАЧИСЛЕНО, ПЛАТЕНО, ОСТАВА (v2.4.65). {fine} вече е ОСТАТЪКЪТ — виж
       unpaidOverdueFines в handlers/loans.js. Ако читателят е платил част от
       начисленото, писмото го КАЗВА: иначе библиотекарката подава документ с
       по-малко число от предишното напомняне и няма как да обясни разликата, а
       читателят вижда сума, която не отговаря нито на квитанцията му, нито на
       предишното писмо. Когато платено няма (обичайният случай), редът остава
       дословно какъвто е бил — шаблоните, пренаписани от библиотеките, не се
       променят без нужда. */
    const accrued = Number(r.fineAccrued == null ? r.fine : r.fineAccrued) || 0;
    const paid = Number(r.finePaid || 0);
    const eur = (n) => `${n.toFixed(2)} € (${(n * EUR_RATE).toFixed(2)} лв.)`;
    const one = r.n === 1;
    const shortLib = lib.length > 40 ? lib.slice(0, 37).trim() + '…' : lib;
    /* „Уважаема Петя Детска (родител/настойник на Ани Детска)“ — цялото
       обръщение е в {reader}, а не в нов заместител, защото шаблонът на писмото
       се редактира от Настройки и библиотеките, които вече са си го пренаписали,
       нямаше да получат новия заместител никога (същият капан, заради който
       степента на напомнянето се вмъква в {level_line}, а не в нов ред от
       текста). Така поправката стига и до шаблоните, писани преди нея. */
    const addr = r.notice_to
      ? { to: r.notice_to, viaGuarantor: r.notice_via_guarantor }
      : noticeAddressee(r);
    const readerLine = addr.viaGuarantor
      ? `${addr.to} (${addr.viaGuarantor} на ${r.name})`
      : addr.to;
    const vars = {
      reader: readerLine, library: lib, library_short: shortLib,
      count: r.n, count_phrase: `${r.n} просрочен${one ? ' документ' : 'и документа'}`,
      it_them: one ? 'го' : 'ги', list,
      /* Обезщетението е ЗАПИСАНО в евро от v2.4.51 — не се дели повторно по
         курса. Дотук писмото, имейлът и SMS-ът показваха три различни числа за
         едно и също задължение (открито при прегледа на кръга). */
      fine: fine > 0 ? eur(fine) : '',
      fine_accrued: accrued > 0 ? eur(accrued) : '',
      fine_paid: paid > 0 ? eur(paid) : '',
      fine_line: fine > 0
        ? (paid > 0
          ? `\nНачислено обезщетение към днешна дата: ${eur(accrued)}, от тях платени ${eur(paid)} — `
            + `остава да се плати ${eur(fine)}.`
          : `\nНачислено обезщетение към днешна дата: ${eur(fine)}.`)
        : (paid > 0 ? '\nНачисленото обезщетение по тези документи е платено изцяло.' : ''),
      fine_sms: fine > 0 ? `, обезщетение ${fine.toFixed(2)} €` : '',
      librarian: s.librarian || '', librarian_line: s.librarian ? s.librarian + '\n' : '',
      place: s.place || '', place_line: s.place ? '\n' + s.place : '',
      date: bgDate(today()),
      level: r.level || 1, level_line: LEVEL_LINES[r.level] || ''
    };
    return {
      subject: fillTemplate(s.notice_subject || DEFAULT_NOTICE_SUBJECT, vars),
      body: fillTemplate(s.notice_body || DEFAULT_NOTICE_BODY, vars),
      sms: fillTemplate(s.notice_sms || DEFAULT_NOTICE_SMS, vars)
    };
  }

  ipcMain.handle('loans:reminders', /** @returns {IpcReply<'loans:reminders'>} */ () =>
    run(() => {
      const db = getDb();
      const s = db.prepare(`SELECT lib_name, org, place, librarian, notice_subject, notice_body, notice_sms,
        remind2_days, remind3_days FROM settings WHERE id = 1`).get() || {};
      /* Сумата в писмото се смята със същата функция, с която после реално се
         начислява на гишето (effectiveDaysLate от handlers/loans.js). Тук по-рано
         стоеше `SUM((julianday('now') - julianday(date_due)) * fine_per_day)`:
         дробни дни (julianday('now') включва часа!) и без изваждане на затворените
         дни. Едно и също официално напомнително писмо по чл. 43, ал. 2, отпечатано
         в 09:00 и в 17:00, искаше различни суми — и двете различни от касовата. */
      const fpd = db.prepare('SELECT fine_per_day FROM settings WHERE id = 1').get() || {};
      const perDay = Number(fpd.fine_per_day) || 0;
      /* Гарантът се чете заедно с читателя — виж noticeAddressee по-горе. */
      /* online_ok (v2.4.96, Н7) — има ли читателят онлайн достъп (съгласие +
         ПИН), по същото правило като insertReaderMessage в online-access.js.
         Самият хеш на ПИН-а НЕ излиза към екрана — само да/не. */
      const rows = db.prepare(`
        SELECT l.reader_id, r.name, r.phone, r.email, r.category,
               r.guarantor_name, r.guarantor_relation, r.guarantor_phone, COUNT(*) AS n,
               MIN(l.date_due) AS oldest_due,
               (COALESCE(r.online_consent, 0) = 1 AND r.online_pin_hash IS NOT NULL
                 AND TRIM(r.online_pin_hash) <> '') AS online_ok
        FROM loans l JOIN readers r ON r.id = l.reader_id
        WHERE l.date_in IS NULL AND l.date_due IS NOT NULL AND l.date_due < date('now', 'localtime')
        GROUP BY l.reader_id ORDER BY r.name
      `).all();
      const detail = db.prepare(`${LOAN_SELECT} WHERE l.date_in IS NULL AND l.date_due IS NOT NULL AND l.date_due < date('now', 'localtime') ORDER BY l.date_due`).all();
      /* Одит v2.4.24: `== null` не хваща ПРАЗЕН НИЗ, а формата на настройките праща
         точно него, когато полето е изчистено (formData() чете el.value). '' не е
         null → подразбиращото се 14/30 не влизаше, а `overdueDays >= ''` се привежда
         към `>= 0`, тоест винаги вярно. Читател с ДВА дни забава получаваше трето
         напомняне със заплаха за спиране на достъпа, и notice_log го вписваше като
         ниво 3. Числото се чете като число, а не се сравнява с null. */
      const days = (v, def) => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 ? n : def; };
      const d2 = days(s.remind2_days, 14), d3 = days(s.remind3_days, 30);
      const lastNoticeQ = db.prepare(`SELECT level, ts FROM notice_log WHERE reader_id = ? ORDER BY ts DESC LIMIT 1`);
      /* „Изпрати и в приложението“ (Н7) се предлага само ако онлайн достъпът
         е активиран за библиотеката И читателят има съгласие и ПИН. Без код за
         активация полето е false за всички — бутонът не се появява никъде,
         както е правилото за целия онлайн достъп. */
      const online = onlineOn();
      for (const r of rows) {
        r.online_app = online && !!r.online_ok;
        delete r.online_ok;
        r.loans = detail.filter(d => d.reader_id === r.reader_id);
        /* Начисленото по заемането се ДОБАВЯ (одит v2.4.25). v2.4.24 поправи
           loans:overdue и loans:overdueByReader (печатното писмо), но напомнянията
           имат ТРИ пътя, и този — екранът „Напомняния“, имейлът, SMS-ът, „Копирай
           текста“ — още смяташе само днешните дни: писмото искаше 2,05 лв., имейлът
           0,25 лв., гишето 2,05 лв. Точно трите различни суми, обявени за затворени. */
        r.loans.forEach(d => {
          d.fineCharged = Math.round(((Number(d.fine) || 0)) * 100) / 100;
          d.fineNew = Math.round((effectiveDaysLate(d.date_due, today()) * perDay) * 100) / 100;
        });
        /* И третият път приспада платеното (v2.4.65). Дотук писмото по пощата и
           SMS-ът искаха начисленото, без да поглеждат сметката: читател, платил
           2,70 € на гишето, получаваше SMS за 3,10 €. */
        /* И авансът (v2.4.69): надплатеното по сметката намалява още
           неначислената забава — виж overdueLedger() в handlers/loans.js.
           Читател с аванс 1,00 € и забава 1,20 € получаваше SMS за 1,20 €. */
        const o = overdueForRows(db, r.reader_id, r.loans);
        spreadUnpaidFine(r.loans, o.unpaid, o.credit);
        r.fine = Math.round(r.loans.reduce((sum, d) => sum + d.fine, 0) * 100) / 100;
        r.fineAccrued = Math.round(r.loans.reduce((sum, d) => sum + d.fineAccrued, 0) * 100) / 100;
        r.finePaid = Math.round(r.loans.reduce((sum, d) => sum + d.finePaid, 0) * 100) / 100;
        /* До кого е писмото и на кой телефон (v2.4.61) — решава се тук, за да е
           еднакво за екрана „Напомняния“, за имейла, за SMS-а и за печатното
           писмо. `phone` нарочно се ПОДМЕНЯ с телефона на гаранта: точно този
           номер набира библиотекарката, и точно него показва прозорецът. */
        const addr = noticeAddressee(r);
        r.notice_to = addr.to;
        r.notice_via_guarantor = addr.viaGuarantor;
        r.reader_phone = r.phone;      // телефонът от картона на самия читател
        r.phone = addr.phone;
        // Имейлът — по същото правило (v2.4.69, виж noticeAddressee).
        r.reader_email = r.email;
        r.email = addr.email;
        r.email_note = addr.emailNote || null;
        const overdueDays = Math.round((new Date(today()).getTime() - new Date(r.oldest_due).getTime()) / 864e5);
        r.level = overdueDays >= d3 ? 3 : overdueDays >= d2 ? 2 : 1;
        const last = lastNoticeQ.get(r.reader_id);
        // Показва се само напомняне, изпратено ПО ТЕКУЩОТО просрочие — старите не броят.
        r.lastNotice = (last && last.ts >= r.oldest_due) ? { level: last.level, ts: last.ts } : null;
        Object.assign(r, reminderTexts(r, s));
      }
      return rows;
    })
  );
  /* Отбелязва, че напомняне е реално минало към читателя (печат/копиране/поща) —
     така се вижда кой на коя степен е и повторните не се дублират на сляпо. */
  /* v2.4.96 (Н7): + `body` — текстът, както е отпечатан/изпратен, и `employee` —
     текущият служител (взима се тук, не от екрана). Каналът „приложение“ НЕ
     минава оттук: ред „изпратено в приложението“ без истинско съобщение в
     reader_messages би бил невярно твърдение в регистъра — за него е
     notices:sendApp, който пише двете в една транзакция. */
  const cleanBody = (v) => {
    if (v == null) return null;
    const s = String(v).replace(/\r\n?/g, '\n').trim();
    if (!s) return null;
    if (s.length > NOTICE_BODY_MAX) {
      throw new Error('Текстът на напомнянето е твърде дълъг за регистъра (' + s.length + ' знака при най-много '
        + NOTICE_BODY_MAX + ') — напомнянето не е вписано.');
    }
    return s;
  };
  const cleanLevel = (v) => { const n = parseInt(/** @type {any} */ (v), 10); return n === 2 || n === 3 ? n : 1; };
  ipcMain.handle('notices:log', /** @param {unknown} e @param {IpcArg<'notices:log'>} arg @returns {IpcReply<'notices:log'>} */ (e, { reader_id, level, channel, loans_count, body }) =>
    run(() => {
      if (channel === NOTICE_CHANNEL_APP) {
        throw new Error('Напомняне в приложението се изпраща с „Изпрати и в приложението“ — то записва и самото '
          + 'съобщение до читателя. Тук не е вписано нищо.');
      }
      getDb().prepare('INSERT INTO notice_log (reader_id, level, channel, loans_count, body, employee) VALUES (?, ?, ?, ?, ?, ?)')
        .run(reader_id, level || 1, channel || null, loans_count || 0, cleanBody(body), currentEmployee());
      return true;
    })
  );

  /* ---------------- Регистър на напомнянията (v2.4.96, Н7) ----------------
     Списъкът — без самите текстове (те са до няколко хиляди знака на ред, а
     списъкът е за намиране); текстът идва с notices:get при „Преглед“.
     Периодът е по МЕСТНАТА дата на записа: ts е datetime('now') в UTC, тоест
     напомняне, пратено в 00:30 българско време, е „вчера“ в UTC — затова
     date(ts, 'localtime'), а не substr(ts, 1, 10). По подразбиране — последните
     30 дни (днес и 29 дни назад). Филтърът по читател е по име (без значение
     на главни/малки букви) или по номер на карта; заличените читатели остават
     в регистъра като „(изтрит читател)“ — редът е отчетен, че е изпратено. */
  const addDaysIso = (d, n) => {
    const t = new Date(d + 'T00:00:00Z');
    t.setUTCDate(t.getUTCDate() + n);
    return t.toISOString().slice(0, 10);   // аритметика върху самата дата, не „сега“ — UTC тук е безопасно
  };
  const NOTICE_LIST_COLS = `n.id, n.ts, date(n.ts, 'localtime') AS day, n.reader_id, n.level, n.channel, n.loans_count,
    n.employee, (n.body IS NOT NULL AND TRIM(n.body) <> '') AS has_body, r.name AS reader_name, r.card_no`;
  ipcMain.handle('notices:list', /** @param {unknown} e @param {IpcArg<'notices:list'>} [arg] @returns {IpcReply<'notices:list'>} */ (e, arg) =>
    run(() => {
      const db = getDb();
      const a = arg && typeof arg === 'object' ? arg : {};
      const rawDays = a.days == null || String(a.days) === '' ? 30 : parseInt(String(a.days), 10);
      if (!Number.isFinite(rawDays) || rawDays < 0 || rawDays > 36600) {
        throw new Error('Периодът на регистъра не е разпознат — изберете го отново от списъка.');
      }
      const days = rawDays;
      const from = days > 0 ? addDaysIso(today(), -(days - 1)) : null;
      const channel = a.channel ? String(a.channel) : null;
      if (channel && !NOTICE_CHANNELS.includes(channel)) {
        throw new Error('Непознат канал „' + channel + '“ — изберете от списъка.');
      }
      const where = [];
      /** @type {any[]} */
      const params = [];
      if (from) { where.push("date(n.ts, 'localtime') >= ?"); params.push(from); }
      if (channel) { where.push('n.channel = ?'); params.push(channel); }
      const q = String(a.reader == null ? '' : a.reader).trim().toLocaleLowerCase('bg');
      if (q) {
        const ids = db.prepare('SELECT id, name, card_no FROM readers').all()
          .filter(r => String(r.name || '').toLocaleLowerCase('bg').includes(q)
            || String(r.card_no == null ? '' : r.card_no).toLocaleLowerCase('bg') === q)
          .map(r => r.id);
        if (!ids.length) return { rows: [], days, from, more: false, limit: NOTICE_LIST_LIMIT };
        where.push('n.reader_id IN (' + ids.map(() => '?').join(',') + ')');
        params.push(...ids);
      }
      const rows = db.prepare(`SELECT ${NOTICE_LIST_COLS}
        FROM notice_log n LEFT JOIN readers r ON r.id = n.reader_id
        ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
        ORDER BY n.ts DESC, n.id DESC LIMIT ${NOTICE_LIST_LIMIT + 1}`).all(...params);
      const more = rows.length > NOTICE_LIST_LIMIT;
      if (more) rows.length = NOTICE_LIST_LIMIT;
      for (const r of rows) r.has_body = !!r.has_body;
      return { rows, days, from, more, limit: NOTICE_LIST_LIMIT };
    })
  );
  const noticeById = (id) => {
    const row = getDb().prepare(`SELECT ${NOTICE_LIST_COLS}, n.body
      FROM notice_log n LEFT JOIN readers r ON r.id = n.reader_id WHERE n.id = ?`).get(id);
    if (!row) throw new Error('Това напомняне вече го няма в регистъра (може да е заличено заедно с читателя).');
    row.has_body = !!row.has_body;
    return row;
  };
  ipcMain.handle('notices:get', /** @param {unknown} e @param {IpcArg<'notices:get'>} arg @returns {IpcReply<'notices:get'>} */ (e, arg) =>
    run(() => noticeById(arg && arg.id))
  );
  /* ПОВТОРНИЯТ ПЕЧАТ НЕ Е НОВО НАПОМНЯНЕ. Решение (Н7):
     „Отпечатай отново“ печата ЗАПИСАНИЯ текст — със старата дата, старата сума и
     старата степен. Ако се впише в notice_log като ново напомняне, то (1) би
     вдигнало „последно напомняне“ на днес и стълбицата на степените би броила
     писмо, което не казва нищо ново; (2) таблото („без изпратено напомняне“,
     handlers/dashboard.js) брои всеки ред от началото на ТЕКУЩОТО просрочие —
     копие на мартенско писмо, отпечатано днес за нов просрочен документ, би
     скрило читателя от таблото, без да е уведомен за новото. Затова копието
     отива в ОДИТНАТА СЛЕДА („Копие на напомняне“ — кой служител, кое
     напомняне, от коя дата), без името на читателя (следата се пази години, а
     редът сочи към напомнянето по номер). Ново писмо с днешните данни е
     отделно действие и се вписва като ново напомняне по обичайния път. */
  ipcMain.handle('notices:reprinted', /** @param {unknown} e @param {IpcArg<'notices:reprinted'>} arg @returns {IpcReply<'notices:reprinted'>} */ (e, arg) =>
    run(() => {
      const row = noticeById(arg && arg.id);
      if (!row.has_body) {
        throw new Error('Текстът на това напомняне не е пазен (вписано е преди v2.4.96) — няма какво да се отпечата отново.');
      }
      audit('Копие на напомняне', 'напомняне № ' + row.id + ' от ' + bgDate(row.day) + ' (степен ' + (row.level || 1)
        + ', ' + (row.channel || 'без канал') + ') — отпечатано отново от записания текст; не е вписано като ново напомняне');
      return { id: row.id };
    })
  );

  /* ---------------- „Изпрати и в приложението“ (v2.4.96, Н7) ----------------
     Същият текст като напомнянето отива като ЛИЧНО СЪОБЩЕНИЕ в мобилното
     приложение — по същия път и със същите проверки като „Съобщения до
     читателя“ в картона (insertReaderMessage: съгласие + ПИН, таваните 120/2000
     знака), и в регистъра остава ред с канал „приложение“. Двете влизат в ЕДНА
     транзакция: или и съобщението, и редът в регистъра, или нищо — иначе
     регистърът би твърдял „уведомен“ за съобщение, което не съществува (или
     обратното: читателят е получил писмо, а стълбицата не го знае).
     Без код за активация каналът отказва, преди да пипне каквото и да е. */
  ipcMain.handle('notices:sendApp', /** @param {unknown} e @param {IpcArg<'notices:sendApp'>} arg @returns {IpcReply<'notices:sendApp'>} */ (e, arg) =>
    run(() => {
      if (!onlineOn()) {
        throw new Error('Онлайн достъпът за читатели не е активиран за тази библиотека — напомнянето не е изпратено в приложението.');
      }
      const db = getDb();
      db.exec(`CREATE TABLE IF NOT EXISTS reader_messages (
        id INTEGER PRIMARY KEY, reader_id INTEGER NOT NULL REFERENCES readers(id) ON DELETE CASCADE,
        title TEXT, body TEXT NOT NULL, created_at TEXT NOT NULL, read_at TEXT, withdrawn_at TEXT)`);
      const original = String((arg && arg.body) == null ? '' : arg.body).replace(/\r\n?/g, '\n').trim();
      const fit = fitAppText(original, MESSAGE_TEXT_MAX);
      const level = cleanLevel(arg && arg.level);
      const loansCount = Math.max(0, parseInt(String((arg && arg.loans_count) || 0), 10) || 0);
      const out = db.transaction(() => {
        const msg = insertReaderMessage(db, { readerId: arg && arg.reader_id, title: APP_NOTICE_TITLE, text: fit.text });
        const noticeId = Number(db.prepare(`INSERT INTO notice_log (reader_id, level, channel, loans_count, body, employee)
          VALUES (?, ?, ?, ?, ?, ?)`).run(msg.reader.id, level, NOTICE_CHANNEL_APP, loansCount, msg.text, currentEmployee()).lastInsertRowid);
        return { msg, noticeId };
      }).immediate();
      const r = out.msg.reader;
      audit('Съобщение до читател', r.name + ' (карта ' + (r.card_no || '') + '): съобщение № ' + out.msg.id
        + ' „' + APP_NOTICE_TITLE + '“ — напомняне № ' + level + ' (регистър на напомнянията, № ' + out.noticeId + ')'
        + (fit.shortened ? '; текстът е съкратен за приложението' : ''));
      if (typeof deps.scheduleOnlineSync === 'function') {
        try { deps.scheduleOnlineSync(); }
        catch (err) {
          /* Съобщението е записано и ще тръгне със следващата снимка (по таймера) —
             провалът на насрочването не го губи, затова не се връща като отказ. */
          console.error('[напомняне в приложението] насрочването на изпращането не стана:', err && err.message);
        }
      }
      return {
        notice_id: out.noticeId, message_id: out.msg.id, length: out.msg.text.length,
        original_length: original.length, shortened: fit.shortened, dropped: fit.dropped
      };
    })
  );
  // Отваря пощенския клиент на потребителя. Адресът се сглобява тук, за да не се
  // налага интерфейсът да навигира към mailto:, което Electron би отворил в прозореца.
  // Груба, но достатъчна проверка на формата на имейла (Фаза 3, сигурност) — схемата
  // на URL-а е фиксирана буквално на 'mailto:' (не идва от полето), но валидирането
  // пази от подаване на съвсем несвързан низ от читателската картотека към
  // shell.openExternal, а не само от техническа коректност на адреса (виж
  // security-utils.js за isValidEmail).
  /* „ОТВОРИ В ПОЩАТА“ ОТВАРЯ ПИСМОТО И КОГАТО ТЕКСТЪТ Е ДЪЛЪГ (v2.4.71, находка Ч9).
     =====================================================================
     (а) КАКВО СТАВАШЕ ДОТУК. Кирилицата се кодира в адреса mailto: по 6 знака на
         буква, тоест писмото по подразбиране излиза 1 975 – 2 698 знака дори за
         ЕДИН просрочен документ (тестер, den45) при таван 1 900. Каналът
         отказваше, екранът опитваше да копира текста и — ако буферът не се
         дадеше — оставаше само червено съобщение: пощата не се отваряше никога.
     (б) ЗАЩО Е ГРЕШНО. Бутон, който не прави онова, което пише на него, при
         всяко натискане, учи библиотекарката да не го ползва; а таванът е
         истински (обработчиците на mailto: под Windows режат около 2 000 знака)
         и не може просто да се вдигне — писмото би стигнало отрязано.
     (в) ЗАЩО ТОЧНО ТАКА. Екранът подава и кратък текст (`fallbackBody`) — „текстът
         е копиран, поставете го с Ctrl+V“ или „копирайте го от програмата“.
         Когато пълното писмо не се побира, каналът отваря пощата с адресата,
         темата и този кратък текст и КАЗВА това в отговора (`shortened`), вместо
         да откаже. Без `fallbackBody` поведението е досегашното — отказ с
         обяснение (другите места, които ползват канала, не губят текста
         мълчаливо). */
  const MAILTO_MAX = 1900;
  ipcMain.handle('loans:mailto', /** @param {unknown} e @param {IpcArg<'loans:mailto'>} arg @returns {IpcAsyncReply<'loans:mailto'>} */ async (e, { email, subject, body, fallbackBody }) => {
    try {
      if (!email) return { ok: false, error: 'Читателят няма записан имейл.' };
      if (!isValidEmail(email)) return { ok: false, error: 'Записаният имейл не изглежда валиден.' };
      const build = (b) => 'mailto:' + encodeURIComponent(email) +
        '?subject=' + encodeURIComponent(subject || '') +
        '&body=' + encodeURIComponent(b || '');
      const url = build(body);
      if (url.length > MAILTO_MAX && fallbackBody) {
        const short = build(fallbackBody);
        if (short.length <= MAILTO_MAX) {
          await shell.openExternal(short);
          return { ok: true, data: { shortened: true, length: url.length } };
        }
      }
      /* Дължината се проверява ПРЕДИ отварянето. Кирилицата се кодира по 6 знака
         на буква, тоест третото напомняне с десетина заглавия стига до ~6000 знака,
         а обработчиците на mailto: под Windows режат около 2000 — списъкът с
         документи излизаше отрязан по средата, а напомнянето се вписваше като
         изпратено. По-добре е библиотекарят да разбере и да го копира. */
      if (url.length > MAILTO_MAX) {
        return { ok: false, error: 'Писмото е твърде дълго за пощенския клиент (' + url.length
          + ' знака при около 2000 допустими) и би стигнало отрязано. Ползвайте „Копирай текста“ '
          + 'и го поставете в пощата си.' };
      }
      /* Изчаква се. Одит на документите v2.4.17: обещанието не се чакаше и не се
         връщаше, а openExternal ОТКАЗВА, когато няма регистриран пощенски клиент —
         обичайно на библиотечен компютър. Отказът излизаше извън try/catch, екранът
         виждаше ok:true, вписваше напомняне като „изпратено“ и следващото тръгваше
         една степен по-високо, без нищо да е изпратено. */
      await shell.openExternal(url);
      // data: undefined — писмото е отворено цяло (без съкращаване); екранът чете res.data && res.data.shortened.
      return { ok: true, data: undefined };
    } catch (err) { return { ok: false, error: err.message }; }
  });

  // Връщат се обратно към main.js — все още неизвадената "Настройки" (домейн
  // "Големите пет") ги ползва в settings:noticeDefaults.
  return { DEFAULT_NOTICE_SUBJECT, DEFAULT_NOTICE_BODY, DEFAULT_NOTICE_SMS, NOTICE_PLACEHOLDERS };
};
