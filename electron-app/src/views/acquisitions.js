/* ---------------- Постъпления ----------------
   Прозоречен рендер (v2.3.1) по общия модел от core.js (paintRowWindow/
   RENDER_PAGE_SIZE). ЗАЩО тук: КДБФ част 1 е РЕГИСТЪР — вписаната партида остава
   в него завинаги (отчисляването е отделен регистър), тоест списъкът само расте.
   Колко бързо се вижда от самия фонд: 15 000 документа, постъпили на партиди по
   няколко десетки, са към 750 вписвания — вече над порцията от 300. Измерено
   (jsdom върху истинския изглед, 800 партиди): 800 изчертани реда и 319 КБ.
   Разделът няма търсачка, затова броячът отдолу е и единственото място, от което
   се вижда колко партиди изобщо има. */
const ACQ_PAGE_SIZE = RENDER_PAGE_SIZE; // общият размер на порцията (core.js)
let ACQ_RENDER_LIMIT = ACQ_PAGE_SIZE;
let ACQ_PAINTED = 0;
function acqRowsHtml(rows) {
  return rows.length ? rows.map(a => `<tr><td class="num">${a.no} / ${a.year}</td><td class="num">${bg(a.date)}</td>
      <td>${esc(a.from_source || '')}</td><td>${esc(a.how || '')}</td>
      ${/* Празните части отпадат (v2.4.61): партида по чл. 3, ал. 2 няма номер на
            документ и клетката излизаше „без документ — протокол на комисия № “ —
            висящ знак „№“ без нищо след него. Същото е поправено и в КДБФ. */''}
      <td style="font-size:12px">${[esc(a.doc_type || ''), a.doc_no ? '№ ' + esc(a.doc_no) : ''].filter(Boolean).join(' ')}</td>
      <td class="num">${a.total_count}</td><td class="num${
        /* Същото, което картата вече казва с „+N“ (виж acqLeftCard): инвентирани
           повече от обявеното е разминаване между КДБФ Част № 1 и първичния
           документ. В списъка двете числа стоят едно до друго и дотук нищо не
           подсказваше, че второто не бива да надхвърля първото. */
        (Number(a.registered_count) || 0) > (Number(a.total_count) || 0) ? ' warn' : ''
      }">${a.registered_count}</td><td class="num">${mny(a.registered_value)}</td>
      <td><button class="btn sm" onclick="openAcq(${a.id})">Отвори</button></td></tr>`).join('')
    : `<tr><td colspan="9" class="empty">Няма заведени партиди.</td></tr>`;
}
function acqMoreHtml(more, total) {
  // При празен регистър таблицата вече казва „Няма заведени партиди." — „Показани са
  // 0 от 0 партиди." под нея е второ съобщение за същото и звучи като повреда.
  // (Останалите растящи екрани заменят цялата таблица и лентата им изобщо не се строи.)
  if (!total) return '';
  const shown = total - more;
  return `<span class="hint">Показани са ${shown} от ${total} партиди.</span>`
    + (more > 0 ? ` <button class="btn" onclick="ACQ_RENDER_LIMIT+=${ACQ_PAGE_SIZE};paintAcqRows(true)">Покажи още (${more} от общо ${total})</button>` : '');
}
/* append=true идва САМО от „Покажи още“; след завеждане или изтриване на партида
   renderAcq() минава наново с пълен рендер — там наборът е друг. */
function paintAcqRows(append) {
  ACQ_PAINTED = paintRowWindow({
    body: '#acqBody', bar: '#acqMore', rows: window._ACQ_LIST || [], limit: ACQ_RENDER_LIMIT,
    painted: append ? ACQ_PAINTED : 0,
    rowsHtml: acqRowsHtml, moreHtml: acqMoreHtml
  });
}
window.paintAcqRows = paintAcqRows;
async function renderAcq() {
  const rows = await call(window.api.acquisitions.list());
  if (!rows) return;
  window._ACQ_LIST = rows;
  ACQ_RENDER_LIMIT = ACQ_PAGE_SIZE; // ново влизане — пак от първата порция
  $('#view').innerHTML = `
    <div class="note"><b>Чл. 3 – 14</b> — документите постъпват чрез закупуване, депозит, обмен или дарение,
    винаги с първичен счетоводен документ.</div>
    <div class="toolbar"><button class="btn pri" onclick="acqForm()">+ Нова партида</button></div>
    <div class="wrap"><table class="ledger"><thead><tr><th>№/год.</th><th>Дата</th><th>Откъде</th><th>Как</th>
      <th>Документ</th><th>Брой</th><th>Инвентирани</th><th>Стойност</th><th><span class="vh">Действия</span></th></tr></thead>
      <tbody id="acqBody"></tbody></table></div>
    <div class="toolbar" id="acqMore" style="justify-content:center"></div>`;
  paintAcqRows(false);
}
/* ЕДНА форма за завеждане и за ПОПРАВКА (v2.4.56). Дотук партидата можеше само
   да се създаде и да се изтрие — а изтриването отказва, щом поне един документ е
   инвентиран в нея. Тоест сгрешен номер на фактура, сгрешена дата на документа
   или сгрешен общ брой оставаха ЗАВИНАГИ в КДБФ Част № 1 и излизаха при всяка
   проверка; единственият „изход“ беше да се оставят грешни. Номерът и годината
   не се пипат оттук — те са мястото на реда в регистъра. */
