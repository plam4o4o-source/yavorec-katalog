// Настройки — целият "супер-домейн": основната форма на Настройки,
// номенклатури, лични данни/анонимизация, защита на ЕГН/ЛК с обща парола,
// правила за обслужване по категория, календар, служители, резервни
// копия. Оставен като един файл нарочно — в app.js подсекциите му нямат
// собствени последователни граници (напр. saveSetup/saveLimits/saveNotices
// стоят физически в самия край, под "Календар", далеч от заглавието
// "Настройки"), затова допълнително разбиване носи риск без полза.

/* ---------------- Настройки ---------------- */
function fmtBytes(n) {
  if (n > 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + ' МБ';
  return Math.round(n / 1024) + ' КБ';
}
function fmtDateTime(ms) {
  const d = new Date(ms);
  // Датата и часът от ЕДНА и съща зона (одит v2.4.25): дотук датата идваше от
  // toISOString() (UTC), а часът — местен, и копие от 01:15 на 03.09 се водеше
  // „02.09.2026 01:15“.
  const pad = (n) => String(n).padStart(2, '0');
  return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear() + ' '
    + d.toLocaleTimeString('bg-BG', { hour: '2-digit', minute: '2-digit' });
}
/* ---------------- Настройки (преустроени във v2.4.27) ----------------
   Дотук: 20 карти една под друга (≈6 200 px), осем различни бутона „Запиши…“,
   шест от картите в една обща форма, а останалите — със свои бутони; полета не
   на мястото си („Следващ инвентарен номер“ под „Обслужване“, SRU под
   „Библиотека“); нищо не води до конкретна карта. Сега:
     • шест раздела с лява навигация (лепкава), търсене в настройките и
       адрес #setup/<раздел> (виж route() в bootstrap.js);
     • полетата на settings:update стоят в няколко блока [data-setup-form] —
       saveSetup() ги събира заедно (setupFormData), за да може всеки раздел да
       има собствен бутон „Запиши“, а обработчикът да получи всички именувани
       параметри, както изисква better-sqlite3;
     • рядко пипаните карти са свити (<details>) с едноредово обобщение;
     • дългите обяснения са зад „Как работи“, за да е страницата прегледна.
   Всички id-та, name-ове и onclick функции са същите — тестовете и мускулната
   памет на библиотекаря не се пипат. */
const SETUP_SECTIONS = [
  ['biblioteka', 'Библиотека', 'данни за документите и печата'],
  ['obsluzhvane', 'Обслужване', 'срокове, правила, календар, напомняния'],
  ['fond', 'Фонд', 'инвентарни номера, видове, номенклатури, проверки'],
  ['lichni', 'Лични данни', 'защита на ЕГН, анонимизиране'],
  ['danni', 'Копия и мрежа', 'резервни копия, споделена база, ограничения'],
  ['programa', 'Програма', 'външен вид, обновяване, помощ']
];
function setupSectionOpen(id, title, sub, chips) {
  return `<section class="setupSec" id="setup-${id}" data-title="${esc(title)}">
    <header class="setupHead"><div><h2>${esc(title)}</h2><p class="setupSub">${esc(sub)}</p></div>
      <div class="setupChips" id="chips-${id}">${chips || ''}</div></header>`;
}
const setupHow = (html) => `<details class="setupHow"><summary>Как работи</summary><div class="note" style="margin:8px 0 0">${html}</div></details>`;
const setupCard = (title, body, opts) => `<div class="card setupCard"${opts && opts.id ? ` id="${opts.id}"` : ''}><h3 style="margin-top:0">${title}</h3>${body}</div>`;
const setupMore = (title, summary, body, opts) => `<details class="setupMore"${opts && opts.open ? ' open' : ''}${opts && opts.id ? ` id="${opts.id}"` : ''}>
    <summary><span class="setupMoreTitle">${esc(title)}</span><span class="setupMoreSum">${summary || ''}</span></summary>
    <div class="setupMoreBody">${body}</div></details>`;
const setupSave = (label) => `<div class="toolbar setupSave"><button type="button" class="btn pri" onclick="saveSetup()">${label || 'Запиши настройките'}</button></div>`;

async function renderSetup() {
  const [s, dbLoc, backups, employees, cats, limits] = await Promise.all([
    call(window.api.settings.get()), call(window.api.dbLocation.get()),
    call(window.api.backup.list()), call(window.api.employees.list()),
    call(window.api.categories.list()), call(window.api.limits.usage())
  ]);
  if (!s) return;
  window._EMPLOYEES_ALL = employees || [];
  const activeEmp = (employees || []).filter(e => e.active).length;
  // Отворените свити карти остават отворени и след пречертаване (преглед на кръга):
  // „Запиши ограниченията“ и смяната на папката пречертават страницата.
  const openMore = new Set([...document.querySelectorAll('#view .setupMore[open] .setupMoreTitle')].map(e => e.textContent));
  const backupChip = backups && backups.length
    ? `<span class="chip" id="chipBackup">копие: ${esc(fmtDateTime(backups[0].mtime).slice(0, 10))}</span>`
    : '<span class="chip w" id="chipBackup">няма копия</span>';
  $('#view').innerHTML = `
    ${needsSetup(s) ? `<div class="note" style="border-left-color:var(--brass)">
      <b>Първоначална настройка.</b> Попълнете данните на библиотеката в раздел „Библиотека“ и натиснете
      „Запиши настройките“. Те се използват автоматично навсякъде — в заглавията на актовете,
      протоколите и регистрите за печат, в баркод етикетите и читателските карти, и в лентата
      вляво. Променят се само тук и важат веднага за всички разпечатки.</div>` : ''}
    ${/* С2 (v2.4.71): първоначалната настройка при НАЛИЧНИ копия — най-често не е
          ново читалище, а изчезнала база (антивирусна, спрян ток). Дотук екранът
          мълчеше за копията точно тогава, когато те са изходът. */''}
    ${needsSetup(s) && backups && backups.length ? `<div class="note w" id="setupBackupsNote">
      <b>В папката с резервните копия има ${esc(pl(backups.length, 'копие', 'копия'))}</b> (най-новото —
      ${esc(fmtDateTime(backups[0].mtime))}). Ако това НЕ е ново читалище, а базата е изчезнала (антивирусна
      програма, спрян ток), не попълвайте наново: възстановете най-новото копие от „Копия и мрежа“ →
      „Резервно копие“ → „Възстанови“.</div>` : ''}
    <div class="setupWrap">
    <nav class="setupNav" aria-label="Раздели на настройките">
      <input id="setupSearch" type="search" placeholder="Търсене в настройките…" autocomplete="off"
        oninput="setupFilter(this.value)" aria-label="Търсене в настройките">
      ${SETUP_SECTIONS.map(([id, t, sub]) => `<a href="#setup/${id}" data-sec="${id}" onclick="event.preventDefault();setupGo('${id}')">
        <span class="setupNavT">${esc(t)}</span><span class="setupNavS">${esc(sub)}</span></a>`).join('')}
      <div class="hint setupNavHint" id="setupSearchHint"></div>
    </nav>
    <div class="setupBody">

    ${setupSectionOpen('biblioteka', 'Библиотека', 'Организацията, хората и логото — така, както излизат върху всеки документ за печат.',
      `<span class="chip">${activeEmp ? pl(activeEmp, 'активен служител', 'активни служители') : 'без служители'}</span>`)}
    <form id="stF" data-setup-form onsubmit="return false">
      ${/* Т. 6 (v2.4.96): отпечатъкът при отварянето и броячът, какъвто е бил — виж settings:update. */''}
      <input type="hidden" name="_rev" value="${esc(s._rev || '')}">
      <input type="hidden" name="_next_inv_open" value="${esc(String(s.next_inv_number ?? ''))}">
      <div class="grid g2">
        <div class="card setupCard"><h3 style="margin-top:0">Библиотека</h3>
          ${fld('Организация', 'org', { val: s.org, req: 1 })}
          ${fld('Наименование на библиотеката', 'lib_name', { val: s.lib_name })}
          ${fld('Населено място', 'place', { val: s.place })}
          <div class="grid g2">${fld('ЕИК / БУЛСТАТ', 'bulstat', { val: s.bulstat || '' })}${fld('Рег. № в Мин. на културата', 'reg_no', { val: s.reg_no || '' })}</div>
          <div class="grid g2">${fld('Ръководител', 'director', { val: s.director || '' })}${fld('Длъжност', 'director_role', { val: s.director_role || '' })}</div>
          ${fld('Библиотекар', 'librarian', { val: s.librarian || '' })}
          ${fld('Адрес на сайта', 'cat_url', { val: s.cat_url || '', hint: 'излиза върху читателските карти и в онлайн каталога' })}
          <!-- Бутонът тук записва ЦЯЛАТА форма с настройки (всички блокове
               [data-setup-form]), не само тази карта — едно и също действие,
               достъпно от всеки раздел. -->
          <div class="toolbar" style="margin-top:14px">
            <button type="button" class="btn pri" onclick="saveSetup()">Запиши настройките</button>
          </div>
        </div>
        <div>
          <div class="card setupCard"><h3 style="margin-top:0">Лого на организацията</h3>
            <div class="logoBox">
              ${s.logo ? `<img src="${esc(s.logo)}" alt="лого">` : '<div class="logoEmpty">няма<br>лого</div>'}
              <div>
                <div class="toolbar" style="margin:0">
                  <button type="button" class="btn" onclick="chooseLogo()">${s.logo ? 'Смени…' : 'Избери файл…'}</button>
                  ${s.logo ? '<button type="button" class="btn dgr" onclick="clearLogo()">Премахни</button>' : ''}
                </div>
                <div class="hint" style="margin-top:6px">PNG, JPG, GIF, WEBP или SVG, до 512 KB. Влиза в заглавната част
                на всички документи за печат и в читателските карти.</div>
              </div>
            </div>
          </div>
          <div class="card setupCard"><h3 style="margin-top:0">Постоянна комисия</h3>
            ${fld('Член 1 (библиотекар)', 'committee1', { val: s.committee1 || '' })}
            ${fld('Член 2', 'committee2', { val: s.committee2 || '' })}
            ${fld('Член 3 (счетоводител)', 'committee3', { val: s.committee3 || '' })}
            <div class="hint">Назначава се със заповед на ръководителя; библиотекар и счетоводител са задължителни (чл. 35, ал. 1).</div>
          </div>
        </div>
      </div>
    </form>
    ${setupCard('Служители', `
      ${setupHow('Списъкът е общ за всички компютри, свързани към тази база данни. Изборът „кой служител работи в момента“ (долу вляво в лентата) е локален за всеки компютър и записва избраното име в одитната следа при всяко действие.')}
      <div class="toolbar"><button class="btn pri" onclick="employeeForm()">+ Нов служител</button></div>
      ${employees && employees.length ? `<div class="wrap" style="margin-top:10px"><table class="ledger"><thead><tr>
        <th>Име</th><th>Състояние</th><th><span class="vh">Действия</span></th></tr></thead><tbody>
        ${employees.map(e => `<tr><td>${esc(e.name)}</td>
          <td>${e.active ? '<span class="badge ok">активен</span>' : '<span class="badge warn">неактивен</span>'}</td>
          <td>
            <button class="btn sm" onclick="employeeForm(${e.id})">Редакция</button>
            <button class="btn sm" onclick="toggleEmployeeActive(${e.id},${e.active})">${e.active ? 'Деактивирай' : 'Активирай'}</button>
            <button class="btn sm dgr" onclick="deleteEmployee(${e.id})">Изтрий</button>
          </td></tr>`).join('')}
        </tbody></table></div>` : '<div class="hint">Все още няма добавени служители — без тях одитната следа не знае кой е работил.</div>'}`)}
    </section>

    ${setupSectionOpen('obsluzhvane', 'Обслужване', 'Общите правила за заемане; отделна категория читатели може да има свои — по-долу.',
      `<span class="chip">срок ${dni(s.loan_days || 30)}</span><span class="chip">до ${s.max_books || '∞'} документа</span>`)}
    <div data-setup-form>
      <div class="card setupCard"><h3 style="margin-top:0">Обслужване</h3>
        <div class="grid g2">
          ${fld('Срок за заемане (дни)', 'loan_days', { val: s.loan_days, type: 'number', min: 1 })}
          ${fld('Максимум документи на читател', 'max_books', { val: s.max_books, type: 'number', min: 0, hint: '0 = без ограничение' })}
          ${fld('Брой продължения', 'extensions_count', { val: s.extensions_count, type: 'number', min: 0, hint: 'празно = 2 · 0 = без ограничение' })}
          ${fld('Дни на продължение', 'extension_days', { val: s.extension_days, type: 'number', min: 1 })}
          ${mnyField('Обезщетение за забава (на ден)', 'fine_per_day', { val: s.fine_per_day, min: 0,
            hint: 'проверете стойността' })}
          ${mnyField('Годишна такса', 'annual_fee', { val: s.annual_fee, min: 0 })}
          ${/* Обезщетението за изгубен документ (v2.4.56). Стои тук, до тарифите,
                а не в прозореца „Документът е изгубен“, където се роди: това е
                правило на библиотеката, а не решение по конкретен случай. */''}
          ${/* П1 (v2.4.69): decField, не type="number" — Chromium с език bg-BG
                изпуска запетаята и „2,5“ се записваше като 25 (виж decField в core.js). */''}
          ${decField('Обезщетение за изгубен документ — кратност', 'lost_price_multiplier',
            { val: s.lost_price_multiplier, min: 0,
              hint: 'умножава цената по инвентарната книга · празно = 3 · дробно със запетая, напр. 2,5' })}
          ${mnyField('… когато документът е без вписана цена', 'lost_fallback_amount',
            { val: s.lost_fallback_amount, min: 0, hint: 'празно = 10 €' })}
          <div class="note" style="grid-column:1/-1">
            <b>Чл. 43, ал. 2</b> задължава ползвателя да обезщети библиотеката за изгубен документ,
            но <b>не определя размера</b> — той се приема от настоятелството. Тези две числа са само
            предложението, което програмата показва при приключване на заемане като изгубено;
            сумата се променя и на място, за всеки отделен случай.
          </div>
          <div class="note" style="grid-column:1/-1">
            <b>Тарифите са преобразувани от лева в евро</b> при обновяването до
            v2.4.51 по фиксирания курс 1.95583 и са закръглени до цял евроцент.
            При дребни суми закръгляването се вижда: 0.05 лв./ден става 0.03 €/ден
            (≈ 0.06 лв.). Прегледайте двете стойности и ги задайте както решава
            настоятелството — програмата няма как да знае каква е новата тарифа.
          </div>
        </div>
        <div class="grid g2">
          ${/* П1 (v2.4.69): „0,5“ дни на ден забава ставаше 5 — виж decField в core.js. */''}
          ${decField('Наказание при забава (дни без заемане за всеки ден)', 'suspend_per_day',
            { val: s.suspend_per_day ?? 0, min: 0, hint: '0 = изключено. По-приложимо от глоба в стотинки. Половин ден — 0,5.' })}
          ${fld('Таван на наказанието (дни)', 'suspend_max', { val: s.suspend_max ?? 90, type: 'number', min: 0,
            hint: 'общо за читателя, не за всяко връщане. Празно или 0 = 90 дни по подразбиране.' })}
        </div>
        <div class="grid g2">
          ${fld('2-ро напомняне след (дни просрочие)', 'remind2_days', { val: s.remind2_days ?? 14, type: 'number', min: 0 })}
          ${fld('3-то напомняне след (дни просрочие)', 'remind3_days', { val: s.remind3_days ?? 30, type: 'number', min: 0 })}
        </div>
        ${setupSave()}
      </div>
    </div>
    ${setupCard('Правила по категория читатели', `
      ${setupHow('Празно поле = ползва се общата стойност отгоре. Не е нужно да попълвате всички полета за всяка категория — само тези, които реално се различават (напр. децата с по-кратък срок, специалистите — без наказание).')}
      <div id="circRulesBox">зареждане…</div>
      <div class="toolbar" style="margin-top:8px"><button class="btn" onclick="addCircRule()">+ Правило за категория…</button></div>`)}
    ${setupMore('Календар на библиотеката', 'работни дни и затворени дни — празници и отпуск', `
      ${setupHow('Падеж, паднал се в затворен ден, се измества автоматично към следващия работен ден. Затворените дни не се броят в наказанието за забава.')}
      <div id="calWorkDays">зареждане…</div>
      <div class="toolbar" style="margin-top:10px"><button class="btn" onclick="saveWorkDays()">Запиши работните дни</button></div>
      <h4 class="setupH4">Затворени дни (официални празници, отпуск)</h4>
      <div class="toolbar">
        ${fld('Дата', 'calDate', { type: 'date', val: today() })}
        ${fld('Причина', 'calReason', { val: '', hint: 'по желание' })}
        <div class="field"><label>&nbsp;</label><button class="btn" onclick="addClosedDay()" style="width:100%">+ Добави</button></div>
      </div>
      <div id="calClosedBox">зареждане…</div>`)}
    ${setupMore('Шаблони за напомняния', 'писмо, SMS и тема — по подразбиране или свои', `
      ${setupHow('Текстовете за писмо, SMS и заглавие на напомнянията за просрочени материали (раздел „Просрочени“) се редактират тук. Плейсхолдър във фигурни скоби, напр. <code>{reader}</code>, се заменя автоматично при подготовката на всяко напомняне. Оставете поле празно, за да ползвате текста по подразбиране.')}
      <div class="hint" id="noticePh" style="margin:6px 0 10px;line-height:1.7">зареждане на плейсхолдъри…</div>
      <form id="noticesF" onsubmit="return false">
        <input type="hidden" name="_rev" value="${esc(s._rev_notices || '')}">
        ${fld('Тема на писмото', 'notice_subject', { val: s.notice_subject || '', hint: 'използва се само за имейл' })}
        ${fld('Текст на писмото', 'notice_body', { type: 'textarea', rows: 9, val: s.notice_body || '' })}
        ${fld('Кратък текст за SMS', 'notice_sms', { type: 'textarea', rows: 2, val: s.notice_sms || '' })}
      </form>
      <div class="toolbar">
        <button class="btn pri" onclick="saveNotices()">Запиши шаблоните</button>
        <button class="btn" onclick="resetNoticeTemplates()">Възстанови по подразбиране</button>
      </div>`)}
    </section>

    ${setupSectionOpen('fond', 'Фонд', 'Инвентарни номера, видове документи, контролирани списъци и проверка на данните.',
      `<span class="chip">следващ инв. № ${esc(String(s.next_inv_number ?? '—'))}</span>`)}
    <div data-setup-form>
      <div class="card setupCard"><h3 style="margin-top:0">Инвентарна книга</h3>
        <div class="grid g2">
          ${fld('Следващ инвентарен номер', 'next_inv_number', { val: s.next_inv_number, type: 'number', min: 1,
            hint: 'предлага се при всеки нов документ и се увеличава сам' })}
          ${/* С8 (v2.4.71): decField, не type="number" — „40,5“ се записваше като 405
                (Chromium с bg-BG изпуска запетаята). Границата 0–100 е в
                обработчика; тук и в saveSetup() само се предупреждава по-рано. */''}
          ${decField('Фонд на свободен достъп (%)', 'free_access_pct', { val: s.free_access_pct, min: 0,
            hint: 'определя допустимите естествени загуби при инвентаризация (чл. 41) · от 0 до 100, дробно със запетая, напр. 62,5' })}
        </div>
        ${setupSave()}
      </div>
    </div>
    ${categoriesCardHtml(cats)}
    ${setupMore('Номенклатури', 'контролирани списъци за полетата с избор', `
      ${setupHow('Контролирани списъци за полетата с избор — така „худ. л-ра“ и „художествена литература“ не се разпиляват като различни стойности. Вторият (незадължителен) надпис на реда е <b>публичният</b> — той се показва в онлайн каталога вместо вътрешния (напр. вътрешно „краеведски“, публично „Краезнание“). Записва се по един ред за стойност: <code>стойност | публичен надпис</code>.')}
      <div id="avEditors">зареждане…</div>`)}
    ${setupMore('Авторски знак', 'таблица за подписване по фамилията', `
      ${setupHow('Авторският знак („В-15“) се взима от <b>авторска таблица</b> — печатно издание с буквосъчетания и числата срещу тях. Таблицата <b>не идва с програмата</b> (тя е чуждо издание и не се разпространява с нея): внася се веднъж от файла на самата библиотека — <code>.docx</code>, <code>.odt</code>, <code>.xlsx</code>, <code>.csv</code>, <code>.txt</code> или записана страница. След това във формата на документа копчето „Предложи“ до полето „Авторски знак“ смята знака по фамилията и показва <b>по кой ред</b> го е сметнало. Програмата само предлага — знакът се записва от вас.')}
      <div id="amBox">зареждане…</div>`)}
    ${setupCard('Проверка на данните', `
      ${setupHow('Търси несъответствия, които програмата не може да поправи сама: няколко екземпляра под един инвентарен номер, бройка 0, документ „отчислен“ без акт, един баркод на няколко документа. Нищо не се променя без ваше изрично действие, и нито едно от поправянията не променя броя документи или стойността на фонда.')}
      <div class="toolbar"><button class="btn" onclick="runDataChecks()">Провери сега</button></div>
      <div id="dataChecks"></div>`)}
    ${setupMore('Въвеждане на данни от друга система', 'CSV, TXT, TSV, XLSX — от АБ, iLib или Excel', `
      ${setupHow('Ако библиотеката е водила фонда в друга програма (<b>АБ</b>, <b>iLib</b>) или в таблица на Excel, записите се въвеждат оттам, вместо да се преписват на ръка. Четат се <b>CSV</b>, <b>TXT</b>, <b>TSV</b> и <b>XLSX</b>; кирилицата в стари файлове (Windows-1251) се разпознава сама. След избора се показва как са разпознати колоните и първите редове — съответствието се проверява и поправя, преди нещо да се запише. <b>Направете резервно копие преди голямо въвеждане.</b>')}
      <div class="toolbar"><button class="btn pri" onclick="importChoose()">Избери файл за въвеждане…</button></div>`)}
    <div data-setup-form>
      ${setupMore('SRU сървър за въвеждане на записи', esc(s.sru_endpoint || 'Library of Congress (по подразбиране)'), `
        ${fld('Адрес на SRU сървъра', 'sru_endpoint', { val: s.sru_endpoint || '',
          hint: 'по подразбиране: каталогът на Library of Congress (безплатен, без договор). Ако библиотеката получи достъп до SRU на НБКМ/COBISS, адресът се сменя тук.' })}
        ${setupSave()}`)}
    </div>
    </section>

    ${setupSectionOpen('lichni', 'Лични данни', 'ЗЗЛД / GDPR: защита на ЕГН и № ЛК, анонимизиране на стара история.',
      `<span class="chip" id="chipPdp">защита: …</span>`)}
    <!-- Картата стои ИЗВЪН [data-setup-form] по две причини: loadPdpBox() вкарва
         поле за парола, което не бива да пътува към settings:update; и вложена
         <form> в друга <form> се изхвърля от HTML парсера. -->
    ${setupCard('Защита на ЕГН / № лична карта', `
      ${setupHow('ЕГН и номер на лична карта на читателите могат да се пазят <b>криптирани</b> в самата база данни, с обща парола за всички компютри, които ползват тази база — важи и за споделена мрежова база. Останалите данни на читателя (име, адрес, телефон, история на заемания) не са засегнати и работят нормално без паролата. Паролата се въвежда веднъж на всеки компютър, докато програмата работи. <b>Ако паролата бъде забравена, ЕГН/№ ЛК стават невъзстановими</b> — както при криптирано резервно копие.')}
      <div id="pdpBox">зареждане…</div>`)}
    <div data-setup-form>
      <div class="card setupCard"><h3 style="margin-top:0">Анонимизиране (ЗЗЛД / GDPR)</h3>
        ${setupHow('Върнати заемания, по-стари от зададения срок, могат да се <b>анонимизират</b>: името на читателя изчезва от историята, а за статистиката остава само „категория · година“ (напр. „дете до 14 г. · 2024“). Обезличават се и записите в одитната следа и старите търсения. Действието е <b>необратимо</b> и се изпълнява само с бутона — никога автоматично. Съгласията на читателите се записват с дата (във формата на всеки читател).')}
        <div class="grid g2">
          ${fld('Анонимизиране на заемания, по-стари от (години)', 'anonymize_years',
            { val: s.anonymize_years ?? 0, type: 'number', min: 0, hint: '0 = изключено · запишете, преди да анонимизирате' })}
          <div class="field"><label>&nbsp;</label>
            <button type="button" class="btn" onclick="runAnonymize()" style="width:100%">Анонимизирай сега…</button></div>
        </div>
        <div class="hint" id="anonHint">зареждане…</div>
        ${setupSave()}
      </div>
    </div>
    </section>

    ${setupSectionOpen('danni', 'Копия и мрежа', 'Резервни копия, споделена база за няколко компютъра, ограничения.', backupChip)}
    ${setupMore('Резервно копие',
      backups && backups.length
        ? esc('последно: ' + fmtDateTime(backups[0].mtime).slice(0, 10) + ' · ' + pl(backups.length, 'копие', 'копия'))
        : 'няма направени копия', `
      ${setupHow('Всяко действие (нов документ, заемане, връщане, отчисляване и т.н.) се записва автоматично в базата данни — няма нужда от бутон „Запази“ за самите данни. Освен това програмата прави <b>автоматични резервни копия</b> в подпапка <code>backups</code> до базата данни: едно при първото стартиране за деня, едно при затваряне на програмата и по едно на всеки 3 часа, <i>ако</i> в базата е било записвано нещо ново (компютър, който стои включен със седмици, иначе би останал без ново копие). Пазят се <b>всекидневните копия за 30 дни, по едно на седмица за 3 месеца и по едно на месец за 2 години</b> — сгрешено отчисляване или изтрит читател често излизат наяве чак при годишната инвентаризация. Всяко прясно записано копие се проверява (SQLite <code>integrity_check</code>), преди да заеме мястото си, така че в списъка да не стоят наполовина записани файлове. Копията служат за възстановяване при срив на компютъра/програмата, или за пренасяне на данните на друг компютър със същата програма.')}
      <div id="autoBkBox"></div>
      <div class="toolbar">
        <button class="btn pri" onclick="backupNowForm()">Направи резервно копие сега…</button>
        <button class="btn" onclick="restoreBackupBrowse()">Възстанови от файл…</button>
      </div>
      ${backups && backups.length ? `<div class="wrap" style="margin-top:10px"><table class="ledger"><thead><tr>
        <th>Файл</th><th>Дата и час</th><th>Размер</th><th>Вид</th><th><span class="vh">Действия</span></th></tr></thead><tbody>
        ${backups.map(b => `<tr><td style="font-family:var(--mono);font-size:12px">${esc(b.name)}</td>
          <td class="num">${fmtDateTime(b.mtime)}</td><td class="num">${fmtBytes(b.size)}</td>
          <td>${b.auto ? '<span class="badge">автоматично</span>' : '<span class="badge ok">ръчно</span>'}
              ${b.encrypted ? '<span class="badge" title="Защитено с парола">🔒 криптирано</span>' : ''}</td>
          <td><button class="btn sm" onclick="restoreBackupFromList('${jsq(b.path)}')">Възстанови</button></td></tr>`).join('')}
        </tbody></table></div>` : '<div class="hint">Все още няма направени резервни копия.</div>'}`)}
    ${/* ПЪЛЕН ИЗНОС (v2.4.56). Дотук износ имаше само за читатели, каталог,
          дневник и одитна следа — заеманията, актовете, постъпленията,
          периодиката, инвентаризациите и резервациите нямаха НИКАКЪВ. Тоест
          мигрирането към нов компютър работеше (през резервното копие), но изход
          ИЗВЪН тази програма нямаше: при смяна на софтуер или спрял проект
          библиотеката оставаше зависима от това някой да отвори SQLite файл. За
          обществена библиотека с нормативни регистри това е реална зависимост. */''}
    ${setupMore('Пълен износ на данните', 'всяка таблица като CSV в един ZIP', `
      ${setupHow('Изнася <b>всяка</b> таблица от базата като отделен CSV файл в един ZIP архив, заедно с <code>PROCHETI-ME.txt</code>, който обяснява кой файл какво съдържа. CSV се отваря с Excel и LibreOffice и се чете от всяка друга програма — за разлика от резервното копие, което е във формàта на тази програма. <b>ЕГН и номерът на личната карта не излизат в този архив.</b> Докато защитата на личните данни е заключена, скрити са и адресът, телефонът, имейлът и данните на гаранта. Пълно копие <i>с</i> личните данни е криптираното резервно копие по-горе.')}
      <div class="toolbar"><button type="button" class="btn" onclick="runFullExport()">Пълен износ на данните (CSV в ZIP)…</button></div>`)}
    ${setupMore('Работа в мрежа (няколко компютъра)', esc(dbLoc && !dbLoc.isDefault ? (dbLoc.folder || 'персонализирана папка') : 'локална папка по подразбиране'), `
      ${setupHow('За да работят няколко работни компютъра с една и съща база данни, посочете папка на <b>споделен мрежов диск</b> (напр. картографиран диск <code>Z:\\</code> или път от вида <code>\\\\СЪРВЪР\\споделена-папка</code>) — всички програми, сочещи към тази папка, ще виждат едни и същи данни.<br><br><b>Важно за надеждността:</b> SQLite (форматът на базата данни) официално <b>не е препоръчан</b> за едновременен запис от няколко компютъра върху мрежов диск (SMB) — заключването на файлове по мрежата не винаги работи коректно и в редки случаи може да доведе до повредена база. Препоръки: работете един по един, когато е възможно; правете редовно резервно копие на файла <code>library.db</code>; ако забележите грешки „database is locked“ или повредени данни — върнете последното добро резервно копие.')}
      <div class="hint">Текуща папка: <b style="font-family:var(--mono)">${esc(dbLoc ? dbLoc.folder : '')}</b>
      ${dbLoc && dbLoc.isDefault ? ' (по подразбиране, локална)' : ' (персонализирана)'}</div>
      <div class="toolbar">
        <button class="btn pri" onclick="chooseDbLocation()">Избери мрежова/друга папка…</button>
        ${dbLoc && !dbLoc.isDefault ? '<button class="btn" onclick="resetDbLocation()">Върни към локалната по подразбиране</button>' : ''}
      </div>
      <div id="netBox" style="margin-top:12px">зареждане…</div>`)}
    ${setupMore('Ограничения на записите', limits && (limits.limitBooks > 0 || limits.limitReaders > 0)
        ? `документи: ${limits.limitBooks || '∞'} · читатели: ${limits.limitReaders || '∞'}` : 'без ограничение', `
      ${setupHow('Горна граница за броя записи в програмата. <b>0 означава без ограничение.</b> Проверява се само при добавяне на нов запис — вече въведените данни остават достъпни и редактируеми дори ако лимитът бъде намален по-късно.')}
      <form id="limF" onsubmit="return false"><div class="grid g2">
        ${/* v2.4.57: броят вече е БЕЗ отчислените. Дотук се броеше COUNT(*) от
              всички редове — а по чл. 39 отчисленият ред се пази безсрочно и
              books:delete отказва да го изтрие. Двете правила се заключваха
              едно друго: библиотека на тавана не можеше да добави документ,
              колкото и да отчислява. */''}
        ${fld('Лимит на документите във фонда', 'limit_books', { val: limits ? limits.limitBooks : 0, type: 'number', min: 0,
          hint: limits ? 'в момента: ' + limits.books.toLocaleString('bg-BG') + ' (отчислените не се броят)' : '' })}
        ${fld('Лимит на читателите', 'limit_readers', { val: limits ? limits.limitReaders : 0, type: 'number', min: 0,
          hint: limits ? 'в момента: ' + limits.readers.toLocaleString('bg-BG') : '' })}
      </div></form>
      ${limits && (limits.limitBooks > 0 || limits.limitReaders > 0) ? `
        <div style="margin-top:6px">
          ${limits.limitBooks > 0 ? limitBarHtml('Документи', limits.books, limits.limitBooks) : ''}
          ${limits.limitReaders > 0 ? limitBarHtml('Читатели', limits.readers, limits.limitReaders) : ''}
        </div>` : ''}
      <div class="toolbar"><button class="btn pri" onclick="saveLimits()">Запиши ограниченията</button></div>`)}
    ${/* ОНЛАЙН ДОСТЪП ЗА ЧИТАТЕЛИ (v2.4.76). Свито и почти празно, докато не бъде
          въведен код за активация: за библиотека без такъв код тук стои само
          едно поле, а нищо не тръгва навън. Съдържанието го рисува
          loadOnlineBox() по online:status — картата се пази извън
          [data-setup-form], защото ключът за качване нарочно не минава през
          settings:update (не влиза в общата форма, в одитния диференц и в
          „Пълен износ“). */''}
    ${setupMore('Онлайн достъп за читатели', '<span id="onlineSum">…</span>', `
      ${setupHow('Читателите на библиотеката могат да виждат в <b>мобилното приложение на читалището</b> кои документи държат в момента, докога са им срокът и картата. Компютърът на библиотеката <b>не е сървър</b> и не е достъпен отвън: програмата само изпраща по защитена връзка (HTTPS) към моста на сайта <i>снимка</i> на читателите, които са дали <b>отделно, датирано съгласие</b> и имат издаден ПИН — номер на карта, име, категория, срок на картата и отворените заемания. <b>ЕГН, лична карта, адрес, телефон и имейл никога не се изпращат.</b> Възможността се включва само с код за активация от разработчика; без него и без ключ за качване нищо не напуска компютъра.')}
      <div id="onlineBox">зареждане…</div>`, { id: 'setupOnline' })}
    ${setupMore('Антивирусна защита', 'изключения за Windows Defender — веднъж, при инсталиране', `
      ${setupHow('От v2.5.0 програмата е с цифров подпис, но Windows Defender и други антивирусни понякога пак спират инсталирането на ново издание или заключват файловете на програмата — базата данни, резервните копия, папката на каталога. Това е <b>фалшива тревога</b> за файл, който още не познават, не признак за зловреден код. Скриптът добавя папките на програмата в изключенията на Windows Defender и я разрешава през „Защита от рансъмуер“. Записва се като файл, който се изпълнява <b>веднъж, като администратор</b> (десен бутон → „Изпълни като администратор“).')}
      <div class="toolbar">
        <button class="btn pri" onclick="avScript()">Скрипт за Defender…</button>
        <button class="btn" onclick="avCopyDirs()">Копирай папките (за AVG и др.)</button>
        <button class="btn" onclick="avHelp()">Какво да направя?</button>
      </div>`)}
    ${/* „ЗАПОЧВАНЕ НА ЧИСТО“ (v2.4.64) — най-долу в раздела и нарочно свито.
          Дотук единственият начин беше ръчен: затвори програмата, намери
          папката, преименувай library.db. Това е действие, което библиотекарят
          прави веднъж грешно и губи годината си работа. Стои ДО резервните
          копия, защото първото, което прави, е резервно копие, и защото
          изходът от сгрешено изтриване е точно списъкът с копия отгоре.
          Самият бутон само ОТВАРЯ прозореца с обяснението — нищо не се изтрива,
          докато думата „ИЗТРИЙ“ не бъде написана на ръка. */''}
    ${setupMore('Изтриване на всички данни (започване на чисто)',
      'необратимо · прави резервно копие · за нова библиотека или след обучение', `
      ${setupHow('Изтрива <b>всички данни за фонда, читателите, заеманията и краезнанието</b> и връща програмата в състоянието на нова инсталация, <b>без</b> да губи настройките на библиотеката. Служи за три неща: читалище, което е въвеждало пробни записи, докато свикне с програмата, и започва истинското описване на фонда; компютър, който минава към друга библиотека; и обучение или демонстрация, след която демонстрационните данни трябва да изчезнат. <b>Преди изтриването се прави пълно резервно копие</b> на цялата база — ако копието не успее, не се изтрива нищо. Копието остава в папката с резервните копия и от него всичко се връща обратно („Възстанови от файл…“ по-горе). Ако просто искате да се отървете от няколко сгрешени записа, не ползвайте това — поправете или изтрийте самите записи.')}
      <div class="note d" style="margin-top:0"><b>Необратимо.</b> Единственият път назад е резервното копие,
        което програмата прави точно преди изтриването. Прозорецът по-долу показва <b>какво изчезва</b> и
        <b>какво остава</b>, с точните числа, преди да потвърдите.</div>
      <div class="toolbar">
        <button type="button" class="btn dgr" onclick="resetAllForm()">Изтриване на всички данни…</button>
      </div>`)}
    </section>

    ${setupSectionOpen('programa', 'Програма', 'Външен вид, обновяване и връзка с разработчика.',
      `<span class="chip">v${esc(String((APP_CREDIT_TEXT.match(/v([\d.]+)/) || [])[1] || ''))}</span>`)}
    ${setupCard('Външен вид', `
      <div class="hint" style="margin-top:0;margin-bottom:10px">Избраната тема се прилага веднага на всички компютри, които ползват тази база данни.</div>
      <div class="styleCards">
        ${UI_STYLES.map(st => {
          const on = themeStyle(s.theme) === st.id;
          const pv = THEMES.find(x => x.id === (st.id === 'system' ? '8' : (st.theme || (on ? s.theme : lastClassicTheme())))) || THEMES[0];
          return `<div class="styleCard${on ? ' on' : ''}" data-style="${esc(st.id)}">
          <div class="stylePrev ${esc(st.id)}" aria-hidden="true" style="--pv-spine:${pv.spine};--pv-brass:${pv.brass};--pv-paper:${pv.paper}">
            <span class="pvRail"><i></i><i></i><i></i><i></i></span>
            <span class="pvMain"><span class="pvTop"></span>
              <span class="pvCards"><i></i><i></i><i></i></span>
              <span class="pvTable"><i></i><i></i><i></i></span>
              <span class="pvBtn"></span></span>
          </div>
          <div class="styleBody">
            <div class="styleName">${esc(st.name)}</div>
            <div class="hint">${esc(st.desc)}</div>
            <button type="button" class="btn sm styleBtn${on ? '' : ' pri'}" ${on ? 'disabled' : ''}
              onclick="chooseStyle('${esc(st.id)}')">${on ? '✓ Избрана' : 'Избери'}</button>
          </div>
        </div>`;
        }).join('')}
      </div>
      <div class="hint" style="margin:14px 0 8px">Цветова гама на класическия стил (изборът на гама включва и класическия стил):</div>
      <div class="themeRow">
        ${THEMES.filter(t => !t.style).map(t => `<button type="button" class="themeSw${s.theme === t.id ? ' on' : ''}" data-theme-id="${esc(t.id)}" onclick="setTheme('${t.id}')" title="${esc(t.name)}">
          <span class="themeSwSpine" style="background:${t.spine}"></span>
          <span class="themeSwBrass" style="background:${t.brass}"></span>
          <span class="themeSwName" style="background:${t.paper}">${esc(t.name)}${s.theme === t.id ? ' ✓' : ''}</span>
        </button>`).join('')}
      </div>
      <div class="uiPrefs">
        <div class="uiPrefsHead">На този компютър</div>
        <div class="hint" style="margin-top:0">Размерът, текстът и анимациите се помнят само тук — другите компютри с тази база не се променят.</div>
        ${[['density', 'Размер на интерфейса'], ['text', 'Размер на текста'], ['motion', 'Анимации']].map(([k, lbl]) => {
          const cur = /** @type {Record<string, string>} */ (uiPrefs())[k];
          return `<div class="uiPrefRow"><span class="uiPrefLbl">${esc(lbl)}</span>
            <span class="uiPrefSeg" role="group" aria-label="${esc(lbl)}" data-pref="${esc(k)}">${UI_PREF_CHOICES[/** @type {'density'|'text'|'motion'} */ (k)].map(([v, t]) =>
              `<button type="button" class="${cur === v ? 'on' : ''}" data-val="${esc(v)}" aria-pressed="${cur === v}" onclick="setUiPref('${esc(k)}','${esc(v)}')">${esc(t)}</button>`).join('')}</span></div>`;
        }).join('')}
      </div>
      <label class="chk" style="margin-top:12px"><input type="checkbox" ${s.scan_sound == null || +s.scan_sound ? 'checked' : ''}
        onchange="setScanSound(this.checked)"><span>Звуков сигнал при сканиране в „Заемане и връщане“ —
        кратък висок тон при успех, двоен нисък при отказ/забава/заделена книга.</span></label>`)}
    ${/* С7 (v2.4.71): #updBox се обновява сам (auto-update.js), без пречертаване
          на цялата форма — иначе незаписаното в „Настройки“ изчезваше. */''}
    ${setupCard('Обновяване', '<div id="updBox">' + updateStatusHtml() + '</div>')}
    ${setupCard('Помощ и обратна връзка', `
      <div class="note" style="margin-top:0">Програмата се ползва от читалищни, общински и училищни библиотеки в
      цялата страна — съобщение за забелязана грешка помага на всички.
      <b>Не прилагайте файла на базата данни или лични данни на читатели</b> към съобщението — опишете само
      какво сте направили и какво се случи.</div>
      <div class="hint" style="margin-bottom:4px">Имейл за връзка и поддръжка:
        <b style="font-family:var(--mono)">${esc(DEV_CONTACT_EMAIL)}</b></div>
      <div class="hint" style="margin-bottom:4px">Уебсайт на програмата:
        <a href="${esc(DEV_SITE_URL)}" target="_blank" rel="noopener">${esc(DEV_SITE_URL.replace(/^https?:\/\//, ''))}</a></div>
      <div class="hint" style="margin-bottom:10px">Сайт на разработчика:
        <a href="${esc(DEV_AUTHOR_URL)}" target="_blank" rel="noopener">${esc(DEV_AUTHOR_URL.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a></div>
      <div class="toolbar">
        <button type="button" class="btn pri" onclick="reportBug()">Съобщи за грешка…</button>
        <button type="button" class="btn" onclick="copyDevEmail()">Копирай имейла</button>
      </div>`)}
    <div class="devCredit"><a href="${esc(DEV_AUTHOR_URL)}" target="_blank" rel="noopener"
      title="Сайт на разработчика — ${esc(DEV_AUTHOR_URL.replace(/^https?:\/\//, '').replace(/\/$/, ''))}"><img src="assets/dev-logo.png" alt="Пламен Христов — сайт на разработчика"></a>
      <div class="hint" style="font-family:var(--mono);font-size:10.5px">${esc(APP_CREDIT_TEXT)}</div></div>
    </section>

    </div></div>`;
  if (openMore.size) /** @type {NodeListOf<HTMLDetailsElement>} */ (document.querySelectorAll('#view .setupMore')).forEach(d => {
    const t = d.querySelector('.setupMoreTitle'); if (t && openMore.has(t.textContent)) d.open = true;
  });
  setupInitNav();
  loadNoticePlaceholders();
  loadAvEditors();
  loadAuthorMarkBox();
  loadAnonHint();
  loadPdpBox();
  loadCircRulesBox();
  loadCalendarBox();
  loadAutoBackupBox();
  loadOnlineBox();
  loadNetBox();
}
/* ---------------- Онлайн достъп за читатели (v2.4.76) ----------------
   Само по online:status. Без активация — едно поле „Код за активация“ и бутон;
   с активация — данните от кода, адрес на моста, ключ за качване (полето никога
   не показва записания ключ — празно значи „не го сменяй“), състояние на
   последното изпращане и бутоните „Изпрати сега“ / „Деактивирай“. */
async function loadOnlineBox() {
  const el = $('#onlineBox'); if (!el) return;
  const st = await call(window.api.online.status());
  const sum = $('#onlineSum');
  if (!st || !st.activated) {
    if (sum) sum.textContent = 'не е активиран';
    el.innerHTML = `<div class="hint" style="margin:0 0 8px">Не е активиран. Ако читалището има договорен достъп за
      мобилното приложение, въведете получения код за активация.</div>
      <div id="onlineActivateF" style="max-width:520px">
        ${fld('Код за активация', 'token', { hint: 'дълъг низ от разработчика; носи кода на библиотеката и срока' })}
      </div>
      <div class="toolbar" style="margin:0"><button type="button" class="btn" onclick="onlineActivate()">Активирай</button></div>`;
    return;
  }
  if (sum) sum.textContent = 'активиран · ' + pl(st.consentingReaders, 'читател със съгласие', 'читатели със съгласие');
  const status = st.lastError
    ? `<div class="note w" style="margin:8px 0">⚠ Последното изпращане не успя: ${esc(st.lastError)}</div>`
    : (st.lastSync ? `<div class="hint" style="margin:8px 0">Последно изпратено: ${esc(fmtIsoDateTime(st.lastSync))}${onlineUnchangedNote(st)}.</div>`
      : '<div class="hint" style="margin:8px 0">Още не е изпращано.</div>');
  el.innerHTML = `
    <div class="note" style="margin:0 0 10px">✅ Активиран за <b>${esc(st.name || st.lib)}</b> (код <code>${esc(st.lib)}</code>),
      валиден до <b>${esc(bg(st.exp))}</b> г. Читатели със съгласие и ПИН: <b>${st.consentingReaders}</b>${st.pending ? ' · насрочено изпращане' : ''}.</div>
    <div id="onlineSettingsF">
      <div class="grid g2">
        ${fld('Адрес на моста', 'online_bridge_url', { val: st.bridgeUrl || '', hint: 'напр. https://chyavorec.org/api/invlib' })}
        ${fld('Ключ за качване', 'online_upload_key', { type: 'password',
          hint: st.hasUploadKey ? 'зададен — попълнете само за смяна' : 'от разработчика; без него нищо не се изпраща' })}
      </div>
    </div>
    ${status}
    <div class="toolbar" style="margin:0">
      <button type="button" class="btn pri" onclick="onlineSaveSettings()">Запиши</button>
      <button type="button" class="btn" onclick="onlineSyncNow()" ${st.bridgeUrl && st.hasUploadKey ? '' : 'disabled'}>Изпрати сега</button>
      <button type="button" class="btn dgr" onclick="onlineDeactivate()">Деактивирай</button>
    </div>`;
}
window.loadOnlineBox = loadOnlineBox;
/* v2.4.83: последната връзка с моста е била „без промени“ (снимката е същата
   като последната пълна и не е пътувала отново) — това също е успешно
   изпращане; бележката казва и кога е тръгнала последната пълна снимка. */
/** @param {{ lastSync: string | null, lastFull?: string | null }} st */
function onlineUnchangedNote(st) {
  if (!st.lastFull || !st.lastSync || st.lastFull === st.lastSync) return '';
  return ' (без промени; последна пълна снимка: ' + esc(fmtIsoDateTime(st.lastFull)) + ')';
}
/* ISO момент (UTC, от online_last_sync) → местна дата и час за екрана. */
function fmtIsoDateTime(iso) {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? String(iso) : fmtDateTime(t);
}
async function onlineActivate() {
  const d = formData('#onlineActivateF');
  if (!String(d.token || '').trim()) return toast('Въведете кода за активация.', 'err');
  const res = await window.api.online.activate({ token: String(d.token).trim() });
  if (!res.ok) return toast(res.error, 'err');
  toast('Онлайн достъпът е активиран за „' + (res.data.name || res.data.lib) + '“. Попълнете адреса на моста и ключа за качване.', 'ok');
  loadOnlineBox();
}
window.onlineActivate = onlineActivate;
async function onlineSaveSettings() {
  const d = formData('#onlineSettingsF');
  const res = await window.api.online.updateSettings({ online_bridge_url: d.online_bridge_url, online_upload_key: d.online_upload_key });
  if (!res.ok) return toast(res.error, 'err');
  toast('Настройките за онлайн достъп са записани.', 'ok');
  loadOnlineBox();
}
window.onlineSaveSettings = onlineSaveSettings;
async function onlineSyncNow() {
  toast('Изпращане към моста…');
  const res = await window.api.online.syncNow();
  if (!res.ok) { toast(res.error, 'err'); loadOnlineBox(); return; }
  toast('Снимката е изпратена към моста.', 'ok');
  loadOnlineBox();
}
window.onlineSyncNow = onlineSyncNow;
async function onlineDeactivate() {
  if (!await askConfirm('Да се деактивира ли онлайн достъпът за читатели? Програмата ще спре да изпраща данни към моста; '
    + 'съгласията и ПИН кодовете на читателите остават в базата.', { kind: 'danger', title: 'Онлайн достъп за читатели', okLabel: 'Деактивирай' })) return;
  const res = await window.api.online.deactivate();
  if (!res.ok) return toast(res.error, 'err');
  toast('Онлайн достъпът е деактивиран.', 'ok');
  loadOnlineBox();
}
window.onlineDeactivate = onlineDeactivate;
/* ---------------- Състояние на автоматичното резервно копие ----------------
   Дневното копие се криптира само когато защитата на личните данни е
   конфигурирана И отключена (тогава ползва нейната парола). Иначе на диска —
   по документирания сценарий често в СПОДЕЛЕНА мрежова папка — стоят 30 дневни
   копия с имената, адресите и телефоните на всички читатели в чист текст.
   Затова състоянието се показва тук, до самите копия, а не само в одита. */
async function loadAutoBackupBox() {
  const el = $('#autoBkBox'); if (!el) return;
  subscribeAutoBackupEvents();
  const st = await call(window.api.backup.autoStatus());
  if (!st) { el.innerHTML = ''; return; }
  /* Четирите случая идват готови от main процеса (backup:autoStatus), който ги
     смята по ДЕЙСТВИТЕЛНИЯ файл за деня, а не по настройките. Резервното
     извеждане тук е заради по-стар main (и заради тестове, които подават само
     encrypted/pdpConfigured): тогава „провалено криптиране“ просто не се знае. */
  const state = st.state || (st.encrypted ? 'encrypted' : (st.pdpConfigured ? 'locked' : 'off'));
  /* Колко некриптирани дневни копия лежат на диска ТОЧНО СЕГА. Общото „копията не
     се криптират“ се чете като бъдещо време; числото показва вече натрупаната
     експозиция — всяко от тези копия е пълен списък с имена, адреси, телефони и
     ЕГН на читателите. */
  const plainDaily = Number(st.plainDailyCount) || 0;
  const plainRestore = Number(st.plainRestoreCount) || 0;
  /* ДНЕВНИ И МЕЖДИННИ СЕ НАЗОВАВАТ ПООТДЕЛНО (v2.4.65, кръг 42, находка В11).
     `plainDailyCount` брои ВСИЧКИ `auto-*.db`, тоест и междинните
     `auto-ГГГГ-ММ-ДД-ЧЧММ.db` — те се правят от таймера на всеки 3 часа и при
     всяко затваряне на програмата, до 4 на ден. Надписът обаче ги описваше като
     „некриптирани ДНЕВНИ копия“, а обяснението до него ги обявяваше за копия
     „отпреди включването на защитата“ — и двете неверни за файл, направен
     преди час. Библиотекарка, включила защитата днес, броеше файловете в
     папката, виждаше днешни дати и решаваше, че числото на екрана е грешно.
     Общото число не се променя (експозицията е същата), но двата вида се
     назовават с истинските си имена. По-стар main процес не праща
     `plainIntradayCount` — тогава надписът остава както досега. */
  const plainIntraday = Number(st.plainIntradayCount) || 0;
  const plainOnlyDaily = Math.max(0, plainDaily - plainIntraday);
  const plainKinds = [
    plainOnlyDaily ? `<b>${plainOnlyDaily}</b> ${plainOnlyDaily === 1 ? 'дневно' : 'дневни'}` : '',
    plainIntraday ? `<b>${plainIntraday}</b> ${plainIntraday === 1 ? 'междинно' : 'междинни'}
      (от таймера на всеки 3 часа и при затваряне на програмата)` : ''
  ].filter(Boolean).join(' и ');
  const plainNote = plainDaily > 0
    ? ` В папката с резервните копия в момента има <b>${plainDaily}</b>
        ${plainDaily === 1 ? 'некриптирано автоматично копие' : 'некриптирани автоматични копия'}
        ${plainKinds ? '— ' + plainKinds + ' — ' : ''}(всяко е пълен списък с личните данни на читателите).`
    : '';
  /* Предпазните копия отпреди възстановяване се броят ОТДЕЛНО и НЕ се предлагат за
     изтриване: те не са дневни копия и са единственият изход от сгрешено
     възстановяване. Одит v2.4.24, преглед на поправките от същия кръг. */
  const restoreNote = plainRestore > 0
    /* Числото брои И двата префикса (backup.js: „before-restore-“ и от v2.4.64
       „before-reset-“), затова и надписът трябва да ги назове и двата — иначе
       библиотекарката търси в папката файлове „before-restore-…“, брои по-малко
       от обявеното и решава, че екранът лъже. Копието отпреди изтриването е и
       по-важното от двете: след „Започване на чисто“ то е единственото, което
       още съдържа старата библиотека. */
    ? `<div class="hint" style="margin-top:6px">В папката има и <b>${plainRestore}</b>
        ${plainRestore === 1 ? 'предпазно копие' : 'предпазни копия'} отпреди възстановяване
        или отпреди изтриване на всички данни (<code>before-restore-…</code>,
        <code>before-reset-…</code>) в чист текст. <b>Не ги изтривайте</b> — те са изходът,
        ако възстановяване или започване на чисто се окаже сгрешено. Ако личните данни в тях
        са проблем, преместете ги на място, което не е споделено в мрежата.</div>`
    : '';
  /* ВЪЗРАСТТА на най-новото копие и изходът от ПОСЛЕДНИЯ опит.
     Дотук цялата карта отговаряше само на въпроса „криптират ли се копията“ и
     мълчеше по далеч по-важния: „има ли изобщо скорошно копие“. Компютър, който
     не е рестартиран от вторник, пълен диск или изключен мрежов дял оставяха
     библиотеката без ново копие с дни, а екранът показваше спокойно зелено „🔒“.
     Затова: червено предупреждение, когато най-новото копие е по-старо от два
     дни или когато последният опит се е провалил — с изход на място
     („Направи резервно копие сега“). Полетата идват от backup:autoStatus; по-стар
     main процес не ги праща и тогава просто не се показва нищо (undefined не е
     „няма копия“). */
  const age = (st.ageDays === null || st.ageDays === undefined) ? null : Number(st.ageDays);
  const attempt = st.lastAttempt || null;
  const attemptFailed = !!(attempt && attempt.ok === false);
  const noneAtAll = st.newest === null && st.ageDays === null; // изрично „нито един файл“
  const ageText = age === null ? '' : (age < 1
    ? 'днес'
    : 'отпреди ' + Math.floor(age) + (Math.floor(age) === 1 ? ' ден' : ' дни'));
  let banner = '';
  if (noneAtAll || (age !== null && age > 2) || attemptFailed) {
    banner = `<div class="note d" style="margin-top:0">
      <b>⚠ ${noneAtAll ? 'В папката няма нито едно резервно копие.' : 'Резервните копия изостават.'}</b>
      ${noneAtAll ? '' : (st.newest
        ? `Най-новото копие е ${esc(ageText)} (<code>${esc(st.newest.name)}</code>).`
        : '')}
      ${attemptFailed
        ? ` Последният опит за копие се провали: ${esc(String(attempt.message || ''))}
            Най-честите причини са пълен диск, изключен мрежов диск и заключен от антивирусна програма файл.`
        : ''}
      <div class="hint" style="margin-top:6px">Докато това не се оправи, при повреда на компютъра ще се
        загуби всичко, въведено след последното копие — заемания, върнати книги, нови постъпления.</div>
      <div class="toolbar" style="margin:8px 0 0">
        <button type="button" class="btn pri" onclick="backupNowForm()">Направи резервно копие сега…</button>
      </div>
    </div>`;
  }
  /* Втората папка за копие (незадължителна). Всички копия иначе стоят в
     подпапка до самата база: един изгорял диск или една криптовирусна зараза
     отнася базата и всичките копия наведнъж. Ако папка не е зададена или не е
     достъпна, програмата работи както досега — но тук го КАЗВА, вместо
     мълчаливо да не прави второто копие. */
  const sec = st.second || null;
  let secondBox = '';
  if (sec && !sec.configured) {
    secondBox = `<div class="note" style="margin-top:8px">
      <b>Копие на втори диск: не е настроено.</b> В момента всички резервни копия стоят в подпапка
      <code>backups</code> до самата база данни — един повреден или откраднат диск отнася и базата, и копията.
      Посочете папка на друг диск (USB, външен диск, мрежов дял) и дневното копие ще се записва и там.
      <div class="toolbar" style="margin:8px 0 0">
        <button type="button" class="btn" onclick="chooseSecondBackupFolder()">Избери втора папка…</button>
      </div></div>`;
  } else if (sec && sec.available === false) {
    secondBox = `<div class="note d" style="margin-top:8px">
      <b>⚠ Втората папка за копия не е достъпна.</b>
      <code>${esc(sec.folder || '')}</code> — най-често изваден USB или изключен мрежов диск.
      Копията в папката до базата продължават да се правят, но втори екземпляр в момента НЯМА.
      <div class="toolbar" style="margin:8px 0 0">
        <button type="button" class="btn" onclick="chooseSecondBackupFolder()">Посочи друга папка…</button>
        <button type="button" class="btn" onclick="clearSecondBackupFolder()">Спри второто копие</button>
      </div></div>`;
  } else if (sec) {
    const lastSec = sec.last && sec.last.ok === false
      ? `<div class="hint" style="margin-top:6px">⚠ Последното дублиране не се получи:
          ${esc(String(sec.last.error || ''))}</div>`
      : (sec.last && sec.last.file
        ? `<div class="hint" style="margin-top:6px">Последно дублирано: <code>${esc(sec.last.file)}</code></div>`
        : '');
    secondBox = `<div class="note" style="margin-top:8px">
      Дневното копие се записва и във втора папка: <code>${esc(sec.folder || '')}</code>.${lastSec}
      <div class="toolbar" style="margin:8px 0 0">
        <button type="button" class="btn" onclick="chooseSecondBackupFolder()">Смени папката…</button>
        <button type="button" class="btn" onclick="clearSecondBackupFolder()">Спри второто копие</button>
      </div></div>`;
  }
  /* Локалното копие при обща база (v2.4.96, т. 1) — само когато базата е обща. */
  const loc = st.local || null;
  if (loc) {
    const lastLoc = loc.last && loc.last.ok === false
      ? `⚠ Последното не се получи: ${esc(String(loc.last.error || ''))}`
      : (loc.last && loc.last.file ? `Последно: <code>${esc(loc.last.file)}</code>` : 'Ще се направи с дневното копие.');
    secondBox += `<div class="note" style="margin-top:8px" id="localCopyNote">
      <b>Копие и на този компютър.</b> Базата е обща, затова дневното копие се пази и на диска на този компютър
      (последните 14 дни): <code>${esc(loc.folder || '')}</code>. ${lastLoc}</div>`;
  }
  if (state === 'encrypted') {
    /* Одит v2.4.24: тук се показваше САМО зеленото „копията се криптират“. Но
       включването на защитата криптира само днешното копие — вчерашните остават в
       чист текст завинаги, тоест точно в мига, в който библиотекарят вижда
       успокоителния надпис, на дяла стоят до 30 пълни регистъра с лични данни. */
    el.innerHTML = banner + `<div class="note${plainNote ? ' d' : ''}" style="margin-top:0">🔒 Автоматичните дневни копия се
      <b>криптират</b> с паролата за защита на личните данни.
      ${st.last ? 'Последно копие: ' + esc(st.last.date) + '.' : ''}${plainNote}
      ${plainNote ? `<div class="hint" style="margin-top:6px">Криптирането важи за копията отсега нататък.
        Старите некриптирани <b>дневни</b> копия могат да се изтрият от папката с копията — базата и днешното
        копие остават.</div>` : ''}${restoreNote}</div>` + secondBox;
    return;
  }
  if (state === 'failed') {
    /* Най-опасният случай: библиотекарят е направил всичко както трябва, а
       копието въпреки това е в чист текст. Затова се казва изрично КАКВО се е
       провалило и се дава пряк изход — ръчно криптирано копие сега. */
    el.innerHTML = banner + `<div class="note d" style="margin-top:0">
      <b>⚠ Днешното копие НЕ е криптирано, въпреки че защитата е включена.</b>
      ${esc(st.warning || '')}${plainNote}${restoreNote}
      <div class="toolbar" style="margin:8px 0 0">
        <button type="button" class="btn pri" onclick="backupNowForm()">Направи копие с парола сега…</button>
        <button type="button" class="btn" onclick="pdpFocus()">Към защитата на личните данни</button>
      </div>
    </div>` + secondBox;
    return;
  }
  el.innerHTML = banner + `<div class="note ${state === 'locked' ? 'w' : 'd'}" style="margin-top:0">
    <b>${state === 'locked' ? '⚠ Копията не се криптират в момента.' : '⚠ Копията НЕ са криптирани.'}</b>
    ${esc(st.warning || '')}${plainNote}${restoreNote}
    ${state === 'locked'
      ? '<div class="toolbar" style="margin:8px 0 0"><button type="button" class="btn" onclick="pdpFocus()">Към защитата на личните данни</button></div>'
      : '<div class="toolbar" style="margin:8px 0 0"><button type="button" class="btn pri" onclick="pdpSetupForm()">Включи защита на личните данни…</button></div>'}
  </div>` + secondBox;
}
/* Втората папка за копие се избира със СИСТЕМНИЯ диалог в main процеса (а не с
   писане на път в поле): сгрешен или несъществуващ път иначе изглежда настроен,
   а второ копие не се прави. */
async function chooseSecondBackupFolder() {
  const res = await window.api.backup.chooseSecondFolder();
  if (!res || !res.ok) { if (res && res.error) toast(res.error, 'err'); return; }
  toast('Резервните копия ще се дублират и в: ' + ((res.data && res.data.folder) || ''), 'ok');
  loadAutoBackupBox();
}
window.chooseSecondBackupFolder = chooseSecondBackupFolder;
async function clearSecondBackupFolder() {
  if (!await askConfirm('Да спра ли дублирането на резервните копия във втората папка? Вече направените копия в нея остават.',
    { kind: 'warn', title: 'Второ копие', okLabel: 'Спри' })) return;
  const res = await window.api.backup.clearSecondFolder();
  if (!res || !res.ok) { if (res && res.error) toast(res.error, 'err'); return; }
  toast('Дублирането е спряно. Копията остават в папката до базата данни.', 'ok');
  loadAutoBackupBox();
}
window.clearSecondBackupFolder = clearSecondBackupFolder;
window.loadAutoBackupBox = loadAutoBackupBox;
/* Известия от main процеса: дневното копие беше прекриптирано (напр. след смяна
   на паролата) или опитът се провали. Дотук провалът не стигаше до библиотекаря
   по никакъв път освен конзолата. Абонаментът е еднократен за целия живот на
   прозореца — картата се прерисува само ако е на екрана. */
let autoBkSubscribed = false;
function subscribeAutoBackupEvents() {
  if (autoBkSubscribed) return;
  const api = window.api && window.api.backup;
  if (!api || typeof api.onAutoStatus !== 'function') return; // по-стар preload — картата пак се чете при отваряне
  autoBkSubscribed = true;
  api.onAutoStatus((info) => {
    if (info && info.message) toast(info.message, info.level === 'err' ? 'err' : 'ok');
    loadAutoBackupBox();
  });
}
// Само превърта до картата за защитата — тя е по-нагоре в същия екран.
function pdpFocus() {
  const box = $('#pdpBox');
  if (box && box.scrollIntoView) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
window.pdpFocus = pdpFocus;
/* ---------------- Номенклатури (редактор) ---------------- */
async function loadAvEditors() {
  const box = $('#avEditors'); if (!box) return;
  const [cats, opts] = await Promise.all([call(window.api.av.categories()), call(window.api.av.options())]);
  if (!cats || !opts) { box.textContent = 'Номенклатурите не се заредиха.'; return; }
  box.innerHTML = Object.entries(cats).map(([key, label]) => `
    <div class="field" style="margin-top:10px"><label for="av_${key}">${esc(label)}</label>
      <textarea id="av_${key}" rows="${Math.max(3, (opts[key] || []).length + 1)}" spellcheck="false"
        data-before="${esc(JSON.stringify(opts[key] || []))}"
        style="font-family:var(--mono);font-size:12.5px">${esc((opts[key] || [])
          .map(o => o.value + (o.opac_label ? ' | ' + o.opac_label : '')).join('\n'))}</textarea>
      <div class="toolbar" style="margin-top:6px">
        <button class="btn sm" onclick="saveAv('${key}')">Запиши списъка</button>
      </div>
    </div>`).join('');
}
/* ---------------- Авторски знак (v2.4.36; вградена таблица от v2.4.63) -------
   Числата идват с програмата и се зареждат при първото пускане. Библиотека със
   СВОЕ издание внася своя файл върху тях — внасянето минава през преглед: първо
   се казва колко реда и кои букви са разчетени и се показва мостра, и чак след
   изричното „Запиши“ таблицата влиза в базата. Екранът казва КОЯ таблица стои в
   момента (вградената или внесена), защото двете издания дават различни числа за
   една и съща фамилия и библиотекарката трябва да знае по коя подрежда рафта.
   Груповото попълване е отделно действие, също с преглед, и никога не пипа вече
   попълнен знак. */
async function loadAuthorMarkBox() {
  const box = $('#amBox'); if (!box) return;
  const st = await call(window.api.authorMark.status());
  if (!st) { box.textContent = 'Състоянието на таблицата не се зареди.'; return; }
  const ex = st.example && st.example.ok
    ? `<div class="hint">Проба: фамилия „${esc(st.example.basis)}“ → ред „${esc(st.example.prefix)}“ → <b>${esc(st.example.mark)}</b></div>` : '';
  box.innerHTML = st.rows ? `
    <div class="note" style="margin-top:0">${st.isBuiltin ? 'Вградената таблица' : 'Внесена таблица'}:
      <b>${st.rows}</b> ${st.rows === 1 ? 'ред' : 'реда'},
      ${st.letters} ${st.letters === 1 ? 'буква' : 'букви'}. Разделителят се взима от вече въведените знаци —
      сега е „${st.separator === '' ? 'без разделител' : esc(st.separator)}“.</div>
    ${ex}
    <div class="hint">Мостра: ${st.sample.map(r => esc(r.prefix) + ' ' + esc(r.mark)).join(' · ')}</div>
    <div class="toolbar" style="margin-top:8px">
      <button class="btn" onclick="authorMarkChoose()">Внеси друг файл…</button>
      ${st.isBuiltin ? '' : `<button class="btn" onclick="authorMarkBuiltin()">Върни вградената таблица…</button>`}
      <button class="btn" onclick="authorMarkFill()">Попълни празните знаци…</button>
      <button class="btn dgr" onclick="authorMarkClear()">Изтрий таблицата</button>
    </div>
    ${st.isBuiltin ? `<div class="hint" style="margin-top:6px">Библиотека, която работи по свое издание на
      авторските таблици, може да внесе своя файл — той застава върху вградената.</div>` : ''}`
    : `<div class="note d" style="margin-top:0">Няма таблица — копчето „Предложи“ до полето
      „Авторски знак“ още няма откъде да предлага.</div>
    <div class="toolbar">
      <button class="btn pri" onclick="authorMarkBuiltin()">Зареди вградената таблица</button>
      <button class="btn" onclick="authorMarkChoose()">Избери файл на библиотеката…</button>
    </div>`;
}
/* Връщане към таблицата, която идва с програмата. Пита се изрично: върху внесена
   таблица това е презапис, а знаците по вече описаните книги са правени по нея. */
async function authorMarkBuiltin() {
  const st = await call(window.api.authorMark.status());
  if (!st) return;
  if (st.rows && !await askConfirm('Да заредя ли вградената таблица (' + st.builtinRows + ' реда)?\n\n'
    + 'Сегашната таблица в базата (' + st.rows + ' реда) се заменя. Вече записаните авторски знаци по '
    + 'документите НЕ се променят — сменя се само таблицата, по която се правят предложенията.\n\n'
    + 'Ако библиотеката работи по свое издание на авторските таблици, откажете: двете издания дават '
    + 'различни числа за една и съща фамилия.',
    /* kind: 'danger' — фокусът да е на „Отказ“. Текстът не съдържа нито една от
       думите, по които askConfirm сам разпознава опасно действие („изтрий“,
       „необратимо“…), тоест по подразбиране би бил обикновен въпрос с фокус
       върху копчето за потвърждение — и един Enter презаписва таблицата, по
       която библиотеката е описала фонда си. */
    { kind: 'danger', okLabel: 'Зареди вградената' })) return;
  const r = await call(window.api.authorMark.loadBuiltin());
  if (!r) return;
  toast('Заредена е вградената таблица — ' + r.rows + ' реда.', 'ok');
  loadAuthorMarkBox();
}
window.authorMarkBuiltin = authorMarkBuiltin;
async function authorMarkChoose() {
  const pv = await call(window.api.authorMark.choose());
  if (!pv) return;                       // отказ или негоден файл — call() вече каза какво
  if (!await askConfirm('РАЗЧЕТЕНА ТАБЛИЦА\n\n'
    + 'Файл: ' + pv.file + '\n'
    + 'Разчетени редове: ' + pv.rows + ' (' + pv.letters + ' букви)\n'
    + (pv.dropped ? 'Отпаднали като шум: ' + pv.dropped + '\n' : '')
    + 'Подредба: ' + pv.how + '\n\n'
    + 'Мостра: ' + pv.sample.map(r => r.prefix + ' → ' + r.mark).join(' · ') + '\n\n'
    + 'Ако мострата не прилича на авторска таблица, откажете — нищо няма да се запише.',
    { okLabel: 'Запиши таблицата' })) { toast('Таблицата не е записана.', 'ok'); return; }
  const r = await call(window.api.authorMark.confirm());
  if (!r) return;
  toast('Внесена е таблица с ' + r.rows + ' реда.', 'ok');
  loadAuthorMarkBox();
}
window.authorMarkChoose = authorMarkChoose;
async function authorMarkClear() {
  if (!await askConfirm('Да изтрия ли внесената авторска таблица?\n\n'
    + 'Вече записаните авторски знаци по документите НЕ се променят — маха се само таблицата, '
    + 'по която се правят предложенията.', { kind: 'delete', okLabel: 'Изтрий' })) return;
  const n = await call(window.api.authorMark.clear());
  if (n == null) return;
  toast('Таблицата е изтрита (' + n + ' реда).', 'ok');
  loadAuthorMarkBox();
}
window.authorMarkClear = authorMarkClear;
async function authorMarkFill() {
  const pv = await call(window.api.authorMark.fillPreview());
  if (!pv) return;
  if (!pv.willTotal) {
    toast(pv.skipTotal ? 'Няма какво да се попълни — за нито един от документите с празен знак таблицата не дава ред.'
                       : 'Няма документи с празен авторски знак.', 'warn');
    return;
  }
  const lines = pv.will.slice(0, 8).map(b => '  ' + (b.inv_number ?? '—') + ' · ' + (b.author || b.title || '') + ' → ' + b.mark);
  if (!await askConfirm('ПОПЪЛВАНЕ НА ПРАЗНИТЕ АВТОРСКИ ЗНАЦИ\n\n'
    + 'Ще бъдат попълнени ' + pv.willTotal + ' документа с празен знак.\n'
    + (pv.skipTotal ? 'Остават без знак: ' + pv.skipTotal + ' (таблицата не дава ред за тях).\n' : '')
    + '\nВече попълнените знаци НЕ се пипат.\n\nНапример:\n' + lines.join('\n')
    + (pv.willTotal > lines.length ? '\n  … и още ' + (pv.willTotal - lines.length) : ''),
    { okLabel: 'Попълни' })) return;
  const n = await call(window.api.authorMark.fillApply());
  if (n == null) return;
  toast('Попълнени са ' + n + ' авторски знака.', 'ok');
}
window.authorMarkFill = authorMarkFill;

async function saveAv(category) {
  const el = $('#av_' + category); if (!el) return;
  const values = el.value.split('\n').map(line => {
    const [value, opac_label] = line.split('|').map(x => (x || '').trim());
    return { value, opac_label };
  }).filter(v => v.value);
  /* Т. 6 (v2.4.96): списъкът, какъвто е бил при отварянето — виж av:save. */
  let before;
  try { before = JSON.parse(el.dataset.before || 'null') || undefined; } catch (e) { before = undefined; }
  const n = await call(window.api.av.save({ category, values, before }), null);
  if (n == null) return;
  el.dataset.before = JSON.stringify(values.map(v => ({ value: v.value, opac_label: v.opac_label || null })));
  toast('Списъкът е записан (' + pl(n, 'стойност', 'стойности') + '). Менютата го ползват веднага.', 'ok');
  markSaved();
}
window.saveAv = saveAv;
/* ---------------- Лични данни ---------------- */
async function loadAnonHint() {
  const el = $('#anonHint'); if (!el) return;
  const r = await call(window.api.gdpr.candidates());
  if (!r) { el.textContent = ''; return; }
  /* Анонимизирането прави ТРИ неща (handlers/gdpr.js): заемания, одитна следа,
     история на търсенията. Одит v2.4.24: и подсказката, и бутонът се водеха само
     по заеманията, тоест библиотека без стари заемания, но с хиляди имена в следата
     и в търсенията, четеше „нищо за анонимизиране“ и нямаше как да ги изчисти. */
  const parts = [
    r.count ? `${r.count} ${r.count === 1 ? 'върнато заемане' : 'върнати заемания'}` : '',
    r.auditCount ? `${r.auditCount} ${r.auditCount === 1 ? 'запис' : 'записа'} в одитната следа` : '',
    r.searchCount ? `${r.searchCount} ${r.searchCount === 1 ? 'старо търсене' : 'стари търсения'}` : '',
    r.otherCount ? `${r.otherCount} ${r.otherCount === 1 ? 'запис' : 'записа'} в резервации, предложения, МЗС, напомняния, посещения и лични съобщения` : ''
  ].filter(Boolean);
  el.textContent = !r.years
    ? 'Анонимизирането е изключено (0 години).'
    : (parts.length
        ? `Готови за анонимизиране отпреди ${bg(r.cutoff)}: ${parts.join(', ')}.`
        : `Няма нищо отпреди ${bg(r.cutoff)} за анонимизиране.`);
}
async function runAnonymize() {
  const r = await call(window.api.gdpr.candidates());
  if (!r) return;
  if (!r.years) return toast('Първо задайте срок в години (и запишете настройките).', 'err');
  const total = (r.count || 0) + (r.auditCount || 0) + (r.searchCount || 0) + (r.otherCount || 0);
  if (!total) return toast('Няма нищо за анонимизиране.', 'ok');
  const c = r.count || 0, a = r.auditCount || 0, q = r.searchCount || 0, o = r.otherCount || 0;
  if (!await askConfirm(`НЕОБРАТИМО, отпреди ${bg(r.cutoff)}: ${c === 1 ? '1 върнато заемане губи' : c + ' върнати заемания губят'} връзката с имената ` +
    `(остава само „категория · година“), ${a === 1 ? '1 запис в одитната следа се обезличава' : a + ' записа в одитната следа се обезличават'} и ` +
    `${q === 1 ? '1 старо търсене се изтрива' : q + ' стари търсения се изтриват'}` +
    (o ? ` и ${o === 1 ? '1 запис' : o + ' записа'} в резервации, предложения, МЗС, напомняния, посещения по домовете и лични съобщения ${o === 1 ? 'губи' : 'губят'} името` : '') +
    `. Да продължа?`, { kind: 'danger', title: 'Анонимизиране на лични данни', okLabel: 'Анонимизирай' })) return;
  const res = await call(window.api.gdpr.anonymize());
  if (!res) return;
  toast((res.anonymized === 1 ? 'Анонимизирано 1 заемане' : 'Анонимизирани ' + res.anonymized + ' заемания')
    + ', ' + (res.auditCleared === 1 ? 'обезличен 1 запис' : 'обезличени ' + res.auditCleared + ' записа') + ' в следата'
    + (res.otherCleared ? ', ' + (res.otherCleared === 1 ? '1 друг запис' : res.otherCleared + ' други записа') : '') + '.', 'ok');
  markSaved();
  loadAnonHint();
}
window.runAnonymize = runAnonymize;
/* ---------------- Защита на ЕГН/№ ЛК (обща парола) ---------------- */
async function loadPdpBox() {
  const el = $('#pdpBox'); if (!el) return;
  const s = await call(window.api.pdp.status());
  if (!s) { el.textContent = ''; return; }
  const chip = $('#chipPdp');
  if (chip) {
    chip.textContent = !s.configured ? 'защита: не е зададена' : s.unlocked ? 'защита: отключена' : 'защита: заключена';
    chip.className = 'chip' + (!s.configured ? ' w' : s.unlocked ? ' ok' : '');
  }
  if (!s.configured) {
    el.innerHTML = `<div class="toolbar" style="margin:0">
      <button type="button" class="btn pri" onclick="pdpSetupForm()">Задай парола за защита…</button></div>`;
    return;
  }
  if (!s.unlocked) {
    el.innerHTML = `<div class="note w" style="margin:0 0 10px">🔒 Заключено за тази сесия — ЕГН/№ ЛК се
      показват като „Защитени данни“, докато не въведете паролата.</div>
      <div id="pdpUnlockF" style="max-width:320px">
        ${fld('Парола', 'password', { type: 'password' })}
      </div>
      <div class="toolbar" style="margin:0"><button type="button" class="btn pri" onclick="pdpDoUnlock()">Отключи</button></div>`;
    return;
  }
  el.innerHTML = `<div class="note" style="margin:0 0 10px">🔓 Отключено за тази сесия.</div>
    <div class="toolbar" style="margin:0">
      <button type="button" class="btn" onclick="pdpDoLock()">Заключи</button>
      <button type="button" class="btn" onclick="pdpChangePasswordForm()">Смени паролата…</button>
    </div>`;
}
function pdpSetupForm() {
  modal('Задаване на парола за защита на ЕГН/№ ЛК', `
    <div class="note w" style="margin-top:0"><b>Пазете тази парола.</b> Ползвайте я на всеки компютър,
    който работи със същата база данни. Ако бъде забравена, ЕГН/№ ЛК на читателите стават
    невъзстановими.</div>
    <form id="pdpSetupF" onsubmit="return false">
      ${fld('Нова парола', 'password', { type: 'password' })}
      ${fld('Повтори паролата', 'password2', { type: 'password' })}
    </form>`,
    `<button class="btn" onclick="closeModal()">Отказ</button>
     <button class="btn pri" onclick="pdpDoSetup()">Задай паролата</button>`);
}
window.pdpSetupForm = pdpSetupForm;
async function pdpDoSetup() {
  const d = formData('#pdpSetupF');
  if (!d.password || d.password.length < 10) return toast('Паролата трябва да е поне 10 знака.', 'err');
  if (d.password !== d.password2) return toast('Двете пароли не съвпадат.', 'err');
  const res = await window.api.pdp.setup(d.password);
  if (!res.ok) return toast(res.error, 'err');
  closeModal();
  toast('Защитата е зададена — ЕГН/№ ЛК вече са криптирани.', 'ok');
  loadPdpBox();
  loadAutoBackupBox(); // отключването/заключването сменя дали копието се криптира
}
window.pdpDoSetup = pdpDoSetup;
async function pdpDoUnlock() {
  const d = formData('#pdpUnlockF');
  if (!d.password) return toast('Въведете парола.', 'err');
  const res = await window.api.pdp.unlock(d.password);
  if (!res.ok) return toast(res.error, 'err');
  toast('Отключено.', 'ok');
  /* Стара парола (кратка или изведена с предишните, по-евтини параметри) —
     подсказка да бъде сменена. Показва се СЛЕД „Отключено“ и с отделен toast,
     за да не изглежда като грешка: самото отключване е успешно. */
  const advise = res.data && res.data !== true ? res.data.advise : '';   // true — паролата е наред
  if (advise) setTimeout(() => toast(advise), 1200);
  loadPdpBox();
  loadAutoBackupBox(); // отключването/заключването сменя дали копието се криптира
}
window.pdpDoUnlock = pdpDoUnlock;
async function pdpDoLock() {
  await window.api.pdp.lock();
  loadPdpBox();
  loadAutoBackupBox(); // отключването/заключването сменя дали копието се криптира
}
window.pdpDoLock = pdpDoLock;
function pdpChangePasswordForm() {
  modal('Смяна на паролата за защита на ЕГН/№ ЛК', `
    <form id="pdpChangeF" onsubmit="return false">
      ${fld('Текуща парола', 'oldPassword', { type: 'password' })}
      ${fld('Нова парола', 'newPassword', { type: 'password' })}
      ${fld('Повтори новата парола', 'newPassword2', { type: 'password' })}
    </form>`,
    `<button class="btn" onclick="closeModal()">Отказ</button>
     <button class="btn pri" onclick="pdpDoChangePassword()">Смени паролата</button>`);
}
window.pdpChangePasswordForm = pdpChangePasswordForm;
async function pdpDoChangePassword() {
  const d = formData('#pdpChangeF');
  if (!d.oldPassword) return toast('Въведете текущата парола.', 'err');
  if (!d.newPassword || d.newPassword.length < 10) return toast('Новата парола трябва да е поне 10 знака.', 'err');
  if (d.newPassword !== d.newPassword2) return toast('Двете нови пароли не съвпадат.', 'err');
  const res = await window.api.pdp.changePassword({ oldPassword: d.oldPassword, newPassword: d.newPassword });
  if (!res.ok) return toast(res.error, 'err');
  closeModal();
  toast('Паролата е сменена.', 'ok');
  loadPdpBox();
  loadAutoBackupBox(); // отключването/заключването сменя дали копието се криптира
}
window.pdpDoChangePassword = pdpDoChangePassword;
/* ---------------- Правила за обслужване по категория ---------------- */
/* Третият елемент е подсказката под полето. „Празно" и „0" НЕ значат едно и също,
   а разликата беше необяснена никъде в интерфейса: празно наследява общата стойност,
   а 0 при лимитите значи „без ограничение" — библиотекар, който впише 0 в „Максимум
   документи" с намерение да ЗАБРАНИ заемането за тази категория, получаваше точно
   обратното. Затова подсказката вече е за всяко поле поотделно. */
const CIRC_RULE_FIELDS = [
  ['loan_days', 'Срок (дни)', 'празно или 0 = общото'],
  ['max_books', 'Максимум документи', 'празно = общото · 0 = без ограничение'],
  ['extensions_count', 'Продължения', 'празно = общото · 0 = без ограничение'],
  ['extension_days', 'Дни на продължение', 'празно или 0 = общото'],
  ['suspend_per_day', 'Наказание (дни/ден забава)', 'празно = общото · 0 = изключено'],
  ['suspend_max', 'Таван на наказанието', 'празно = общото · 0 = 90 дни']
];
async function loadCircRulesBox() {
  const box = $('#circRulesBox'); if (!box) return;
  const rules = await call(window.api.circRules.list());
  if (!rules) { box.textContent = 'Правилата не се заредиха.'; return; }
  box.innerHTML = rules.length ? `
    <div class="wrap" style="border:0;box-shadow:none"><table class="ledger"><thead><tr>
      <th>Категория</th>${CIRC_RULE_FIELDS.map(([, l]) => `<th>${esc(l)}</th>`).join('')}<th style="width:80px"><span class="vh">Действия</span></th>
    </tr></thead><tbody>
    ${rules.map(r => `<tr><td><b>${esc(r.category)}</b></td>
      ${CIRC_RULE_FIELDS.map(([k]) => `<td class="num">${r[k] == null ? '<span class="hint">общото</span>' : r[k]}</td>`).join('')}
      <td><button class="btn sm" onclick="addCircRule('${jsq(r.category)}')">Редакция</button></td></tr>`).join('')}
    </tbody></table></div>`
    : '<div class="hint">Още няма отделни правила — всички категории ползват общите стойности от „Обслужване“.</div>';
}
function addCircRule(category) {
  const editing = !!category;
  (editing ? call(window.api.circRules.list()) : Promise.resolve(null)).then(rules => {
    const r = editing && rules ? rules.find(x => x.category === category) : null;
    modal2(editing ? 'Правило — ' + category : 'Ново правило за категория', `
      <form id="crF" onsubmit="return false">
        ${editing
          ? `<input type="hidden" name="category" value="${esc(category)}"><div class="hint" style="margin-bottom:8px">Категория: <b>${esc(category)}</b></div>`
          : fld('Категория', 'category', { type: 'select', opts: KATEG, allowEmpty: false })}
        <div class="grid g2">
          ${/* П1 (v2.4.69): единственото дробно число в правилото — наказанието в дни
                на ден забава — е decField; останалите са цели и остават числови. */''}
          ${CIRC_RULE_FIELDS.map(([k, l, h]) => (k === 'suspend_per_day' ? decField : fld)(l, k,
            k === 'suspend_per_day'
              ? { val: r && r[k] != null ? r[k] : '', min: 0, hint: h || 'празно = общото' }
              : { type: 'number', val: r && r[k] != null ? r[k] : '', hint: h || 'празно = общото' })).join('')}
        </div>
      </form>`,
      `<button class="btn" onclick="closeModal2()">Отказ</button>
       ${editing ? `<button class="btn dgr" onclick="deleteCircRule('${jsq(category)}')">Изтрий правилото</button>` : ''}
       <button class="btn pri" onclick="saveCircRule()">Запиши</button>`);
  });
}
window.addCircRule = addCircRule;
async function saveCircRule() {
  const d = formData('#crF');
  if (!d.category || !d.category.trim()) return toast('Изберете категория.', 'err');
  const лошо = badDecimalField('#crF'); // П1 (v2.4.69) — същото като в saveSetup
  if (лошо) {
    return toast('„' + лошо.label + '“: „' + лошо.value + '“ не е число (или е отрицателно). Правилото НЕ е '
      + 'записано. Напишете числото с цифри, дробната част със запетая — напр. 0,5.', 'err');
  }
  const ok = await call(window.api.circRules.save(d), 'Правилото е записано.');
  if (ok !== null) { closeModal2(); markSaved(); loadCircRulesBox(); }
}
window.saveCircRule = saveCircRule;
async function deleteCircRule(category) {
  if (!await askConfirm('Изтриване на правилото за „' + category + '“? Категорията ще започне да ползва общите стойности.')) return;
  const ok = await call(window.api.circRules.delete(category), 'Изтрито.');
  if (ok !== null) { closeModal2(); loadCircRulesBox(); }
}
window.deleteCircRule = deleteCircRule;

/* ---------------- Календар на библиотеката ---------------- */
const WEEKDAY_NAMES = ['неделя', 'понеделник', 'вторник', 'сряда', 'четвъртък', 'петък', 'събота'];
async function loadCalendarBox() {
  const wd = $('#calWorkDays'), cb = $('#calClosedBox');
  if (!wd || !cb) return;
  const cal = await call(window.api.calendar.get());
  if (!cal) { wd.textContent = 'Календарът не се зареди.'; return; }
  wd.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:14px">
    ${WEEKDAY_NAMES.map((name, i) => `<label class="chk"><input type="checkbox" name="wd${i}" ${cal.workDays.includes(i) ? 'checked' : ''}>
      <span>${esc(name)}</span></label>`).join('')}
  </div>`;
  cb.innerHTML = cal.closed.length ? `
    <div class="wrap" style="border:0;box-shadow:none;margin-top:8px"><table class="ledger"><tbody>
    ${cal.closed.map(c => `<tr><td class="num">${bg(c.date)}</td><td>${esc(c.reason || '')}</td>
      <td style="width:60px"><button class="btn sm dgr" onclick="removeClosedDay('${jsq(c.date)}')">✕</button></td></tr>`).join('')}
    </tbody></table></div>` : '<div class="hint" style="margin-top:8px">Няма добавени затворени дни.</div>';
  /* ОТ КОЯ ДАТА Е СПИСЪКЪТ (v2.4.71, Ч15). Обработчикът връща затворените дни,
     които още могат да влязат в забава (от началото на годината или от най-стария
     падеж на невърнато заемане) — екранът казва откъде, за да не изглежда списъкът
     като „всички затворени дни изобщо“. */
  if (cal.from) cb.insertAdjacentHTML('beforeend', `<div class="hint" style="margin-top:6px">Показани са затворените дни от ${bg(cal.from)} насам — те още влизат в сметката на забавата по невърнатите документи.</div>`);
}
/* ПРЕМЕСТЕНИТЕ ПАДЕЖИ (v2.4.71, находка Ч4). Нов затворен ден или смяна на
   работните дни местят напред падежите на отворените заемания, които попадат в
   неработен ден — обработчикът го прави и връща изречение кои. Дотук екранът
   казваше само „Добавен затворен ден.“, а читателите с преместен срок научаваха
   от следата. Изречението се показва като отделно известие, по-дълго време. */
function calendarMovedNote(res) {
  if (res && res.message) toast(res.message, 'warn');
}
async function saveWorkDays() {
  const days = [];
  WEEKDAY_NAMES.forEach((_, i) => { const el = /** @type {HTMLInputElement} */ (document.querySelector(`[name=wd${i}]`)); if (el && el.checked) days.push(i); });
  // Празният списък се отказва от обработчика с обяснение — дотук тук стоеше
  // предупреждение, което обещаваше обратното на това, което програмата правеше.
  const ok = await call(window.api.calendar.saveWorkDays(days), 'Работните дни са записани.');
  if (ok !== null) { markSaved(); calendarMovedNote(ok); loadCalendarBox(); }
}
window.saveWorkDays = saveWorkDays;
async function addClosedDay() {
  const date = /** @type {HTMLInputElement} */ (document.querySelector('[name=calDate]')).value;
  const reason = /** @type {HTMLInputElement} */ (document.querySelector('[name=calReason]')).value;
  if (!date) return toast('Изберете дата.', 'err');
  const ok = await call(window.api.calendar.addClosed({ date, reason }), 'Добавен затворен ден.');
  if (ok !== null) { markSaved(); calendarMovedNote(ok); loadCalendarBox(); }
}
window.addClosedDay = addClosedDay;
async function removeClosedDay(date) {
  const ok = await call(window.api.calendar.removeClosed(date), 'Премахнато.');
  if (ok !== null) loadCalendarBox();
}
window.removeClosedDay = removeClosedDay;
function employeeForm(id) {
  const emp = id ? (window._EMPLOYEES_ALL || []).find(x => x.id === id) : null;
  modal(emp ? 'Редакция на служител' : 'Нов служител', `
    <form id="empF" onsubmit="return false">
      ${fld('Име', 'name', { val: emp ? emp.name : '', req: 1 })}
    </form>`,
    `<button class="btn" onclick="closeModal()">Отказ</button>
     <button class="btn pri" onclick="saveEmployee(${id || 'null'})">Запиши</button>`);
}
window.employeeForm = employeeForm;
async function saveEmployee(id) {
  const d = formData('#empF');
  if (!d.name.trim()) return toast('Въведете име.', 'err');
  if (id) await call(window.api.employees.update({ id, name: d.name }), 'Служителят е обновен.');
  else await call(window.api.employees.create(d.name), 'Служителят е добавен.');
  closeModal(); renderSetup();
}
window.saveEmployee = saveEmployee;
async function toggleEmployeeActive(id, active) {
  await call(window.api.employees.update({ id, active: active ? 0 : 1 }), active ? 'Служителят е деактивиран.' : 'Служителят е активиран.');
  renderSetup();
}
window.toggleEmployeeActive = toggleEmployeeActive;
async function deleteEmployee(id) {
  if (!await askConfirm('Изтриване на служителя? Записите в одитната следа с неговото име остават непроменени.')) return;
  await call(window.api.employees.delete(id), 'Служителят е изтрит.');
  renderSetup();
}
window.deleteEmployee = deleteEmployee;
function backupNowForm() {
  modal('Ръчно резервно копие', `
    <div class="note" style="margin-top:0">Копието може да се защити с парола — препоръчително, ако файлът
    ще пътува на USB или ще се изпраща по интернет, тъй като съдържа лични данни на читателите (ЕГН, адреси).</div>
    <form id="bkF" onsubmit="return false">
      <label class="chk"><input type="checkbox" id="bkEnc" onchange="document.getElementById('bkPassWrap').style.display=this.checked?'block':'none'">
        <span>Защити копието с парола (криптиране AES-256)</span></label>
      <div id="bkPassWrap" style="display:none">
        ${fld('Парола', 'password', { type: 'password' })}
        ${fld('Повтори паролата', 'password2', { type: 'password' })}
        <div class="note w" style="margin-top:0"><b>Пазете паролата.</b> Без нея това копие е
        невъзстановимо — няма начин за отключване, ако бъде забравена.</div>
      </div>
    </form>`,
    `<button class="btn" onclick="closeModal()">Отказ</button>
     <button class="btn pri" onclick="backupNow()">Направи копие</button>`);
}
window.backupNowForm = backupNowForm;
async function backupNow() {
  const enc = $('#bkEnc') && $('#bkEnc').checked;
  let password = '';
  if (enc) {
    const d = formData('#bkF');
    if (!d.password) return toast('Въведете парола или махнете отметката за криптиране.', 'err');
    /* С18 (v2.4.71): поне 10 знака — както паролата на защитата; правилото е в
       backup:now, тук само се казва по-рано. */
    if (String(d.password).length < 10) {
      return toast('Паролата на копието трябва да е поне 10 знака (както паролата за защита на личните данни). '
        + 'Копие НЕ е записано.', 'err');
    }
    if (d.password !== d.password2) return toast('Двете пароли не съвпадат.', 'err');
    password = d.password;
  }
  const res = await window.api.backup.now({ password });
  if (!res.ok) return toast(res.error, 'err');
  closeModal();
  toast((res.encrypted ? 'Криптирано резервно копие записано: ' : 'Резервно копие записано: ') + res.data, 'ok');
  renderSetup();
}
window.backupNow = backupNow;
function askBackupPassword(path, fromList) {
  modal('Криптирано резервно копие', `
    <div class="note" style="margin-top:0">Файлът е защитен с парола. Въведете паролата, с която е направен.</div>
    <form id="rsF" onsubmit="return false">${fld('Парола', 'password', { type: 'password' })}</form>`,
    `<button class="btn" onclick="closeModal()">Отказ</button>
     <button class="btn pri" onclick="restoreWithPassword('${jsq(path)}', ${fromList ? 'true' : 'false'})">Възстанови</button>`);
}
async function restoreWithPassword(path, fromList) {
  const d = formData('#rsF');
  if (!d.password) return toast('Въведете парола.', 'err');
  const res = fromList
    ? await window.api.backup.restoreFromList({ path, password: d.password })
    : await window.api.backup.restoreBrowse({ path, password: d.password });
  if (!res.ok) return toast(res.error, 'err');
}
window.restoreWithPassword = restoreWithPassword;
/* Втори преглед на кръга v2.4.24: предпазното копие вече се КРИПТИРА (иначе беше
   пълна база в чист текст, трайно, в папката с копията — а тя по документиран
   сценарий е споделена в мрежата). Паролата обаче е тази на базата, която се
   ЗАМЕНЯ: ако възстановявате база с друга парола или без такава, след рестарта
   програмата вече не знае с какво е заключено предпазното копие. Затова се казва
   изрично тук, ПРЕДИ потвърждението — същото предупреждение, което ръчното
   резервно копие носи отдавна. */
const RESTORE_WARN = 'Възстановяването ще замени текущите данни в програмата и ще я рестартира. ' +
  'Текущата база се пази автоматично като допълнително копие преди възстановяването (файл ' +
  '„before-restore-…“ в папката с копията). Ако защитата на личните данни е включена и отключена, ' +
  'това копие се криптира с ТЕКУЩАТА ѝ парола — запишете си я, ако базата, която възстановявате, ' +
  'е с друга парола или без парола. Продължавате ли?';
const RESTORE_OPTS = { kind: 'danger', title: 'Възстановяване от резервно копие', okLabel: 'Възстанови' };
async function restoreBackupFromList(path) {
  if (!await netConfirmOthers('Възстановяването от копие')) return;   // т. 5 (v2.4.96)
  if (!await askConfirm(RESTORE_WARN, RESTORE_OPTS)) return;
  const res = await window.api.backup.restoreFromList({ path });
  if (!res.ok) return toast(res.error, 'err');
  if (res.data && res.data.needsPassword) askBackupPassword(res.data.path, true);
}
window.restoreBackupFromList = restoreBackupFromList;
/* Пълен износ (v2.4.56). Отделна функция, а не израз в onclick: диалогът за
   папка се отказва с Esc и това НЕ е грешка — при отказ не бива да излиза нищо. */
async function runFullExport() {
  const r = await call(window.api.exportAll.run());
  if (!r) return;                 // отказан диалог — call() вече е показал грешка, ако е имало
  toast('Данните са изнесени в ' + r.path + ' — ' + r.tables + ' таблици, '
    + r.rows.toLocaleString('bg-BG') + ' записа.'
    + (r.pdpLocked ? ' Личните данни са скрити (защитата е заключена).' : ''), 'ok');
}
window.runFullExport = runFullExport;
async function restoreBackupBrowse() {
  if (!await netConfirmOthers('Възстановяването от копие')) return;   // т. 5 (v2.4.96)
  if (!await askConfirm('Ще изберете файл с резервно копие (.db или .invbak) от компютъра/USB/мрежов диск. ' + RESTORE_WARN, RESTORE_OPTS)) return;
  const res = await window.api.backup.restoreBrowse();
  if (!res.ok) return toast(res.error, 'err');
  if (res.data && res.data.needsPassword) askBackupPassword(res.data.path, false);
}
window.restoreBackupBrowse = restoreBackupBrowse;
/* ---------------- Работа в мрежа: свързани компютри, проверка, публикуване (v2.4.96) ----------------
   т. 4 — „Провери мрежовата папка“; т. 5 — кои компютри са свързани в момента;
   т. 8 — кой компютър пише и публикува онлайн каталога автоматично. */
async function loadNetBox() {
  const box = $('#netBox');
  const api = window.api;   // едно и също през цялата функция
  if (!box || !api.net) return;
  const st = await call(api.net.status());
  if (!st) { box.textContent = ''; return; }
  if (st.isNetwork !== true) {
    box.innerHTML = '<div class="hint">Базата е на този компютър — с нея не работят други компютри.</div>';
    return;
  }
  const s = await call(api.settings.get());
  const pub = s && s.catalog_publisher ? String(s.catalog_publisher) : '';
  const pubHere = !!pub && pub.toLowerCase() === String(st.host).toLowerCase();
  const others = st.others || [];
  const rows = others.map(o => `<tr><td>${esc(o.host)}</td><td>${esc(o.user || '—')}</td>
      <td class="num">${esc(o.version ? 'v' + o.version : '—')}</td>
      <td>${o.op ? esc(o.op.text) + ' от ' + esc(netClock(o.op.since)) : 'работи'}</td></tr>`).join('');
  box.innerHTML = `
    <h4 style="margin:0 0 6px">Свързани компютри</h4>
    <div class="hint" style="margin-bottom:6px">Този компютър: <b>${esc(st.host)}</b>.
      ${others.length ? 'С общата база в момента работят и:' : 'Друг компютър в момента не е свързан.'}</div>
    ${others.length ? `<div class="wrap"><table class="ledger"><thead><tr><th>Компютър</th><th>Служител</th><th>Версия</th><th>Сега</th></tr></thead>
      <tbody>${rows}</tbody></table></div>` : ''}
    <h4 style="margin:14px 0 6px">Онлайн каталогът</h4>
    <div class="hint">Записва се и се публикува автоматично от: <b>${pub ? esc(pub) + (pubHere ? ' (този компютър)' : '') : 'всеки компютър'}</b>.
      Бутоните в „Онлайн каталог“ работят от всеки компютър.</div>
    <div class="toolbar" style="margin-top:6px">
      ${pubHere ? '' : '<button type="button" class="btn" onclick="netSetPublisher(true)">Само от този компютър</button>'}
      ${pub ? '<button type="button" class="btn" onclick="netSetPublisher(false)">От всеки компютър</button>' : ''}
    </div>
    <h4 style="margin:14px 0 6px">Проверка на мрежовата папка</h4>
    <div class="hint">Проверява дали папката е облачна (OneDrive, Google Drive, Dropbox — не става за обща база),
      колко бързо се пише и чете и дали заключването на файл работи. Отнема няколко секунди и не пипа базата.</div>
    <div class="toolbar" style="margin-top:6px"><button type="button" class="btn pri" onclick="netCheckFolder()">Провери мрежовата папка</button></div>
    <div id="netCheckRes"></div>`;
}
async function netSetPublisher(here) {
  const r = await call(window.api.net.setPublisher({ here }), here
    ? 'Онлайн каталогът ще се публикува автоматично само от този компютър.'
    : 'Онлайн каталогът ще се публикува автоматично от всеки компютър.');
  if (r === null && here) return;
  await loadNetBox();
}
window.netSetPublisher = netSetPublisher;
async function netCheckFolder() {
  const out = $('#netCheckRes');
  if (!out) return;
  out.innerHTML = '<div class="hint" style="margin-top:8px">Проверява се…</div>';
  const r = await call(window.api.net.checkFolder());
  if (!r) { out.innerHTML = ''; return; }
  const ok = !r.problems.length;
  const lines = [
    r.writeMs != null ? 'Запис на 1 МБ: ' + r.writeMs + ' ms, четене: ' + r.readMs + ' ms.' : '',
    r.lockOk === true ? 'Заключването на файл в папката работи.' : '',
    r.versionMismatch && r.versionMismatch.length ? 'Компютри с друга версия на InvLib: ' + r.versionMismatch.join(', ') + ' — обновете ги.' : ''
  ].filter(Boolean);
  out.innerHTML = `<div class="note${ok ? '' : ' w'}" style="margin-top:8px">
    <b>${ok ? 'Папката става за обща база.' : 'Папката има проблеми:'}</b>
    ${r.problems.map(p => `<div style="margin-top:4px">• ${esc(p)}</div>`).join('')}
    ${r.notes.map(p => `<div style="margin-top:4px">${esc(p)}</div>`).join('')}
    ${lines.map(p => `<div class="hint">${esc(p)}</div>`).join('')}</div>`;
}
window.netCheckFolder = netCheckFolder;
async function chooseDbLocation() {
  if (!await askConfirm('Програмата ще копира текущата база данни в новата папка и ще се рестартира. Продължавате ли?', { kind: 'warn', title: 'Място на базата данни', okLabel: 'Продължи' })) return;
  const res = await window.api.dbLocation.choose();
  if (!res.ok) return toast(res.error, 'err');
}
window.chooseDbLocation = chooseDbLocation;
async function resetDbLocation() {
  if (!await askConfirm('Връщане към локалната база данни по подразбиране (тази на мрежовия диск остава непроменена)? Програмата ще се рестартира.', { kind: 'warn', title: 'Място на базата данни', okLabel: 'Върни локалната база' })) return;
  await window.api.dbLocation.resetDefault();
}
window.resetDbLocation = resetDbLocation;

/* ---------------- „Изтриване на всички данни“ (започване на чисто, v2.4.64) ----------------
   ЗАЩО ПРОЗОРЕЦ С ЧИСЛА, А НЕ ВЪПРОС „сигурни ли сте?“. Въпросът с „Да/Не“ се
   затваря с Enter, а отметката се цъка с мишката по инерция — и двете са
   обичайни за действие, което се прави по десет пъти на ден. Това се прави
   веднъж и е необратимо, затова екранът показва ТОЧНИТЕ числа на онова, което
   изчезва, поименния списък на онова, което остава (и защо), къде ще легне
   резервното копие — и иска думата „ИЗТРИЙ“, написана на ръка.

   Думата НЕ е преписана тук: идва от reset:plan, тоест от самия обработчик,
   който я и проверява. Проверката на екрана е само любезност — същинският
   отказ без дума е в handlers/reset.js, защото екранът е един от възможните
   входове към канала, а не пазачът му. */
let RESET_PLAN = null;
async function resetAllForm() {
  const p = await call(window.api.reset.plan());
  if (!p) return;
  RESET_PLAN = p;
  const goes = (p.groups || []).length
    /* С15 (v2.4.71): текстът идва готов от обработчика — „30 документа“, не
       сборът от редовете на книгите и на инвентара („60 записа“). */
    ? `<ul style="margin:0;padding-left:20px;line-height:1.55">${p.groups.map(g => `<li><b>${esc(g.group)}</b> — ${g.text
        ? esc(g.text) : g.rows.toLocaleString('bg-BG') + ' ' + (g.rows === 1 ? 'запис' : 'записа')}</li>`).join('')}</ul>`
    : '<div class="hint">В базата няма нито един запис за изтриване.</div>';
  const stays = `<ul style="margin:0;padding-left:20px;line-height:1.55">${(p.keep || []).map(k =>
    `<li><b>${esc(k.label)}</b> <span class="hint" style="display:block;margin:2px 0 0">${esc(k.why)}</span></li>`).join('')}</ul>`;
  /* ИЗТИЧАНЕТО, което изтриването НЕ поправя, се казва ТУК, преди потвърждението,
     а не се открива после: публикуваният katalog.json е в папка на библиотеката
     (git хранилище) и е вече качен в интернет — изтриването на базата не го
     маха нито от папката, нито от сайта. И НЯМА да се изчисти само: проверено в
     writeCatalogIfConfigured() (main.js) — автоматичният запис нарочно отказва
     да презапише непразен публикуван каталог с празен, за да не изтрие прясна
     инсталация реално публикувани данни. Тоест старите записи остават онлайн,
     докато човек не се разпореди с файла. */
  /* И ВТОРАТА ПОЛОВИНА НА СЪЩОТО (v2.4.65, кръг 42, А13): досега екранът
     казваше само че ПУБЛИКУВАНИЯТ файл остава — и премълчаваше далеч по-лошото,
     че остава и ВРЪЗКАТА към чуждата папка и чуждия профил в GitHub, тоест че
     новата библиотека ще започне да публикува фонда си там. От v2.4.65
     обработчикът я прекъсва безусловно; екранът го обявява ПРЕДИ
     потвърждението, защото списъкът „Остава / Изчезва“ е мястото, на което
     библиотекарката решава. */
  const cr = /** @type {Partial<ResetPlan['catalogReset']>} */ (p.catalogReset || {});
  const catalogWarn = (p.catalogFolder || cr.any)
    ? `<div class="note w"><b>Онлайн каталогът: връзката се прекъсва, публикуваният файл остава.</b>
        <br><b>Изчезва</b> — връзката на тази програма с папката
        <b style="font-family:var(--mono)">${esc(p.catalogFolder || '(няма)')}</b>
        ${p.catalogRepo ? ' и с хранилището <b style="font-family:var(--mono)">' + esc(p.catalogRepo) + '</b>' : ''}.
        Така новият фонд няма да бъде записан в работното копие на предишната библиотека и няма да бъде
        качен в нейния профил в GitHub. За да публикувате каталог наново, свържете папка от
        „Онлайн каталог“.
        <br><b>Остава</b> — самият публикуван файл <code>katalog.json</code>. Записите на СТАРАТА
        библиотека стоят в него и остават достъпни в интернет: изтриването тук не пипа чужди папки, а
        автоматичният запис на каталога <b>нарочно отказва</b> да презапише непразен публикуван каталог
        с празен (предпазна мярка срещу прясна инсталация, която би изтрила реално публикувани данни).
        Ако старите записи не бива да остават онлайн, премахнете или заменете файла ръчно.</div>`
    : '';
  /* ОТМЕТКАТА „това е нова библиотека“ (А13). Нарочно НЕ е сложена по
     подразбиране: най-честият повод за изтриване е СЪЩАТА библиотека, която
     маха пробните си записи, а наименованието, организацията и населеното място
     излизат върху всеки акт, протокол и регистър за печат — загубата им е
     по-скъпа от повторното въвеждане. */
  const ir = /** @type {Partial<ResetPlan['identityReset']>} */ (p.identityReset || {});
  const identityBox = ir.any
    ? `<div class="note" style="margin-top:10px">
        <label style="display:flex;gap:8px;align-items:flex-start;cursor:pointer">
          <input type="checkbox" id="rsNewLib" style="margin-top:3px">
          <span><b>Това е НОВА библиотека — изчисти и самоличността.</b>
          <span class="hint" style="display:block;margin-top:3px">Ще бъдат изтрити и наименованието
          (<b>${esc(ir.libName || ir.org || '(празно)')}</b>), организацията и населеното място
          (<b>${esc(ir.place || '(празно)')}</b>). Оставете отметката празна, ако това е същата
          библиотека, която просто започва отначало: тези три полета излизат върху всеки акт, протокол
          и регистър за печат.</span></span>
        </label></div>`
    : '';
  modal('Изтриване на всички данни — започване на чисто', `
    <div class="note d" style="margin-top:0"><b>Това действие е необратимо.</b>
      Преди изтриването програмата прави <b>пълно резервно копие</b> на цялата база в папката
      <b style="font-family:var(--mono)">${esc(p.backupFolder)}</b>
      (файл <code>before-reset-…</code>). Ако копието не успее, <b>не се изтрива нищо</b>.
      ${p.backupEncrypted
        ? 'Копието ще бъде <b>криптирано</b> с паролата за защита на личните данни — пазете я, без нея копието не се отваря.'
        : (p.pdpConfigured
          ? 'Защитата на личните данни е включена, но <b>заключена</b>, затова копието ще бъде <b>некриптирано</b> и ще съдържа ЕГН и адресите на читателите. Отключете я и повторете, ако това е проблем.'
          : 'Копието ще бъде <b>некриптирано</b> и ще съдържа личните данни на читателите (имена, адреси, телефони, ЕГН) — пазете файла на място, което не е споделено.')}
    </div>
    <h3 style="margin:14px 0 4px">Изчезва (${(p.totalRows || 0).toLocaleString('bg-BG')} записа общо)</h3>
    ${goes}
    <h3 style="margin:14px 0 4px">Остава</h3>
    ${stays}
    <div class="hint">Следващият инвентарен номер се връща на <b>1</b> и новите записи пак започват от
      номер 1, точно както при нова инсталация. Резервните копия в папката
      <b style="font-family:var(--mono)">${esc(p.backupFolder)}</b> <b>не се изтриват</b> — в тях остават
      всички данни на старата библиотека.</div>
    ${catalogWarn}
    ${identityBox}
    <div class="note d"><b>След изтриването програмата ще се стартира наново.</b> Това е нарочно: под
      краката ѝ изчезва цялото съдържание на базата и всеки отворен екран, недовършена форма или започната
      инвентаризация биха сочили към изтрити записи.</div>
    <form id="rsAllF" onsubmit="return false">
      ${fld('Напишете думата ' + p.word + ', за да потвърдите', 'word',
        { hint: 'с главни букви, на ръка — отметка не стига за действие, което не може да се върне' })}
    </form>`,
    `<button class="btn" onclick="closeModal()">Отказ</button>
     <button class="btn dgr" onclick="resetAllRun()">Изтрий всички данни</button>`);
}
window.resetAllForm = resetAllForm;
async function resetAllRun() {
  const word = (RESET_PLAN && RESET_PLAN.word) || 'ИЗТРИЙ';
  const d = formData('#rsAllF');
  if (String(d.word || '').trim().toUpperCase() !== word) {
    return toast('Напишете думата „' + word + '“ в полето за потвърждение. Нищо не е изтрито.', 'err');
  }
  /* Отметката пътува до обработчика (А13). Той е този, който решава — екранът
     само носи избора; при липсваща отметка (по-стар екран) обработчикът приема
     „не е нова библиотека“ и самоличността остава. */
  const newLibrary = !!($('#rsNewLib') && $('#rsNewLib').checked);
  if (!await netConfirmOthers('Изтриването на всички данни')) return;   // т. 5 (v2.4.96)
  const res = await window.api.reset.wipe({ word: d.word, newLibrary });
  if (!res.ok) return toast(res.error, 'err');
  closeModal();
  /* В работеща програма дотук почти не се стига — обработчикът вика
     app.relaunch()+app.exit(0) и прозорецът си отива. Съобщението остава за
     случая, в който рестартът се забави: то носи ПЪЛНИЯ път на копието, защото
     точно него човек търси, ако е изтрил не каквото е искал. */
  toast((res.data && res.data.message) || 'Всички данни са изтрити.', 'ok');
}
window.resetAllRun = resetAllRun;
function updateStatusHtml() {
  const st = UPDATE_STATUS || { state: 'idle' };
  const line = {
    idle: '', checking: 'Проверка за обновления…',
    available: 'Намерена е нова версия ' + (st.version || '') + ' — изтегля се…',
    'not-available': 'Инсталирана е последната версия.',
    downloading: 'Изтегля се обновление' + (st.percent ? ' — ' + st.percent + '%' : '') + '…',
    downloaded: 'Версия ' + (st.version || '') + ' е готова за инсталиране.',
    error: 'Грешка при проверка: ' + (st.message || '')
  }[st.state] || '';
  return `
    <div class="hint" style="margin-bottom:10px">Програмата проверява автоматично за нова версия в GitHub при всяко
    стартиране (изисква интернет връзка). Изтеглената версия се инсталира при следващото затваряне на програмата.</div>
    ${line ? `<div class="note" style="margin-top:0">${esc(line)}</div>` : ''}
    <div class="toolbar">
      <button class="btn" onclick="checkForUpdatesNow()">Провери сега</button>
      ${st.state === 'downloaded' ? '<button class="btn pri" onclick="installUpdateNow()">Инсталирай и рестартирай</button>' : ''}
    </div>`;
}
function limitBarHtml(label, used, limit) {
  const pct = Math.min(100, Math.round(used / limit * 100));
  const cls = pct >= 100 ? 'full' : pct >= 85 ? 'near' : '';
  return `<div style="margin-top:8px">
    <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:4px">
      <span>${esc(label)}</span><b>${used.toLocaleString('bg-BG')} / ${limit.toLocaleString('bg-BG')}</b></div>
    <div class="bar"><div class="bar-fill ${cls}" style="width:${pct}%"></div></div>
    ${pct >= 85 ? `<div class="hint" style="margin-top:4px;color:var(--red)">${pct >= 100
      ? 'Лимитът е достигнат — нови записи не могат да се добавят.'
      : 'Наближавате лимита.'}</div>` : ''}
  </div>`;
}
async function saveLimits() {
  const d = formData('#limF');
  await call(window.api.limits.update(d), 'Ограниченията са записани.');
  renderSetup();
}
window.saveLimits = saveLimits;
/** Всички полета на settings:update, събрани от всички блокове [data-setup-form]
   (v2.4.27): обработчикът изисква ВСИЧКИ именувани параметри наведнъж, а
   полетата вече стоят в различни раздели, всеки със свой бутон „Запиши“.
   Като formData() — полетата ги знае HTML-ът, затова `any`.
   @returns {any} */
function setupFormData() {
  /** @type {Record<string, any>} */
  const out = {};
  document.querySelectorAll('#view [data-setup-form]').forEach(block => {
    /** @type {NodeListOf<HTMLInputElement>} */ (block.querySelectorAll('input,select,textarea')).forEach(el => {
      if (!el.name) return;
      /* Същото правило като formData() — виж fieldValue в core.js. */
      out[el.name] = fieldValue(el);
    });
  });
  return out;
}
async function saveSetup() {
  const d = setupFormData(); d.id = 1;
  if (!String(d.org || '').trim() && !String(d.lib_name || '').trim()) {
    return toast('Въведете организацията или наименованието на библиотеката — те излизат върху всеки документ.', 'err');
  }
  /* П1 (v2.4.69): десетично поле с текст, който не е число („2,5 пъти“), не стига
     до обработчика — settings:update чете с parseFloat и би взел „2“ без дума, а
     „пет“ би станало „по подразбиране“. Отказва се тук, с името на полето. */
  /* И паричните полета (v2.4.73): „5 лв.“ в поле в евро стигаше до обработчика и
     се записваше като 5 €. Сега се отказва тук, както в „Книги“ и „Постъпления“. */
  const лошаСума = badMoneyField(document.querySelector('#view'));
  if (лошаСума) {
    return toast('„' + лошаСума.label + '“: „' + лошаСума.value + '“ не е число' + (лошаСума.leva ? ' (сума в лева)' : '')
      + '. Настройките НЕ са записани. Напишете сумата с цифри, десетичната част със запетая (напр. 2,50).', 'err');
  }
  const лошо = badDecimalField(document.querySelector('#view'));
  if (лошо) {
    return toast('„' + лошо.label + '“: „' + лошо.value + '“ не е число (или е отрицателно). Настройките НЕ са '
      + 'записани. Напишете числото с цифри, дробната част със запетая — напр. 2,5.', 'err');
  }
  /* С8 (v2.4.71): процентът на свободния достъп е между 0 и 100 — обработчикът
     отказва иначе; тук се казва по-рано и с името на полето. */
  if (d.free_access_pct != null && d.free_access_pct !== '' && (Number(d.free_access_pct) > 100)) {
    return toast('„Фонд на свободен достъп (%)“: ' + String(d.free_access_pct).replace('.', ',') + ' е над 100 %. '
      + 'Настройките НЕ са записани. Напишете процента от 0 до 100, дробната част със запетая — напр. 62,5.', 'err');
  }
  /* Позицията на превъртане се пази (v2.4.27): страницата се пречертава след
     запис, а библиотекарят е в раздел по средата ѝ. */
  const main = $('#main'); const y = main ? main.scrollTop : 0;
  if (await call(window.api.settings.update(d), 'Настройките са записани.') === null) return;
  await loadSettingsCache();
  // Пречертава текущия изглед, за да влязат новите данни веднага навсякъде, където
  // се показват — без да се излиза и влиза наново в раздела.
  if (RENDERERS[VIEW]) await RENDERERS[VIEW]();
  if (main && VIEW === 'setup') main.scrollTop = y;
}
window.saveSetup = saveSetup;

/* ---------------- Навигация вътре в Настройки (v2.4.27) ---------------- */
function setupGo(id) {
  const el = document.getElementById('setup-' + id);
  if (!el) return;
  // replaceState не задейства hashchange (иначе route() би пречертал всичко).
  if (location.hash !== '#setup/' + id) { try { history.replaceState(null, '', '#setup/' + id); } catch (e) { /* jsdom */ } }
  if (typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  setupMarkActive(id);
}
window.setupGo = setupGo;
let SETUP_ACTIVE = '';
function setupMarkActive(id) {
  SETUP_ACTIVE = id;
  /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('.setupNav a[data-sec]')).forEach(a => a.classList.toggle('on', a.dataset.sec === id));
}
let SETUP_OBSERVER = null;
function setupInitNav() {
  if (SETUP_OBSERVER) { SETUP_OBSERVER.disconnect(); SETUP_OBSERVER = null; }
  const secs = [...document.querySelectorAll('.setupSec')];
  if (!secs.length) return;
  // Активният раздел следва превъртането (IntersectionObserver липсва в jsdom).
  if (typeof IntersectionObserver === 'function') {
    const main = $('#main');
    SETUP_OBSERVER = new IntersectionObserver((entries) => {
      const visible = entries.filter(e => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio);
      if (visible.length) setupMarkActive(visible[0].target.id.replace(/^setup-/, ''));
    }, { root: main || null, threshold: [0, 0.25, 0.5, 1], rootMargin: '0px 0px -65% 0px' });
    secs.forEach(sec => SETUP_OBSERVER.observe(sec));
  }
  // Без адрес: разделът, в който библиотекарят беше преди пречертаването (запис,
  // смяна на тема), иначе първият.
  const known = (id) => !!(id && document.getElementById('setup-' + id));
  const sub = known(ROUTE_SUB) ? ROUTE_SUB : known(SETUP_ACTIVE) ? SETUP_ACTIVE : secs[0].id.replace(/^setup-/, '');
  setupMarkActive(sub);
  if (ROUTE_SUB && sub === ROUTE_SUB) {
    // Веднъж — само при идване по адрес. Иначе всяко пречертаване (запис, смяна на
    // тема, събитие от обновяването) връщаше страницата на посочения раздел.
    ROUTE_SUB = '';
    setTimeout(() => setupGo(sub), 0);
  }
}
/* Търсене в настройките: скрива картите, чийто текст не съдържа търсеното,
   отваря свитите, в които има съвпадение, и крие празните раздели. */
function setupFilter(q) {
  q = String(q || '').trim().toLowerCase();
  let shown = 0, total = 0;
  document.querySelectorAll('.setupSec').forEach(sec => {
    let secShown = 0;
    /** @type {NodeListOf<HTMLDetailsElement>} */ (sec.querySelectorAll('.setupCard, .setupMore')).forEach(card => {
      total++;
      const hit = !q || card.textContent.toLowerCase().includes(q);
      card.hidden = !hit;
      if (hit) { secShown++; shown++; }
      if (q && hit && card.tagName === 'DETAILS') card.open = true;
    });
    const head = /** @type {HTMLElement} */ (sec.querySelector('.setupHead'));
    if (head) head.hidden = !!q && !secShown;
  });
  const hint = $('#setupSearchHint');
  if (hint) hint.textContent = q ? (shown ? pl(shown, 'съвпадение', 'съвпадения') + ' от ' + total : 'няма съвпадение — опитайте друга дума') : '';
}
window.setupFilter = setupFilter;
async function loadNoticePlaceholders() {
  const d = await call(window.api.settings.noticeDefaults());
  const el = $('#noticePh');
  if (!el) return;
  if (!d) { el.textContent = ''; return; }
  el.innerHTML = 'Налични: ' + (d.placeholders || []).map(([k, t]) => `<code>{${k}}</code> — ${esc(t)}`).join(' &nbsp;·&nbsp; ');
}
async function saveNotices() {
  const d = formData('#noticesF');
  if (await call(window.api.settings.updateNotices(d), 'Шаблоните са записани.') === null) return;
  await loadSettingsCache();
  // Новият отпечатък — вторият запис от същата форма не бива да се отказва като „чужда промяна“.
  const fresh = await call(window.api.settings.get());
  const rev = /** @type {HTMLInputElement | null} */ (document.querySelector('#noticesF [name=_rev]'));
  if (fresh && rev) rev.value = fresh._rev_notices || '';
}
window.saveNotices = saveNotices;
async function resetNoticeTemplates() {
  if (!await askConfirm('Връщане на трите шаблона към текста по подразбиране?', { okLabel: 'Върни по подразбиране' })) return;
  const d = await call(window.api.settings.noticeDefaults());
  if (!d) return;
  $('[name=notice_subject]').value = '';
  $('[name=notice_body]').value = '';
  $('[name=notice_sms]').value = '';
  await call(window.api.settings.updateNotices({ notice_subject: '', notice_body: '', notice_sms: '' }), 'Върнати към стойностите по подразбиране.');
  await loadSettingsCache();
}
window.resetNoticeTemplates = resetNoticeTemplates;
/* ---------------- Помощ и обратна връзка (имейл и уебсайт за поддръжка) ----------------
   Статичен, некриптиран контакт за ПОДДРЪЖКА на самата програма — не е данни на
   конкретната библиотека, затова нарочно не е поле в базата данни/Настройки, а
   фиксиран текст тук (както в LICENSE/README). От v2.4.60 е пощенска кутия на
   домейна на програмата (support@invlib.com), а не личен адрес: библиотеката пише
   на един и същ адрес независимо кой отговаря от другата страна. Имейлът се изпраща през същия
   loans:mailto IPC канал, който вече отваря mailto: през shell.openExternal — общ,
   не специфичен за читатели, само с валидиран формат на адреса. Линкът към сайта
   е обикновен <a target="_blank"> — main.js вече прихваща такива линкове
   (setWindowOpenHandler) и ги праща към системния браузър вместо в прозореца на
   приложението, затова тук не е нужен отделен IPC канал. */
const DEV_CONTACT_EMAIL = 'support@invlib.com';
const DEV_SITE_URL = 'https://invlib.com/';
/* Сайтът на разработчика (v2.4.96, по искане на автора). Отделен от сайта на
   програмата: invlib.com е за InvLib, phdigital.eu — за автора. Отваря се в
   системния браузър само защото е в ALLOWED_EXTERNAL_URLS в main.js — точно
   този адрес, със завършващата наклонена черта. */
const DEV_AUTHOR_URL = 'https://phdigital.eu/';
async function reportBug() {
  const [version, s] = await Promise.all([
    call(window.api.app.getVersion()), call(window.api.settings.get())
  ]);
  const subject = 'InvLib' + (version ? ' v' + version : '') + ' — съобщение за грешка';
  const body = 'Опишете какво направихте и какво се случи (може и на кратко):\n\n\n\n' +
    '---\n' +
    'Версия на програмата: ' + (version || '?') + '\n' +
    'Библиотека: ' + ((s && (s.lib_name || s.org)) || '') + '\n' +
    'Операционна система: ' + navigator.userAgent + '\n\n' +
    'ВАЖНО: моля, не прилагайте файла на базата данни или лични данни на читатели към това писмо.';
  const res = await window.api.loans.mailto({ email: DEV_CONTACT_EMAIL, subject, body });
  if (!res.ok) return toast(res.error, 'err');
  toast('Пощенският клиент е отворен с попълнено писмо.', 'ok');
}
window.reportBug = reportBug;
async function copyDevEmail() {
  /* Съобщението „копиран“ трябва да е вярно. Дотук стоеше ИЗВЪН try и се
     показваше и когато копирането се е провалило — коментарът твърдеше, че
     отпада мълчаливо, но кодът не правеше това. */
  try {
    await navigator.clipboard.writeText(DEV_CONTACT_EMAIL);
    toast('Имейлът е копиран: ' + DEV_CONTACT_EMAIL, 'ok');
  } catch (e) {
    toast('Копирането не стана — имейлът е ' + DEV_CONTACT_EMAIL, 'err');
  }
}
window.copyDevEmail = copyDevEmail;

/* ---------------- Проверка на данните (v2.4.21) ----------------
   Двете проверки са за несъответствия, които базата не може да улови сама, и
   поправките са ЗАПИСНИ по същество, не числови: разделянето на екземпляри
   превръща 1 ред × N бройки в N реда × 1 бройка (същият брой документи, същата
   стойност), нулевата бройка се връща на 1 (документът е в инвентарната книга и
   трябва да влиза в сборовете), а дубликатът на баркод се решава на ръка.

   И ТРИТЕ БУТОНА ЗА ОТВАРЯНЕ МИНАВАТ ПРЕЗ `invBookEdit`, НЕ ПРЕЗ `bookForm`
   (v2.4.65, кръг 42, находка Б11).
   (а) КАКВО СТАВАШЕ ДОТУК. „Поправи датата“, „Отвори“ при дублиран баркод и
   „Отвори“ при несъответстващ авторски знак викаха `bookForm(id)` направо —
   тоест отваряха формата за редакция на запис в инвентарната книга, прескачайки
   потвърждението. А надписът в „Книги“ твърди на библиотекарката точно
   обратното: че запис в инвентарната книга се редактира само от „Инвентарна
   книга“ и само с изрично потвърждение.
   (б) ЗАЩО Е ГРЕШНО. Инвентарната книга е официалният регистър по Наредба № 3;
   по чл. 17, ал. 2 всяко вписване в нея трябва да може да бъде обяснено, а
   потвърждението е точно това — моментът, в който човекът вижда КОЙ запис ще
   промени („«Вазов, Иван. Под игото» (инв. № 101)“) и че промяната важи веднага
   навсякъде, включително в онлайн каталога. Обиколен път, който го прескача,
   прави надписа в „Книги“ неверен и превръща правилото в украса.
   Отделно: „Поправи датата“ мести документа между две години на КДБФ — тоест е
   от най-тежките редакции, които изобщо се предлагат оттук.
   (в) ЗАЩО ТОЧНО ТАКА. `invBookEdit(id)` пита и чак после вика `bookForm(id)`;
   от v2.4.65 той изтегля картона от базата, ако не е в паметта (екранът
   „Инвентарна книга“ може изобщо да не е отварян в тази сесия), тоест въпросът
   назовава документа и оттук. Екранът не е мястото на правилото — то е в
   обработчика; тук се затваря обиколният път. */
async function runDataChecks() {
  const box = $('#dataChecks');
  if (!box) return;
  box.innerHTML = '<div class="hint">Проверявам…</div>';
  const [multi, dups, orphanDeacc, amAudit, fund] = await Promise.all([
    call(window.api.books.multiCopyRecords()),
    call(window.api.books.findDuplicateBarcodes()),
    call(window.api.books.deaccessionedWithoutAct()),
    call(window.api.authorMark.audit()),
    /* Съгласуване на фондовите числа (v2.4.57) — сравнява какво показват КДБФ,
       годишният отчет, таблото и инвентарната книга. Дотук нямаше НИТО ЕДНО
       място, което да сравни две от тези числа: разминаваха се мълчаливо и се
       откриваха чак когато две подписани разпечатки в една папка не се връзват. */
    call(window.api.fund.checkLogged())
  ]);
  if (multi === null || dups === null || orphanDeacc === null) { box.innerHTML = ''; return; }
  const many = multi.filter(r => Number(r.quantity) > 1);
  const zero = multi.filter(r => Number(r.quantity) === 0);
  const copies = many.reduce((s, r) => s + (Number(r.quantity) || 0), 0);
  const nameOf = (r) => esc(authorTitleText(r.author, r.title));
  const fundHtml = !fund ? '' : `
    <h4 style="font-size:14px;margin:16px 0 6px">Съгласуване на фондовите числа за ${fund.year} г.</h4>
    ${fund.findings.length ? fund.findings.map(f => `
      <div class="note ${f.level === 'тежко' ? 'd' : (f.level === 'важно' ? 'w' : '')}" style="margin-top:0">
        <b>${esc(f.title)}</b>
        ${f.a ? `<br>${esc(f.a.label)}: <b>${f.a.n}</b>${f.a.v != null ? ' · ' + mny(f.a.v) : ''}` : ''}
        ${f.b ? `<br>${esc(f.b.label)}: <b>${f.b.n}</b>${f.b.v != null ? ' · ' + mny(f.b.v) : ''}` : ''}
        <br>${esc(f.why)}
        ${f.todo ? `<br><b>Какво да направите:</b> ${esc(f.todo)}` : ''}
      </div>
      ${(f.list && f.list.length) ? `<div class="wrap" style="max-height:220px"><table class="ledger">
        <thead><tr><th>Инв. №</th><th>Заглавие</th><th>Записана дата</th><th><span class="vh">Действия</span></th></tr></thead><tbody>
        ${f.list.map(r => `<tr><td class="num">${r.inv_number ?? '—'}</td><td>${esc(r.title || '')}</td>
          <td class="num">${esc(r.register_date || '— няма —')}</td>
          <td><button class="btn sm" onclick="invBookEdit(${r.id})">Поправи датата</button></td></tr>`).join('')}
        </tbody></table></div>` : ''}`).join('')
      : '<div class="hint">Числата се връзват — КДБФ, годишният отчет, таблото и инвентарната книга дават едно и също.</div>'}`;
  box.innerHTML = `
    ${fundHtml}
    <h4 style="font-size:14px;margin:16px 0 6px">Записи с повече от един екземпляр под един инвентарен номер</h4>
    ${many.length ? `
      <div class="note d" style="margin-top:0">Един инвентарен номер отговаря на <b>един</b> екземпляр.
      ${many.length === 1 ? 'Един запис носи' : many.length + ' записа носят'} общо <b>${copies}</b> екземпляра —
      най-вероятно от внесена стара база. Разделянето създава по един запис на екземпляр със следващите свободни
      инвентарни номера; <b>броят документи и стойността на фонда остават същите</b>.</div>
      <div class="wrap"><table class="ledger"><thead><tr><th>Инв. №</th><th>Автор и заглавие</th>
        <th>Бройки</th><th>Заети</th><th><span class="vh">Действия</span></th></tr></thead><tbody>
      ${many.map(r => `<tr><td class="num">${r.inv_number ?? '—'}</td><td>${nameOf(r)}</td>
        <td class="num">${r.quantity}</td><td class="num">${r.open_loans || 0}</td>
        <td><button class="btn sm" onclick="splitBookCopies(${r.id})">Раздели на ${r.quantity} записа</button></td></tr>`).join('')}
      </tbody></table></div>`
      : '<div class="hint">Няма такива записи — навсякъде един инвентарен номер отговаря на един екземпляр.</div>'}

    ${zero.length ? `
      <h4 style="font-size:14px;margin:20px 0 6px">Записи с бройка 0</h4>
      <div class="note d" style="margin-top:0">Документът е вписан в инвентарната книга, но с бройка 0 не влиза в нито един
      сбор на фонда (КДБФ, инвентарна книга, табло) и не може да се заема. Ако документът е във фонда, бройката трябва да е 1;
      ако не е — той се отчислява с акт, не с нула.</div>
      <div class="wrap"><table class="ledger"><thead><tr><th>Инв. №</th><th>Автор и заглавие</th><th>Състояние</th><th><span class="vh">Действия</span></th></tr></thead><tbody>
      ${zero.map(r => `<tr><td class="num">${r.inv_number ?? '—'}</td><td>${nameOf(r)}</td><td>${esc(r.status || '')}</td>
        <td><button class="btn sm" onclick="setBookLendable(${r.id})">Върни бройката на 1</button></td></tr>`).join('')}
      </tbody></table></div>` : ''}

    ${orphanDeacc.length ? `
      <h4 style="font-size:14px;margin:20px 0 6px">Документи „отчислен“ без акт за отчисляване</h4>
      <div class="note d" style="margin-top:0">Документ напуска фонда само с <b>акт за отчисляване</b> (чл. 35, ал. 2),
      и КДБФ, годишният отчет и „Движение на фонда“ броят отписаното по акта.
      ${orphanDeacc.length === 1 ? 'Този документ е' : 'Тези ' + orphanDeacc.length + ' документа са'} в състояние
      „отчислен“ без акт — най-вероятно от внос на стара таблица с колона „Състояние“. Затова таблото и инвентарната
      книга ${orphanDeacc.length === 1 ? 'не го броят' : 'не ги броят'} във фонда, а справките
      ${orphanDeacc.length === 1 ? 'го броят' : 'ги броят'}: едно и също число излиза различно на два екрана.
      Ако документите наистина са отчислени, съставете акт от „Отчисляване“ — сканирайте ги там както всеки друг
      документ; ако не са — върнете ги във фонда.</div>
      <div class="wrap"><table class="ledger"><thead><tr><th>Инв. №</th><th>Автор и заглавие</th><th>От дата</th><th><span class="vh">Действия</span></th></tr></thead><tbody>
      ${orphanDeacc.map(r => `<tr><td class="num">${r.inv_number ?? '—'}</td><td>${nameOf(r)}</td>
        <td>${r.status_date ? bg(r.status_date) : '—'}</td>
        <td><button class="btn sm" onclick="clearOrphanDeaccession(${r.id})">Върни във фонда</button></td></tr>`).join('')}
      </tbody></table></div>` : ''}

    <h4 style="font-size:14px;margin:20px 0 6px">Един и същ баркод на повече от един документ</h4>
    ${dups.length ? `
      <div class="note d" style="margin-top:0">Сканирането намира <b>първия</b> от тях — може да завери или отчисли
      грешния физически екземпляр. Отворете документите и оставете баркода само на един (или дайте нови етикети).</div>
      ${dups.map(g => `<div style="margin-bottom:10px"><b>Баркод ${esc(g.barcode)}</b>
        <div class="wrap"><table class="ledger"><thead><tr><th>Инв. №</th><th>Автор и заглавие</th><th>Състояние</th><th><span class="vh">Действия</span></th></tr></thead><tbody>
        ${g.books.map(b => `<tr><td class="num">${b.inv_number ?? '—'}</td><td>${nameOf(b)}</td><td>${esc(b.status || '')}</td>
          <td><button class="btn sm" onclick="invBookEdit(${b.id})">Отвори</button></td></tr>`).join('')}
        </tbody></table></div></div>`).join('')}`
      : '<div class="hint">Няма повтарящи се баркодове.</div>'}

    <h4 style="font-size:14px;margin:20px 0 6px">Авторски знаци, чиято буква не отговаря на фамилията</h4>
    ${authorMarkAuditHtml(amAudit, nameOf)}`;
}
/* Авторският знак започва с първата буква на фамилията („Вазов“ → „В-15“).
   Знак с друга буква е или грешка при въвеждане, или книга, подписана по нещо
   друго (сборник по съставител, книга ЗА някого). Програмата не гадае кое от
   двете — само посочва реда, за да го погледне човек. */
function authorMarkAuditHtml(a, nameOf) {
  if (!a) return '<div class="hint">Проверката не се извърши.</div>';
  if (!a.mismatchedTotal) {
    return '<div class="hint">Няма несъответствия'
      + (a.missingTotal ? ' · документи без авторски знак: ' + a.missingTotal
         + ' (могат да се попълнят от „Авторски знак“ по-горе)' : '') + '.</div>';
  }
  return `<div class="note d" style="margin-top:0">Знакът започва с първата буква на фамилията.
    ${a.mismatchedTotal === 1 ? 'Един документ носи' : a.mismatchedTotal + ' документа носят'} знак с друга буква.
    Това е или грешка при въвеждане, или подписване по друго (сборник по съставител, книга <i>за</i> някого) —
    затова нищо не се променя само: отворете реда и решете.
    ${a.mismatchedTotal > a.mismatched.length ? 'Показани са първите ' + a.mismatched.length + '.' : ''}</div>
    <div class="wrap"><table class="ledger"><thead><tr><th>Инв. №</th><th>Автор и заглавие</th>
      <th>Знак</th><th>По фамилия</th><th><span class="vh">Действия</span></th></tr></thead><tbody>
    ${a.mismatched.map(b => `<tr><td class="num">${b.inv_number ?? '—'}</td><td>${nameOf(b)}</td>
      <td>${esc(b.author_mark || '')}</td><td>${esc(b.basis || '')} → „${esc(b.expected)}“</td>
      <td><button class="btn sm" onclick="invBookEdit(${b.id})">Отвори</button></td></tr>`).join('')}
    </tbody></table></div>`;
}
window.runDataChecks = runDataChecks;
async function clearOrphanDeaccession(id) {
  if (!await askConfirm('ВРЪЩАНЕ ВЪВ ФОНДА\n\n'
    + 'Документът е отбелязан „отчислен“, но за него няма акт за отчисляване. Състоянието му ще стане '
    + '„наличен“ и той ще влиза еднакво във всички сборове на фонда.\n\n'
    + 'Ако документът наистина е отчислен, откажете и съставете акт от „Отчисляване“ — така отписването '
    + 'ще личи и в КДБФ, и в годишния отчет.', { okLabel: 'Върни във фонда' })) return;
  const res = await call(window.api.books.clearOrphanDeaccession(id), 'Документът е върнат във фонда.');
  if (res === null) return;
  runDataChecks();
}
window.clearOrphanDeaccession = clearOrphanDeaccession;
async function splitBookCopies(id) {
  if (!await askConfirm('РАЗДЕЛЯНЕ НА ЕКЗЕМПЛЯРИ\n\n'
    + 'Записът ще бъде разделен на отделни записи — по един за всеки екземпляр, всеки със свой '
    + 'инвентарен номер, както изисква инвентарната книга.\n\n'
    + 'Броят документи и стойността на фонда НЕ се променят. Новите записи получават празен баркод '
    + '(етикетът се лепи на конкретния екземпляр).\n\nДа продължа ли?', { okLabel: 'Раздели' })) return;
  const res = await call(window.api.books.splitCopies(id));
  if (res === null) return;
  markSaved();
  toast('Инв. № ' + (res.inv_number ?? '—') + ': добавени са нови инвентарни номера '
    + res.created.join(', ') + '.', 'ok');
  runDataChecks();
}
window.splitBookCopies = splitBookCopies;
async function setBookLendable(id) {
  const ok = await call(window.api.books.setLendable(id), 'Бройката е върната на 1.');
  if (ok === null) return;
  markSaved();
  runDataChecks();
}
window.setBookLendable = setBookLendable;
