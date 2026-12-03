/* ============================================================================
   КРАЕЗНАНИЕ: аналитично описание, персоналии, летопис
   Тези три раздела съдържат данните, които се създават в самата библиотека и не
   могат да бъдат получени отвън — статии за селото, сведения за местни дейци и
   хронология на читалищната дейност.
   ============================================================================ */

/* ---------------- Аналитично описание ---------------- */
let ANL_Q = '', ANL_YEAR = '', ANL_LOCAL = false;
async function renderAnalytics() {
  anlCancelSearch(); // отложеното търсене от предишното влизане няма какво да прави
  const [rows, years] = await Promise.all([
    call(window.api.analytics.list({ q: ANL_Q, year: ANL_YEAR, onlyLocal: ANL_LOCAL })),
    call(window.api.analytics.years())
  ]);
  if (!rows) return;
  $('#view').innerHTML = `
    <div class="note"><b>Аналитично описание.</b> Описват се отделни статии от вестници и списания и
    части от книги — това, което не се вижда в обикновения каталог. За малката библиотека тук се
    натрупва краеведският масив: материали за селото, за читалището и за местните хора, които не
    съществуват описани никъде другаде.</div>

    <div class="toolbar">
      <button class="btn pri" onclick="analyticForm()">+ Ново описание</button>
      <input type="search" id="anlQ" placeholder="Търсене по заглавие, автор, ключови думи, източник…"
        value="${esc(ANL_Q)}" oninput="anlSearch(this.value)">
      <select aria-label="Година" onchange="anlYear(this.value)">
        <option value="">— всички години —</option>
        ${(years || []).map(y => `<option value="${esc(y.year)}" ${ANL_YEAR === y.year ? 'selected' : ''}>
          ${esc(y.year)} (${y.n})</option>`).join('')}
      </select>
      <label class="chk" style="margin:0"><input type="checkbox" ${ANL_LOCAL ? 'checked' : ''}
        onchange="anlLocal(this.checked)"> само краеведски</label>
      <button class="btn" onclick="printAnalytics()">Печат / PDF</button>
    </div>

    <div id="anlList"></div>`;
  // Списъкът се пълни през drawAnalyticsList(), не направо в шаблона — така
  // пълният рендер и търсенето минават по ЕДИН и същ път и не могат да се
  // разминат в това колко реда стоят изчертани (ANL_PAINTED).
  drawAnalyticsList(rows);
}
/* Прозоречен рендер (v2.3.1) по общия модел от core.js (paintRowWindow/
   RENDER_PAGE_SIZE). ЗАЩО тук: краеведският масив е ЕДИНСТВЕНАТА част от базата,
   която само расте — описанията не се отчисляват като книгите и не се връщат
   като заеманията, а всяка година прибавя нови статии от местния печат. Измерено
   на реалистичен обем (jsdom върху истинския изглед, 4 000 описания): 4 000
   изчертани реда и 2 275 КБ разметка в #anlList, при това с ДВА бутона на ред.
   Разделът вече има търсачка и филтър по година — там пълният набор е нужен на
   БРОЯЧИТЕ, не на очите, затова kpi() продължава да брои по целия резултат. */
const ANL_PAGE_SIZE = RENDER_PAGE_SIZE; // общият размер на порцията (core.js)
let ANL_RENDER_LIMIT = ANL_PAGE_SIZE;
let ANL_PAINTED = 0;
/* Колоната УДК (v2.4.61). УДК се въвежда в самото описание и е един от
   реквизитите му, но на екрана го нямаше никъде — библиотекарката не можеше да
   провери дали го е попълнила, нито да види наведнъж кои описания са без УДК,
   без да отваря всяко поотделно. */