async function acqForm(acq) {
  const y = yr();
  const edit = !!acq;
  const no = edit ? acq.no : await call(window.api.acquisitions.nextNo(y));
  const s = await call(window.api.settings.get());
  const v = acq || {};
  modal(edit ? 'Поправка на партида № ' + acq.no + ' / ' + acq.year : 'Нова партида — обща регистрация', `
    <div class="note"><b>Чл. 14, ал. 2</b> — вписват се: дата и номер, откъде и как са постъпили, вид/номер/дата на
    първичния документ, общ брой документи.</div>
    ${edit ? `<div class="note w">Партидата вече е вписана в КДБФ Част № 1. Поправката е позволена, но
      <b>не е мълчалива</b>: всяко променено поле влиза в дневника със старата и новата стойност.
      Номерът и годината не се променят — те са мястото на реда в регистъра.</div>` : ''}
    <form id="acqF" onsubmit="return false">
      ${/* Т. 6 (v2.4.96): отпечатъкът при отварянето — двама не поправят партидата един върху друг. */''}
      ${edit && acq._rev ? `<input type="hidden" name="_rev" value="${esc(acq._rev)}">` : ''}
      <div class="grid g4">
        ${fld('№ на вписване', 'no', { val: no, req: 1, ro: edit ? 1 : 0 })}
        ${fld('Дата на вписване', 'date', { val: v.date || today(), type: 'date', req: 1 })}
        ${fld('Начин на постъпване', 'how', { type: 'select', opts: NACHINI, val: v.how || NACHINI[0] })}
        ${fld('Общ брой документи', 'total_count', { val: v.total_count != null ? v.total_count : '', type: 'number', req: 1 })}
      </div>
      ${fld('Откъде (доставчик / дарител)', 'from_source', { val: v.from_source || '', req: 1 })}
      ${/* ПАРТИДА БЕЗ ПЪРВИЧЕН ДОКУМЕНТ НЕ НОСИ НОМЕР И ДАТА НА ДОКУМЕНТ (v2.4.61).
            Дотук полето „Дата на документа“ се предпопълваше с днешната дата
            БЕЗУСЛОВНО — включително при вид „без документ — протокол на комисия“,
            тоест при партидата, чийто смисъл е, че такъв документ ЛИПСВА
            (чл. 3, ал. 2). Резултатът стои после в официалния регистър: в КДБФ
            Част № 1 колоната „Вид, № и дата на документа“ излиза като
            „без документ — протокол на комисия № <празно> 17.09.2026“ — дата на
            документ, който не съществува, и висящ знак „№“. Проверяващият чете
            това като „има документ, но реквизитите му са непопълнени“ — точно
            обратното на истината.
            Затова при този вид документ двете полета се оставят празни и се
            заключват, а промяната на вида ги чисти веднага (onchange по-долу);
            saveAcq() ги чисти и при запис, защото стойност може да е останала от
            предишен избор или от поправка на стара партида. */''}
      <div class="grid g3">
        ${fld('Вид първичен документ', 'doc_type', { type: 'select', opts: PARV_DOK, val: v.doc_type || '',
          onchange: 'acqDocTypeChanged(this)' })}
        ${fld('Номер на документа', 'doc_no',
          { val: acqWithoutDoc(v.doc_type) ? '' : (v.doc_no || ''), ro: acqWithoutDoc(v.doc_type) ? 1 : 0 })}
        ${fld('Дата на документа', 'doc_date',
          { val: acqWithoutDoc(v.doc_type) ? '' : (v.doc_date || today()), type: 'date',
            ro: acqWithoutDoc(v.doc_type) ? 1 : 0 })}
      </div>
      <div class="grid g2">
        ${mnyField('Обща стойност по документа', 'sum', { val: v.sum, min: 0, hint: 'оставете празно, ако документът не обявява стойност' })}
        ${fld('Адрес на дарителя', 'donor_address', { val: v.donor_address || '', hint: 'задължително при дарение — чл. 6, ал. 5' })}
      </div>
      ${fld('Забележка', 'note', { type: 'textarea', rows: 2, val: v.note || '' })}
      <fieldset><legend>Комисия — подписва акта за дарение / протокола по чл. 3, ал. 2</legend>
        <div class="hint" style="margin-bottom:6px">Имената се запомнят В ПАРТИДАТА, за да остане препечатаният акт верен и след като
        Настройките бъдат сменени от следващ акт за отчисляване.</div>
        <div class="grid g3">
          ${fld('Член 1', 'committee1', { val: v.committee1 || (s ? s.committee1 || '' : '') })}
          ${fld('Член 2', 'committee2', { val: v.committee2 || (s ? s.committee2 || '' : '') })}
          ${fld('Член 3 (счетоводител)', 'committee3', { val: v.committee3 || (s ? s.committee3 || '' : '') })}
        </div>
      </fieldset>
    </form>`,
    `<button class="btn" onclick="closeModal()">Отказ</button>
     <button class="btn pri" onclick="saveAcq(${edit ? acq.id : 'null'})">${edit ? 'Запиши поправката' : 'Заведи партидата'}</button>`);
}
window.acqForm = acqForm;
/* „Без документ — протокол на комисия“ е единственият вид, при който първичен
   документ НЯМА (чл. 3, ал. 2) — разпознава се по началото на названието, за да
   продължи да работи и ако списъкът PARV_DOK получи по-подробен текст. */
