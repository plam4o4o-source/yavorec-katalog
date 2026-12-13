/* ---------------- Готови справки ----------------
   Аналог на споделената библиотека готови отчети в Koha — тук нарочно малка и
   фиксирана (виж REPORTS_CATALOG в main.js), защото целта не е конструктор на
   произволни справки, а точно таблиците, които читалищна библиотека реално подава
   към регионалната библиотека/Министерството на културата, готови за печат. */
let REPORT_ID = null, REPORT_YEAR = null;
/* ПЕРИОДЪТ НА КАСОВИЯ ОТЧЕТ (v2.4.96, Н5). Справките дотук бяха само за година
   (needsYear); касовият отчет е първата за период от–до. Празно = „днес“ —
   при всяко отваряне на екрана, не денят, в който програмата е пусната. */
let REPORT_FROM = '', REPORT_TO = '';
function repPeriodChange() {
  const f = $('#repPeriod [name=from]'), t = $('#repPeriod [name=to]');
  REPORT_FROM = f ? f.value : '';
  REPORT_TO = t ? t.value : '';
  renderReports();
}
window.repPeriodChange = repPeriodChange;
function repPeriodToday() { REPORT_FROM = ''; REPORT_TO = ''; renderReports(); }
window.repPeriodToday = repPeriodToday;
async function renderReports() {
  const catalog = await call(window.api.reports.list());
  if (!catalog) return;
  const id = REPORT_ID || (catalog[0] && catalog[0].id);
  const y = REPORT_YEAR || yr();
  const def = catalog.find(c => c.id === id);
  const pFrom = REPORT_FROM || today();
  const pTo = REPORT_TO || (REPORT_FROM ? REPORT_FROM : today());
  $('#view').innerHTML = `
    <div class="toolbar">
      <select id="repSel" aria-label="Справка" onchange="REPORT_ID=this.value;renderReports()">
        ${catalog.map(c => `<option value="${c.id}" ${c.id === id ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}
      </select>
      ${def && def.needsYear ? `<select aria-label="Година" onchange="REPORT_YEAR=this.value;renderReports()">
        ${/* текущата и няколко назад — справките се подават и за минали години */
          yearOptions(y).map(x => `<option ${x === y ? 'selected' : ''}>${x}</option>`).join('')}
      </select>` : ''}
      <span style="flex:1"></span>
      <button class="btn" onclick="printReportDoc()">Печат / PDF</button>
    </div>
    ${def && def.needsPeriod ? `<div class="toolbar" id="repPeriod" style="align-items:flex-end">
      <div style="min-width:170px">${fld('От дата', 'from', { type: 'date', val: pFrom, onchange: 'repPeriodChange()' })}</div>
      <div style="min-width:170px">${fld('До дата', 'to', { type: 'date', val: pTo, onchange: 'repPeriodChange()' })}</div>
      <button class="btn" style="margin-bottom:12px" onclick="repPeriodToday()">Днес</button>
    </div>` : ''}
    ${def && def.hint ? `<div class="note" style="margin-top:0">${esc(def.hint)}</div>` : ''}
    <div id="repBody">Зареждане…</div>
  `;
  /* Одит v2.4.16: при провал функцията се връщаше преди да пипне каквото и да е.
     Резултатът беше двоен: #repBody оставаше на „Зареждане…“ завинаги, а
     window._REPORT продължаваше да сочи ПРЕДИШНАТА справка — тоест „Печат / PDF“
     отпечатваше старите числа под заглавието на новоизбраната справка. Старата
     справка се изхвърля СЪЗНАТЕЛНО още преди заявката. */
  window._REPORT = null;
  if (!id) { $('#repBody').innerHTML = '<span class="hint">Изберете справка.</span>'; return; }
  /* Обърнат период — казва се още тук; обработчикът така или иначе го отказва. */
  if (def && def.needsPeriod && pFrom > pTo) {
    $('#repBody').innerHTML = '<div class="note" style="border-left-color:var(--red)">Началната дата (' + bg(pFrom)
      + ') е след крайната (' + bg(pTo) + ') — разменете ги. Отчетът не е изготвен.</div>';
    return;
  }
  const r = await call(window.api.reports.run(def && def.needsPeriod ? { id, from: pFrom, to: pTo } : { id, year: y }));
  if (!r) {
    $('#repBody').innerHTML = '<div class="note" style="border-left-color:var(--red)">'
      + 'Справката не можа да бъде изготвена. Опитайте отново, а ако се повтори — проверете дали базата не е '
      + 'заета от другото работно място.</div>';
    return;
  }
  window._REPORT = Object.assign(r, { title: def ? def.title : '' });   // заглавието за печата — от екрана
  $('#repBody').innerHTML = reportBodyHtml(r);
}
/* Прост построител на редове за таблица от чифтове [етикет, число] или [етикет, брой, стойност]. */
function reportPairTable(rows, valCol) {
  if (!rows.length) return '<span class="hint">няма данни</span>';
  return `<table class="ledger"><tbody>${rows.map(row => {
    const [k, n, v] = row;
    return `<tr><td>${esc(k)}</td><td class="num">${n}</td>${valCol ? `<td class="num">${mny(v || 0)}</td>` : ''}</tr>`;
  }).join('')}</tbody></table>`;
}
/* Годишната справка А/Б е сборът на ВПИСАНИТЕ дни от „Дневник“ — не на годината.
   Числото ѝ е толкова пълно, колкото е воден дневникът, а тя се подава към
   регионалната библиотека и към Министерството на културата. Дотук покритието не
   се казваше никъде, а предупреждението при нула вписани дни стоеше САМО на
   екрана: разпечатката излизаше с нули, с бланка и с два реда за подпис, без нито
   дума защо. Един и същ текст се ползва и на екрана, и на хартия. */
function reportCoverageNote(r) {
  if (r.id !== 'annual_ab') return '';
  const d = r.daysRecorded || 0;
  if (!d) return `<b>Внимание:</b> за ${r.year} г. в „Дневник на библиотеката“ няма нито един вписан ден.
    Всички числа по-долу са нули, защото няма от какво да бъдат сметнати — справката не отразява действителната работа.`;
  /* „ВПИСАН“ ЗНАЧИ ДЕН С НЕЩО В НЕГО (одит v2.4.65, находки В1 и В3).
     `daysRecorded` вече брои дните с поне една ненулева колона или с бележка, а
     не редовете в таблицата — ред се създаваше и от едно натискане на „Запиши
     деня“ върху празния формуляр (виж handlers/stats.js). Ако редовете в базата
     са повече от вписаните дни, разликата се КАЗВА: иначе библиотекарката вижда
     „обхваща 12 дни“ там, където вчера пишеше 15, и няма откъде да разбере защо.
     Дните, вписани в затворен по календара ден, също се назовават — точно това
     сверява проверяващият със заповедта за работното време. */
  const prazni = (r.daysWithRow || 0) - d;
  return `Справката обхваща <b>${d}</b> ${d === 1 ? 'вписан работен ден' : 'вписани работни дни'} от „Дневник на библиотеката“ за ${r.year} г.
    Числата са сбор от тях; дни, които не са вписани, не участват.`
    + (prazni > 0 ? ` Още ${prazni} ${prazni === 1 ? 'ден е отварян' : 'дни са отваряни'} в Дневника, но ${prazni === 1 ? 'е останал' : 'са останали'} без нито едно число — ${prazni === 1 ? 'той не се брои' : 'те не се броят'} за вписан работен ден.` : '')
    + (r.daysOnClosed ? ` От вписаните ${r.daysOnClosed} ${r.daysOnClosed === 1 ? 'е в ден' : 'са в дни'}, отбелязан(и) като затворен(и) в календара на библиотеката — проверете календара или числата.` : '');
}
/* ---------------- Касов отчет за период (v2.4.96, Н5) ----------------
   Числата и видовете идват готови от обработчика (handlers/stats.js,
   cashReport) — тук само се показват, на екрана и на хартия с едни и същи
   помощници, за да казват двата листа едно и също. Сборовете са в евро (mny). */
function cashPeriodText(r) {
  return r.from === r.to ? 'за ' + bg(r.from) + ' г.' : 'от ' + bg(r.from) + ' до ' + bg(r.to) + ' г.';
}
function cashTypeLabel(r, t) {
  const x = (r.byType || []).find(b => b.type === t);
  return x ? x.label : t;
}
function cashCount(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
/* Часът на записа; ако плащането е вписано в друг ден (с минала дата), се казва
   кога — иначе часът изглежда като час от деня на плащането. */
function cashTime(p) {
  if (!p.time) return '—';
  return esc(p.time) + (p.enteredOn ? ' (вписано на ' + bg(p.enteredOn) + ')' : '');
}
function cashPaymentRows(r) {
  return (r.payments || []).map(p => [
    bg(p.date), cashTime(p), String(p.id),
    esc(p.reader) + (p.card_no ? ' (карта ' + esc(p.card_no) + ')' : ''),
    mny(p.amount), esc(p.employee || r.unknownLabel),
    esc((p.types || []).map(t => cashTypeLabel(r, t)).join(', ') || '—')
  ]);
}
function cashAnnulledRows(r) {
  return (r.annulled || []).map(a => [
    bg(a.annulledOn) + ' ' + esc(a.time || ''), a.receipt == null ? '—' : String(a.receipt), bg(a.date),
    esc(a.reader), mny(a.amount),
    esc(a.reason || '(без причина — изтрито преди v2.4.71)'),
    esc(a.acceptedBy || '—') + ' / ' + esc(a.annulledBy || '—')
  ]);
}
const CASH_PAY_HEAD = ['Дата', 'Час на записа', 'Квитанция №', 'Читател', 'Сума', 'Служител', 'За какво'];
const CASH_ANNUL_HEAD = ['Анулирано на', 'Квитанция №', 'Платено на', 'Читател', 'Сума', 'Причина', 'Приел / анулирал'];
/* Таблица от готови (вече екранирани) клетки; `num` — номерата на колоните с числа. */
function cashTable(head, rows, num, paper, foot) {
  const td = (x, i) => `<td${!paper && num.includes(i) ? ' class="num"' : ''}>${x}</td>`;
  return `<table${paper ? '' : ' class="ledger"'}><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${
    rows.length ? rows.map(row => `<tr>${row.map(td).join('')}</tr>`).join('')
      : `<tr><td colspan="${head.length}"${paper ? '' : ' class="empty"'}>няма</td></tr>`}${
    foot ? `<tr style="font-weight:700">${foot.map(td).join('')}</tr>` : ''}</tbody></table>`;
}
function cashByEmployeeTable(r, paper) {
  return cashTable(['Служител', 'Бр. плащания', 'Сума'],
    (r.byEmployee || []).map(e => [esc(e.label), String(e.count), mny(e.sum)]), [1, 2], paper,
    ['Общо', String(r.count), mny(r.total)]);
}
function cashByTypeTable(r, paper) {
  return cashTable(['За какво са платени', 'Сума'],
    (r.byType || []).map(t => [esc(t.label), mny(t.sum)]), [1], paper, ['Общо', mny(r.total)]);
}
function cashUnknownNote(r) {
  if (!r.unknownCount) return '';
  return cashCount(r.unknownCount, 'плащане е', 'плащания са') + ' без служител — „' + esc(r.unknownLabel)
    + '“: записани са преди v2.4.96 (тогава програмата не пазеше кой приема парите) или когато горе в лентата '
    + 'не е бил избран служител. Кой ги е приел, базата не знае — сверете ги с квитанциите.';
}
function cashReportScreenHtml(r) {
  return `
    <div class="kpis" style="margin-bottom:16px">
      ${kpi(KPI_ICONS.money, mny(r.total), 'Приети ' + cashPeriodText(r), cashCount(r.count, 'плащане', 'плащания'))}
      ${kpi(KPI_ICONS.check, mny(r.annulledTotal), 'Анулирани квитанции', cashCount(r.annulledCount, 'анулиране', 'анулирания'))}
    </div>
    ${r.unknownCount ? `<div class="note w" style="margin-bottom:12px">${cashUnknownNote(r)}</div>` : ''}
    <div class="grid g2">
      <div class="card"><h3 style="margin-top:0">По служител</h3>${cashByEmployeeTable(r, false)}</div>
      <div class="card"><h3 style="margin-top:0">По вид — за какво са платени парите</h3>${cashByTypeTable(r, false)}
        <div class="hint" style="margin-top:8px">Плащането покрива най-старото задължение на читателя първо — същото правило като в сметката и в „Събрани обезщетения“ на статистиката. Надплатеното е аванс, докато не се начисли ново задължение.</div></div>
    </div>
    <div class="card" style="margin-top:16px"><h3 style="margin-top:0">Плащания ${cashPeriodText(r)}</h3>
      <div class="wrap" tabindex="0" role="region" aria-label="Плащания — таблица, превърта се хоризонтално">${
        cashTable(CASH_PAY_HEAD, cashPaymentRows(r), [2, 4], false)}</div></div>
    <div class="card" style="margin-top:16px"><h3 style="margin-top:0">Анулирани квитанции ${cashPeriodText(r)} — ${mny(r.annulledTotal)}</h3>
      <div class="hint" style="margin-bottom:8px">Анулираните плащания са изтрити от сметките и НЕ влизат в приетото по-горе; тук са по одитната следа, с причината. Квитанцията трябва да е върната от читателя.</div>
      <div class="wrap" tabindex="0" role="region" aria-label="Анулирани квитанции — таблица, превърта се хоризонтално">${
        cashTable(CASH_ANNUL_HEAD, cashAnnulledRows(r), [1, 4], false)}</div></div>
    <div class="hint" style="margin-top:12px">Преброеното в касата, разликата и подписите на касиера и на приемащия се попълват на разпечатката („Печат / PDF“).</div>`;
}
function reportBodyHtml(r) {
  if (r.id === 'cash_report') return cashReportScreenHtml(r);
  if (r.id === 'annual_ab') {
    const rowHtml = (cols) => `<tr><td>За ${r.year} г.</td>${cols.map(([k]) => `<td>${dnevnikCell(r.totals, k)}</td>`).join('')}</tr>`;
    return `
      <div class="note ${r.daysRecorded ? '' : 'd'}" style="margin-bottom:10px">${reportCoverageNote(r)}</div>
      <div class="card"><h3 style="margin-top:0">А. Читатели и посещения</h3>
        <div class="wrap" tabindex="0" role="region" aria-label="А. Читатели и посещения — таблица, превърта се хоризонтално"><table class="ledger" style="font-size:11px"><thead>
        ${dnevnikGroupHeadHtml(DNEVNIK_A_COLS, '', undefined, false, 'Период')}
        <tr><th><span class="vh">Период</span></th>${DNEVNIK_A_COLS.map(([, l]) => `<th>${esc(l)}</th>`).join('')}</tr></thead>
        <tbody>${rowHtml(DNEVNIK_A_COLS)}</tbody></table></div>
      </div>
      <div class="card" style="margin-top:16px"><h3 style="margin-top:0">Б. Заети материали</h3>
        <div class="wrap" tabindex="0" role="region" aria-label="Б. Заети материали — таблица, превърта се хоризонтално"><table class="ledger" style="font-size:11px"><thead>
        ${dnevnikGroupHeadHtml(DNEVNIK_B_COLS, '', undefined, false, 'Период')}
        <tr><th><span class="vh">Период</span></th>${DNEVNIK_B_COLS.map(([, l]) => `<th>${esc(l)}</th>`).join('')}</tr></thead>
        <tbody>${rowHtml(DNEVNIK_B_COLS)}</tbody></table></div>
        ${/* Същото обяснение и на екрана, не само на хартията (находка В4). */
          dnevnikTotalsNoteB(r.totals) ? `<div class="hint" style="margin-top:8px">${esc(dnevnikTotalsNoteB(r.totals))}</div>` : ''}
      </div>`;
  }
  if (r.id === 'fund_breakdown') {
    return `
      <div class="kpis" style="margin-bottom:16px">${kpi(KPI_ICONS.fund, r.fundCount.toLocaleString('bg-BG'), 'Фонд към 31.12.' + r.year + ' г.', mny(r.fundValue))}</div>
      <div class="grid g3">
        <div class="card"><h3 style="margin-top:0">По отдели</h3>${reportPairTable(r.byDepartment)}</div>
        <div class="card"><h3 style="margin-top:0">По категории</h3>${reportPairTable(r.byCategory)}</div>
        <div class="card"><h3 style="margin-top:0">По езици</h3>${reportPairTable(r.byLanguage)}</div>
      </div>`;
  }
  if (r.id === 'readers_by_category') {
    return `
      <div class="kpis" style="margin-bottom:16px">
        ${kpi(KPI_ICONS.readers, r.total.toLocaleString('bg-BG'), 'Активни читатели',
          'регистрирани до 31.12.' + r.year + ' г. · състоянието е към днешна дата'
          + (r.undated ? ' · от тях ' + r.undated + ' без вписана дата на регистрация' : ''))}
        ${kpi(KPI_ICONS.newReader, r.newThisYear.toLocaleString('bg-BG'), 'Новорегистрирани през ' + r.year + ' г.')}
      </div>
      <div class="card"><h3 style="margin-top:0">По категория</h3>${reportPairTable(r.byCategory)}</div>`;
  }
  if (r.id === 'fund_movement') {
    return `
      <div class="grid g2">
        <div class="card"><h3 style="margin-top:0">Постъпили през ${r.year} г. — ${r.acquiredTotal} бр., ${mny(r.acquiredValue)} по документите</h3>
          ${fundMovementAcqTable(r, false)}
          <div class="hint" style="margin-top:8px">${esc(fundMovementKdbfNote(r))}</div></div>
        <div class="card"><h3 style="margin-top:0">Отчислени през ${r.year} г. — ${r.deaccessionedTotal} бр., ${mny(r.deaccessionedValue)}</h3>
          ${reportPairTable(r.deaccessioned, true)}</div>
      </div>`;
  }
  if (r.id === 'mzs_annual') {
    return `
      <div class="kpis" style="margin-bottom:16px">${kpi(KPI_ICONS.mzs, r.total.toLocaleString('bg-BG'), 'Заявки за ' + r.year + ' г.')}</div>
      <div class="grid g2">
        <div class="card"><h3 style="margin-top:0">По посока</h3>${reportPairTable(r.byDirection)}</div>
        <div class="card"><h3 style="margin-top:0">По състояние</h3>${reportPairTable(r.byStatus)}</div>
      </div>`;
  }
  if (r.id === 'fees_income') {
    return `
      <div class="kpis" style="margin-bottom:16px">
        ${kpi(KPI_ICONS.money, mny(r.chargedValue), 'Начислено през ' + r.year + ' г.',
          r.chargedTotal + (r.chargedTotal === 1 ? ' начисление' : ' начисления'))}
        ${kpi(KPI_ICONS.check, mny(r.paidValue), 'Събрано през ' + r.year + ' г.',
          r.paidCount + (r.paidCount === 1 ? ' плащане' : ' плащания'))}
      </div>
      <div class="card"><h3 style="margin-top:0">Начислено по вид</h3>${reportPairTable(r.charged, true)}</div>`;
  }
  return '<span class="hint">Няма данни.</span>';
}
/* „ДВИЖЕНИЕ НА ФОНДА“ СРЕЩУ КДБФ ЧАСТ № 1 — КОЕ С КОЕ (v2.4.69, Л4).
   =====================================================================
   ДОТУК справката показваше ЕДНА стойност на постъпленията — сумата по
   първичния документ (фактурата) — а подсказката ѝ твърдеше „както Част № 1 на
   КДБФ“. Част № 1 печата вписаната стойност на инвентираните документи.
   Измерено: фактура 100 € с три книги по 40 € — справката 100,00 €, Част № 1 —
   120,00 €; във фикстурата за 2025 г. — 3 028,16 € срещу 6 417,43 €. Двата
   листа се прилагат към един отчет и проверяващият ги слага един до друг.
   Сега таблицата има и двете колони с имената им, последната носи изрично
   „= КДБФ Ч. 1“, а изречението отдолу казва разликата с думи и защо е законна.
   Числата идват от обработчика (handlers/stats.js — същото изчисление като
   kdbf:report), не се смятат тук. */
function fundMovementAcqTable(r, paper) {
  const reg = new Map((r.acquiredRegistered || []).map(([k, n, v]) => [k, [n, v]]));
  const rows = r.acquired || [];
  if (!rows.length) return paper ? '<table><tbody><tr><td>няма данни</td></tr></tbody></table>' : '<span class="hint">няма данни</span>';
  const head = ['Начин', 'Бр. по документа', 'Стойност по документа', 'Инвентирани бр.', 'Вписана стойност (= КДБФ Ч. 1)'];
  const td = paper ? (x) => `<td>${x}</td>` : (x, n) => `<td${n ? ' class="num"' : ''}>${x}</td>`;
  const body = rows.map(([k, n, v]) => {
    const [rn, rv] = reg.get(k) || [0, 0];
    return `<tr>${td(esc(k))}${td(n, 1)}${td(mny(v || 0), 1)}${td(rn, 1)}${td(mny(rv || 0), 1)}</tr>`;
  }).join('') + `<tr style="font-weight:700">${td('Общо')}${td(r.acquiredTotal, 1)}${td(mny(r.acquiredValue || 0), 1)}${
    td(r.acquiredRegisteredCount || 0, 1)}${td(mny(r.acquiredRegisteredValue || 0), 1)}</tr>`;
  return `<table${paper ? '' : ' class="ledger"'}><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`;
}
function fundMovementKdbfNote(r) {
  const doc = Number(r.acquiredValue) || 0, reg = Number(r.acquiredRegisteredValue) || 0;
  const base = 'Колона „Вписана стойност“ е сборът от цените на инвентираните документи в инвентарната книга — '
    + 'същото число като „ОБЩО“ в КДБФ Част № 1 за ' + r.year + ' г. (' + mny(reg) + ', '
    + (r.acquiredRegisteredCount || 0) + ' бр.). „Стойност по документа“ е сумата от фактурите и актовете на партидите.';
  if (Math.round(doc * 100) === Math.round(reg * 100) && (r.acquiredTotal || 0) === (r.acquiredRegisteredCount || 0)) return base;
  return base + ' Тук двете се разминават (' + mny(doc) + ' срещу ' + mny(reg) + '; ' + (r.acquiredTotal || 0) + ' срещу '
    + (r.acquiredRegisteredCount || 0) + ' бр.) — законно, когато фактурата е с отстъпка или общи разходи, или партида '
    + 'още не е инвентирана докрай. При сверка с КДБФ Част № 1 гледайте последната колона.';
}
/* Отделен, по-опростен вариант за печат (плътни таблици вместо картички) — по същия
   принцип като другите официални разпечатки (printKdbfDoc, printDnevnikDoc и т.н.). */
function prTable(headers, rows, valCol) {
  return `<table><thead><tr>${headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.length ? rows.map(row => {
      const [k, n, v] = row;
      return `<tr><td>${esc(k)}</td><td>${n}</td>${valCol ? `<td>${mny(v || 0)}</td>` : ''}</tr>`;
    }).join('') : `<tr><td colspan="${headers.length}">няма данни</td></tr>`}</tbody></table>`;
}
/* Разпечатката на касовия отчет. Редът е: плащанията, анулираните, по
   служител и НАЙ-ОТДОЛУ по вид — последната таблица е кратка, и с нея на листа
   с подписите остават сборът, „Преброени в касата“ и „Разлика“ (ppKeepTails в
   core.js слага бележките и подписите в последния ред на последната таблица —
   подписът не остава сам на лист). */
function cashReportPrintHtml(r) {
  return `
    <div class="pmeta">Касов отчет ${cashPeriodText(r)} — приети ${cashCount(r.count, 'плащане', 'плащания')}, ${mny(r.total)}${
      r.annulledCount ? '; анулирани ' + cashCount(r.annulledCount, 'квитанция', 'квитанции') + ', ' + mny(r.annulledTotal) + ' (не влизат в приетото)' : ''}</div>
    ${r.unknownCount ? `<div class="pmeta" style="font-size:8.5pt">${cashUnknownNote(r)}</div>` : ''}
    <div class="pmeta"><b>Плащания</b></div>
    ${cashTable(CASH_PAY_HEAD, cashPaymentRows(r), [], true)}
    <div class="pmeta"><b>Анулирани квитанции</b> — изтрити от сметките, по одитната следа</div>
    ${cashTable(CASH_ANNUL_HEAD, cashAnnulledRows(r), [], true)}
    <div class="pmeta"><b>По служител</b></div>
    ${cashByEmployeeTable(r, true)}
    <div class="pmeta"><b>По вид — за какво са платени парите</b> (плащането покрива най-старото задължение на читателя първо; надплатеното е аванс)</div>
    ${cashByTypeTable(r, true)}
    <div class="pmeta">Приети по документи: <b>${mny(r.total)}</b><br><br>
      Преброени в касата: ………………………………<br><br>
      Разлика: ………………………………</div>`;
}
function reportPrintHtml(r) {
  if (r.id === 'cash_report') return cashReportPrintHtml(r);
  if (r.id === 'annual_ab') {
    /* Същите колони като в Дневника — и същото разделяне по листове. Измерено:
       на А4 пейзаж с поле 10 mm полезната ширина е 1047 px, а таблицата излиза
       2073 px, тоест 987 px (47 %) от ГОДИШНИЯ СТАТИСТИЧЕСКИ ОТЧЕТ се режеха от
       принтера. Виж бележката при dnevnikPrintPages() в dnevnik.js. */
    const rowHtml = (cols) => `<tr><td>За ${r.year} г.</td>${cols.map(([k]) => `<td>${dnevnikCell(r.totals, k)}</td>`).join('')}</tr>`;
    const section = (title, cols, firstSection) => {
      const pages = dnevnikPrintPages(cols);
      /* Обяснението защо трите „Всичко“ на Раздел Б се разминават слиза на
         ПОДПИСВАНИЯ лист (одит v2.4.65, находка В4) — дотук стоеше само в
         подсказката на прозореца „Подробно за деня“ и изчезваше с него, а тук
         проверяващият вижда три различни числа под един надпис „Всичко“. */
      const noteB = cols === DNEVNIK_B_COLS ? dnevnikTotalsNoteB(r.totals) : '';
      /* ЕДИН РЕД НА ЛИСТ — НЕ (v2.4.69, Е10). Дотук всяка част на таблицата
         започваше НОВ лист (.pbreak) — както в месечния Дневник, където частта
         е 33 реда. Тук частта е ЕДИН ред („За 2026 г.“), и годишният отчет
         излизаше на четири листа А4 с по един ред числа на всеки, а подписите
         — на четвъртия, далеч от Раздел А, който заверяват. Четирите части се
         събират на един-два листа; всяка е цяла (.dnvPart — не се цепи между
         заглавието и реда си), а редът на частите е същият. `firstSection`
         вече не решава нищо — остава в подписа, за да не се пипат извикванията. */
      return pages.map((page, i) => `
        <div class="dnvPart" style="margin-bottom:3mm">
        <div class="pmeta"><b>${esc(title)}</b>${pages.length > 1
          /* „част“, не „лист“: частите вече не са на отделни листове (Е10). */
          ? ` · част ${i + 1} от ${pages.length} — ${esc(page.groups.map(dnevnikShortLabel0).join(', '))}` : ''}</div>
        <table class="dnvPrint"><colgroup><col style="width:11%">${
          page.cols.map(() => `<col style="width:${(89 / page.cols.length).toFixed(3)}%">`).join('')}</colgroup><thead>
        ${dnevnikGroupHeadHtml(page.cols, '', page.groups, true, 'Период')}
        <tr><th><span class="vh">Период</span></th>${page.cols.map(([, l]) => `<th>${esc(l)}</th>`).join('')}</tr></thead>
        <tbody>${rowHtml(page.cols)}</tbody></table>${dnevnikNotesHtml(page.groups,
          [page.groups && page.groups.some(([l]) => l.indexOf('съдържание') >= 0) ? noteB : ''])}</div>`).join('');
    };
    return `
      <div class="pmeta">${reportCoverageNote(r)}</div>
      ${section('А. РЕГИСТРИРАНЕ НА ЧИТАТЕЛИТЕ И ПОСЕЩЕНИЯТА', DNEVNIK_A_COLS, true)}
      ${section('Б. РЕГИСТРИРАНЕ НА ЗАЕТИТЕ КНИГИ, ПЕРИОДИЧНИ ИЗДАНИЯ И ДРУГИ МАТЕРИАЛИ', DNEVNIK_B_COLS, false)}`;
  }
  if (r.id === 'fund_breakdown') {
    return `
      <div class="pmeta">Фонд към 31.12.${r.year} г. — общо ${r.fundCount} бр., ${mny(r.fundValue)}${
        yearOpenNote(r.year) ? `<br><i>${yearOpenNote(r.year)}</i>` : ''}</div>
      ${prTable(['Отдел', 'Бр.'], r.byDepartment)}
      ${prTable(['Категория', 'Бр.'], r.byCategory)}
      ${prTable(['Език', 'Бр.'], r.byLanguage)}`;
  }
  if (r.id === 'readers_by_category') {
    return `
      <div class="pmeta">Активни читатели, регистрирани до 31.12.${r.year} г.: ${r.total}
      (състоянието „активен/прекратен“ е към днешна дата — програмата не пази история на състоянията${
        r.undated ? `; ${r.undated} от тях са без вписана дата на регистрация и влизат във всяка година` : ''}) ·
      новорегистрирани през ${r.year} г.: ${r.newThisYear}</div>
      ${prTable(['Категория', 'Бр.'], r.byCategory)}`;
  }
  if (r.id === 'fund_movement') {
    return `
      <div class="pmeta">Постъпили през ${r.year} г. — ${r.acquiredTotal} бр., ${mny(r.acquiredValue)} по документите;
        инвентирани ${r.acquiredRegisteredCount || 0} бр., ${mny(r.acquiredRegisteredValue || 0)} (= КДБФ Част № 1)</div>
      ${fundMovementAcqTable(r, true)}
      <div class="pmeta" style="font-size:8.5pt">${esc(fundMovementKdbfNote(r))}</div>
      <div class="pmeta">Отчислени през ${r.year} г. — ${r.deaccessionedTotal} бр., ${mny(r.deaccessionedValue)}</div>
      ${prTable(['Причина', 'Бр.', 'Стойност'], r.deaccessioned, true)}`;
  }
  if (r.id === 'mzs_annual') {
    return `
      <div class="pmeta">Заявки за ${r.year} г.: ${r.total}</div>
      ${prTable(['Посока', 'Бр.'], r.byDirection)}
      ${prTable(['Състояние', 'Бр.'], r.byStatus)}`;
  }
  if (r.id === 'fees_income') {
    return `
      <div class="pmeta">Начислено през ${r.year} г. — ${r.chargedTotal} бр., ${mny(r.chargedValue)} ·
      събрано — ${r.paidCount} бр., ${mny(r.paidValue)}</div>
      ${prTable(['Вид', 'Бр.', 'Сума'], r.charged, true)}`;
  }
  return '';
}
function printReportDoc() {
  const r = window._REPORT;
  if (!r) return toast('Първо изберете справка и изчакайте да се зареди.', 'err');
  /* Непозната справка (нова в REPORTS_CATALOG, но още без разпечатка тук) караше
     reportPrintHtml да върне празен низ — и се печаташе бланка със заглавието на
     справката, реда за подпис на библиотекаря и на ръководителя, и НИЩО помежду
     им. Празен официален формуляр, готов за подпис, е по-опасен от липсваща
     разпечатка. */
  const body = reportPrintHtml(r);
  if (!body || !body.trim()) {
    return toast('За тази справка още няма готова форма за печат. Използвайте изгледа на екрана '
      + '— празен подписан формуляр не се отпечатва.', 'err');
  }
  /* Годишният отчет А/Б ползва плътния печатен стил на Дневника (DNEVNIK_PRINT_CSS
     в src/views/dnevnik.js, v2.4.69, Е10) — таблиците са същите. */
  const ab = r.id === 'annual_ab';
  /* Касовият отчет (v2.4.96, Н5) е за период, не за година, и се подписва от
     касиера (който предава парите) и от приемащия (счетоводител, председател) —
     не от „Библиотекар“ и ръководителя, както годишните справки. */
  const cash = r.id === 'cash_report';
  setPrintPage({ name: (r.title || 'Справка') + ' — ' + (cash ? (r.from === r.to ? bg(r.from) : bg(r.from) + '–' + bg(r.to)) : r.year),
    landscape: ab, margin: '10mm', extraCss: ab ? DNEVNIK_PRINT_CSS : '' });
  doPrint(`<div class="pdoc${ab ? ' dnvDoc' : ''}">${shead()}
    <h2 style="font-size:14pt">${esc(r.title || 'Справка')}${cash ? ' ' + cashPeriodText(r) : ''}</h2>
    ${body}
    ${cash ? ssig(['Касиер: …………………', 'Приел: …………………'])
      : ssig(['Библиотекар: …………………', esc((SETTINGS_CACHE || {}).director_role || 'Ръководител') + ': …………………'])}</div>`);
}
window.printReportDoc = printReportDoc;