function analyticsRowsHtml(rows) {
  return rows.map(a => `<tr>
        <td><b>${esc(a.title)}</b>${a.subtitle ? ' : ' + esc(a.subtitle) : ''}
          ${a.author ? `<br><span class="hint">${esc(a.author)}</span>` : ''}
          ${a.is_local ? '<span class="tag tagLocal">краеведски</span>' : ''}</td>
        <td class="hint">${esc(analyticSource(a))}</td>
        <td class="hint">${esc(a.udk || '')}</td>
        <td class="num">${esc(a.year || '')}</td>
        <td class="num">${esc(a.pages || '')}</td>
        <td><button class="btn sm" onclick="analyticForm(${a.id})">Редакция</button>
            <button class="btn sm dgr" onclick="analyticDelete(${a.id})">Изтрий</button></td></tr>`).join('');
}
/* Броячът се пририсува заедно с редовете (стои в лентата, която paintRowWindow
   обновява) и казва „показани са N от M“ — иначе скъсеният списък изглежда
   пълен и краеведът би заключил, че по-старите му описания са изчезнали. */
function analyticsMoreHtml(more, total) {
  const shown = total - more;
  return `<span class="hint">Показани са ${shown} от ${total} описания.</span>`
    + (more > 0 ? ` <button class="btn" onclick="ANL_RENDER_LIMIT+=${ANL_PAGE_SIZE};paintAnalyticsRows(true)">Покажи още (${more} от общо ${total})</button>` : '');
}
/* append=true идва САМО от бутона „Покажи още“ и добавя единствено новата
   порция. Търсене, смяна на година и отметката „само краеведски“ остават пълен
   рендер — там резултатът е ДРУГ набор и добавяне би долепило новите редове
   към старите (виж paintRowWindow в core.js). */
function paintAnalyticsRows(append) {
  ANL_PAINTED = paintRowWindow({
    body: '#anlBody', bar: '#anlMore', rows: window._ANL_LIST || [], limit: ANL_RENDER_LIMIT,
    painted: append ? ANL_PAINTED : 0,
    rowsHtml: analyticsRowsHtml, moreHtml: analyticsMoreHtml
  });
}
window.paintAnalyticsRows = paintAnalyticsRows;
/* Броячите и таблицата — единственото, което зависи от търсенето. Редовете НЕ се
   вписват тук: тялото се оставя празно и се пълни от paintAnalyticsRows(), за да
   има едно-единствено място, което знае колко реда стоят вътре. */
function analyticsListHtml(rows) {
  const total = rows.length, local = rows.filter(r => r.is_local).length;
  return `<div class="kpis">
      ${kpi(KPI_ICONS.article, total, 'Описани статии', ANL_YEAR ? 'за ' + esc(ANL_YEAR) + ' г.' : 'общо в базата')}
      ${kpi(KPI_ICONS.local, local, 'Краеведски', 'за селото и района')}
    </div>

    ${rows.length ? `<div class="wrap"><table class="ledger"><thead><tr>
      <th>Автор и заглавие</th><th style="width:26%">Източник</th><th style="width:110px">УДК</th>
      <th style="width:70px">Год.</th>
      <th style="width:90px">Стр.</th><th style="width:130px"><span class="vh">Действия</span></th></tr></thead>
      <tbody id="anlBody"></tbody></table></div>
      <div class="toolbar" id="anlMore" style="justify-content:center"></div>`
    : `<div class="empty"><h3>Няма описани статии</h3>
        <p>Започнете от най-близкото: статии за селото в областния вестник, материали в читалищни
        сборници, глави от краеведски книги.</p></div>`}`;
}
/* Изчертава шушулката (броячи + празна таблица) и веднага след това първата
   порция редове. Всяко ново търсене/филтър започва пак от първата порция —
   резултатът е друг и старият прозорец няма смисъл. */
function drawAnalyticsList(rows) {
  window._ANL_LIST = rows;
  ANL_RENDER_LIMIT = ANL_PAGE_SIZE;
  const box = $('#anlList');
  if (!box) return false;
  box.innerHTML = analyticsListHtml(rows);
  paintAnalyticsRows(false);
  return true;
}
/* Търсенето пипа само #anlList — полето за търсене НЕ се пресъздава, иначе
   курсорът изчезва при всяка пауза над 300 ms (моделът от inv-book.js).
   Проверката VIEW !== 'analytics' пази отложеното (300 ms) търсене да не
   изчертае указателя ВЪРХУ вече отворен друг раздел — пълната бележка защо и
   как стои в src/views/chronicle.js при refreshChronicle(). */