function acqWithoutDoc(docType) { return String(docType || '').indexOf('без документ') > -1; }
window.acqWithoutDoc = acqWithoutDoc;
function acqDocTypeChanged(sel) {
  const form = sel && sel.form ? sel.form : $('#acqF');
  if (!form) return;
  const no = form.querySelector('[name=doc_no]'), dt = form.querySelector('[name=doc_date]');
  const without = acqWithoutDoc(sel.value);
  /* Полетата се чистят и се заключват, вместо просто да се чистят: иначе
     библиотекарката ги попълва наново, без да ѝ е ясно защо са се изпразнили. */
  [no, dt].forEach(el => {
    if (!el) return;
    if (without) { el.value = ''; el.readOnly = true; el.title = 'Партида без първичен документ — номер и дата няма'; }
    else { el.readOnly = false; el.title = ''; }
  });
}
window.acqDocTypeChanged = acqDocTypeChanged;
async function saveAcq(id) {
  const лоша = badMoneyField('#acqF'); // П3 (v2.4.69) — виж saveBook в books.js
  if (лоша) {
    return toast(лоша.label + ': „' + лоша.value + '“ не е число' + (лоша.leva ? ' (сума в лева)' : '')
      + ' — партидата НЕ е записана. Напишете сумата с цифри (напр. 7,20) или оставете полето празно.', 'err');
  }
  const missing = firstMissingRequired('#acqF');
  if (missing) return toast(missing + ' е задължително поле.', 'err');
  const d = formData('#acqF');
  /* Вж. дългата бележка при полетата по-горе: при вид „без документ“ номерът и
     датата на документа не съществуват и не бива да влизат в регистъра. */
  if (acqWithoutDoc(d.doc_type)) { d.doc_no = ''; d.doc_date = ''; }
  if (id) {
    const changed = await call(window.api.acquisitions.update({ id, acq: d }));
    if (changed === null) return;
    closeModal(); renderAcq();
    toast(changed ? 'Партидата е поправена — промените са вписани в дневника.'
      : 'Партидата е записана без промяна.', 'ok');
    markSaved();
    return;
  }
  const newId = await call(window.api.acquisitions.create(d), 'Партидата е заведена в КДБФ част 1.');
  if (newId) { closeModal(); renderAcq(); }
}
window.saveAcq = saveAcq;
async function editAcq(id) {
  const a = await call(window.api.acquisitions.get(id));
  if (!a) return;
  closeModal();
  acqForm(a);
}
window.editAcq = editAcq;
/* Отчетната бройка на един инвентиран ред от партидата. `fund_qty` идва от
   acquisitions:get и е COALESCE(inventory.quantity, 1) — броят ДОКУМЕНТИ, за
   разлика от `quantity`, което е наличността за заемане и е 0 при липсващ ред.
   Едно и също правило за картата, за списъка и за разпечатките: „Инвентирани"
   в списъка вече брои документи (handlers/acquisitions.js), а картата на същата
   партида показваше заглавия — и „Остават" тласкаше библиотекаря да въведе
   записи, които не съществуват. */
