/* ---------------- Табло ---------------- */
/* Иконки на Таблото (v1.70.0) — SVG вместо емоджита, по образец на NAV_ICONS
   в navigation.js. navIco()/NAV_ICONS са достъпни тук без window.-префикс,
   защото всички изгледи се зареждат като класически <script> тагове в общия
   лексикален обхват на страницата (виж бележката в bootstrap.js) — точно
   както esc()/fld()/$() от core.js се ползват навсякъде без внос. Част от
   иконките преизползват вече изрисуваните за навигацията (визуална
   последователност); календар и кабарче са нови, за неща без собствен раздел. */
const DASH_ICONS = {
  fund: NAV_ICONS.books,
  loans: NAV_ICONS.circ,
  overdue: NAV_ICONS.over,
  upcoming: navIco('<rect x="3" y="4.5" width="18" height="17" rx="2"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/><circle cx="12" cy="15.5" r="1.5" fill="currentColor" stroke="none"/>'),
  holds: navIco('<path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7z"/><circle cx="12" cy="9" r="2.3"/>'),
  plus: navIco('<path d="M12 5v14M5 12h14"/>')
};
/* Микрографика на заеманията по седмици (v2.4.52). Дванайсет стълбчета в 108×24 px
   — колкото се събира под надписа на показателя, без да го разтяга. Числата остават
   и като ТЕКСТ отдолу: графиката е допълнение към тях, не заместител, а екранният
   четец не чете стълбчета. Последната седмица е по-тъмна, защото е незавършена. */
function dashSpark(weeks) {
  const w = Array.isArray(weeks) ? weeks : [];
  if (!w.length) return '';
  const max = Math.max(1, ...w);
  const bars = w.map((v, i) => {
    const h = Math.max(1, Math.round(v / max * 20));
    const last = i === w.length - 1;
    return `<rect x="${i * 9}" y="${22 - h}" width="6" height="${h}" rx="1"
      fill="var(${last ? '--brassD' : '--brass'})" opacity="${last ? 1 : 0.45}"/>`;
  }).join('');
  return `<svg class="spark" viewBox="0 0 108 24" width="108" height="24" role="img"
    aria-label="Заемания по седмици за последните ${w.length} седмици: ${w.join(', ')}">${bars}</svg>`;
}
/* Просрочията ПО ТЕЖЕСТ (v2.4.52). „240 просрочени“ не казва какво да се направи;
   разликата между три дни и три месеца е разликата между напомняне и акт по чл. 30.
   Лентата е за окото, легендата под нея носи същите числа като текст. */
function dashOverdueBars(b) {
  const d7 = (b && b.d7) || 0, d30 = (b && b.d30) || 0, more = (b && b.more) || 0;
  const tot = d7 + d30 + more;
  if (!tot) return '';
  const p = (n) => (n / tot * 100).toFixed(2) + '%';
  return `<div class="sevBar" role="img"
      aria-label="По дни забава: до 7 дни — ${d7}; от 8 до 30 дни — ${d30}; над 30 дни — ${more}">
      <span style="width:${p(d7)};background:var(--brass)"></span>
      <span style="width:${p(d30)};background:var(--amber)"></span>
      <span style="width:${p(more)};background:var(--red)"></span>
    </div>
    <div class="sevLeg" aria-hidden="true">
      <span><i style="background:var(--brass)"></i>до 7 дни ${d7}</span>
      <span><i style="background:var(--amber)"></i>8–30 ${d30}</span>
      <span><i style="background:var(--red)"></i>над 30 ${more}</span>
    </div>`;
}
/* Предстоящите връщания, ГРУПИРАНИ ПО ДЕН (v2.4.52). Дотук всеки ред носеше и
   собствената си дата с най-едрия шрифт на таблото, при положение че всички дати са
   в рамките на три дни — тоест най-силният акцент отиваше за най-малко важното.
   Денят става заглавие на групата, а заглавието на документа — главното на реда. */
