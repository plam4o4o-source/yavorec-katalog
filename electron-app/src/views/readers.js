/* ---------------- Читатели ---------------- */
let READERS_QUERY = '';
// Прозоречен рендер (Фаза 2) — виж коментара при BOOKS_PAGE_SIZE по-горе; същото
// съображение важи и за списъка с читатели при голяма библиотека.
const READERS_PAGE_SIZE = RENDER_PAGE_SIZE; // общият размер на порцията (core.js)
let READERS_RENDER_LIMIT = READERS_PAGE_SIZE;
/* Филтри по категория/статус (v1.70.0) — прилагат се НАД вече заредения/
   претърсен списък (window._READERS_LIST), без ново IPC — виж същия принцип
   при BOOKS_FILTER_* в books.js. */
let READERS_FILTER_CAT = '';
let READERS_FILTER_STATUS = '';
/* Филтър „без отбелязано съгласие“ (v2.4.65) — виж дългата бележка при
   readers:list в handlers/readers.js. Правилото живее в обработчика (списъкът е
   прозоречен и екранът вижда само изтеглената порция, тоест не може да филтрира
   достоверно); тук стои само огледалото му за случая, в който обработчикът върне
   МАСИВ — стар обработчик или тестов заместител. Двете проверки питат едно и
   също: липсващо съгласие по чл. 47, ал. 2 ИЛИ дете до 14 г. без съгласие на
   родител/настойник. */
let READERS_FILTER_CONSENT = '';
/* Филтър „дължима пререгистрация“ (v2.4.69, находка Г10). Таблото казва
   „Дължими пререгистрации (до 14 дни): N“ и числото водеше тук — в целия
   списък, без начин да се видят кои са тези N. Правилото е в обработчика
   (readers:list, REREG_DUE_SQL — дословно условието на таблото); тук е само
   огледалото за масив от стар обработчик. */
let READERS_FILTER_REREG = '';
let READERS_REREG_DUE = 0;
function readerReregDue(r) {
  if ((r.status || '') !== 'активен') return false;
  const base = r.re_registered_at || r.registered_at;
  if (!base || !/^\d{4}-\d{2}-\d{2}/.test(base)) return false;
  const d = new Date(String(base).slice(0, 10) + 'T12:00:00Z');
  d.setUTCFullYear(d.getUTCFullYear() + 1);
  const lim = new Date(today() + 'T12:00:00Z');
  lim.setUTCDate(lim.getUTCDate() + 14);
  return d.toISOString().slice(0, 10) <= lim.toISOString().slice(0, 10);
}
/* Филтър „навършили 14 г.“ / „деца без дата на раждане“ (v2.4.96, Н2; идеята —
   Koha 26.05, bug 41814). Категорията „дете до 14 г.“ дотук оставаше завинаги,
   а таблото и списъкът не казваха, че детето отдавна е пораснало. Правилото
   (коя дата на раждане е „навършил“, вкл. 29 февруари) е в обработчика —
   readers:list, TURNED14_SQL в handlers/readers.js, дословно условието на
   таблото; тук е само огледалото за масив от стар обработчик (полето `age14`,
   което обработчикът слага на всеки ред). */