function acqQty(i) { return (i && i.fund_qty != null) ? (Number(i.fund_qty) || 0) : 1; }
function acqCount(items) { return (items || []).reduce((s, i) => s + acqQty(i), 0); }
function acqValue(items) { return (items || []).reduce((s, i) => s + (Number(i.price) || 0) * acqQty(i), 0); }
/* Има ли ред, чиято бройка не е един документ — виж същата бележка в
   src/views/deaccession-acts.js. Дотук пояснението „N заглавия“ се показваше
   при `acqCount !== items.length`, което съвпада случайно и изчезва точно при
   смесени бройки. */
function acqMark(i) { return acqQty(i) !== 1 ? acqQty(i) + ' × ' : ''; }
/* Двете суми се сравняват в СТОТИНКИ, не като числа с плаваща запетая. Одит
   v2.4.16: `total !== acqValue(a.items)` върху 10.10 + 20.20 дава 30.299999…
   срещу обявените 30.30 и „Забележката“ излизаше на около една от всеки три
   партиди — с два ОТПЕЧАТАНИ ЕДНАКВИ израза от двете страни на думата „различава
   се“. Тоест поправката, която трябваше да махне вътрешното противоречие от
   заместващ първичен счетоводен документ, го създаваше сама.
   Закръглянето е същото, което ползва и handlers/account.js (toCents). */
const cents = (n) => Math.round((Number(n) || 0) * 100);
/* ДОПУСК ОТ ПРЕВРЪЩАНЕТО ЛВ → € (v2.4.69, кръг 44, находка П5).
   (а) КАКВО СТАВАШЕ ДОТУК. Фактура в лева: партида 7,20 лв. и три книги по
       2,40 лв. Всяка сума се превръща и закръглява до евроцент ПООТДЕЛНО —
       7,20 лв. → 3,68 €, а 2,40 лв. → 1,23 € (×3 = 3,69 €). Актът за дарение
       печаташе „обявената стойност (3,68 €) се различава от сбора (3,69 €)“ —
       тоест сигнализираше разминаване там, където документи не липсват и
       цените са преписани вярно (тестер № 1, сценарий 3).
   (б) ЗАЩО Е ГРЕШНО. Подписаният акт/протокол отива в счетоводството; изречение
       „се различава“ се чете като липсващ документ или сгрешена цена и
       тласка комисията да „поправя“ вярно вписани цени, за да изравни сбора.
   (в) ЗАЩО ТОЧНО ТАКА. Всяко отделно превръщане носи грешка до половин
       евроцент, тоест сборът от N превърнати цени може да се отклони от
       превърнатата обща сума с до N × 0,005 €. В този допуск разликата е от
       закръглянето и документът го КАЗВА с изречение (acqRoundingNote), а не
       мълчи — сумите остават каквито са. Над допуска остава досегашното
       „се различава“. Сравнението е в цели евроценти (виж по-горе). */
function acqDiffCents(declared, items) { return cents(declared) - cents(acqValue(items)); }
function acqRoundingOnly(declared, items) {
  const d = Math.abs(acqDiffCents(declared, items));
  return d > 0 && d * 2 <= acqCount(items);
}
function acqDiffers(declared, items) { return acqDiffCents(declared, items) !== 0 && !acqRoundingOnly(declared, items); }
function acqRoundingNote(declared, items) {
  if (declared == null || !acqRoundingOnly(declared, items)) return '';
  const d = Math.abs(acqDiffCents(declared, items)) / 100;
  return `<b>Относно стойността:</b> обявената стойност (${mny(declared)}) и сборът на изброените документи
    (${mny(acqValue(items))}) се различават с ${d.toFixed(2)} € — разликата идва от превръщането лв. → € по
    фиксирания курс 1,95583: всяка цена и обявената сума се превръщат и закръглят до евроцент поотделно
    (до половин евроцент на документ). Документи не липсват и цените са вписани вярно.<br>`;
}
/* Обявената в първичния документ стойност, или null, ако документът не обявява
   такава. Одит v2.4.17: разпечатките четяха `a.sum || acqValue(a.items)` и
   печатаха ИЗЧИСЛЕНИЯ сбор под надписа „Обща стойност по документа“, без да го
   казват — а понеже старата схема пазеше празното поле като 0, това се случваше
   при ВСЯКА партида без въведена стойност. Отделно изричната нула беше
   неразличима от непопълнено поле. Схемата вече пази NULL (миграция 11). */
function acqDeclared(a) {
  if (!a || a.sum === null || a.sum === undefined || a.sum === '') return null;
  const n = Number(a.sum);
  return Number.isFinite(n) ? n : null;
}
/* Комисията, подписала партидата. СНИМКА от завеждането, не живите Настройки:
   handlers/deaccession-acts.js презаписва settings.committee1..3 при всеки утвърден
   акт за отчисляване, тоест препечатан акт за дарение от януари назоваваше
   комисията от последното отчисляване. Стара партида (NULL) се печата с празни
   редове за подпис — по-добре празно, отколкото чуждо име под чужд документ. */