async function refreshAnalytics() {
  if (VIEW !== 'analytics') return;
  const rows = await call(window.api.analytics.list({ q: ANL_Q, year: ANL_YEAR, onlyLocal: ANL_LOCAL }));
  if (!rows || VIEW !== 'analytics') return;
  if (!drawAnalyticsList(rows)) renderAnalytics();
}
window.refreshAnalytics = refreshAnalytics;
function anlCancelSearch() { clearTimeout(window._anlT || undefined); window._anlT = null; }
window.anlCancelSearch = anlCancelSearch;
function analyticSource(a) {
  if (a.source_kind === 'периодика' && a.periodical_title) {
    return a.periodical_title + (a.issue ? ', бр. ' + a.issue : '') + (a.issue_date ? ' от ' + bg(a.issue_date) : '');
  }
  if (a.source_kind === 'книга' && a.book_title) {
    return authorTitleText(a.book_author, a.book_title) +
      (a.book_inv ? ' (инв. № ' + a.book_inv + ')' : '');
  }
  return a.source_text || '—';
}
function anlSearch(v) { ANL_Q = v; clearTimeout(window._anlT || undefined); window._anlT = setTimeout(refreshAnalytics, 300); }
window.anlSearch = anlSearch;
function anlYear(v) { ANL_YEAR = v; renderAnalytics(); }
window.anlYear = anlYear;
function anlLocal(v) { ANL_LOCAL = v; renderAnalytics(); }
window.anlLocal = anlLocal;

async function printAnalytics() {
  const rows = await call(window.api.analytics.list({ q: ANL_Q, year: ANL_YEAR, onlyLocal: ANL_LOCAL }));
  if (!rows || !rows.length) return toast('Няма записи за печат.', 'err');
  setPrintPage({ name: (ANL_YEAR ? `Аналитично описание ${ANL_YEAR} г.` : 'Аналитично описание'), landscape: false, margin: '16mm 14mm' });
  doPrint(`<div class="pdoc">${shead()}
    <h2 class="ptitle">АНАЛИТИЧНО ОПИСАНИЕ${ANL_YEAR ? ' — ' + esc(ANL_YEAR) + ' г.' : ''}${ANL_LOCAL ? ' (краеведски)' : ''}</h2>
    <!-- Разпечатката се прави от филтрирания списък, а излиза на бланка, със
         заглавие „АНАЛИТИЧНО ОПИСАНИЕ" и два реда за подпис. Обхватът се обявява
         винаги — включително когато е пълен, за да не се тълкува мълчанието. -->
    <div class="pmeta">${(ANL_Q || ANL_YEAR || ANL_LOCAL)
      ? `<b>Обхват:</b> ${[
          ANL_YEAR ? 'само ' + esc(ANL_YEAR) + ' г.' : 'всички години',
          ANL_LOCAL ? 'само краеведските описания' : '',
          ANL_Q ? 'само съдържащите „' + esc(ANL_Q) + '“' : ''
        ].filter(Boolean).join(', ')} — <b>${rows.length}</b> описания. Това НЕ е пълният списък.`
      : `Пълен списък — всички <b>${rows.length}</b> аналитични описания към ${bg(today())} г.`}</div>
    ${rows.map(a => `<div class="pentry" style="margin-bottom:8px">
      <b>${esc(a.title)}</b>${a.subtitle ? ' : ' + esc(a.subtitle) : ''}${a.year ? ' (' + esc(a.year) + ')' : ''}
      ${a.is_local ? ' <i>— краеведски</i>' : ''}
      ${a.author ? `<div style="font-size:10.5pt">${esc(a.author)}</div>` : ''}
      <div style="font-size:10.5pt">${esc(analyticSource(a))}${a.pages ? ', стр. ' + esc(a.pages) : ''}</div>
      ${/* УДК и ключовите думи се ВЪВЕЖДАТ в описанието, а не излизаха на хартия
            (v2.4.61). Указателят се дава на читателя и се праща на регионалната
            библиотека: УДК е реквизитът, по който материалът се подрежда
            тематично, а ключовите думи са единственият вход към краеведския
            масив по тема („носии“, „кооперация“), когато заглавието не я
            назовава. Без тях разпечатката е списък от заглавия, а не указател. */''}
      ${a.udk ? `<div style="font-size:10pt">УДК ${esc(a.udk)}</div>` : ''}
      ${a.keywords ? `<div style="font-size:10pt"><i>Ключови думи: ${esc(a.keywords)}</i></div>` : ''}
    </div>`).join('')}
    ${ssig(['Съставил: …………………', approverLine((SETTINGS_CACHE || {}).director_role || 'Председател', (SETTINGS_CACHE || {}).director, '')])}</div>`);
}
window.printAnalytics = printAnalytics;