const DASH_DAY_NAMES = ['неделя', 'понеделник', 'вторник', 'сряда', 'четвъртък', 'петък', 'събота'];
function dashUpcomingHtml(rows, byDay, total, max) {
  if (!total) return '<div class="hint">Няма предстоящи връщания.</div>';
  const t = today();
  const tm = new Date(t + 'T12:00:00Z');
  tm.setUTCDate(tm.getUTCDate() + 1);
  const tomorrowIso = tm.toISOString().slice(0, 10);
  const dayLabel = (d) => d === t ? 'Днес' : d === tomorrowIso ? 'Утре'
    : DASH_DAY_NAMES[new Date(d + 'T12:00:00Z').getUTCDay()];
  const shownRows = new Map();
  for (const l of rows) {
    if (!shownRows.has(l.date_due)) shownRows.set(l.date_due, []);
    shownRows.get(l.date_due).push(l);
  }
  /* Дните се вземат от БРОЯЧА на базата, а редовете — от прозореца. Така „Днес · 154“
     е вярно дори когато отдолу стоят шест реда, а ден, който изобщо не е влязъл в
     прозореца, все пак се обявява с точния си брой, вместо да изчезне. */
  const days = (byDay && byDay.length) ? byDay
    : [...shownRows.keys()].map(d => ({ date: d, n: shownRows.get(d).length }));
  /* ВСИЧКИ дни получават заглавие (те са най-много четири — днес и три напред), а
     редовете се пълнят, докато стигне мястото. Така се вижда формата на следващите
     три дни („утре 40, в събота 6“), а не само първият ден и едно общо „още“. */
  let shown = 0;
  const out = [];
  for (const day of days) {
    out.push(`<div class="upDay"><span class="upDayName">${esc(dayLabel(day.date))}</span>
      <span class="upDayDate">${bg(day.date)}</span><span class="upDayN">${day.n}</span></div>`);
    for (const l of (shownRows.get(day.date) || [])) {
      if (shown >= max) break;
      out.push(`<div class="upRow2"><span class="upTitle" title="${esc(l.title)}">${esc(l.title)}</span>
        <span class="upWho">${esc(l.reader_name || '')}</span></div>`);
      shown++;
    }
  }
  const rest = total - shown;
  if (rest > 0) {
    out.push(`<button class="upMore" onclick="go('circ')">още ${pl(rest, 'документ', 'документа')} до 3 дни →</button>`);
  }
  return out.join('');
}
async function renderDash() {
  const r = await call(window.api.dashboard.full());
  if (!r) return;
  /* ПРАЗНАТА БИБЛИОТЕКА НЕ „ИЗОСТАВА“ (v2.4.69, находка П12).
     (а) При 0 документа във фонда изискването по чл. 40, т. 2 е 0 от 0, а
         таблото казваше „Инвентаризация 2026 — изостава“ в червено (пръстенът
         0 %, защото делението на нула се пазеше с `: 0`), докато екранът
         „Инвентаризация“ за същото казва „изпълнено“.
     (б) Червено на първия екран в първия ден на нова инсталация е тревога за
         нищо — и учи библиотекарката да не вярва на червеното.
     (в) Изискване 0 е изпълнено изискване: 100 %, „изпълнена“, и изречение,
         което казва защо, вместо темпо „по 0 документа на месец“. */
  const invNoTarget = !(Number(r.inventoryTarget) > 0);
  const pct = invNoTarget ? 100 : Math.min(100, Math.round(r.inventoryScannedYear / r.inventoryTarget * 100));
  /* Общият брой идва ОТДЕЛНО от показаните редове — списъкът вече е прозорец (виж
     handlers/dashboard.js). Отговор без брояч пада обратно към дължината, за да не
     се счупи екранът, ако някога се разминат версиите на двете страни. */
  const upTotal = r.upcomingCount != null ? r.upcomingCount : r.upcoming.length;
  /* Напредъкът по чл. 40 се мери спрямо КАЛЕНДАРА, не спрямо кръгло число: 8% през
     януари е в график, 60% през декември — не. Прагът е десет пункта под изминалата
     част от годината, за да не се мени при разлика от няколко дни. */
  const nowD = new Date();
  const yStart = new Date(nowD.getFullYear(), 0, 1), yEnd = new Date(nowD.getFullYear(), 11, 31);
  const daysLeft = Math.max(0, Math.ceil((yEnd.getTime() - nowD.getTime()) / 86400000));
  const elapsedPct = (nowD.getTime() - yStart.getTime()) / (yEnd.getTime() - yStart.getTime()) * 100;
  const invDone = pct >= 100;
  const invBehind = !invDone && pct < elapsedPct - 10;
  const invLeft = Math.max(0, r.inventoryTarget - r.inventoryScannedYear);
  const perMonth = Math.ceil(invLeft / Math.max(1, Math.round(daysLeft / 30)));
  const modern = dashModern();
  $('#view').innerHTML = `
    ${modern ? dashHeroHtml(r) : ''}
    <div class="card dashScan">
      <div class="dashScan-l">
        <h3 style="margin:0 0 2px">Бързо търсене / сканиране</h3>
        <div class="hint" style="margin:0">Сканирайте баркод на документ или читателска карта — програмата разпознава сама какво е.</div>
      </div>
      <input id="dashScan" class="scan" placeholder="Сканирай баркод, инв. № или № читателска карта…" autocomplete="off">
    </div>
    <div id="dashScanResult"></div>
    ${/* Съгласуването на фондовите числа се показва ТУК и само когато има какво
         да се каже (v2.4.57). Мястото е таблото, защото това е екранът, който се
         гледа всеки ден: разминаване между КДБФ, годишния отчет и таблото дотук
         се откриваше чак когато две подписани разпечатки в една папка не се
         връзват — тоест месеци по-късно и пред проверяващ. */''}
    <div id="dashFundCheck"></div>
    <div id="dashMzs"></div>

    <div class="kpis">
      ${kpi(DASH_ICONS.fund, r.fundCount.toLocaleString('bg-BG'), 'Библиотечен фонд', mny(r.fundValue))}
      ${kpi(DASH_ICONS.loans, r.loansOpen, 'Заети в момента',
        'при ' + pl(r.activeReaders, 'активен читател', 'активни читатели')
        + dashSpark(r.loansWeeks)
        + (r.loansWeeks && r.loansWeeks.length
          ? `<span class="kpiFoot">${pl(r.loansWeeks[r.loansWeeks.length - 1], 'заемане', 'заемания')} тази седмица · 12 седмици назад</span>`
          : ''))}
      ${kpi(DASH_ICONS.overdue, r.overdueCount, 'Просрочени',
        (r.overdueCount ? 'изискват внимание' : 'няма закъснения') + dashOverdueBars(r.overdueBuckets),
        r.overdueCount ? 'warn' : 'ok')}
      ${kpi(DASH_ICONS.upcoming, upTotal, 'Връщания до 3 дни', upTotal ? 'предстоящи' : 'няма предстоящи')}
      ${r.holdsReady || r.holdsWaiting
        ? kpi(DASH_ICONS.holds, r.holdsReady, 'Заделени за читатели', r.holdsReady
            ? 'чакат да бъдат взети' + (r.holdsWaiting ? ' · ' + r.holdsWaiting + ' в опашка' : '')
            : r.holdsWaiting + ' в опашка за заета книга', r.holdsReady ? 'warn' : '')
        : ''}
    </div>

    <!-- Изискването по чл. 40, т. 2 е ЕДИНСТВЕНОТО на таблото с краен срок
         (31 декември). Дотук стоеше в дъното на „Годината“ като „0 / 1465“ и лента —
         на 2 500 px надолу при истински фонд, тоест се виждаше чак когато вече е
         късно. Стои веднага под показателите и казва не само докъде е стигнало, а и
         дали изостава спрямо календара и с какво темпо се навакса. -->
    <div class="card normCard${invBehind ? ' behind' : ''}">
      ${ringSvg(pct, 'от изисквания обхват', {
        compact: true,
        color: invDone ? 'var(--green)' : (invBehind ? 'var(--red)' : 'var(--brass)')
      })}
      <div class="normBody">
        <h3>Инвентаризация ${r.year}
          <span class="badge ${invDone ? 'ok' : (invBehind ? 'warn' : 'w')}">${invDone ? 'изпълнена' : (invBehind ? 'изостава' : 'в график')}</span></h3>
        <div class="normNum"><b>${r.inventoryScannedYear.toLocaleString('bg-BG')}</b> от
          <b>${r.inventoryTarget.toLocaleString('bg-BG')}</b> ${r.inventoryTarget === 1 ? 'документ' : 'документа'}
          <div class="hint">чл. 40, т. 2 — не по-малко от ${r.inventoryPct}% от фонда годишно</div></div>
        <div class="normPace">${invNoTarget
          ? 'Във фонда още няма документи — за тази година няма какво да се проверява.'
          : invDone
          ? 'Изискването за тази година е изпълнено.'
          : `Остават <b>${daysLeft}</b> ${daysLeft === 1 ? 'ден' : 'дни'} до 31 декември — по
             <b>${perMonth.toLocaleString('bg-BG')}</b> ${perMonth === 1 ? 'документ' : 'документа'} на месец, за да бъде изпълнено.`}</div>
      </div>
      <button class="btn ${invBehind ? 'pri' : ''} normBtn" onclick="go('invent')">${
        r.inventoryScannedYear ? 'Продължи проверката' : 'Започни проверка'}</button>
    </div>

    <div class="grid g3 dashGrid" style="margin-top:16px">
      <div class="card" style="grid-column:span 2"><h3 style="margin-top:0">Просрочени заемания
        ${r.overdueRows.length ? '<button class="btn sm" style="float:right" onclick="go(\'over\')">Всички</button>' : ''}</h3>
        ${r.overdueRows.length ? `<div class="wrap" style="border:0;box-shadow:none"><table class="ledger"><thead><tr>
        <th>Читател</th><th>Документ</th><th class="nowrap">Инв. №</th><th>Срок</th><th>Дни</th></tr></thead><tbody>
        ${r.overdueRows.map(l => `<tr><td>${esc(l.reader_name)}</td><td>${esc(l.title)}</td>
        <td class="num">${l.inv_number ?? ''}</td><td class="num">${bg(l.date_due)}</td>
        <td class="num warn">${l.daysLate ?? ''}</td></tr>`).join('')}
        </tbody></table></div>` : '<div class="empty"><p>Няма просрочени заемания.</p></div>'}
      </div>
      <div class="card"><h3 style="margin-top:0">Годината ${r.year}</h3>
        <div class="statRows">
          <div><span>Постъпили документи</span><b>${r.acquiredYear}</b></div>
          <div><span>Отчислени документи</span><b>${r.deaccessionedYear}</b></div>
          <div><span>Заемания</span><b>${r.loansYear}</b></div>
          <div><span>Записани читатели</span><b>${r.readersYear}</b></div>
        </div>
        <!-- Инвентаризацията се премести горе, в собствен ред (v2.4.52): тук стоеше
             последна в най-дългата карта и се виждаше едва след превъртане. Не се
             показва на две места — едно число, едно място. -->
      </div>
    </div>

    <!-- Подредба на таблото (v2.4.51): двата реда от преди v2.4.29. „Бързи
         действия“ се върнаха като КАРТА в долния ред вместо лента на цяла
         ширина — лентата отваряше собствен ред и вдигаше таблото с 145 px,
         без да показва нищо повече. Измерено при 1366×768: 1115 → 970 px. -->
    <div class="grid g3 dashGrid" style="margin-top:16px">
      <div class="card dashActions"><h3 style="margin-top:0">Бързи действия</h3>
        <div class="quickGrid">
          <button class="quickBtn" onclick="bookForm()"><span>${DASH_ICONS.plus}</span>Нов документ</button>
          <button class="quickBtn" onclick="go('circ')"><span>${NAV_ICONS.circ}</span>Заемане / връщане</button>
          <button class="quickBtn" onclick="readerForm()"><span>${NAV_ICONS.readers}</span>Нов читател</button>
          <button class="quickBtn" onclick="go('acq')"><span>${NAV_ICONS.acq}</span>Нова партида</button>
          <button class="quickBtn" onclick="go('dnevnik')"><span>${NAV_ICONS.dnevnik}</span>Дневник</button>
          <button class="quickBtn" onclick="go('labels')"><span>${NAV_ICONS.labels}</span>Етикети</button>
        </div>
      </div>
      <div class="card"><h3 style="margin-top:0">Предстоящи връщания
        ${upTotal ? `<button class="btn sm" style="float:right" onclick="go('circ')">Всички ${upTotal}</button>` : ''}</h3>
        <div class="upList">${dashUpcomingHtml(r.upcoming, r.upcomingByDay, upTotal, 6)}</div>
      </div>
      <div class="card"><h3 style="margin-top:0">За днес${r.today.isTodayOpen === false ? ' <span class="badge warn">затворен ден</span>' : ''}</h3>
        <div class="statRows">
          <!-- „Връщания до 3 дни“ стоеше и тук, и като показател горе, и като цяла
               карта до него — едно и също число на три места в един екран (v2.4.52).
               Остава горе, където му е мястото: показател с брой. -->
          <div><span>Читатели без изпратено напомняне за просрочие</span>
            <b>${r.today.dueReminders ? `<a href="#over">${r.today.dueReminders}</a>` : '0'}</b></div>
          <div><span>Дължими пререгистрации (до 14 дни)</span>
            ${/* Числото води в „Читатели“ с ВКЛЮЧЕН филтър „дължима
                  пререгистрация“ (v2.4.69, находка Г10) — дотук водеше в целия
                  списък, където кои са тези N не личеше по нищо. */''}
            <b>${r.today.reregDue ? `<a href="#readers" onclick="event.preventDefault();dashOpenRereg()">${r.today.reregDue}</a>` : '0'}</b></div>
          ${/* Н2 (v2.4.96; Koha 26.05, bug 41814): децата, навършили 14 г. —
                в „За днес“, тоест и в класическото, и в новото табло. Числото
                води в „Читатели“ с включен филтър; категорията не се сменя сама.
                Децата без дата на раждане се казват отделно — за тях не може да
                се знае и НЕ се броят за навършили. */''}
          ${r.today.turned14 || r.today.childNoBirth ? `<div><span>Навършили 14 г. (в категория „дете до 14 г.“)</span>
            <b>${r.today.turned14 ? `<a href="#readers" onclick="event.preventDefault();dashOpenAge14('turned')" title="Отваря „Читатели“ само с тях — категорията се сменя от картона">${r.today.turned14}</a>` : '0'}</b></div>` : ''}
          ${r.today.childNoBirth ? `<div><span>${r.today.childNoBirth === 1 ? '1 дете' : r.today.childNoBirth + ' деца'} без дата на раждане — не може да се провери</span>
            <b><a href="#readers" onclick="event.preventDefault();dashOpenAge14('nobirth')" title="Отваря „Читатели“ само с тях — впишете датата на раждане">${r.today.childNoBirth}</a></b></div>` : ''}
          <div><span>Просрочие над 60 дни — преценете „липсваща“</span>
            <b>${r.today.longOverdue ? `<a href="#over">${r.today.longOverdue}</a>` : '0'}</b></div>
          ${r.today.suspendedNow ? `<div><span>Читатели с наказание в момента</span><b>${r.today.suspendedNow}</b></div>` : ''}
          ${r.today.isTodayOpen !== false ? `<div><span>Дневник на библиотеката за днес</span>
            <b>${r.today.dnevnikFilled ? '<span class="badge ok">попълнен</span>'
              : `<a href="#dnevnik" onclick="event.preventDefault();dnevnikDayForm(today())" title="Отваря формуляра за днешния ден">не е попълнен</a>`}</b></div>` : ''}
          ${r.today.anonCandidates ? `<div><span>Стари заемания за анонимизиране</span>
            <b><a href="#setup/lichni">${r.today.anonCandidates}</a></b></div>` : ''}
          ${r.today.overduePeriodicals ? `<div><span>Периодични издания — закъснял/липсващ брой</span>
            <b><a href="#periodika">${r.today.overduePeriodicals}</a></b></div>` : ''}
        </div>
        <div class="hint" style="margin-top:8px">Пререгистрацията е дължима една година след последното записване.</div>
      </div>
    </div>

    ${modern ? `<div id="dashYear" class="grid g3 dashGrid" style="margin-top:16px" aria-live="polite"></div>` : ''}

    ${r.fundCount === 0 ? `<div class="note w" style="margin-top:18px"><b>Първи стъпки.</b>
    1) Попълнете <a href="#setup">Настройки</a> — име на библиотеката, ръководител, комисия и начален инвентарен номер.
    2) Заведете партида в <a href="#acq">Постъпления</a> (чл. 14).
    3) Каталогизирайте документите в <a href="#books">Книги</a>. Инвентарните номера се дават последователно (чл. 16, ал. 2).</div>` : ''}
  `;
  const sc = $('#dashScan');
  if (sc) {
    sc.focus();
    sc.addEventListener('keydown', async (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const code = sc.value.trim(); sc.value = '';
      if (code) await dashLookup(code);
    });
  }
  /* Проверката на фондовите числа се пуска СЛЕД изчертаването и БЕЗ await, за да
     не бави таблото: тя минава през пет заявки, а екранът трябва да се появи
     веднага. Мълчи, когато числата се връзват. */
  dashFundCheck();
  dashMzsOverdue();
  if (modern) dashYearCards(r.year);
}
/* НОВОТО ТАБЛО (етап 4 от новата визуална система) — само в новите стилове.
   Класическият стил пази таблото точно такова, каквото е. Добавките ползват
   САМО съществуващите заявки (dashboard:full и stats:report) — нито базата,
   нито връзката с main процеса се пипат. */