function acqCommittee(a) {
  const names = [a.committee1, a.committee2, a.committee3].filter(Boolean).map(esc);
  return names.length ? names.join(', ') : '…………………';
}
// Същите имена, но подредени за реда за подпис: „1. Иванов 2. Петров 3. …".
/* acqSigNames() — премахната в v2.4.69: сглобяваше тримата членове на комисията в
   един низ за ЕДНА линия за подпис. Подписите вече са всеки на своя линия —
   commissionSig() в src/views/core.js (находка Е5). */
/* Обявеният общ брой срещу изброените отдолу. Актът излиза подписан и отива в
   счетоводството; заглавието му казва „Общ брой документи: 50“, а таблицата под
   него изброява 3 — дотук без нито дума. */
function acqCountNote(a) {
  const listed = acqCount(a.items), declared = Number(a.total_count) || 0;
  if (listed === declared) return '';
  if (!(a.items || []).length) {
    return `<b>Относно описа:</b> към момента на отпечатване по партидата няма нито един инвентиран документ.
      Настоящият документ удостоверява само общата регистрация по чл. 14 и НЕ съдържа опис на конкретни документи.<br>`;
  }
  return `<b>Относно броя:</b> обявеният общ брой (${declared}) не съвпада със сбора на изброените по-долу инвентирани документи (${listed}). `
    + (listed < declared
      ? `Останалите ${declared - listed} все още не са вписани в инвентарната книга и не се удостоверяват с настоящия опис.`
      : `Изброените надхвърлят обявения брой с ${listed - declared} — проверете партидата преди подписване.`) + '<br>';
}
function acqHasMultiples(items) { return (items || []).some(i => acqQty(i) !== 1); }
/* „ОСТАВАТ“ НА ЕКРАНА ВЕЧЕ НЕ КРИЕ ПРЕЗАПИСВАНЕТО (v2.4.57).
   Какво е ставало дотук: картата на партидата смяташе остатъка с
   `Math.max(0, total_count - инвентирани)`. Тоест при партида за 5 документа с 6
   инвентирани по нея на екрана светваше кръгла нула — същото число, което
   показва и изрядно приключена партида. Единствената разлика между „готово“ и
   „вписан е един документ в повече“ беше, че нулата не е вярна.
   Защо това е грешно ЗА БИБЛИОТЕКАТА: партидата е ред в Част № 1 на КДБФ, а
   обявеният общ брой идва от първичния счетоводен документ (фактура, акт за
   дарение). Инвентиран документ в повече значи едно от две: или документ е
   вписан по грешна партида (и липсва от своята), или обявеният брой е сгрешен —
   и в двата случая КДБФ и фактурата се разминават, а разминаването се открива
   чак при проверка. Разпечатката отдавна го казва (acqCountNote: „Изброените
   надхвърлят обявения брой с 1“), но екранът, който се гледа всеки ден, мълчеше;
   тоест програмата знаеше, а човекът разбираше само ако отпечата документа.
   Защо поправката е точно такава: Math.max(0, …) се маха, защото прикрива точно
   онова, което трябва да се види. Излишъкът се показва като „+N“ в червено (.num
   .warn) с друг надпис — „Над обявения брой“ — за да не може да се сбърка с
   остатък, а под картите излиза същото изречение, с което вече излиза и на
   разпечатката. Нула вече значи само едно: точно колкото пише в документа. */
function acqLeft(a) { return (Number(a.total_count) || 0) - acqCount(a && a.items); }
function acqLeftCard(a) {
  const left = acqLeft(a);
  if (left >= 0) return `<div class="card"><div class="num">${left}</div><div class="lbl">Остават</div></div>`;
  return `<div class="card"><div class="num warn">+${-left}</div><div class="lbl">Над обявения брой</div></div>`;
}
function acqOverNote(a) {
  const left = acqLeft(a);
  if (left >= 0) return '';
  return `<div class="note w"><b>Изброените надхвърлят обявения брой с ${-left}.</b>
    По партидата са инвентирани ${acqCount(a.items)} документа, а първичният документ обявява ${Number(a.total_count) || 0}.
    Или документ е вписан по грешна партида (и липсва от своята), или обявеният брой е сгрешен — и в двата случая
    Част № 1 на КДБФ се разминава с документа. Проверете, преди партидата да бъде подписана: обявеният брой се
    поправя от „Поправи“, а грешно закачен документ — от картона му („Партида в КДБФ“).</div>`;
}
// Означението пред цената на един ред в разпечатките. Одит v2.4.14: редът ОБЩО
// вече беше Σ(цена × бройка), но всеки ред печаташе гола единична цена и в
// таблицата нямаше нито колона за бройка, нито означение — счетоводителят вижда
// колона, която се сумира на едно, и ред ОБЩО, който казва друго. Протоколът по
// чл. 3, ал. 2 е ЗАМЕСТВАЩ първичен счетоводен документ; вътрешното му
// противоречие е по-скъпо от неудобството на още една колона.