let READERS_FILTER_AGE14 = '';
let READERS_TURNED14 = 0;
let READERS_CHILD_NOBIRTH = 0;
const READER_CHILD_CAT = 'дете до 14 г.';
function readerNoConsent(r) {
  if (!r.gdpr_consent) return 'чл. 47, ал. 2';
  if ((r.category || '') === READER_CHILD_CAT && !r.parent_consent) return 'родител/настойник';
  return '';
}
function readersFilterMatch(r) {
  if (READERS_FILTER_CAT && (r.category || '') !== READERS_FILTER_CAT) return false;
  if (READERS_FILTER_STATUS && (r.status || '') !== READERS_FILTER_STATUS) return false;
  if (READERS_FILTER_CONSENT === 'no' && !readerNoConsent(r)) return false;
  if (READERS_FILTER_CONSENT === 'yes' && readerNoConsent(r)) return false;
  if (READERS_FILTER_REREG === 'due' && !readerReregDue(r)) return false;
  if (READERS_FILTER_AGE14 && r.age14 !== READERS_FILTER_AGE14) return false;
  return true;
}
function readersRowsHtml(shown) {
  return shown.length ? shown.map(r => `
    <tr data-id="${r.id}"><td>${esc(r.name)}${r.alert_note
      /* Вложеният низ е с ОБРАТНИ апострофи: в единични кавички „${…}“ се
         изписваше буквално и подсказката гласеше „${esc(r.alert_note)}“ —
         библиотекарката виждаше кода вместо самата бележка, а значката казва
         само „бележка“, тоест текстът ѝ не се виждаше никъде в списъка. */
      ? ` <span class="badge w" title="${esc(r.alert_note)}">бележка</span>` : ''}${readerNoConsent(r)
      /* ЕТИКЕТ „БЕЗ СЪГЛАСИЕ“ (v2.4.65). Дотук липсващото съгласие се виждаше
         само на гишето, при опит за заемане, с читателя пред библиотекарката — и
         то по един читател. Етикетът казва и КОЕ съгласие липсва: по чл. 47,
         ал. 2 (самият ползвател) или на родител/настойник (дете до 14 г.) —
         двете се отбелязват от различни хора и с различни дати. */
      ? ` <span class="badge warn" title="Заемане не се допуска, докато съгласието не бъде отбелязано в картона">без съгласие: ${esc(readerNoConsent(r))}</span>` : ''}${r.age14 === 'turned'
      /* Н2 (v2.4.96): детето вече е навършило 14 г. — смяната е в картона. */
      ? ` <span class="badge w" title="Категорията е „${esc(READER_CHILD_CAT)}“, а по датата на раждане читателят вече е навършил 14 г. Отворете „Редакция“ → „Смени категорията“.">навършил 14 г.</span>`
      /* Децата без дата на раждане НЕ получават етикет на всеки ред: в библиотека,
         която никога не е вписвала дата на раждане, това биха били всички деца.
         Броят им стои над списъка, а филтърът „деца без дата на раждане“ ги дава. */
      : ''}</td>
      <td class="num">${esc(r.phone || '')}</td><td class="num">${esc(r.card_no || '')}</td>
      <td>${esc(r.category || '')}</td><td><span class="badge ${r.status === 'активен' ? 'ok' : 'warn'}">${esc(r.status || '')}</span></td>
      <td class="num">${r.open_loans == null ? '' : `<span class="loansCnt ${r.overdue_loans ? 'warn' : ''}" title="${r.overdue_loans
        ? pl(r.overdue_loans, 'просрочен документ', 'просрочени документа') + ' от ' + r.open_loans + ' заети'
        : (r.open_loans ? pl(r.open_loans, 'зает документ', 'заети документа') : 'няма заети документи')}">${r.open_loans}${r.overdue_loans ? ' !' : ''}</span>`}</td>
      ${/* Две действия на реда, останалите — в менюто „⋯“ (v2.4.50). Дотук
            шестте бутона на ред правеха 54 бутона на екран, а най-видното нещо
            на всеки ред беше червеното „Изтрий“. Остават заемането (заради
            което се отваря този списък) и редакцията; печатът, сметката и
            изтриването се ползват по-рядко. */''}
      <td class="actsCell"><div class="rowActs"><button class="btn sm pri" onclick="CIRC.readerId=${r.id};CIRC.mode='out';location.hash='#circ'" title="Отваря гишето с този читател">Заемане</button>
          <button class="btn sm" onclick="readerForm(${r.id})">Редакция</button>
          <button class="btn sm rowMore" onclick="rowMenu(this)" aria-haspopup="menu" aria-expanded="false"
            title="Още действия за ${esc(r.name || 'читателя')}" aria-label="Още действия за ${esc(r.name || 'читателя')}">⋯</button>
          <div class="rowMoreItems">
            <button class="btn" onclick="printReaderCard(${r.id})">Картон</button>
            <button class="btn" onclick="printCardOne(${r.id})" title="Печат на читателската карта само на този читател">Читателска карта</button>
            <button class="btn" onclick="accountModal(${r.id})">Сметка</button>
            <button class="btn dgr" onclick="deleteReader(${r.id})">Изтрий</button>
          </div></div></td></tr>`).join('')
    : `<tr><td colspan="7" class="empty">Няма намерени читатели.</td></tr>`;
}
function readersMoreHtml(more, total) {
  return more > 0 ? `<button class="btn" onclick="readersMore()">Покажи още (${more} от общо ${total})</button>` : '';
}
/* „Покажи още“ разширява прозореца на вече изтегления window._READERS_LIST,
   без нова обиколка по IPC — виж същия коментар при renderBooksBody() в books.js.
   v2.3.0: append=true добавя САМО новата порция през paintRowWindow() в core.js,
   вместо да презаписва целия <tbody> — същият квадратичен модел като в „Книги“,
   тук при 3 000 читатели. Търсене/филтър остават пълен рендер. */
let READERS_PAINTED = 0;
/* v2.4.31 (производителност): порциите идват от базата — readers:list(query, null,
   { offset, limit, cat, status }) → { rows, total }; филтрите по категория и
   състояние също. При масив от обработчика (стар обработчик, тестов заместител)
   изгледът работи както досега — целият списък в паметта. */
let READERS_WINDOWED = false;
let READERS_TOTAL = 0;
let READERS_REQ = 0; // пореден номер на пълното зареждане (търсене)
let READERS_GEN = 0; // поколение на списъка — „Покажи още“ долепя само към същия списък
/* Броят на всички читатели без отбелязано съгласие — идва с всяка страница от
   readers:list (v2.4.65) и е числото в предупреждението над списъка. */
let READERS_NO_CONSENT = 0;
/** Като booksFetch: целият списък (`all`) или прозорец (`rows`, `total`).
    @returns {Promise<{ all?: ReaderListRow[], rows?: ReaderListRow[], total?: number } | null>} */
async function readersFetch(offset, limit) {
  const res = await call(window.api.readers.list(READERS_QUERY, null,
    { offset, limit: Math.min(limit || READERS_PAGE_SIZE, 2000), cat: READERS_FILTER_CAT || '',
      status: READERS_FILTER_STATUS || '', consent: /** @type {'' | 'no' | 'yes'} */ (READERS_FILTER_CONSENT || ''),
      rereg: /** @type {'' | 'due'} */ (READERS_FILTER_REREG || ''),
      age14: /** @type {'' | 'turned' | 'nobirth'} */ (READERS_FILTER_AGE14 || '') }));
  if (!res) return null;
  if (Array.isArray(res)) {
    READERS_WINDOWED = false;
    READERS_NO_CONSENT = res.filter(readerNoConsent).length;
    READERS_REREG_DUE = res.filter(readerReregDue).length;
    READERS_TURNED14 = res.filter(r => r.age14 === 'turned').length;
    READERS_CHILD_NOBIRTH = res.filter(r => r.age14 === 'nobirth').length;
    return { all: res };
  }
  READERS_WINDOWED = true; READERS_TOTAL = res.total || 0;
  READERS_NO_CONSENT = Number(res.noConsent) || 0;
  READERS_REREG_DUE = Number(res.reregDue) || 0;
  READERS_TURNED14 = Number(res.turned14) || 0;
  READERS_CHILD_NOBIRTH = Number(res.childNoBirth) || 0;
  return res;
}
let READERS_MORE_PENDING = false;
async function readersMore() {
  if (!READERS_WINDOWED) { READERS_RENDER_LIMIT += READERS_PAGE_SIZE; renderReadersBody(true); return; }
  // Предпазител срещу двоен клик — виж идентичната бележка при booksMore() в books.js.
  if (READERS_MORE_PENDING) return;
  READERS_MORE_PENDING = true;
  try {
    const gen = READERS_GEN;
    const loaded = (window._READERS_LIST || []).length;
    const res = await readersFetch(loaded, READERS_PAGE_SIZE);
    if (!res || gen !== READERS_GEN) return; // междувременно търсене/филтър е подменил списъка
    window._READERS_LIST = (window._READERS_LIST || []).concat(res.all ? res.all.slice(loaded) : res.rows || []);
    READERS_RENDER_LIMIT = Math.max(READERS_RENDER_LIMIT, window._READERS_LIST.length);
    renderReadersBody(true);
  } finally {
    READERS_MORE_PENDING = false;
  }
}
window.readersMore = readersMore;
function readersFilterChanged() {
  READERS_RENDER_LIMIT = READERS_PAGE_SIZE;
  if (READERS_WINDOWED) return refreshReadersList();
  renderReadersBody();
  return undefined; // и двата пътя казват какво връщат (noImplicitReturns)
}
window.readersFilterChanged = readersFilterChanged;
/* Смяната на филтъра по СЪГЛАСИЕ пречертава целия раздел, а не само тялото на
   таблицата (v2.4.65): предупреждението над списъка („N читатели нямат
   отбелязано съгласие…“ / „Показани са само…“) зависи точно от него, а
   readersFilterChanged() пипа само <tbody> и лентата под него — тоест кутията
   щеше да продължи да казва „Покажи ги“, след като те вече са показани. */
function readersConsentFilter(v) {
  READERS_FILTER_CONSENT = v || '';
  READERS_RENDER_LIMIT = READERS_PAGE_SIZE;
  return renderReaders();
}
window.readersConsentFilter = readersConsentFilter;
/* Като филтъра по съгласие: пречертава целия раздел, защото бележката над
   списъка („Показани са само дължимите…“) зависи от него. */
function readersReregFilter(v) {
  READERS_FILTER_REREG = v || '';
  READERS_RENDER_LIMIT = READERS_PAGE_SIZE;
  return renderReaders();
}
window.readersReregFilter = readersReregFilter;
/* Н2 (v2.4.96): като филтъра по пререгистрация — бележката над списъка зависи
   от него, затова се пречертава целият раздел. */
function readersAge14Filter(v) {
  READERS_FILTER_AGE14 = v || '';
  READERS_RENDER_LIMIT = READERS_PAGE_SIZE;
  return renderReaders();
}
window.readersAge14Filter = readersAge14Filter;
function renderReadersBody(append) {
  const readers = READERS_WINDOWED ? (window._READERS_LIST || []) : (window._READERS_LIST || []).filter(readersFilterMatch);
  /* total — за тавана на общия брой изчертани редове (RENDER_MAX_ROWS в core.js,
     v2.4.64): в прозоречен режим `readers` са само изтеглените дотук порции. */
  READERS_PAINTED = paintRowWindow({
    body: '#rBody', bar: '#rMore', rows: readers, limit: READERS_WINDOWED ? readers.length : READERS_RENDER_LIMIT,
    total: READERS_WINDOWED ? READERS_TOTAL : readers.length,
    painted: append ? READERS_PAINTED : 0,
    rowsHtml: readersRowsHtml,
    moreHtml: READERS_WINDOWED ? () => readersMoreHtml(READERS_TOTAL - readers.length, READERS_TOTAL) : readersMoreHtml
  });
}
window.renderReadersBody = renderReadersBody;
/* Ново търсене: списъкът се тегли наново (търсенето е сървърно), но се пипат
   САМО тялото на таблицата и лентата под нея — полето #rSearch НЕ се пресъздава.
   Дотогава debounce-ът викаше цялата renderReaders() и подменяше #view заедно с
   полето: при пауза над 300 ms по време на писане фокусът изчезваше и следващите
   знаци отиваха в нищото (виж същия модел в inv-book.js). */
async function refreshReadersList() {
  const req = ++READERS_REQ;
  const res = await readersFetch(0, READERS_RENDER_LIMIT);
  if (!res || req !== READERS_REQ) return;
  window._READERS_LIST = res.all || res.rows || [];   // едното е винаги налице
  READERS_GEN++;
  renderReadersBody();
}
window.refreshReadersList = refreshReadersList;
async function renderReaders() {
  ++READERS_REQ; // пълният рендер не се отказва при по-нова заявка (виж renderBooks)
  const [res, searchSuggest] = await Promise.all([
    readersFetch(0, READERS_RENDER_LIMIT), call(window.api.searchHistory.suggest('readers'))
  ]);
  if (!res) return;
  const readers = res.all || res.rows || [];   // едното е винаги налице
  window._READERS_LIST = readers;
  READERS_GEN++;
  const filtered = READERS_WINDOWED ? readers : readers.filter(readersFilterMatch);
  /* Същият таван като в paintRowWindow (RENDER_MAX_ROWS, core.js, v2.4.64) —
     тялото тук се сглобява направо в #view и не минава през общата машинка. */
  const shown = (READERS_WINDOWED ? readers : filtered.slice(0, READERS_RENDER_LIMIT)).slice(0, RENDER_MAX_ROWS);
  const total = READERS_WINDOWED ? READERS_TOTAL : filtered.length;
  const more = total - shown.length;
  $('#view').innerHTML = `
    <div class="toolbar">
      <input type="search" id="rSearch" list="dl_searchReaders" placeholder="Търсене по име, телефон или № карта…" value="${esc(READERS_QUERY)}">
      ${/* Основното действие стои ВЕДНАГА след търсенето и в двата регистъра
            (v2.4.50). Дотук беше последно в лентата: в „Книги“ лентата се
            пренасяше и „+ Нова книга“ оставаше само̀ на втори ред, а в
            „Читатели“ стоеше между филтрите — едно и също нещо на две места. */''}
      <button class="btn pri" onclick="readerForm()">+ Нов читател</button>
      <select id="rCatFilter" onchange="READERS_FILTER_CAT=this.value;readersFilterChanged()" aria-label="Филтър по категория" title="Филтър по категория">
        <option value="">— всички категории —</option>
        ${KATEG.map(k => `<option value="${esc(k)}" ${READERS_FILTER_CAT === k ? 'selected' : ''}>${esc(k)}</option>`).join('')}
      </select>
      <select id="rStatusFilter" onchange="READERS_FILTER_STATUS=this.value;readersFilterChanged()" aria-label="Филтър по състояние" title="Филтър по състояние">
        <option value="">— всички —</option>
        <option value="активен" ${READERS_FILTER_STATUS === 'активен' ? 'selected' : ''}>активен</option>
        <option value="прекратен" ${READERS_FILTER_STATUS === 'прекратен' ? 'selected' : ''}>прекратен</option>
      </select>
      ${/* v2.4.65 — виж дългата бележка при readers:list в handlers/readers.js:
            без този филтър заварените читатели без отбелязано съгласие можеха да
            се намерят само по един, на гишето, при отказано заемане. */''}
      <select id="rConsentFilter" onchange="readersConsentFilter(this.value)" aria-label="Филтър по съгласие по чл. 47, ал. 2 / на родител" title="Филтър по съгласие по чл. 47, ал. 2 / на родител">
        <option value="">— съгласие: всички —</option>
        <option value="no" ${READERS_FILTER_CONSENT === 'no' ? 'selected' : ''}>без отбелязано съгласие</option>
        <option value="yes" ${READERS_FILTER_CONSENT === 'yes' ? 'selected' : ''}>с отбелязано съгласие</option>
      </select>
      <select id="rReregFilter" onchange="readersReregFilter(this.value)" aria-label="Филтър по пререгистрация — както „Дължими пререгистрации“ на таблото" title="Филтър по пререгистрация — както „Дължими пререгистрации“ на таблото">
        <option value="">— пререгистрация: всички —</option>
        <option value="due" ${READERS_FILTER_REREG === 'due' ? 'selected' : ''}>дължима пререгистрация (до 14 дни)</option>
      </select>
      <select id="rAge14Filter" onchange="readersAge14Filter(this.value)" aria-label="Филтър по възраст — деца, навършили 14 г." title="Филтър по възраст — деца, навършили 14 г. (както „Навършили 14 г.“ на таблото)">
        <option value="">— възраст: всички —</option>
        <option value="turned" ${READERS_FILTER_AGE14 === 'turned' ? 'selected' : ''}>навършили 14 г. (в категория „дете до 14 г.“)</option>
        <option value="nobirth" ${READERS_FILTER_AGE14 === 'nobirth' ? 'selected' : ''}>деца без дата на раждане</option>
      </select>
      <button class="btn" onclick="exportReadersCsv()">Извеждане в CSV</button>
    </div>
    ${/* ЗАВАРЕНИТЕ БЕЗ СЪГЛАСИЕ СЕ КАЗВАТ НАВЕДНЪЖ (v2.4.65). В проба със
          заварена база това са 120 от 125 читатели: всеки от тях спира гишето, а
          дотук библиотекарката научаваше за тях по един, с читателя пред себе
          си. Предупреждението назовава ИЗХОДА — филтъра, картона и датата на
          подписа — а не само проблема. Програмата нарочно НЕ вдига съгласието
          сама: съгласието е подпис на човек, не настройка. */''}
    ${READERS_NO_CONSENT > 0 && READERS_FILTER_CONSENT !== 'no' ? `<div class="note w">
      ⚠️ <b>${READERS_NO_CONSENT}</b> ${READERS_NO_CONSENT === 1 ? 'читател няма' : 'читатели нямат'}
      отбелязано съгласие по <b>чл. 47, ал. 2</b> (а за деца до 14 г. — на родител/настойник) и
      ${READERS_NO_CONSENT === 1 ? 'не може' : 'не могат'} да заемат документи.
      Обикновено това са картоните отпреди обновяването и внесените от стара програма.
      Отворете картона на всеки, отбележете съгласието и <b>впишете датата, на която ползвателят се е
      подписал</b> на читателския си картон — не днешната.
      <button class="btn sm" style="margin-left:8px" onclick="readersConsentFilter('no')">Покажи ги</button>
    </div>` : ''}
    ${READERS_FILTER_REREG === 'due' ? `<div class="note w">
      Показани са само активните читатели с дължима пререгистрация — година от последното записване
      или пререгистрация, изтекла или изтичаща до 14 дни (${READERS_REREG_DUE} общо; същото число като на таблото).
      Пререгистрацията се вписва в картона, в полето „Пререгистрация“.
      <button class="btn sm" style="margin-left:8px" onclick="readersReregFilter('')">Покажи всички</button>
    </div>` : ''}
    ${/* Н2 (v2.4.96): децата, навършили 14 г., се казват наведнъж, с изхода —
          картона и „Смени категорията“; категорията НЕ се сменя сама, защото
          смяната носи решения за съгласието и онлайн достъпа. Децата без дата на
          раждане се казват отделно: за тях не може да се знае. */''}
    ${READERS_FILTER_AGE14 === 'turned' ? `<div class="note w">
      Показани са само читателите в категория „${esc(READER_CHILD_CAT)}“, които по датата на раждане вече са навършили
      14 г. (${READERS_TURNED14} общо; същото число като на таблото). Отворете картона („Редакция“) и натиснете
      „Смени категорията“ — от 14 г. съгласието за личните данни и за онлайн достъпа се дава от самия читател.
      <button class="btn sm" style="margin-left:8px" onclick="readersAge14Filter('')">Покажи всички</button>
    </div>` : READERS_FILTER_AGE14 === 'nobirth' ? `<div class="note w">
      Показани са само децата без дата на раждане (${READERS_CHILD_NOBIRTH} общо) — за тях не може да се провери дали са
      навършили 14 г. Впишете датата на раждане в картона („Редакция“).
      <button class="btn sm" style="margin-left:8px" onclick="readersAge14Filter('')">Покажи всички</button>
    </div>` : (READERS_TURNED14 || READERS_CHILD_NOBIRTH) ? `<div class="note">
      ${READERS_TURNED14 ? `<b>${READERS_TURNED14}</b> ${READERS_TURNED14 === 1 ? 'читател' : 'читатели'} в категория
        „${esc(READER_CHILD_CAT)}“ вече ${READERS_TURNED14 === 1 ? 'е навършил' : 'са навършили'} 14 г. — категорията не се
        сменя сама. <button class="btn sm" style="margin-left:4px" onclick="readersAge14Filter('turned')">Покажи навършилите</button>` : ''}
      ${READERS_CHILD_NOBIRTH ? `${READERS_TURNED14 ? '<br>' : ''}${READERS_CHILD_NOBIRTH === 1 ? '1 дете' : READERS_CHILD_NOBIRTH + ' деца'}
        без дата на раждане — не може да се провери.
        <button class="btn sm" style="margin-left:4px" onclick="readersAge14Filter('nobirth')">Покажи ги</button>` : ''}
    </div>` : ''}
    ${READERS_FILTER_CONSENT === 'no' ? `<div class="note w">
      Показани са само читателите без отбелязано съгласие (${READERS_NO_CONSENT} общо).
      <button class="btn sm" style="margin-left:8px" onclick="readersConsentFilter('')">Покажи всички</button>
    </div>` : ''}
    <div class="wrap"><table class="ledger readersTable">
      ${/* Заглавната клетка на колоната с действията носи същия клас `actsCell`
            като клетките под нея (одит v2.4.56). Без него тя е обикновена <th>:
            когато таблицата все пак се превърти настрани, залепените клетки с
            копчетата стоят на място, а празната заглавна клетка над тях отплува
            вляво и горният ред се разминава с тялото. Класът е и мястото, от
            което style.css хваща `th.actsCell` за фона и слоя (z-index) —
            заглавният ред трябва да е НАД тялото, иначе първият ред минава
            върху него при вертикално превъртане. */''}
      <thead><tr><th>Име</th><th>Телефон</th><th>Карта №</th><th>Категория</th><th>Състояние</th><th title="Заети документи в момента; „!“ — има просрочени">Заети</th><th class="actsCell"><span class="vh">Действия</span></th></tr></thead>
      <tbody id="rBody">${readersRowsHtml(shown)}</tbody>
    </table></div>
    <div class="toolbar" id="rMore" style="justify-content:center">${
      more > 0 && shown.length >= RENDER_MAX_ROWS ? renderCapHtml(shown.length, total) : readersMoreHtml(more, total)}</div>
    ${searchListDatalist('dl_searchReaders', searchSuggest)}`;
  // Таблицата е изчертана направо в #view — броячът трябва да съответства, за да
  // може следващото „Покажи още“ само да ДОБАВИ порция (виж renderReadersBody).
  READERS_PAINTED = shown.length;
  $('#rSearch').addEventListener('input', debounce(e => { READERS_QUERY = e.target.value; READERS_RENDER_LIMIT = READERS_PAGE_SIZE; refreshReadersList(); }, 300));
  $('#rSearch').addEventListener('change', e => logSearchHistory('readers', e.target.value));
}
async function exportReadersCsv() {
  const path = await call(window.api.readers.exportCsv());
  if (path) toast('Списъкът с читателите е записан в ' + path, 'ok');
}
window.exportReadersCsv = exportReadersCsv;
const GUARANTOR_CATS = ['дете до 14 г.']; // категории, за които се иска гарант (родител/настойник)
async function readerForm(id) {
  const [r, pdp, online] = await Promise.all([
    id ? call(window.api.readers.get(id)) : Promise.resolve(null),
    call(window.api.pdp.status()),
    /* v2.4.76: блокът „Онлайн достъп“ се показва САМО при активиран онлайн
       достъп (online:status → activated:true); за всяка друга библиотека
       формата е същата като досега. */
    call(window.api.online.status())
  ]);
  const v = /** @type {Partial<NonNullable<typeof r>>} */ (r || { registered_at: today(), category: 'възрастен', status: 'активен' });   // нов читател — подразбиранията
  const needsGuarantor = GUARANTOR_CATS.includes(v.category || '');
  // ЕГН/№ ЛК се показват само за четене, докато защитата е зададена, но
  // заключена в тази сесия — самата стойност идва вече като „Защитени данни“
  // от readers:get. Важи само при РЕДАКЦИЯ на съществуващ читател: при нов
  // читател без предишна стойност полетата остават активни (main.js отказва
  // запис с ЕГН, докато не отключите защитата).
  const pdpLocked = !!(id && pdp && pdp.configured && !pdp.unlocked);
  modal(id ? 'Читател ' + (v.card_no || '') : 'Записване на читател', `
    ${/* ДЕТЕ, НАВЪРШИЛО 14 Г. (v2.4.96, Н2; Koha 26.05 bug 41814, 26.11 bug 42112).
          Картонът казва какво е станало и предлага смяната — с отделен прозорец,
          който назовава всяко последствие, и с изрично потвърждение. Правилото
          (кой е „навършил“) идва от обработчика (`age14` в readers:get). */''}
    ${id && v.age14 === 'turned' ? `<div class="note w" id="age14Note" style="margin-top:0">
      <b>Навършил(а) 14 г.</b> на ${bg(v.turned14On || '')}, а категорията е „${esc(READER_CHILD_CAT)}“. От 14 години
      съгласието за обработване на личните данни и за онлайн достъпа се дава от самия читател, а не от родителя.
      Категорията не се сменя сама.
      <button type="button" class="btn sm" style="margin-left:8px" onclick="readerAge14Dialog(${id})">Смени категорията</button>
    </div>` : id && v.age14 === 'nobirth' ? `<div class="note" id="age14Note" style="margin-top:0">
      Категория „${esc(READER_CHILD_CAT)}“ без дата на раждане — не може да се провери дали читателят е навършил 14 г.
      Впишете датата на раждане по-долу.</div>` : ''}
    <form id="readerF" onsubmit="return false">
    <fieldset><legend>Лични данни — чл. 42, ал. 3</legend>
      ${fld('Име и фамилия', 'name', { val: v.name || '', req: 1 })}
      ${pdpLocked ? `<div class="note w" style="margin:0 0 8px">🔒 ЕГН и № ЛК са защитени с парола —
        отключете защитата от „Настройки“, за да ги видите или редактирате.</div>` : ''}
      <div class="grid g3">
        ${fld('ЕГН', 'egn', { val: v.egn || '', disabled: pdpLocked })}
        ${fld('Л.К. номер', 'id_card_no', { val: v.id_card_no || '', disabled: pdpLocked })}
        ${fld('Л.К. издадена на', 'id_card_date', { val: v.id_card_date || '', type: 'date' })}
      </div>
      <!-- Одит v2.4.16: чл. 42, ал. 3 изброява „номер, дата и МЕСТОИЗДАВАНЕ на
           личната карта“. Колоната id_card_issuer съществува в базата, одитната
           следа я показва с етикет, читателската карта я ПЕЧАТА — а формата
           нямаше поле за нея, тоест на всеки отпечатан картон стоеше многоточие
           на място, което наредбата изисква попълнено. -->
      ${fld('Л.К. издадена от', 'id_card_issuer', { val: v.id_card_issuer || '', hint: 'МВР — гр. …' })}
      ${fld('Постоянен адрес', 'address', { val: v.address || '' })}
      ${fld('Адрес по местоживеене', 'address2', { val: v.address2 || '', hint: 'ако съвпада с постоянния — оставете празно' })}
      <div class="grid g3">
        ${fld('Телефон', 'phone', { val: v.phone || '' })}
        ${fld('Имейл', 'email', { val: v.email || '', type: 'email' })}
        ${fld('Дата на раждане', 'birth_date', { val: v.birth_date || '', type: 'date' })}
      </div>
    </fieldset>
    <fieldset><legend>Регистрация</legend>
      <div class="grid g4">
        ${fld('Читателска карта №', 'card_no', { val: v.card_no || '', hint: 'използва се като баркод' })}
        ${fld('Категория', 'category', { type: 'select', opts: KATEG, val: v.category, onchange: 'readerCategoryChange(this)' })}
        ${fld('Дата на записване', 'registered_at', { val: v.registered_at, type: 'date' })}
        ${fld('Пререгистрация', 're_registered_at', { val: v.re_registered_at || '', type: 'date' })}
      </div>
      <div class="grid g2">
        ${fld('Състояние', 'status', { type: 'select', opts: ['активен', 'прекратен'], val: v.status, allowEmpty: false })}
        ${fld('Забележка', 'note', { val: v.note || '' })}
      </div>
      ${fld('Бележка при заемане', 'alert_note', { val: v.alert_note || '', type: 'textarea', rows: 2,
        hint: 'изскача открояващо се, щом читателят бъде избран в „Заемане и връщане" — напр. „носи още старата книга на брат си"' })}
      ${fld('Ползвателят е запознат с правилата за обслужване (чл. 47, ал. 2) и е дал съгласие за обработване на лични данни.',
        'gdpr_consent', { type: 'checkbox', val: v.gdpr_consent })}
      ${/* ПОЛЕ ЗА ДАТАТА НА ПОДПИСА (v2.4.65).
            Дотук датата се записваше автоматично — днешната — и това е вярно за
            нов читател, който се подписва пред библиотекарката. За ЗАВАРЕНИТЕ е
            грешно, а те са мнозинството: картон, подписан през 2019 г., получаваше
            2026 г. Отметката без вярна дата не е доказателство при проверка по
            ЗЗЛД/ОРЗД — там се сверява точно тя, с подписания картон. Празно поле
            при нов читател значи „днес“; обработчикът отказва бъдеща дата. */''}
      ${fld('Дата на подписа (съгласие по чл. 47, ал. 2)', 'gdpr_consent_date',
        { val: v.gdpr_consent_date || '', type: 'date',
          hint: 'денят, на който ползвателят се е подписал на читателския си картон — за заварен читател впишете старата дата; празно = днес' })}
      ${fld('За читатели под 14 г. — налице е съгласие на родител/настойник.',
        'parent_consent', { type: 'checkbox', val: v.parent_consent })}
      ${fld('Дата на подписа на родител/настойник', 'parent_consent_date',
        { val: v.parent_consent_date || '', type: 'date',
          hint: 'денят, на който родителят/настойникът се е подписал; празно = днес' })}
      ${v.suspended_until && v.suspended_until > today() ? `
        <div class="note w" style="margin-top:10px">⛔ Заемането е преустановено до <b>${bg(v.suspended_until)}</b>
        (наказание за просрочени връщания).
        <button type="button" class="btn sm" style="margin-left:8px" onclick="clearSuspension(${id})">Снеми наказанието</button></div>` : ''}
    </fieldset>
    <fieldset id="guarantorFs" style="${needsGuarantor ? '' : 'display:none'}">
      <legend>Родител / настойник (гарант)</legend>
      <div class="note" style="margin-top:0">За читатели под 14 г. отговорността за връщане на заетите документи и
      контактът при просрочие са на родителя/настойника, не на детето.</div>
      <div class="grid g3">
        ${fld('Име на родител/настойник', 'guarantor_name', { val: v.guarantor_name || '' })}
        ${fld('Отношение', 'guarantor_relation', { type: 'select', opts: ['родител', 'настойник', 'друго'], val: v.guarantor_relation || 'родител' })}
        ${fld('Телефон на родител/настойник', 'guarantor_phone', { val: v.guarantor_phone || '' })}
      </div>
    </fieldset>
    </form>
    ${online && online.activated ? onlineReaderBlockHtml(id, v) : ''}
    ${online && online.activated && id ? '<fieldset id="onlineMsgFs"><legend>Съобщения до читателя</legend><div class="hint">Зареждане…</div></fieldset>' : ''}`,
    `<button class="btn" onclick="closeModal()">Отказ</button>
     ${id ? `<button class="btn" onclick="readerFormToAccount(${id})">Сметка</button>` : ''}
     ${/* „ПРАВО ДА БЪДА ЗАБРАВЕН“ — ОТ КАРТОНА НА ЧОВЕКА (v2.4.65).
           Изтриването на читател се отказва, докато има история (и съветва
           „прекратен“ + „Анонимизиране“), а анонимизирането работи по ГОДИНИ
           назад — тоест за конкретен човек, поискал заличаване на данните си,
           път нямаше изобщо. gdpr:forgetReader заличава личните му данни от
           картона И от одитната следа, като пази статистиката.
           ЗАЩО ТУК, А НЕ В МЕНЮТО „⋯“ НА РЕДА. Действието е необратимо и пипа
           одитната следа; мястото му е зад отварянето на картона, при който
           библиотекарката вече вижда чий е, а не на едно натискане от списъка.
           v2.4.50 свали от реда шестте копчета точно по тази причина — редът не
           е място за опасни действия.
           Каналът се прави в handlers/gdpr.js (чужд файл за този кръг); ако още
           не е регистриран, бутонът казва точно това, вместо да мълчи. */''}
     ${id ? `<button class="btn dgr" onclick="forgetReader(${id})"
       title="Заличава личните данни на читателя по негово искане (ОРЗД), като запазва статистиката">Забрави (ОРЗД)</button>` : ''}
     <button class="btn pri" onclick="saveReader(${id || 'null'})">Запиши</button>`);
  if (id) {
    const f = $('#readerF');
    f.dataset.id = id;
    // Категорията при отварянето — виж readerCategoryChange и saveReader (v2.4.96).
    f.dataset.cat = String(v.category || '');
    // Отпечатъкът на реда към момента на отварянето — виж saveReader по-долу.
    if (r && r._rev) f.dataset.rev = r._rev;
    f.dataset.snapshot = JSON.stringify(formData('#readerF'));
    if (online && online.activated && r) await onlineMessagesRefresh(id, r);
  }
}
/* ---------------- Онлайн достъп (мобилно приложение), v2.4.76 ----------------
   Блокът стои ИЗВЪН <form id="readerF">: съгласието и ПИН-ът се записват веднага
   през своите канали (online:*), а не със „Запиши“ на картона — така не влизат
   във formData() на readers:update и в отпечатъка за „променен междувременно“.
   За нов читател (без id) само се казва, че първо трябва да бъде записан. */
function onlineReaderBlockHtml(id, v) {
  if (!id) {
    return `<fieldset id="onlineFs"><legend>Онлайн достъп (мобилно приложение)</legend>
      <div class="hint">Съгласието за онлайн достъп и ПИН кодът се задават, след като читателят бъде записан.</div></fieldset>`;
  }
  const hasPin = !!v.online_pin_hash;
  return `<fieldset id="onlineFs"><legend>Онлайн достъп (мобилно приложение)</legend>
    <div class="hint" style="margin-bottom:6px">Читателят влиза в приложението с номера на картата си и 6-цифрен ПИН
      и вижда само своите отворени заемания и срока на картата си. Нужно е <b>отделно съгласие</b> (към общото по чл. 47,
      ал. 2); записва се веднага, без „Запиши“.</div>
    <div class="grid g2">
      <label class="chk"><input type="checkbox" id="onlineConsentCb" ${v.online_consent ? 'checked' : ''}
        onchange="onlineConsentToggle(${id}, this.checked)"><span>Читателят е дал съгласие данните му за заеманията да се показват в мобилното приложение.</span></label>
      ${fld('Дата на съгласието за онлайн достъп', 'online_consent_date',
        { val: v.online_consent_date || '', type: 'date', hint: 'празно = днес' })}
    </div>
    <div class="hint" id="onlinePinState">${hasPin
      ? 'ПИН: издаден на ' + bg(v.online_pin_set_at || '') + '. При забравен ПИН издайте нов — старият спира да важи.'
      : 'ПИН: не е издаден.'}</div>
    <div class="toolbar" style="margin:6px 0 0">
      <button type="button" class="btn" onclick="onlineIssuePin(${id})" ${v.online_consent ? '' : 'disabled'}>${hasPin ? 'Издай нов ПИН' : 'Издай ПИН'}</button>
      ${hasPin ? `<button type="button" class="btn" onclick="onlineRevokePin(${id})">Отмени ПИН</button>` : ''}
    </div>
  </fieldset>`;
}
/* Пречертава само блока, по прясно прочетен картон — картонът остава отворен. */
async function onlineReaderBlockRefresh(id) {
  const r = await call(window.api.readers.get(id));
  const fs = $('#onlineFs');
  if (!r || !fs) return;
  fs.outerHTML = onlineReaderBlockHtml(id, r);
  await onlineMessagesRefresh(id, r);   // съгласието/ПИН-ът решават дали има форма за съобщение
}
/* ---------------- Лични съобщения до читателя, v2.4.82 ----------------
   Също ИЗВЪН <form id="readerF"> и със свои канали (online:messages,
   online:sendMessage, online:withdrawMessage) — „Изпрати“ и „Оттегли“ действат
   веднага, без „Запиши“. Формата се показва само на читател с онлайн достъп
   (съгласие + ПИН): друг не би видял съобщението, а обработчикът така или иначе
   го отказва. Списъкът с вече изпратените стои винаги. */
const MSG_TITLE_MAX = 120;
const MSG_TEXT_MAX = 2000;
/** @param {ReaderMessage} m */
function onlineMessageStatus(m) {
  if (m.withdrawn_at) return 'Оттеглено';
  if (m.read_at) return 'Прочетено на ' + fmtIsoDateTime(m.read_at);
  return 'Изпратено';
}
/** @param {Id} id @param {{ online_consent?: number | null; online_pin_hash?: string | null }} v @param {ReaderMessage[]} list */
function onlineMessagesBlockHtml(id, v, list) {
  const canSend = !!(v.online_consent && v.online_pin_hash);
  const form = canSend ? `
    <div class="hint" style="margin-bottom:6px">Съобщението стига до мобилното приложение до около минута, докато InvLib е
      отворен и има интернет, и се вижда <b>само от този читател</b> след вход с картата и ПИН-а.</div>
    <div class="field"><label for="onlineMsgTitle">Заглавие <span class="fh">по желание, до ${MSG_TITLE_MAX} знака</span></label>
      <input id="onlineMsgTitle" type="text" maxlength="${MSG_TITLE_MAX}"></div>
    <div class="field"><label for="onlineMsgText">Текст <span class="fh">до ${MSG_TEXT_MAX} знака</span></label>
      <textarea id="onlineMsgText" rows="3" maxlength="${MSG_TEXT_MAX}"></textarea></div>
    <div class="toolbar" style="margin:6px 0 0">
      <button type="button" class="btn" onclick="onlineSendMessage(${id})">Изпрати</button>
    </div>`
    : `<div class="hint">Читателят още няма онлайн достъп (съгласие и ПИН по-горе). Съобщенията се виждат само в
      мобилното приложение след вход, затова формата се появява, щом ПИН-ът бъде издаден.</div>`;
  const rows = list.map(m => `<tr>
      <td style="white-space:nowrap">${esc(fmtIsoDateTime(m.created_at))}</td>
      <td>${m.title ? '<b>' + esc(m.title) + '</b><br>' : ''}<span style="white-space:pre-wrap">${esc(m.body)}</span></td>
      <td style="white-space:nowrap">${esc(onlineMessageStatus(m))}</td>
      <td>${m.withdrawn_at ? '' : `<button type="button" class="btn sm" onclick="onlineWithdrawMessage(${id}, ${m.id})">Оттегли</button>`}</td>
    </tr>`).join('');
  return `<fieldset id="onlineMsgFs"><legend>Съобщения до читателя</legend>${form}
    ${list.length ? `<div class="wrap" style="margin-top:8px"><table>
      <thead><tr><th>Изпратено</th><th>Съобщение</th><th>Състояние</th><th><span class="vh">Действия</span></th></tr></thead>
      <tbody>${rows}</tbody></table></div>` : '<div class="hint" style="margin-top:6px">Няма изпратени съобщения.</div>'}
  </fieldset>`;
}
/** Пречертава блока със съобщенията по прясно прочетения картон `r`. */
async function onlineMessagesRefresh(id, r) {
  const fs = $('#onlineMsgFs');
  if (!fs) return;
  const list = await call(window.api.online.messages({ readerId: id }));
  const cur = $('#onlineMsgFs');   // картонът може да е затворен междувременно
  if (!cur || list == null) return;
  cur.outerHTML = onlineMessagesBlockHtml(id, r, list);
}
async function onlineSendMessage(id) {
  const titleEl = /** @type {HTMLInputElement|null} */ (document.getElementById('onlineMsgTitle'));
  const textEl = /** @type {HTMLTextAreaElement|null} */ (document.getElementById('onlineMsgText'));
  const title = titleEl ? titleEl.value.trim() : '';
  const text = textEl ? textEl.value.trim() : '';
  if (!text) return toast('Напишете текста на съобщението.', 'err');
  const res = await window.api.online.sendMessage({ readerId: id, title, text });
  if (!res.ok) return toast(res.error, 'err');
  toast('Съобщението е изпратено — читателят ще го види в приложението.', 'ok');
  const r = await call(window.api.readers.get(id));
  if (r) await onlineMessagesRefresh(id, r);
}
window.onlineSendMessage = onlineSendMessage;
async function onlineWithdrawMessage(id, msgId) {
  if (!await askConfirm('Да се оттегли ли съобщението? Читателят вече няма да го вижда в приложението.',
    { kind: 'warn', title: 'Съобщение до читателя', okLabel: 'Оттегли' })) return;
  const res = await window.api.online.withdrawMessage({ id: msgId });
  if (!res.ok) return toast(res.error, 'err');
  toast('Съобщението е оттеглено.', 'ok');
  const r = await call(window.api.readers.get(id));
  if (r) await onlineMessagesRefresh(id, r);
}
window.onlineWithdrawMessage = onlineWithdrawMessage;
async function onlineConsentToggle(id, checked) {
  const gdpr = /** @type {HTMLInputElement|null} */ (document.querySelector('#readerF [name=gdpr_consent]'));
  if (checked && gdpr && !gdpr.checked) {
    await onlineReaderBlockRefresh(id);
    return toast('Първо отбележете и запишете общото съгласие по чл. 47, ал. 2 и ОРЗД.', 'err');
  }
  const dateEl = /** @type {HTMLInputElement|null} */ (document.querySelector('#onlineFs [name=online_consent_date]'));
  const res = await window.api.online.setReaderConsent({ readerId: id, consent: checked, date: dateEl ? dateEl.value : '' });
  if (!res.ok) { toast(res.error, 'err'); await onlineReaderBlockRefresh(id); return; }
  toast(checked ? 'Съгласието за онлайн достъп е записано.' : 'Съгласието за онлайн достъп е оттеглено.', 'ok');
  await onlineReaderBlockRefresh(id);
}
window.onlineConsentToggle = onlineConsentToggle;
/* ПИН-ът се вижда ЕДИН път — в базата остава само хешът. Прозорецът е modal2,
   защото картонът (modal) остава отворен под него. */
async function onlineIssuePin(id) {
  const res = await window.api.online.issuePin({ readerId: id });
  if (!res.ok) return toast(res.error, 'err');
  const d = res.data;
  modal2('ПИН за онлайн достъп', `
    <div class="note w" style="margin-top:0"><b>Показва се само сега.</b> Програмата пази само защитен отпечатък на ПИН-а —
      след затваряне на прозореца той не може да бъде показан отново, само издаден нов.</div>
    <div style="text-align:center;margin:14px 0">
      <div class="hint">Читателска карта № <b>${esc(d.cardNumber)}</b></div>
      <div style="font-family:var(--mono);font-size:40px;letter-spacing:8px;font-weight:700;margin:6px 0">${esc(d.pin)}</div>
    </div>
    <div class="hint">Дайте ПИН-а на читателя (запишете го на листче или на гърба на картата). В мобилното приложение
      на читалището той влиза с номера на картата и този ПИН. Данните ще се появят в приложението след следващото
      изпращане към моста (до няколко минути).</div>`,
    `<button class="btn pri" onclick="closeModal2()">Затвори</button>`);
  await onlineReaderBlockRefresh(id);
}
window.onlineIssuePin = onlineIssuePin;
async function onlineRevokePin(id) {
  if (!await askConfirm('Да се отмени ли ПИН-ът за онлайн достъп? Читателят няма да може да влиза в приложението, докато не бъде издаден нов.',
    { kind: 'danger', title: 'Онлайн достъп', okLabel: 'Отмени ПИН' })) return;
  const res = await window.api.online.revokePin({ readerId: id });
  if (!res.ok) return toast(res.error, 'err');
  toast('ПИН-ът е отменен.', 'ok');
  await onlineReaderBlockRefresh(id);
}
window.onlineRevokePin = onlineRevokePin;
/* „Сметка“ от формата за редакция (v2.4.29): прозорецът се ЗАМЕСТВА и незаписаните
   промени изчезваха без въпрос. Пита само ако наистина има промени. */
async function readerFormToAccount(id) {
  const f = $('#readerF');
  const dirty = f && f.dataset.snapshot && f.dataset.snapshot !== JSON.stringify(formData('#readerF'));
  if (dirty && !await askConfirm('Има незаписани промени в картата на читателя. Да ги изоставя ли и да отворя сметката?', { kind: 'warn', title: 'Незаписани промени', okLabel: 'Изостави промените' })) return;
  accountModal(id);
}
window.readerFormToAccount = readerFormToAccount;
window.readerForm = readerForm;
/* ПАДАЩОТО МЕНЮ „КАТЕГОРИЯ“ В КАРТОНА (v2.4.96).
   Детската категория не се сменя оттук — само с „Смени категорията“, който
   проверява датата на раждане и казва какво става със съгласието, онлайн
   достъпа, гаранта и писмата (правилото е в обработчика — readers:update
   отказва; тук се казва веднага и менюто се връща). При нов читател менюто е
   свободно, както досега. */
async function readerCategoryChange(sel) {
  const f = $('#readerF');
  const orig = f && f.dataset.id ? String(f.dataset.cat || '') : null;
  if (orig === READER_CHILD_CAT && sel.value !== READER_CHILD_CAT) {
    sel.value = READER_CHILD_CAT;
    toggleGuarantorFields(sel.value);
    const id = Number(f && f.dataset.id);
    if ($('#age14Note button')) {
      if (await askConfirm('Категорията на дете се сменя с „Смени категорията“\n\nТам се вижда какво става със съгласието '
        + 'за личните данни, онлайн достъпа, гаранта и писмата по чл. 43 — от 14 години те са на самия читател. '
        + 'Да отворя ли прозореца?', { kind: 'ask', title: 'Смяна на категорията', okLabel: 'Отвори „Смени категорията“' })) {
        readerAge14Dialog(id);
      }
    } else {
      toast('Категорията „' + READER_CHILD_CAT + '“ се сменя с бутона „Смени категорията“, когато по датата на раждане '
        + 'читателят е навършил 14 години. Впишете датата на раждане, запишете картона и отворете го наново.', 'warn');
    }
    return;
  }
  toggleGuarantorFields(sel.value);
}
window.readerCategoryChange = readerCategoryChange;
function toggleGuarantorFields(category) {
  const fs = $('#guarantorFs');
  if (fs) fs.style.display = GUARANTOR_CATS.includes(category) ? '' : 'none';
}
window.toggleGuarantorFields = toggleGuarantorFields;

/* ---------------- „Смени категорията“ — дете, навършило 14 г. (v2.4.96, Н2) ----------------
   (а) Досега смяната ставаше само с падащото меню „Категория“ и „Запиши“ — без
       дума за последствията: съгласието по чл. 47, ал. 2 и за онлайн достъпа
       остава подписано от родителя, писмата по чл. 43 тръгват към детето,
       правилата за обслужване стават други.
   (б) Всяко от тези неща е решение на библиотекарката (ЗЗЛД/ОРЗД — от 14 г.
       съгласието е на самия човек), а не нещо, което да открие на гишето.
   (в) Прозорецът (втори слой — картонът остава отдолу) показва всичко, което
       обработчикът ще направи (readers:ageCheck), и иска изричен избор там,
       където има избор: новата категория, онлайн достъпът (остава/отменя се),
       гарантът. Правилото е в обработчика (readers:changeCategory) — той
       проверява всичко наново; тук само се казва по-рано. Идеята — Koha 26.11,
       bug 42112: смяната на категория казва какво става с известията. */
/** @type {ReaderAge14Info | null} */
let READER_AGE14_INFO = null;
async function readerAge14Dialog(id) {
  /* Незаписаните промени в картона биха се изгубили: след смяната картонът се
     отваря наново (отпечатъкът му за „променен междувременно“ вече е друг). */
  const f = $('#readerF');
  const dirty = f && f.dataset.snapshot && f.dataset.snapshot !== JSON.stringify(formData('#readerF'));
  if (dirty && !await askConfirm('Има незаписани промени в картона на читателя. Смяната на категорията ще отвори картона наново '
    + 'и те ще се изгубят. Да ги изоставя ли?', { kind: 'warn', title: 'Незаписани промени', okLabel: 'Изостави промените' })) return;
  const info = await call(window.api.readers.ageCheck(id));
  if (!info) return;
  if (info.age14 !== 'turned') {
    toast(info.age14 === 'nobirth'
      ? 'В картона няма дата на раждане — не може да се провери дали читателят е навършил 14 г. Впишете я и запишете картона.'
      : info.age14 === 'under' ? 'Читателят навършва 14 г. на ' + bg(info.turned14On || '') + ' — дотогава категорията остава.'
        : 'Читателят не е в категория „' + READER_CHILD_CAT + '“.', 'err');
    return;
  }
  READER_AGE14_INFO = info;
  const gdprDate = info.gdpr_consent_date ? ' от <b>' + bg(info.gdpr_consent_date) + '</b>' : '';
  modal2('Навършил 14 години — смяна на категорията', `
    <div class="note" style="margin-top:0"><b>${esc(info.name)}</b>${info.card_no ? ' (карта ' + esc(info.card_no) + ')' : ''} е роден(а) на
      <b>${bg(info.birth_date || '')}</b> и е навършил(а) 14 години на <b>${bg(info.turned14On || '')}</b>.
      Категорията „${esc(READER_CHILD_CAT)}“ вече не му съответства. Нищо не се сменя само — изберете новата категория и потвърдете.</div>
    <div class="field"><label for="a14Cat">Нова категория <b class="req" aria-hidden="true">*</b></label>
      <select id="a14Cat" onchange="readerAge14Rule()">
        <option value="">— изберете —</option>
        ${info.options.map(o => `<option value="${esc(o.category)}">${esc(o.category)}</option>`).join('')}
      </select></div>
    <div id="a14Rule" class="hint" aria-live="polite">Сегашните правила за обслужване са тези на „${esc(READER_CHILD_CAT)}“; след избора тук
      ще пише какво се сменя.</div>
    <fieldset><legend>Съгласие за обработване на личните данни (ЗЗЛД, ОРЗД)</legend>
      <div class="hint" style="margin-bottom:6px">От 14 години съгласието по чл. 47, ал. 2 и за обработване на личните данни —
        както и за онлайн достъпа — се дава <b>от самия читател</b>, а не от родителя/настойника.</div>
      ${info.gdpr_consent ? `<div class="hint" style="margin-bottom:6px">Съгласието в картона${gdprDate} е дадено, докато читателят е бил
          под 14 г. — тоест от родителя. Помолете читателя да се подпише сам на картона.</div>`
        : `<div class="note d" style="margin:0 0 6px">В картона <b>няма</b> отбелязано съгласие по чл. 47, ал. 2 — след смяната
          гишето ще откаже заемане, докато то не бъде отбелязано. Ако читателят се подпише сега, отбележете го тук.</div>`}
      <label class="chk"><input type="checkbox" id="a14Gdpr"><span>Читателят се подписа сам на картона — отбележи съгласието по
        чл. 47, ал. 2 като дадено от него</span></label>
      <div class="field"><label for="a14GdprDate">Дата на подписа <span class="fh">празно = днес</span></label>
        <input id="a14GdprDate" type="date"></div>
    </fieldset>
    ${info.online_consent ? `<fieldset><legend>Онлайн достъп (мобилно приложение)</legend>
      <div class="hint" style="margin-bottom:6px">Читателят има онлайн достъп по съгласие${info.online_consent_date
        ? ' от <b>' + bg(info.online_consent_date) + '</b>' : ''}, дадено от родителя. Изберете изрично какво става с него —
        програмата не го отменя и не го оставя сама.</div>
      <label class="chk"><input type="radio" name="a14Online" value="keep"><span>Остава — читателят потвърждава, че иска да ползва приложението</span></label>
      <label class="chk"><input type="radio" name="a14Online" value="revoke"><span>Отмени онлайн достъпа — читателят ще даде съгласие сам, когато пожелае</span></label>
    </fieldset>` : ''}
    ${info.guarantor ? `<fieldset><legend>Родител / настойник (гарант)</legend>
      <div class="hint" style="margin-bottom:6px">${esc(info.guarantor.name)}${info.guarantor.relation ? ' (' + esc(info.guarantor.relation) + ')' : ''}${
        info.guarantor.phone ? ', тел. ' + esc(info.guarantor.phone) : ''} остава в картона като информация, освен ако го махнете.</div>
      <label class="chk"><input type="checkbox" id="a14ClearG"><span>Махни родителя/настойника от картона</span></label>
    </fieldset>` : ''}
    <div class="hint" style="margin-top:8px"><b>Какво още се променя:</b>${info.effects.map(x => '<br>· ' + esc(x)).join('')}</div>`,
    `<button class="btn" onclick="closeModal2()">Отказ</button>
     <button class="btn pri" onclick="readerAge14Apply(${id})">Смени категорията</button>`);
}
window.readerAge14Dialog = readerAge14Dialog;
/* Правилата за обслужване за избраната категория — изчислени от обработчика. */
function readerAge14Rule() {
  const box = $('#a14Rule');
  const sel = /** @type {HTMLSelectElement|null} */ ($('#a14Cat'));
  const info = READER_AGE14_INFO;
  if (!box || !sel || !info) return;
  const o = info.options.find(x => x.category === sel.value);
  if (!o) { box.textContent = 'Изберете новата категория.'; return; }
  box.innerHTML = (o.changes.length
    ? 'Правилата за обслужване се сменят: ' + o.changes.map(esc).join('; ') + '. Вече заетите документи пазят срока си; новите заемания и продълженията — по новите правила.'
    : 'Правилата за обслужване остават същите.')
    + (o.overLimit ? `<div class="note w" style="margin:6px 0 0">Читателят държи ${info.openLoans} документа — повече, отколкото
      позволява „${esc(o.category)}“ (${o.rule.max_books}). Нови заемания няма да се допускат, докато не върне част от тях.</div>` : '');
}
window.readerAge14Rule = readerAge14Rule;
async function readerAge14Apply(id) {
  const info = READER_AGE14_INFO;
  if (!info || info.id !== id) return;
  const sel = /** @type {HTMLSelectElement|null} */ ($('#a14Cat'));
  const category = sel ? sel.value : '';
  if (!category) return toast('Изберете новата категория.', 'err');
  const onlineEl = /** @type {HTMLInputElement|null} */ (document.querySelector('#modal2 input[name=a14Online]:checked'));
  const online = onlineEl ? /** @type {'keep' | 'revoke'} */ (onlineEl.value) : null;
  if (info.online_consent && !online) {
    return toast('Изберете дали онлайн достъпът остава или се отменя — съгласието за него е дадено от родителя.', 'err');
  }
  const gdprEl = /** @type {HTMLInputElement|null} */ ($('#a14Gdpr'));
  const gdprNow = !!(gdprEl && gdprEl.checked);
  const dateEl = /** @type {HTMLInputElement|null} */ ($('#a14GdprDate'));
  const clearEl = /** @type {HTMLInputElement|null} */ ($('#a14ClearG'));
  const clearGuarantor = !!(clearEl && clearEl.checked);
  /* Изричното потвърждение — с всичко, което ще се случи, в едно изречение. */
  const parts = ['Категорията на ' + info.name + ' ще стане „' + category + '“.'];
  if (gdprNow) parts.push('Съгласието по чл. 47, ал. 2 ще бъде отбелязано като дадено от самия читател.');
  else if (!info.gdpr_consent) parts.push('Съгласие по чл. 47, ал. 2 няма — гишето ще откаже заемане, докато не бъде отбелязано.');
  if (online) parts.push(online === 'revoke' ? 'Онлайн достъпът ще бъде отменен.' : 'Онлайн достъпът остава.');
  if (clearGuarantor) parts.push('Родителят/настойникът ще бъде махнат от картона.');
  if (!await askConfirm(parts.join(' '), { kind: 'warn', title: 'Смяна на категорията', okLabel: 'Смени категорията' })) return;
  const res = await window.api.readers.changeCategory({ id, _rev: info._rev, category, confirm: true,
    gdprConsentNow: gdprNow, gdprConsentDate: dateEl ? dateEl.value : '', online, clearGuarantor });
  if (!res.ok) return toast(res.error, 'err');
  closeModal2();
  READER_AGE14_INFO = null;
  /* Списъкът (ако е отворен) и картонът се пречертават наново — отпечатъкът на
     картона вече е друг; после се казва всичко, което се е променило. */
  if (VIEW === 'readers') await renderReaders();
  else if (VIEW === 'dash' && RENDERERS[VIEW]) await RENDERERS[VIEW]();
  if ($('#readerF')) await readerForm(id);
  modal2('Категорията е сменена', `
    ${res.data.borrowBlocked ? `<div class="note d" style="margin-top:0">Заемането е спряно, докато съгласието по чл. 47, ал. 2 не бъде
      отбелязано в картона.</div>` : ''}
    <div class="statRows">${res.data.messages.map(m => `<div><span>${esc(m)}</span></div>`).join('')}</div>
    <div class="hint" style="margin-top:8px">Всичко това е вписано в одитната следа.</div>`,
    `<button class="btn pri" onclick="closeModal2()">Затвори</button>`);
}
window.readerAge14Apply = readerAge14Apply;
async function clearSuspension(id) {
  if (!id) return;
  if (!await askConfirm('Снемане на наказанието „преустановено заемане“ за този читател?', { kind: 'ask', okLabel: 'Снеми' })) return;
  const ok = await call(window.api.readers.clearSuspension(id), 'Наказанието е снето.');
  if (ok !== null) { closeModal(); if (VIEW === 'circ') renderCirc(); else renderReaders(); }
}
window.clearSuspension = clearSuspension;
/* Контролата на ЕГН — същата сметка като egnCheckProblem в handlers/readers.js
   (тегла 2,4,8,5,10,9,7,3,6; остатък по модул 11, 10 → 0; месец 1–12, 21–32 или
   41–52). Връща '' за изправно ЕГН или изречение какво не е наред. */
function egnProblem(egn) {
  const d = String(egn).split('').map(Number);
  const w = [2, 4, 8, 5, 10, 9, 7, 3, 6];
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += d[i] * w[i];
  const ctrl = (sum % 11) % 10;
  const mm = d[2] * 10 + d[3], dd = d[4] * 10 + d[5];
  const monthOk = (mm >= 1 && mm <= 12) || (mm >= 21 && mm <= 32) || (mm >= 41 && mm <= 52);
  if (!monthOk || dd < 1 || dd > 31) return 'цифрите за месец и ден не са възможна дата на раждане';
  if (ctrl !== d[9]) return 'контролната цифра не съвпада (очаква се ' + ctrl + ')';
  return '';
}
window.egnProblem = egnProblem;
async function saveReader(id) {
  const d = formData('#readerF');
  if (!d.name.trim()) return toast('Името е задължително.', 'err');
  if (!d.gdpr_consent) return toast('Отбележете съгласието по чл. 47 и ОРЗД.', 'err');
  if (GUARANTOR_CATS.includes(d.category) && !(d.guarantor_name || '').trim()) {
    return toast('За читател под 14 г. посочете родител/настойник (гарант).', 'err');
  }
  /* v2.4.65: отметката „съгласие на родител/настойник“ дотук не пречеше на нищо —
     нито тук, нито в обработчика (виж assertConsent в handlers/readers.js и
     checkReaderMayBorrow в handlers/loans.js, където е истинската граница).
     Екранът само предупреждава по-рано, за да не се стига до отказ след запис. */
  if (GUARANTOR_CATS.includes(d.category) && !d.parent_consent) {
    return toast('За читател под 14 г. отбележете и съгласието на родител/настойник — '
      + 'съгласието за обработване на лични данни на дете под 14 години се дава от него.', 'err');
  }
  /* ЕГН — ЕКРАНЪТ ПРЕДУПРЕЖДАВА ПО-РАНО (v2.4.71, находка Ч11). Правилото е в
     обработчика (checkEgn в handlers/readers.js): не 10 цифри — отказ. Тук
     същото се казва преди записа, а неверната контролна цифра (или невъзможна
     дата в ЕГН-то) се ПИТА: понякога в полето стои ЛНЧ на чужденец. Проверява
     се само промененото ЕГН — заварено неправилно ЕГН не спира смяната на
     телефона. */
  const egnEl = /** @type {HTMLInputElement|null} */ (document.querySelector('#readerF [name=egn]'));
  if (egnEl && !egnEl.disabled && !egnEl.readOnly && egnEl.value !== egnEl.defaultValue) {
    const raw = String(egnEl.value || '').trim();
    const egn = /^[\d\s-]+$/.test(raw) ? raw.replace(/[\s-]/g, '') : raw;
    if (egn && !/^\d{10}$/.test(egn)) {
      return toast('ЕГН „' + raw + '“ не е ЕГН — трябва да е точно 10 цифри. Проверете го в личната карта '
        + 'или оставете полето празно. Читателят не е записан.', 'err');
    }
    const prob = egn ? egnProblem(egn) : '';
    if (prob && !await askConfirm('ЕГН ' + egn + ': ' + prob + '.\n\nАко е ЛНЧ на чужденец или сте сверили ЕГН-то с личната карта, '
        + 'запишете го въпреки това — в одитната следа ще остане бележка.',
        { kind: 'warn', title: 'Проверка на ЕГН', okLabel: 'Запиши въпреки това', cancelLabel: 'Поправи' })) return;
    d.egn = egn;
  }
  d.id = id;
  /* Отпечатъкът от отварянето (v2.4.56) — виж assertUnchanged в
     security-utils.js. Без него записът заличаваше мълчаливо промяна, направена
     междувременно от другото работно място. */
  const rf = $('#readerF');
  if (rf && rf.dataset.rev) d._rev = rf.dataset.rev;
  /* СМЯНА НА КАТЕГОРИЯТА ОТ ПАДАЩОТО МЕНЮ (v2.4.96) — преди записа се казва
     какво се сменя в правилата за обслужване и дали читателят държи повече
     документи, отколкото позволява новата категория. */
  if (id && rf && rf.dataset.cat !== undefined && String(d.category || '') !== String(rf.dataset.cat || '')) {
    const pv = await call(window.api.readers.categoryPreview({ id, category: String(d.category || '') }));
    if (pv === null) return;
    const lines = [(pv.changes.length ? 'Правилата за обслужване се сменят: ' + pv.changes.join('; ') + '.'
      : 'Правилата за обслужване остават същите.')
      + ' Вече заетите документи пазят срока си; новите заемания и продълженията са по новите правила.'];
    if (pv.overLimit) lines.push('Читателят държи ' + pv.openLoans + ' документа — повече от ' + pv.max + ', колкото позволява „'
      + pv.after + '“. Нови заемания няма да се допускат, докато не върне част от тях.');
    if (pv.after === READER_CHILD_CAT) lines.push('Писмата по чл. 43 ще се адресират до родителя/настойника (гаранта).');
    if (!await askConfirm('Смяна на категорията: „' + (pv.before || '—') + '“ → „' + (pv.after || '—') + '“\n\n' + lines.join('\n\n'),
      { kind: 'warn', title: 'Смяна на категорията', okLabel: 'Запиши' })) return;
  }
  // readers:create връща id на новия запис — редът му светва след пререндирането
  // (flashRow, v1.69.0). При неуспех call() връща null → без открояване.
  // v2.2.0: прозорецът се затваря САМО при успех — иначе отхвърлен запис
  // (напр. дублирана карта №) изтриваше цялата попълнена регистрационна карта.
  let savedId = id;
  if (id) { if (await call(window.api.readers.update(d), 'Читателят е обновен.') === null) return; }
  else { savedId = await call(window.api.readers.create(d), 'Читателят е добавен.'); if (savedId === null) return; }
  closeModal();
  /* „+ Нов читател“ от гишето (одит v2.4.25): дотук се пречертаваше винаги
     списъкът с читатели — библиотекарят оставаше в таблицата с читатели, менюто
     светеше на „Заемане и връщане“, а новият читател не беше избран за заемане.
     От гишето — избира се направо; отвсякъде другаде — както досега. */
  if (VIEW === 'circ' && typeof selectCircReader === 'function' && savedId) { selectCircReader(savedId); return; }
  /* v2.4.29: от Таблото („Нов читател“) или от друг раздел се пречертава ТОЗИ
     раздел — дотук под заглавие „Табло“ оставаше списъкът с читатели. */
  if (VIEW !== 'readers') { if (RENDERERS[VIEW]) await RENDERERS[VIEW](); return; }
  await renderReaders();
  if (savedId) flashRow(`#rBody tr[data-id="${savedId}"]`);
}
window.saveReader = saveReader;
async function deleteReader(id) {
  // Виж confirmDangerousDelete в views/books.js — второто щракване показва дословно
  // предупреждението от отказа, вместо пак безобидното „Да изтрия ли…".
  /* v2.4.69 (находка Г5): изтриването повиква следващия в опашката за книга,
     ЗАДЕЛЕНА за изтрития читател (readers:delete). Кой е повикан се казва тук —
     иначе книгата стои заделена за човек, когото никой не е потърсил. */
  let last = null;
  await confirmDangerousDelete('reader:' + id, 'Да изтрия ли този читател?',
    async () => { last = await window.api.readers.delete(id); return last; },
    'Читателят е изтрит.', () => { toastHoldsActivated(last && last.ok && last.data); return renderReaders(); });
}
/* „Повикан е следващият в опашката“ — общо за изтриването и за заличаването по
   чл. 17. `holdsActivated` = [{ name, phone, title, inv_number }]. */