function dashModern() {
  return document.documentElement.dataset.shape === 'modern';
}
/** Поздрав, дата и състояние на деня — горе, преди всичко останало.
 *  @param {any} r */
function dashHeroHtml(r) {
  const now = new Date(), h = now.getHours();
  const hello = h < 11 ? 'Добро утро' : h < 18 ? 'Добър ден' : 'Добър вечер';
  let date = '';
  try { date = now.toLocaleDateString('bg-BG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { date = bg(today()); }
  const s = SETTINGS_CACHE || {};
  const lib = [s.lib_name || s.org || '', s.place || ''].filter(Boolean).join(' · ');
  const closed = r.today && r.today.isTodayOpen === false;
  return `<div class="dashHero">
      <div class="dashHero-l">
        <div class="dashHero-hi">${esc(hello)}!</div>
        <div class="dashHero-date">${esc(date)}${lib ? ' · ' + esc(lib) : ''}</div>
      </div>
      <div class="dashHero-r">
        <span class="badge ${closed ? 'warn' : 'ok'}">${closed ? 'затворен ден' : 'работен ден'}</span>
        ${r.overdueCount ? `<a class="dashHero-chip warn" href="#over">${pl(r.overdueCount, 'просрочено заемане', 'просрочени заемания')}</a>` : ''}
        ${r.holdsReady ? `<a class="dashHero-chip" href="#circ">${pl(r.holdsReady, 'заделена книга чака', 'заделени книги чакат')}</a>` : ''}
        ${/* Н2 (v2.4.96): в новото табло — и като плочка горе, до другите неща „за днес“. */''}
        ${r.today && r.today.turned14 ? `<a class="dashHero-chip" href="#readers" onclick="event.preventDefault();dashOpenAge14('turned')">Навършили 14 г.: ${r.today.turned14}</a>` : ''}
      </div>
    </div>`;
}
/* „Годината в цифри“ — трите неща от годишната справка, които се гледат и през
   годината: най-четените документи, дали книгите се връщат навреме и как е
   разпределен фондът. Зарежда се СЛЕД изчертаването и без await, като
   проверката на фонда, за да не бави таблото; при грешка редът просто остава
   празен (справката си има свой екран със съобщение). */
/** @param {string|number} year */
async function dashYearCards(year) {
  if (!window.api.stats || !window.api.stats.report) return;
  const res = await window.api.stats.report(year);
  const box = $('#dashYear');
  if (!box || !res || !res.ok || !res.data) return;
  const r = res.data;
  const ret = (r.returnedOnTime || 0) + (r.returnedLate || 0);
  const onTime = ret ? Math.round(r.returnedOnTime / ret * 100) : 0;
  const deps = (r.fundByDepartment || []).slice(0, 5);
  const max = Math.max(1, ...deps.map(([, v]) => v));
  const top = (r.topLoans || []).slice(0, 5);
  box.innerHTML = `
    <div class="card"><h3 style="margin-top:0">Най-четени през ${esc(String(r.year))}</h3>
      ${top.length ? top.map((t, i) => `<div class="rankRow">
        <span class="rankNo">${i + 1}</span>
        <span class="rankTitle" title="${esc(t.title)}${t.author ? ' — ' + esc(t.author) : ''}">${esc(t.title)}${t.author ? ` <span class="hint">· ${esc(t.author)}</span>` : ''}</span>
        <span class="rankVal">${t.n}</span></div>`).join('')
      : '<div class="empty"><p>Още няма заемания тази година.</p></div>'}
    </div>
    <div class="card"><h3 style="margin-top:0">Връщане в срок</h3>
      ${ret ? `<div class="dashRing">${ringSvg(onTime, 'върнати в срок')}
        <div class="statRows" style="flex:1">
          <div><span>Върнати в срок</span><b>${r.returnedOnTime}</b></div>
          <div><span>Върнати със забава</span><b>${r.returnedLate}</b></div>
        </div></div>
        <div class="hint" style="margin-top:8px">Връщанията през ${esc(String(r.year))} г. Подробно — в
          <a href="#stats">Справки и статистика</a>.</div>`
      : '<div class="empty"><p>Още няма върнати документи тази година.</p></div>'}
    </div>
    <div class="card"><h3 style="margin-top:0">Фондът по отдели</h3>
      ${deps.length ? deps.map(([k, v]) => `<div class="chartRow">
        <div class="cr-top"><span class="cr-k">${esc(k || '—')}</span>
          <span class="cr-v"><b>${Number(v).toLocaleString('bg-BG')}</b> · ${r.fundCount ? Math.round(v / r.fundCount * 100) : 0}%</span></div>
        <div class="chartTrack"><div class="chartFill" style="width:${Math.max(2, v / max * 100)}%"></div></div>
      </div>`).join('')
      : '<div class="empty"><p>Във фонда още няма документи.</p></div>'}
    </div>`;
}
window.dashYearCards = dashYearCards;
/* Съгласуването на фондовите числа (v2.4.57). Показва се на таблото — екранът,
   който се гледа всеки ден — само когато има какво да се каже. Дотук нямаше
   НИТО ЕДНО място, което да сравни две от дванайсетте фондови числа: разминаване
   между КДБФ, годишния отчет и таблото се откриваше чак когато две подписани
   разпечатки в една папка не се връзват, тоест месеци по-късно и пред проверяващ. */
async function dashFundCheck() {
  if (!window.api.fund || !window.api.fund.check) return;   // по-стар main процес
  const res = await window.api.fund.check();
  const box = $('#dashFundCheck');
  if (!box || !res || !res.ok || !res.data) return;
  const bad = (res.data.findings || []).filter(f => f.level !== 'бележка');
  if (!bad.length) return;
  box.innerHTML = `
    <div class="note ${bad.some(f => f.level === 'тежко') ? 'd' : 'w'}">
      <b>Числата за фонда не се връзват.</b>
      ${bad.map(f => '<br>· ' + esc(f.title)).join('')}
      <br><button class="btn sm" style="margin-top:8px" onclick="go('setup')">Отвори „Проверка на данните“</button>
    </div>`;
}
window.dashFundCheck = dashFundCheck;
/* ПРОСРОЧЕНО ПО МЗС НА ТАБЛОТО (v2.4.69, находка К6 от пълния тест).
   Получена от друга библиотека книга със срок, изтекъл преди 10 дни, не се
   виждаше никъде — нито тук, нито в „Просрочени“, нито в самия регистър на МЗС.
   А чуждата книга е точно онази, която библиотеката НЯМА КАК да обезщети по
   собствените си правила: тя е на друго читалище. Затова стои на таблото —
   екранът, който се гледа всеки ден — и само когато има какво да се каже.
   Данните и изречението идват готови от handlers/mzs.js (mzs:overdue), за да
   казва таблото дословно същото, което казва и регистърът на МЗС. Пуска се след
   изчертаването и без await, като проверката на фонда. */
async function dashMzsOverdue() {
  if (!window.api.mzs || !window.api.mzs.overdue) return;   // по-стар main процес
  const res = await window.api.mzs.overdue();
  const box = $('#dashMzs');
  if (!box) return;
  if (!res || !res.ok) {
    box.innerHTML = res && res.error ? `<div class="note d">МЗС: ${esc(res.error)}</div>` : '';
    return;
  }
  const rows = res.data || [];
  if (!rows.length) { box.innerHTML = ''; return; }
  const shown = rows.slice(0, 5);
  box.innerHTML = `
    <div class="note w" style="margin-top:12px">
      <b>МЗС — изтекъл срок за връщане: ${rows.length}</b>
      ${shown.map(r => '<br>· ' + esc(r.text || ((r.title || '') + ' — ' + (r.partner || '')))).join('')}
      ${rows.length > shown.length ? '<br>· … и още ' + (rows.length - shown.length) : ''}
      <br><button class="btn sm" style="margin-top:8px" onclick="go('mzs')">Отвори „МЗС“</button>
    </div>`;
}
window.dashMzsOverdue = dashMzsOverdue;
/* „Дължими пререгистрации“ → „Читатели“ с филтъра (Г10). Филтрите по
   съгласие и категория се нулират, за да съвпадне броят с този на таблото. */
function dashOpenRereg() {
  if (typeof READERS_FILTER_REREG !== 'undefined') {
    READERS_FILTER_REREG = 'due';
    READERS_FILTER_CONSENT = ''; READERS_FILTER_CAT = ''; READERS_FILTER_STATUS = ''; READERS_QUERY = '';
  }
  go('readers');
}
window.dashOpenRereg = dashOpenRereg;
/* „Навършили 14 г.“ / „деца без дата на раждане“ → „Читатели“ с филтъра (Н2,
   v2.4.96). Останалите филтри се нулират — броят трябва да съвпадне с таблото. */
/** @param {'turned' | 'nobirth'} kind */
function dashOpenAge14(kind) {
  if (typeof READERS_FILTER_AGE14 !== 'undefined') {
    READERS_FILTER_AGE14 = kind;
    READERS_FILTER_REREG = ''; READERS_FILTER_CONSENT = ''; READERS_FILTER_CAT = ''; READERS_FILTER_STATUS = ''; READERS_QUERY = '';
  }
  go('readers');
}
window.dashOpenAge14 = dashOpenAge14;
/* Какво значи състоянието на документ, който не е „наличен“ (Г9, v2.4.69). */
const DASH_STATUS_HINT = {
  'липсващ': 'не е намерен при инвентаризация — ако е в ръцете ви, заемането на гишето пита „Документът е намерен?“',
  'за реставрация': 'отделен за реставрация — не се дава, освен по решение на библиотекаря',
  'изгубен': 'невърнат от читател — ако се е намерил: „Просрочени“ → „Изгубени и невърнати документи“ → „Документът се намери“'
};
/* Разпознава сканираното само по това дали съвпада с документ или с читателска карта —
   не се налага потребителят предварително да избира какво сканира. */
async function dashLookup(code) {
  const box = $('#dashScanResult');
  const [book, reader] = await Promise.all([
    window.api.books.byBarcode(code), window.api.readers.byCard(code)
  ]);
  const b = book.ok ? book.data : null;
  const rd = reader.ok ? reader.data : null;
  /* Код, който е и инв. № на документ, и № на читателска карта (v2.4.29): дотук
     мълчаливо се показваше само документът. Двете се показват, за да избере
     библиотекарят; полето остава на фокус за следващото сканиране. */
  const both = b && rd ? `<div class="note w" style="margin-bottom:8px">Кодът <b>${esc(code)}</b> съвпада и с документ, и с читателска карта — по-долу са и двете.</div>` : '';
  box.innerHTML = both;
  if (b) {
    const loans = await call(window.api.loans.byBook(b.id));
    const open = (loans || []).filter(l => !l.date_in);
    box.innerHTML += `<div class="card scanHit">
      <div class="scanHit-head"><b>Документ</b> · инв. № ${b.inv_number ?? '—'}
        ${/* „ОТВОРИ КАРТА“ ВЕЧЕ МИНАВА ПРЕЗ ПОТВЪРЖДЕНИЕТО ПО ЧЛ. 17, АЛ. 2
              (v2.4.65, кръг 42, находка Б11).
              (а) КАКВО СТАВАШЕ ДОТУК. Бутонът викаше bookForm(id) — направо
                  формата за редакция на документа.
              (б) ЗАЩО Е ГРЕШНО. Редакцията на вписан документ нарочно минава
                  само през „Инвентарна книга“ и само след изричен въпрос
                  (invBookEdit, от v1.71.0): инвентарната книга е официалният
                  регистър на фонда по Наредба № 3, съхранява се безсрочно, а
                  проверката по чл. 17, ал. 2 иска отговор за всеки вписан ред.
                  Надписът в „Книги“ обещава на библиотекарката точно това — че
                  редакция става само оттам. Таблото обаче е екранът с баркод
                  четеца, тоест най-бързият и най-често ползваният път до един
                  документ, и той заобикаляше обещанието: сканира се книга,
                  натиска се „Отвори карта“ и формата се отваря без нито дума.
              (в) ЗАЩО ПОПРАВКАТА Е ТОЧНО ТАЗИ. Не се прави втора проверка тук —
                  вика се СЪЩАТА invBookEdit, за да има едно-единствено място,
                  на което се пита, и един-единствен текст. invBookEdit вече
                  изтегля картона от базата, когато списъкът на инвентарната
                  книга не е зареден (какъвто е случаят на Таблото), за да
                  назове документа по автор, заглавие и инвентарен номер. */''}
        <button class="btn sm" style="float:right" onclick="invBookEdit(${b.id})"
          title="Отваря картона за редакция — инвентарната книга е официален регистър, затова пита преди това">Отвори карта</button></div>
      <div class="scanHit-title">${esc(b.title)}</div>
      <div class="hint">${esc([b.author, b.publisher, b.year].filter(Boolean).join(' · '))}</div>
      <div style="margin-top:8px">
        ${/* „НАЛИЧНА“ САМО ЗА НАЛИЧЕН ДОКУМЕНТ (v2.4.69, находка Г9).
              Дотук се проверяваше само „отчислен“: документ „за реставрация“,
              „липсващ“ (не е намерен при инвентаризация) или „изгубен“ (невърнат
              от читател) излизаше със зелено „налична“ — а на гишето
              библиотекарката би го търсила на рафта напразно или би дала
              документ, заделен за реставрация. Сега се показва състоянието му,
              с думи какво значи. */''}
        ${b.status === 'отчислен' ? '<span class="badge warn">отчислен</span>'
          : open.length ? `<span class="badge warn">заета от ${esc(open[0].reader_name || '')} до ${bg(open[0].date_due)}</span>
              <button class="btn sm" onclick="returnBook(${open[0].id})" title="Приема връщането на този документ">Приеми връщането</button>`
          : (b.status && b.status !== 'наличен')
            ? `<span class="badge warn">${esc(b.status)}</span> <span class="hint">${esc(DASH_STATUS_HINT[b.status] || 'не е на разположение за заемане')}</span>`
          : '<span class="badge ok">налична</span>'}
        <span class="hint" style="margin-left:8px">${esc(b.department || '')}${b.call_number ? ' · ' + esc(b.call_number) : ''}</span>
      </div></div>`;
  }
  if (rd) {
    const loans = await call(window.api.loans.byReader(rd.id));
    const open = (loans || []).filter(l => !l.date_in);
    box.innerHTML += `<div class="card scanHit"${b ? ' style="margin-top:8px"' : ''}>
      <div class="scanHit-head"><b>Читател</b> · карта ${esc(rd.card_no || '—')}
        <button class="btn sm" style="float:right" onclick="CIRC.readerId=${rd.id};CIRC.mode='out';go('circ')"
          title="Отваря гишето с този читател вече избран">Заемане / връщане</button></div>
      <div class="scanHit-title">${esc(rd.name)}</div>
      <div class="hint">${esc(rd.category || '')}${rd.phone ? ' · ' + esc(rd.phone) : ''}</div>
      <div style="margin-top:8px">
        ${rd.status === 'прекратен' ? '<span class="badge warn">прекратена регистрация</span>'
          : `<span class="badge ok">активен</span>`}
        <span class="hint" style="margin-left:8px">заети в момента: <b>${open.length}</b></span>
      </div></div>`;
  }
  if (b || rd) return;
  if (!book.ok || !reader.ok) {
    /* Одит v2.4.24: сканирането вече ОТКАЗВА при двусмислен код (баркод на един
       документ, инвентарен номер на друг — виж resolveScannedBook). Дотук отказът
       се сливаше с „няма такъв“ и библиотекарят четеше, че етикетът, който държи в
       ръцете си, не съществува, вместо да разбере кое точно е двусмислено. */
    box.innerHTML = `<div class="note d">${esc((!book.ok ? book.error : reader.error) || 'Търсенето не успя.')}</div>`;
  } else {
    box.innerHTML = `<div class="note w">Няма намерен документ или читател с код <b>${esc(code)}</b>.</div>`;
  }
}
window.dashLookup = dashLookup;