/* Полето „Книга от фонда“ се попълва точно в записа, който links:search връща
   („инв. № 5 · Автор. Заглавие“). Дотук се попълваше „Автор. Заглавие“ — формат,
   който търсенето НИКОГА не връща, затова сравнението по-долу не намираше нищо и
   book_id се изпразваше само от докосване на полето: връзката към книгата се
   късаше мълчаливо при всяка редакция. Липсващ инв. № се пропуска — точно както
   го пропуска и COALESCE в самата заявка. */
function bookPickLabel(v) {
  if (!v || !v.book_id) return '';
  return (v.book_inv ? 'инв. № ' + v.book_inv + ' · ' : '') +
    (v.book_author ? v.book_author + '. ' : '') + (v.book_title || '');
}
// Сравнението е устойчиво на излишни интервали и на главни/малки букви —
// баркод четец и ръчно писане не дават един и същ низ до знак.
const bookPickKey = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
/* Представката „инв. №“ пред номера. Изразът е ЕДИН за цялата програма и се
   ползва и от панела „Свързани материали“ (src/views/links.js) — затова стои
   тук, на видно място, а не скрит в обработчика на полето. */
const ANL_INV_RE = /^инв\.\s*№\s*(\d+)/i;

async function analyticForm(id) {
  const [a, pers, sug] = await Promise.all([
    id ? call(window.api.analytics.get(id)) : null,
    call(window.api.periodicals.list()),
    loadAuthSuggest()
  ]);
  const v = /** @type {Partial<NonNullable<IpcData<'analytics:get'>>>} */ (a || { source_kind: 'периодика', is_local: 1, year: String(new Date().getFullYear()) });   // нов запис — само подразбиранията
  const perOpts = (pers || []).map(p => ({ v: p.id, t: p.title }));
  modal(id ? 'Редакция на описание' : 'Ново аналитично описание', `
    <form id="anlF" onsubmit="return false">
    <fieldset><legend>Статията</legend>
      <div class="grid g2">
        ${fld('Заглавие на статията', 'title', { val: v.title || '', req: 1 })}
        ${fld('Автор', 'author', { val: v.author || '', list: 'author' })}
      </div>
      <div class="grid g4">
        ${fld('Подзаглавие', 'subtitle', { val: v.subtitle || '' })}
        ${fld('Година', 'year', { val: v.year || '', hint: 'или „ок. 1930“ · при дата на броя — нейната година' })}
        ${fld('Страници', 'pages', { val: v.pages || '', hint: 'напр. „12 – 14“' })}
        ${fld('УДК', 'udk', { val: v.udk || '', list: 'udk' })}
      </div>
    </fieldset>
    <fieldset><legend>Източник</legend>
      ${fld('Вид източник', 'source_kind', { type: 'select', allowEmpty: false, val: v.source_kind,
        opts: ['периодика', 'книга', 'друго'] })}
      <div class="grid g3">
        ${fld('Периодично издание', 'periodical_id', { type: 'select', val: v.periodical_id,
          opts: perOpts, emptyLabel: '— изберете —' })}
        ${fld('Брой', 'issue', { val: v.issue || '' })}
        ${fld('Дата на броя', 'issue_date', { val: v.issue_date || '', type: 'date' })}
      </div>
      ${fld('Книга от фонда (инв. № или заглавие)', 'book_pick', { val: bookPickLabel(v),
        hint: 'попълва се само при вид „книга“ — изберете от списъка' , list: 'anlBooks' })}
      <input type="hidden" name="book_id" value="${esc(v.book_id || '')}">
      ${fld('Описание на източника със свободен текст', 'source_text', { val: v.source_text || '',
        hint: 'когато изданието не е във фонда — напр. „100 вести, бр. 145 от 12.07.2019“' })}
    </fieldset>
    <fieldset><legend>Съдържание</legend>
      <div class="grid g2">
        ${fld('Ключови думи', 'keywords', { val: v.keywords || '', list: 'keywords', hint: 'през запетая' })}
        ${fld('Забележка', 'note', { val: v.note || '' })}
      </div>
      ${fld('Анотация', 'annotation', { type: 'textarea', val: v.annotation || '', rows: 3 })}
      <label class="chk"><input type="checkbox" name="is_local" ${v.is_local ? 'checked' : ''}>
        <span>Краеведски материал — за селото, читалището или местни хора</span></label>
    </fieldset>
    </form>
    ${datalistsHtml(sug || {})}
    <datalist id="dl_anlBooks"></datalist>`,
    `<button class="btn" onclick="closeModal()">Отказ</button>
     <button class="btn pri" onclick="saveAnalytic(${id || 'null'})">Запиши</button>`);
  /* ГОДИНАТА СЛЕДВА ДАТАТА НА БРОЯ (v2.4.71, находка Д1). Формата предлага в
     „Година“ текущата година; дотук статия от брой от 31.12.2025, вписана през
     2026 г., оставаше с 2026 и влизаше в указателя под грешната година. Докато
     човекът не е писал в „Година“ сам, тя се води по датата на броя — видимо, в
     полето, с бележка до него. Ако я е писал и тя не съдържа годината на датата,
     бележката предупреждава още тук; отказът е в обработчика
     (handlers/analytics.js, checkAnalytic) — правилото е там. */
  const yEl = /** @type {HTMLInputElement} */ ($('#anlF [name=year]'));
  const dEl = /** @type {HTMLInputElement} */ ($('#anlF [name=issue_date]'));
  if (yEl && dEl) {
    const note = document.createElement('div');
    note.className = 'hint'; note.id = 'anlYearNote';
    yEl.insertAdjacentElement('afterend', note);
    const dy = () => String(dEl.value || '').slice(0, 4);
    // При редакция годината е „пипана“, освен ако вече съвпада с датата.
    let touched = !!(a && String(v.year || '').trim() && !(v.issue_date && String(v.year).trim() === String(v.issue_date).slice(0, 4)));
    yEl.addEventListener('input', () => { touched = true; note.textContent = ''; });
    dEl.addEventListener('change', () => {
      const y = dy();
      if (!/^\d{4}$/.test(y)) { note.textContent = ''; return; }
      if (!touched) {
        if (yEl.value.trim() !== y) {
          yEl.value = y;
          note.textContent = 'Годината е сменена на ' + y + ' — по датата на броя.';
        }
      } else if (!(yEl.value.match(/\d{3,4}/g) || /** @type {string[]} */ ([])).includes(y)) {
        note.textContent = 'Годината „' + yEl.value.trim() + '“ не отговаря на датата на броя (' + y + ' г.) — описанието няма да се запише, докато не ги съгласувате.';
      } else note.textContent = '';
    });
  }
  /* КОЙ СОЧИ КЪМ СТАТИЯТА (v2.4.71, находка Д9 — остатък от Л6). Персоналии и
     летописни записи, свързани с тази статия, се виждаха само от тяхната
     страна. Панелът е същият като в картона на книгата (src/views/links.js) и
     при липса на връзки не показва нищо. */
  if (id && typeof backlinksHtmlFor === 'function') {
    backlinksHtmlFor('статия', id).then(h => {
      const f = $('#anlF');
      if (f && h) f.insertAdjacentHTML('afterend', h);
    }).catch(err => console.error('Връзките към статията не се заредиха:', err));
  }
  // Списъкът с книги се пълни при писане, за да не се зареждат хиляди записи наведнъж.
  /* Одит v2.4.29: изборът от <datalist> слага в полето ЦЕЛИЯ етикет („инв. № 101 ·
     Автор. Заглавие“), а търсенето с този низ не намира нищо (LIKE по заглавие и
     автор) — book_id се изпразваше и „Книга от фонда“ никога не свързваше книга;
     при редакция едно докосване на полето късаше записаната връзка. Етикетите от
     последните търсения се помнят с id-то си, а самото търсене праща на базата
     инвентарния номер, когато полето започва с „инв. №“. */
  const bp = $('#anlF [name=book_pick]');
  const known = new Map(); // ключ на етикет → id
  if (v.book_id && bookPickLabel(v)) known.set(bookPickKey(bookPickLabel(v)), v.book_id);
  if (bp) bp.addEventListener('input', async () => {
    const q = bp.value.trim();
    const hidden = $('#anlF [name=book_id]');
    if (q.length < 2) { hidden.value = ''; return; }
    if (known.has(bookPickKey(q))) { hidden.value = known.get(bookPickKey(q)); return; }
    /* Представката „инв. №“ се маха и оттук нататък на канала се подава самият
       номер. Същият израз стои и в панела „Свързани материали“
       (src/views/links.js) — там го нямаше и „инв. № 2“, изписано точно както
       подсказва полето, не намираше нищо (v2.4.61).
       Самият канал links:search вече също разпознава представката и — което е
       по-важното — при чисто число търси ТОЧНО по инвентарен номер, вместо
       LIKE '%1%' по заглавието (което връщаше и „100% истина…“). */
    const m = ANL_INV_RE.exec(q);
    const found = await call(window.api.links.search({ kind: 'книга', q: m ? m[1] : q }));
    if (bp.value.trim() !== q) return; // междувременно е писано още — този отговор е стар
    const dl = $('#dl_anlBooks');
    if (dl) dl.innerHTML = (found || []).map(f => `<option value="${esc(f.label)}"></option>`).join('');
    (found || []).forEach(f => known.set(bookPickKey(f.label), f.id));
    const exact = (found || []).find(f => bookPickKey(f.label) === bookPickKey(q));
    hidden.value = exact ? exact.id : '';
  });
}
window.analyticForm = analyticForm;
async function saveAnalytic(id) {
  const missing = firstMissingRequired('#anlF');
  if (missing) return toast(missing + ' е задължително поле.', 'err');
  const d = formData('#anlF');
  delete d.book_pick;
  d.id = id;
  // Затваря се само при успех (v2.2.0) — иначе отказаният запис губеше цялото
  // аналитично описание, набирано на ръка от статията.
  const ok = id ? await call(window.api.analytics.update(d), 'Описанието е обновено.')
    : await call(window.api.analytics.create(d), 'Описанието е добавено.');
  if (ok === null) return;
  closeModal(); renderAnalytics(); markSaved();
}
window.saveAnalytic = saveAnalytic;
async function analyticDelete(id) {
  if (!await askConfirm('Изтриване на това аналитично описание?')) return;
  // v2.4.69 (Л13): вече изтритото описание е отказ — известието казва защо, а
  // указателят се пречертава и тогава, за да изчезне редът, който вече го няма.
  await call(window.api.analytics.delete(id), 'Описанието е изтрито.');
  renderAnalytics();
}
window.analyticDelete = analyticDelete;