function toastHoldsActivated(d) {
  const list = d && Array.isArray(d.holdsActivated) ? d.holdsActivated : [];
  for (const h of list) {
    toast('📌 Инв. № ' + (h.inv_number ?? '—') + ' — „' + (h.title || '') + '“ е заделен за ' + (h.name || 'следващия в опашката')
      + (h.phone ? ' (тел. ' + h.phone + ')' : '') + ' — съобщете му, че книгата го чака.', 'err');
  }
  return list.length;
}
window.toastHoldsActivated = toastHoldsActivated;
window.deleteReader = deleteReader;

/* „ЗАБРАВИ ЧИТАТЕЛЯ“ — ЗАЛИЧАВАНЕ ПО НЕГОВО ИСКАНЕ (v2.4.65).
   =====================================================================
   КАКВО СТАВАШЕ ДОТУК. Когато читател поиска да бъде заличен, програмата нямаше
   какво да му предложи: `readers:delete` се отказва, докато има история (и
   съветва „прекратен“ + „Анонимизиране“), а анонимизирането работи по ГОДИНИ
   назад и не хваща скорошен читател. След изтриване пък в одитната следа
   оставаха името, старият и новият телефон и адресът.
   ЗАЩО БУТОНЪТ Е В КАРТОНА. Действието е необратимо и пипа одитната следа —
   мястото му е зад отварянето на картона, а не на едно натискане от списъка.
   Потвърждението казва какво ОСТАВА (заеманията и статистиката за минали години)
   и какво изчезва (името, ЕГН, телефонът, адресът).
   Самият канал (gdpr:forgetReader) е в handlers/gdpr.js — чужд файл за този
   кръг. Ако още не е регистриран, отказът се превежда на български вместо да
   излезе техническото съобщение на Electron, и се сочи заместващият път. */