async function openAcq(id) {
  const a = await call(window.api.acquisitions.get(id));
  if (!a) return;
  modal('Партида № ' + a.no + ' / ' + a.year, `
    <div class="cards">
      <div class="card"><div class="num">${a.total_count}</div><div class="lbl">Общо по документ</div></div>
      <div class="card"><div class="num">${acqCount(a.items)}</div><div class="lbl">Инвентирани</div>${
        acqHasMultiples(a.items) ? `<div class="lbl">${a.items.length} заглавия</div>` : ''}</div>
      ${acqLeftCard(a)}
    </div>
    ${acqOverNote(a)}
    ${/* П6 (v2.4.69): частите на документа се пишат само ако ги има. Дотук партида
          по чл. 3, ал. 2 излизаше „без документ — протокол на комисия № от “ —
          висящи „№“ и „от“ без нищо след тях (същото вече е поправено в
          списъка и в КДБФ). */''}
    <div class="hint" style="margin-bottom:10px">${esc(a.how || '')} · ${esc(a.from_source || '')} ·
      ${[esc(a.doc_type || ''), a.doc_no ? '№ ' + esc(a.doc_no) : '', a.doc_date ? 'от ' + bg(a.doc_date) : ''].filter(Boolean).join(' ')}${a.note ? ' · ' + esc(a.note) : ''}<br>
      ${acqDeclared(a) != null ? 'Обявена стойност по документа: <b>' + mny(acqDeclared(a)) + '</b>'
        : 'Документът не обявява стойност — разпечатките сумират оценките на инвентираните документи.'}
      · Комисия: ${[a.committee1, a.committee2, a.committee3].filter(Boolean).map(esc).join(' · ') || 'не е записана (стара партида) — актът се печата с празни редове за подпис'}</div>
    ${a.items.length ? `<div class="wrap"><table class="ledger"><thead><tr><th>Инв. №</th><th>Автор и заглавие</th><th>Год.</th><th>Цена</th></tr></thead><tbody>
      ${a.items.map(i => `<tr><td class="num">${i.inv_number}</td><td>${esc(authorTitleText(i.author, i.title))}</td>
      <td class="num">${esc(i.year || '')}</td><td class="num">${acqMark(i)}${mny(i.price)}</td></tr>`).join('')}
      </tbody></table></div>` : '<div class="hint">Все още няма инвентирани документи по тази партида.</div>'}`,
    `<button class="btn l dgr" onclick="delAcq(${id})">Изтрий</button>
     <button class="btn l" onclick="editAcq(${id})">Поправи</button>
     ${/* П6 (v2.4.69): акт за дарение само когато дарител ИМА — не и при партида без
           документ, чийто документ е протоколът по чл. 3, ал. 2 (копчето под него). */''}
     ${a.how === 'дарение' && !acqWithoutDoc(a.doc_type) ? `<button class="btn l" onclick="printDonationDoc(${id})">Акт за дарение / PDF</button>` : ''}
     ${a.doc_type && a.doc_type.indexOf('без документ') > -1 ? `<button class="btn l" onclick="printAcqNoDocDoc(${id})">Протокол за придобиване / PDF</button>` : ''}
     <button class="btn" onclick="closeModal();bookForm(null, ${id})">+ Инвентирай документ</button>
     <button class="btn pri" onclick="closeModal()">Затвори</button>`);
}
window.openAcq = openAcq;
async function printDonationDoc(id) {
  const a = await call(window.api.acquisitions.get(id));
  if (!a) return;
  /* П6 (v2.4.69): „Акт за дарение“ за партида без първичен документ излизаше с
     „Дарител: намерени при подреждане“ и ред за подпис на дарителя — противно на
     правилото, че при чл. 3, ал. 2 дарител в правния смисъл няма (виж
     assertDonorAddress в handlers/acquisitions.js). Копчето вече не се предлага;
     тук е преградата за всяко друго извикване. */
  if (acqWithoutDoc(a.doc_type)) {
    return toast('Партида № ' + a.no + '/' + a.year + ' е без първичен документ — за нея не се съставя акт за дарение '
      + '(дарител в правния смисъл няма). Документът ѝ е протоколът по чл. 3, ал. 2: „Протокол за придобиване / PDF“ '
      + 'в прозореца на партидата.', 'err');
  }
  const s = SETTINGS_CACHE || {};
  const declared = acqDeclared(a);
  setPrintPage({ name: `Акт за дарение № ${a.no}-${a.year}`, landscape: false, margin: '14mm 12mm' });
  doPrint(`<div class="pdoc">${shead()}
    <h2>АКТ № ${a.no} / ${a.year}<br><span style="font-size:12pt">за приемане на дарение на библиотечни документи</span></h2>
    <div class="pmeta">Днес, ${bg(a.date)} г., на основание чл. 6 от Наредба № 3 от 18.11.2014 г. комисия в състав
    ${acqCommittee(a)} прие дарение от:<br>
    <b>Дарител:</b> ${esc(a.from_source || '')}<br><b>Адрес:</b> ${esc(a.donor_address || '…………………')}<br>
    <b>Общ брой документи по документа:</b> ${a.total_count}
    ${/* Ред за стойност се печата само когато има ОТКЪДЕ да дойде число: обявена
          стойност, или поне един инвентиран документ. Иначе актът твърдеше
          „Обща стойност (изчислена по инвентираните документи): 0.00 лв.“ точно
          над бележката, че инвентирани документи няма — сам си противоречи. */''}
    ${declared != null
      ? `&nbsp; <b>Обща стойност по документа:</b> ${mny(declared)}<br>`
      : (a.items.length
        ? `&nbsp; <b>Обща стойност (изчислена по инвентираните документи — документът не обявява стойност):</b> ${mny(acqValue(a.items))}<br>`
        : `<br><b>Обща стойност:</b> не е обявена в документа и не може да бъде изчислена — по партидата още няма инвентирани документи.<br>`)}
    ${(declared != null && acqDiffers(declared, a.items)) ? `<b>Относно стойността:</b> обявената стойност (${mny(declared)}) се различава от сбора
    на инвентираните до момента документи (${mny(acqValue(a.items))}).<br>` : acqRoundingNote(declared, a.items)}
    ${acqCountNote(a)}
    <b>Основание за придобиване:</b> дарение</div>
    ${a.items.length ? `<table><thead><tr><th>№</th><th>Инв. №</th><th>Автор и заглавие</th><th>Година</th>${
      acqHasMultiples(a.items) ? '<th>Бр.</th>' : ''}${/* ЗАГЛАВИЕТО НА КОЛОНАТА КАЗВА КАКВО Е В НЕЯ (v2.4.61).
        Колоната беше озаглавена „Стойност, €“, а всяка клетка под нея се пълни от
        mny(), която от v2.4.51 печата ДВЕ валути: „4.00 € / 7.82 лв.“. Актът отива
        подписан в счетоводството, а там колона с едно название и две числа във всяка
        клетка се чете като грешка. Протоколът от инвентаризация вече е озаглавен
        „Стойност, € / лв.“ — тук се пише същото, за да се четат двата документа
        еднакво. */''}<th>Стойност, € / лв.</th></tr></thead><tbody>
    ${a.items.map((i, n) => `<tr><td>${n + 1}</td><td>${i.inv_number}</td><td>${esc(authorTitleText(i.author, i.title))}</td><td>${esc(i.year || '')}</td>${
      acqHasMultiples(a.items) ? `<td>${acqQty(i)}</td>` : ''}<td>${acqMark(i)}${mny(i.price)}</td></tr>`).join('')}
    <tr><td colspan="4"><b>ОБЩО ${pl(acqCount(a.items), 'документ', 'документа')}</b></td>${
      acqHasMultiples(a.items) ? '<td></td>' : ''}<td><b>${mny(acqValue(a.items))}</b></td></tr></tbody></table>` : ''}
    <div class="pmeta">Актът е съставен в три екземпляра — за счетоводството, за библиотеката и за дарителя.</div>
    ${/* ДЛЪЖНОСТТА СТОИ ДО „УТВЪРДИЛ“ (v2.4.61). Актът за отчисляване, протоколът
          от инвентаризация и протоколът по чл. 3, ал. 2 подписват реда като
          „УТВЪРДИЛ, <длъжност от Настройки>: …“; актът за дарение беше
          единственият с голо „УТВЪРДИЛ: …“. Един екземпляр от него отива при
          дарителя, а друг — в счетоводството: подпис без длъжност не казва кой
          има право да утвърди приемането на дарението, а длъжността вече е
          въведена веднъж в Настройки („Председател“, „Директор“, „Кмет“ —
          читалищата и общинските библиотеки я пишат различно). */''}
    ${/* Комисията — всеки член на своя линия (v2.4.69, Е5; виж commissionSig в core.js). */''}
    ${commissionSig([a.committee1, a.committee2, a.committee3])}
    ${ssig(['Дарител: …………………', approverLine(s.director_role || 'Ръководител', a.director)])}</div>`);
}
window.printDonationDoc = printDonationDoc;
async function printAcqNoDocDoc(id) {
  const a = await call(window.api.acquisitions.get(id));
  if (!a) return;
  const s = SETTINGS_CACHE || {};
  const declared = acqDeclared(a);
  setPrintPage({ name: `Протокол за придобиване № ${a.no}-${a.year}`, landscape: false, margin: '14mm 12mm' });
  doPrint(`<div class="pdoc">${shead()}
    <h2>ПРОТОКОЛ № ${a.no} / ${a.year}<br><span style="font-size:12pt">за придобиване на библиотечни документи без съпроводителен документ</span></h2>
    <div class="pmeta">Днес, ${bg(a.date)} г., комисия в състав ${acqCommittee(a)},
    установи наличието в библиотеката на посочените по-долу документи, за които <b>липсва</b> първичен счетоводен документ по чл. 3, ал. 2
    от Наредба № 3 от 18.11.2014 г. Комисията извърши експертна оценка на стойността им, за да послужи настоящият протокол като основание
    за редовно вписване в Книгата за движение на библиотечния фонд и в инвентарната книга.<br>
    <b>Начин на постъпване:</b> ${esc(a.how || '')} &nbsp; <b>Откъде/от кого:</b> ${esc(a.from_source || '')}<br>
    <b>Общ брой документи:</b> ${a.total_count}
    ${declared != null
      ? `&nbsp; <b>Обща оценена стойност:</b> ${mny(declared)}<br>`
      : (a.items.length
        ? `&nbsp; <b>Обща стойност по описа (сбор на оценките на изброените документи):</b> ${mny(acqValue(a.items))}<br>`
        : `<br><b>Обща оценена стойност:</b> не е определена — по партидата още няма инвентирани документи.<br>`)}
    ${(declared != null && acqDiffers(declared, a.items)) ? `<b>Относно стойността:</b> обявената при завеждането стойност (${mny(declared)}) се различава от
    сбора на инвентираните до момента документи (${mny(acqValue(a.items))}).<br>` : acqRoundingNote(declared, a.items)}
    ${acqCountNote(a)}
    ${/* Трите пояснения по-горе носят РАЗЛИЧНИ етикети („Относно стойността“,
          „Относно броя“, „Относно описа“) именно защото могат да излязат
          едновременно: три последователни абзаца, всеки започващ с „Забележка:“,
          са нечетими на документ, който отива подписан в счетоводството. Долният
          ред е свободната бележка на самата партида. */''}
    ${a.note ? '<b>Забележка по партидата:</b> ' + esc(a.note) : ''}</div>
    ${a.items.length ? `<table><thead><tr><th>№</th><th>Инв. №</th><th>Автор и заглавие</th><th>Година</th>${
      acqHasMultiples(a.items) ? '<th>Бр.</th>' : ''}<th>Оценена стойност, € / лв.</th></tr></thead><tbody>
    ${a.items.map((i, n) => `<tr><td>${n + 1}</td><td>${i.inv_number}</td><td>${esc(authorTitleText(i.author, i.title))}</td><td>${esc(i.year || '')}</td>${
      acqHasMultiples(a.items) ? `<td>${acqQty(i)}</td>` : ''}<td>${acqMark(i)}${mny(i.price)}</td></tr>`).join('')}
    <tr><td colspan="4"><b>ОБЩО ${pl(acqCount(a.items), 'документ', 'документа')}</b></td>${
      acqHasMultiples(a.items) ? '<td></td>' : ''}<td><b>${mny(acqValue(a.items))}</b></td></tr></tbody></table>`
    : '<div class="pmeta">Все още няма инвентирани документи по тази партида.</div>'}
    <div class="pmeta">Протоколът се съставя в два екземпляра и се прилага към Книгата за движение на библиотечния фонд,
    част № 1, като заместващ първичен документ.</div>
    ${commissionSig([a.committee1, a.committee2, a.committee3])}
    ${ssig([approverLine(s.director_role || 'Ръководител', a.director)])}</div>`);
}
window.printAcqNoDocDoc = printAcqNoDocDoc;
async function delAcq(id) {
  if (!await askConfirm('Изтриване на партидата?')) return;
  const res = await window.api.acquisitions.delete(id);
  if (!res.ok) return toast(res.error, 'err');
  closeModal(); renderAcq(); toast('Партидата е изтрита.', 'ok'); markSaved();
}
window.delAcq = delAcq;