async function forgetReader(id) {
  const r = (window._READERS_LIST || []).find(x => x.id === id);
  const who = r ? r.name : 'този читател';
  if (!await askConfirm('Заличаване на личните данни на ' + who + ' по негово искане (ОРЗД): '
    + 'името, ЕГН, телефонът, адресът и данните от личната карта се премахват от картона И от одитната следа. '
    + 'Заеманията и статистиката за минали години остават, но вече без име. Действието е необратимо.',
    { kind: 'danger', title: 'Право да бъдеш забравен', okLabel: 'Заличи данните' })) return;
  let res;
  try {
    res = await window.api.gdpr.forgetReader(id);
  } catch (err) {
    return toast('Заличаването по искане на читателя не е налично в тази версия (' + (err && err.message ? err.message : err)
      + '). Дотогава ползвайте „Анонимизиране“ от „Настройки“ → „Лични данни“.', 'err');
  }
  if (!res || !res.ok) {
    return toast((res && res.error) || 'Заличаването не бе извършено.', 'err');
  }
  const d = /** @type {Partial<NonNullable<IpcData<'gdpr:forgetReader'>>>} */ (res.data || {});
  closeModal();
  toast('Личните данни на ' + (d.name || who) + ' са заличени'
    + (d.auditCleared ? ' — обезличени ' + d.auditCleared + ' реда в одитната следа' : '') + '.', 'ok');
  /* КОЙ Е ПОВИКАН ЗА ЗАДЕЛЕНАТА КНИГА (v2.4.69, находка Г7).
     (а) Заличаването отказва резервациите на читателя и повиква следващия в
         опашката — резервацията му става „заделена“ и тридневният срок тече, —
         а известието казваше само „Личните данни … са заличени“.
     (б) Повиканият не знае, че книгата го чака; ако никой не му се обади,
         срокът изтича и книгата отива на следващия, без той да е разбрал.
     (в) Обработчикът (handlers/gdpr.js) връща `holdsActivated:
         [{ name, phone, title, inv_number }]` и всеки повикан се казва по име,
         с телефона. Докато по-стар обработчик още не връща полето, а е отказал
         резервации, екранът казва къде да се види кой е повикан, вместо да
         мълчи. */
  /* МЗС (v2.4.69, находка К7): заявителят в регистъра на МЗС се заличава по картата
     (reader_id), а за старите заявки — по „цялото име + същата карта“. Подобни
     имена обработчикът НЕ пипа (може да е друг човек), а ги връща в mzsNote —
     библиотекарката трябва да ги прегледа сама, иначе заличаването изглежда
     пълно, а не е. */
  if (d.mzsNote) toast(d.mzsNote, 'err');
  if (!toastHoldsActivated(d) && !Array.isArray(d.holdsActivated) && d.holdsCancelled) {
    toast('Отказани са ' + d.holdsCancelled + (d.holdsCancelled === 1 ? ' резервация' : ' резервации')
      + ' на заличения читател. Ако някоя книга е била заделена за него, следващият в опашката е повикан — '
      + 'вижте „Заемане и връщане“ → „Резервации“ и му се обадете.', 'err');
  }
  markSaved();
  if (VIEW === 'readers') await renderReaders(); else if (RENDERERS[VIEW]) await RENDERERS[VIEW]();
}
window.forgetReader = forgetReader;
