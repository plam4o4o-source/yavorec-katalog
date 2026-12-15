'use strict';

/* ---------------- Помощни функции ---------------- */
const $ = (s, el) => (el || document).querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* Стойност, която се вгражда като JS низ в единични кавички вътре в onclick="…".
   Редът е СЪЩЕСТВЕН: първо екраниране за JavaScript (\ и '), чак след това за HTML.
   Обратният ред — esc(x).replace(/'/g, …) — беше мъртъв код: esc() вече е превърнал
   ' в &#39;, така че replace-ът няма какво да намери, а HTML парсерът връща &#39;
   като истински апостроф точно преди тялото на handler-а да се компилира. Затова
   име като „Жана д'Арк“ (или път на резервно копие с апостроф) чупеше бутона със
   SyntaxError и той просто не правеше нищо. */
/* Одит на документите v2.4.17: новият ред НЕ се екранираше. Заглавие с прекъсване
   (вносът от CSV ги запазва вътре в цитирани полета) даваше незатворен низ вътре в
   onclick="…" — бутонът „Разписка“ просто не правеше нищо, без грешка и без
   съобщение. U+2028/U+2029 са същият капан за JavaScript парсера. */
const jsq = (s) => esc(String(s ?? '')
  .replace(/\\/g, '\\\\').replace(/'/g, "\\'")
  .replace(/\n/g, '\\n').replace(/\r/g, '\\r')
  .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'));
/* Местната дата, не UTC (v2.4.67): между 00:00 и 03:00 българско време UTC още е
   вчера — заемането се датираше с вчерашна дата. Виж local-date.js в main. */
const today = () => {
  const d = new Date(), p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
};
const yr = (d) => (d || today()).slice(0, 4);
/* Денят на МОМЕНТ от базата (v2.4.67). datetime('now') в SQLite пише UTC
   („YYYY-MM-DD HH:MM:SS“, без зона), затова първите десет знака са датата в
   Гринуич — между 00:00 и 03:00 българско време вчерашната. Напомняне, пратено
   в 00:30, се показваше с вчерашна дата. Чиста дата (без час) не се пипа. */
const tsLocal = (ts) => {
  const raw = String(ts || '');
  if (!/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d/.test(raw)) return null;
  const d = new Date(/[TZ]|[+-]\d\d:?\d\d$/.test(raw) ? raw : raw.replace(' ', 'T') + 'Z');
  return isNaN(d.getTime()) ? null : d;
};
const tsDay = (ts) => {
  const d = tsLocal(ts), p = (n) => String(n).padStart(2, '0');
  return d ? d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) : String(ts || '').slice(0, 10);
};
const tsTime = (ts) => {
  const d = tsLocal(ts), p = (n) => String(n).padStart(2, '0');
  return d ? p(d.getHours()) + ':' + p(d.getMinutes()) : String(ts || '').slice(11, 16);
};
/* bg() връща ЕКРАНИРАН текст (v2.4.92): резултатът влиза направо в HTML на около
   сто места. За истинска дата (цифри и точки) esc() не променя нищо; за
   повредена стойност от чужда или възстановена база — пази страницата. */
const bg = (d) => d ? esc(String(d).split('-').reverse().join('.')) : '';
/* ГОДИНАТА ОЩЕ ТЕЧЕ (v2.4.87). Част № 2 на КДБФ и справката за фонда казват
   „към 31.12.<година>“ — така пише в Приложение № 2. Отпечатани през октомври,
   те твърдяха състояние към ден, който още не е настъпил, а числата всъщност са
   към днес и още ще се менят. Редът по образеца остава; под него се казва кога
   са взети числата. За приключена година — нищо. */
function yearOpenNote(y) {
  const t = today();
  return String(y) === t.slice(0, 4) && t < y + '-12-31'
    ? `Годината не е приключила: числата са към ${bg(t)} г.; окончателните — след 31.12.${y} г.` : '';
}
/* Годините за падащите менюта на Дневника, КДБФ, статистиката и справките (v2.2.0).
   Дотогава списъкът се строеше като [избраната, текущата] — тоест менюто имаше
   ЕДНА опция и избраната година можеше да се смени само през самото меню. На
   05.01.2027 г. библиотекарят нямаше как да отвори дневника за декември 2026 или
   КДБФ за 2026. Затова: текущата и YEAR_SPAN_BACK назад, плюс избраната, ако е
   извън обхвата (стара година, отворена по друг път), подредени низходящо.
   numeric=true връща числа — дневникът работи с числови години. */
const YEAR_SPAN_BACK = 5;
function yearOptions(selected, numeric) {
  const cur = parseInt(yr(), 10);
  const list = [];
  for (let i = 0; i <= YEAR_SPAN_BACK; i++) list.push(cur - i);
  const s = parseInt(selected, 10);
  if (Number.isFinite(s) && !list.includes(s)) list.push(s);
  list.sort((a, b) => b - a);
  return numeric ? list : list.map(String);
}
window.yearOptions = yearOptions;
/* Фиксиран, необратим курс лев–евро по Регламент (ЕС) 2025/1409 на Съвета — БНБ,
   в сила от 01.01.2026 г. Не е борсов курс и не се обновява. */
const EUR_RATE = 1.95583;
/* ОТ v2.4.51 СТОЙНОСТИТЕ В БАЗАТА СА В ЕВРО. Дотук бяха в лева, а еврото се
   смяташе при показване; миграция 15 преобразува веднъж всички парични колони.
   Причината не е козметична: сборът от закръглени преобразувания НЕ е равен на
   преобразувания сбор, тоест инвентарната книга показваше обща стойност, която
   не съвпада със сбора на собствените си редове — точно това проверява
   регионалната библиотека. Сега сборовете се правят във валутата на записа.
   `bgn()` остава като СПРАВОЧНА стойност (стари фактури, заварени документи). */
/* ЧИСЛО ОТ ПОЛЕ ЗА ПАРИ — С ДЕСЕТИЧНА ЗАПЕТАЯ ИЛИ ТОЧКА (v2.4.67).
   Полетата за пари вече са текстови (виж mnyField), тоест стойността може да е
   „12,50“ — какъвто е българският запис и каквото дава клавиатурата. Number()
   връща NaN за „12,50“, затова всичко, което смята от поле за пари, минава оттук.
   Интервалите се махат („1 234,50“). За вече записано число е същото като Number. */
const moneyNum = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const n = Number(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
/* ЧИСЛО, НАПИСАНО ОТ ЧОВЕК — ИЛИ NaN, НИКОГА ТИХА НУЛА (v2.4.69, кръг 44, П1 и П3).
   (а) КАКВО СТАВАШЕ ДОТУК. moneyNum() връща 0 за всичко, което не разпознава —
       удобно за ПОКАЗВАНЕ на вече записано число, гибелно за ВЪВЕЖДАНЕ: „2,40 лв.“
       в полето „лв.“ ставаше 0.00 € в полето „€“ и цена 0 влизаше в инвентарната
       книга и в КДБФ без дума (тестер № 1, сценарий 3).
   (б) ЗАЩО Е ГРЕШНО. Цената е реквизит по чл. 16, ал. 1; нулата изглежда като
       истинска оценка („безплатно“), а не като неразчетен текст — никой не я търси.
   (в) ЗАТОВА входът има свое четене: едно и също правило за парите (MONEY_RE —
       същото, по което fieldValue решава какво да прати на обработчика) и за
       десетичните числа, които НЕ са пари (кратност, дни наказание — decField).
       Неразпознатото връща NaN, а извикващият решава какво да каже. */
const MONEY_RE = /^[+-]?\d+(?:[.,]\d+)?$/;
const decimalParse = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  const c = String(v == null ? '' : v).replace(/\s/g, '');
  return MONEY_RE.test(c) ? Number(c.replace(',', '.')) : NaN;
};
/* Полето „лв.“ е ЛЕВОВО по самия си надпис, затова означението на валутата в него
   („2,40 лв.“, „лв 2,40“, „2,40 лева“, „BGN 2,40“ — точно както е на старата
   фактура) е излишно, но не е грешка и не бива да обезценява документа. Същото
   разпознаване като при вноса (importers.js, splitCurrency); всичко друго е NaN. */
const bgnInputParse = (v) => decimalParse(String(v == null ? '' : v).trim()
  .replace(/^(?:лв\.?|лева|bgn)\s*|\s*(?:лв\.?|лева|bgn)$/iu, ''));
window.decimalParse = decimalParse;
const bgn = (n) => (moneyNum(n) * EUR_RATE).toFixed(2);
/* Съгласуване по число (одит v2.4.25): „1 документ“, „2 документа“. Връща числото
   и формата; за наречията/глаголите (остана/останаха) се подава цял израз. */
const pl = (n, one, many) => n + ' ' + (Number(n) === 1 ? one : many);
const dni = (n) => pl(n, 'ден', 'дни');
const eur = (n) => moneyNum(n).toFixed(2);
/* Обратното преобразуване — за полето „лв.“ при въвеждане на стара фактура. */
const bgnToEur = (n) => (moneyNum(n) / EUR_RATE).toFixed(2);
const mny = (n) => eur(n) + ' € / ' + bgn(n) + ' лв.';
/* Същата сума за КЛЕТКА в таблица. Еврото е водещо (v2.4.51), левът остава в
   скоби — заварените документи и фактурите отпреди 2026 г. са в лева и хората
   още смятат в тях. Интервалът пред <small> е нужен: двете суми са на един ред
   (v2.4.50) и без него биха се долепили — „6.14 €(12.00 лв.)“. */
const mnyCell = (n) => `<span class="money" title="${eur(n)} € / ${bgn(n)} лв.">${eur(n)} € <small>${bgn(n)} лв.</small></span>`;
/* Огледало на csvCell() от security-utils.js за изнасянията, които се сглобяват
   в екранния слой. Excel и LibreOffice изпълняват като ФОРМУЛА всяка клетка,
   започваща с =, +, - или @; водещият апостроф ги неутрализира. Двете
   реализации трябва да останат еднакви — тестът fixes-audit-v2414 ги сравнява
   знак по знак. */
function csvSafe(x) {
  let s = String(x ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

/* Височината на горната лента — в CSS променлива, за да могат залепените
   отстрани менюта да паркират ПОД нея, а не зад нея (v2.4.47).
   #topbar е position:sticky; top:0; z-index:10, тоест винаги стои най-горе в
   #main. Меню със същото top:0 се залепва на СЪЩОТО място и минава отдолу:
   измерено — лентата с настройките се залепваше на 0 px при лента, висока
   89 px, тоест полето за търсене и първият раздел стояха скрити зад нея
   (elementFromPoint върху първия ред връщаше самата лента).
   Числото се мери, а не се преписва: лентата се преоразмерява с темата, с
   мащаба на Windows и с дългите заглавия. 89px в CSS е само резервната
   стойност, ако скриптът не е стигнал дотук. */
function setTopbarH() {
  const bar = document.getElementById('topbar');
  if (!bar) return;
  const h = Math.round(bar.getBoundingClientRect().height);
  if (h) document.documentElement.style.setProperty('--topbar-h', h + 'px');
}
window.setTopbarH = setTopbarH;
/* Клавиатурна активация на кликаеми <div> карти (v1.70.0) — .prsCard/.chrItem
   (Персоналии/Летопис) бяха обикновени <div onclick>, без tabindex и без
   клавиатурен път за отваряне; вижте tabindex="0" role="button" на самите
   карти в persons.js/chronicle.js. Enter и Интервал са стандартните клавиши
   за активиране на елемент с role="button". */
function cardActivate(e, fn) {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); }
}
window.cardActivate = cardActivate;

/* ---------------- Съобщения (toast) ----------------
   v1.69.0: по-големи и по-забележими. Грешките излизат ГОРЕ В ЦЕНТЪРА (там е
   погледът при работа с форма) и стоят 10 сек; успехите — долу вдясно, 3.5 сек.
   При посочване с мишката броячът спира (и лентичката, и изчезването). Повторно
   еднакво съобщение не трупа втора кутийка — само вдига брояч „×N“ и рестартира
   времето. Всяко съобщение има бутон × за незабавно затваряне.

   v2.4.33 (графично): вместо плътни цветни плочи (тъмна/зелена/червена) —
   светла картичка в цвета на хартията с цветен кант отляво, икона в кръгче и
   лентичка-брояч в същия цвят. Видът се носи от една CSS променлива (--tc),
   така че четирите вида (ok / err / warn / информация) са една и съща кутийка
   с различен цвят. Иконите са SVG с currentColor, а не текстови знаци — „✓“ и
   „ℹ“ се рисуваха с различни шрифтове и тежест на различни машини. Нов вид
   'warn' (предупреждение, кехлибарено, 6 сек, горе в центъра като грешките):
   за неща, които не са грешка, но библиотекарят трябва да забележи. */
const TOAST_MS = { ok: 3500, err: 10000, warn: 6000, def: 4500 };
const TOAST_ICON = {
  ok: '<path d="M4.5 12.5l4.8 4.8L19.5 7"/>',
  err: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  warn: '<path d="M12 4L2.8 20h18.4L12 4z"/><path d="M12 10v4.5M12 17.4v.01"/>',
  def: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.01"/>'
};
const svgIcon = (paths) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${paths}</svg>`;
const TOAST_LIVE = new Map(); // ключ тип|текст → запис на живо съобщение
function toast(msg, type) {
  msg = String(msg ?? '');
  const key = (type || '') + '|' + msg;
  const live = TOAST_LIVE.get(key);
  if (live && live.el.isConnected) {
    live.count++;
    const c = live.el.querySelector('.tcount');
    if (c) { c.textContent = '×' + live.count; c.style.display = ''; }
    clearTimeout(live.timer);
    live.remaining = live.total;
    toastStartTimer(key, live);
    // Рестарт на лентичката-брояч: спира се анимацията, налага се reflow, пуска се пак.
    const p = live.el.querySelector('.tprog');
    if (p) { p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; }
    return;
  }
  const box = ((type === 'err' || type === 'warn') && $('#toastsTop')) || $('#toasts');
  if (!box) return;
  const total = TOAST_MS[type] || TOAST_MS.def;
  const el = document.createElement('div');
  el.className = 'toast ' + (type || '');
  el.setAttribute('role', type === 'err' ? 'alert' : 'status');
  el.style.setProperty('--tdur', total + 'ms');
  const ico = svgIcon(TOAST_ICON[type] || TOAST_ICON.def);
  el.innerHTML = `<span class="tico" data-kind="${type || 'info'}">${ico}</span><div class="tmsg"></div>` +
    `<span class="tcount" style="display:none"></span>` +
    `<button class="tx" title="Затвори" aria-label="Затвори">&times;</button><i class="tprog"></i>`;
  /** @type {HTMLElement} */ (el.querySelector('.tmsg')).textContent = msg;   // току-що сглобено горе
  const rec = { el, total, remaining: total, started: 0, timer: null, count: 1 };
  /** @type {HTMLElement} */ (el.querySelector('.tx')).addEventListener('click', () => toastClose(key, rec));
  /* ТАЙМЕРЪТ СПИРА САМО ВЪРХУ ×, НЕ ВЪРХУ ЦЯЛОТО ИЗВЕСТИЕ (v2.4.69, кръг 44, Х1).
     Дотук посочването на известието го задържаше на екрана — а известието долу
     вдясно стоеше точно върху „Запази PDF…“/„Печат…“ на прегледа и върху
     „Отказ“/„Запиши“ на прозорците. Библиотекарката, която се цели в бутона,
     неволно държеше известието вечно отгоре (raznoe.js: след 7 s с мишката над
     „Запази PDF…“ известието още стои). Сега тялото на известието не хваща мишката
     (style.css, .toast{pointer-events:none}) — щракването стига до бутона отдолу, а
     задържането за четене остава за онзи, който нарочно посочи ×. */
  const tx = /** @type {HTMLElement} */ (el.querySelector('.tx'));
  tx.addEventListener('mouseenter', () => {
    if (!rec.timer) return;
    clearTimeout(rec.timer); rec.timer = null;
    rec.remaining -= Date.now() - rec.started;
  });
  tx.addEventListener('mouseleave', () => { if (!rec.timer && el.isConnected) toastStartTimer(key, rec); });
  // Най-старото се маха без анимация, ако се натрупат повече от 4 в един контейнер.
  while (box.children.length >= 4) { box.firstChild.remove(); }
  box.appendChild(el);
  TOAST_LIVE.set(key, rec);
  toastStartTimer(key, rec);
}
function toastStartTimer(key, rec) {
  rec.started = Date.now();
  rec.timer = setTimeout(() => toastClose(key, rec), Math.max(300, rec.remaining));
}
function toastClose(key, rec) {
  clearTimeout(rec.timer); rec.timer = null;
  TOAST_LIVE.delete(key);
  rec.el.classList.add('out');
  setTimeout(() => rec.el.remove(), 260);
}

/* Открояване на записания ред в таблица: светва в зелено и избледнява (v1.69.0).
   Вика се СЛЕД пререндирането, с CSS селектор към <tr data-id="…">. Ако редът
   не е на екрана (следваща страница на „Покажи още“), просто не прави нищо. */
function flashRow(sel) {
  requestAnimationFrame(() => {
    const el = typeof sel === 'string' ? $(sel) : sel;
    if (!el) return;
    el.classList.remove('rowFlash'); void el.offsetWidth;
    el.classList.add('rowFlash');
    setTimeout(() => el.classList.remove('rowFlash'), 1400);
  });
}
window.flashRow = flashRow;

/* ---------------- Прозоречен рендер на таблици (обща помощна функция, v2.3.0) ----------------
   ЗАЩО обща: ограничение на изчертаваните редове имаха само три екрана —
   „Книги“, „Читатели“ и „Инвентарна книга“ — всеки със собствено копие на един
   и същ код, а останалите 33 екрана чертаят целия резултат наведнъж. Тук е
   общият вариант, за да може всеки следващ екран да го ползва наготово, вместо
   да преоткрива модела (и неговите капани) за четвърти път.

   ЗАЩО insertAdjacentHTML вместо innerHTML: и трите екрана правеха
   rows.slice(0, LIMIT) и презаписваха ЦЕЛИЯ <tbody> при всяко „Покажи още“ —
   тоест изчертаваха наново и вече показаните редове. Добавянето само на новата
   порция прави всяко натискане еднакво евтино.

   ИЗМЕРЕНОТО (v2.4.64) — и КОЙ ДВИГАТЕЛ КОЛКО КАЗВА. Дотук на това място стоеше
   число от jsdom: „49 натискания от 300 до 15 000 реда = 112 462 ms“. То вече не
   описва действителността и подвеждаше по два начина наведнъж. jsdom има HTML
   парсер, написан на JavaScript, и е 17–41 пъти по-бавен от Chromium при
   вписване в DOM (медиана 24,8×) — тоест числото беше около двайсет пъти
   по-голямо от истинското; а от друга страна jsdom изобщо НЕ прави оформление
   (layout) и не държи изчертана страница, тоест не мереше точно онова, което в
   истинския прозорец боли.

   В ИСТИНСКИ CHROMIUM 141 (node /tmp/r41/bench-chromium.js, 5 повторения, същата
   разметка на „Книги“, същият src/style.css) вписването на порция от 300 реда е
   ПЛОСКО и евтино на всяка дълбочина — около 7 ms, независимо дали в таблицата
   вече стоят 300 или 14 700 реда. Расте друго — ОФОРМЛЕНИЕТО И ПАМЕТТА НА
   РЕНДЕРА (node /tmp/r41/mem-chromium.js):
        300 реда →    5 400 възела ·    65 ms до нарисуваното · +73 МБ RSS
      1 200 реда →   21 675 възела ·   137 ms                  · +132 МБ
      3 000 реда →   54 075 възела ·   283 ms                  · +248 МБ
     15 000 реда →  270 375 възела · 1 115 ms                  · +1 025 МБ,
                    таблица с височина 751 835 px
   тоест около 70 КБ памет на ред и над секунда замръзнал прозорец на дъното.
   (За сравнение, същите стъпки в jsdom: ~175 ms на порция — число, което не
   отговаря на нищо, което библиотекарят изживява.)

   ЗАТОВА ТАВАН НА ОБЩИЯ БРОЙ РЕДОВЕ. Понеже самото ДОБАВЯНЕ е плоско, при
   разгъване цената идва от това КОЛКО реда стоят на екрана общо.
   RENDER_MAX_ROWS слага таван на точно това число. (Друго е ОТВАРЯНЕТО на
   раздела: там първата порция се чертае и подрежда наново, и цената ѝ расте с
   размера ѝ — затова от v2.4.88 порцията е по-малка, виж RENDER_PAGE_SIZE.)

   ЗАЩО 3 000. Това е последната стъпка от измерването, при която прозорецът
   остава използваем: 283 ms и +248 МБ. Следващата (6 000) вече е 517 ms и
   +~500 МБ, а 15 000 е над секунда и над гигабайт. 3 000 реда са и повече,
   отколкото човек може да прегледа с очи — отвъд тях не се ЧЕТЕ списък, а се
   ТЪРСИ, и правилният отговор е търсене или филтър, не още редове.

   ПРИ ТАВАНА БУТОНЪТ „Покажи още“ СЕ МАХА и на негово място застава изречение,
   което казва колко се виждат от колко и какво да се направи вместо това. Мълком
   отрязан списък е по-лошо от отрязан списък с надпис: библиотекарят решава, че
   книгите ги няма.

   RENDER_PAGE_SIZE е общият размер на порцията. v2.4.88: 100 реда вместо 300 —
   измерено в истински Chromium при 4× забавен процесор (като по-слаб библиотечен
   компютър) и 15 000 книги: отварянето на „Книги“ спадна от 508 на 198 ms,
   „Читатели“ от 565 на 216 ms, „Инвентарна книга“ от 529 на 226 ms. По-малката
   порция не струва нищо при четене, защото следващата се зарежда САМА, щом
   лентата „Покажи още“ влезе в полезрението (autoMoreWatch по-долу) — бутонът
   остава за клавиатура и екранен четец.

   o = { body, bar, rows, limit, painted, total, rowsHtml, emptyHtml, moreHtml }
     body/bar  — CSS селектор или елемент; bar е лентата с „Покажи още“
     rows      — ПЪЛНИЯТ (филтриран) списък; limit — колко от него да се видят
     painted   — колко реда вече стоят в тялото; 0 (по подразбиране) = пълен рендер
     total     — общият брой редове в резултата, когато rows са само заредените
                 порции от базата (прозоречен режим); по подразбиране rows.length
     rowsHtml(part) — HTML за подадените редове; emptyHtml — при нула редове
     moreHtml(more, total) — HTML на лентата отдолу (при достигнат таван на нейно
                 място застава renderCapHtml — един и същ надпис за всички екрани)
   Връща новия брой изчертани редове — извикващият го пази за следващия път. */
const RENDER_PAGE_SIZE = 100;
/* Таванът на ОБЩИЯ брой редове в едно тяло на таблица — виж измерването горе. */
const RENDER_MAX_ROWS = 3000;
window.RENDER_PAGE_SIZE = RENDER_PAGE_SIZE;
window.RENDER_MAX_ROWS = RENDER_MAX_ROWS;
/* Честният надпис на мястото на „Покажи още“, когато таванът е достигнат.
   Нарочно казва три неща: колко се виждат от колко (за да е ясно, че липсващите
   ги ИМА), защо са спрени (прозорецът) и кои са трите изхода, с имената, с които
   се виждат на екрана. */
function renderCapHtml(shown, total) {
  return `<span class="hint">Показани са първите ${shown.toLocaleString('bg-BG')} реда от
    ${total.toLocaleString('bg-BG')}. Останалите ги има — просто не се изчертават наведнъж:
    при повече от ${RENDER_MAX_ROWS.toLocaleString('bg-BG')} реда прозорецът замръзва за секунди и
    заема стотици мегабайта. Стеснете търсенето, използвайте филтрите над таблицата или
    отпечатайте диапазон.</span>`;
}
window.renderCapHtml = renderCapHtml;
function paintRowWindow(o) {
  const body = typeof o.body === 'string' ? $(o.body) : o.body;
  const bar = typeof o.bar === 'string' ? $(o.bar) : o.bar;
  const rows = o.rows || [];
  const limit = o.limit == null ? rows.length : Math.max(0, o.limit);
  /* Таванът се прилага ТУК, в общата машинка, а не във всеки изглед поотделно:
     иначе всеки следващ прозоречен списък трябва да си спомни за него сам, а
     точно това забравяне е поводът тази функция да съществува. */
  const shown = Math.min(limit, rows.length, RENDER_MAX_ROWS);
  /* Общият брой на резултата. В прозоречен режим (порции от базата) rows са само
     заредените дотук, затова истинският общ брой идва отвън; иначе е дължината
     на подадения списък. */
  const total = Math.max(o.total == null ? rows.length : Math.max(0, o.total), rows.length);
  const capped = shown < total && shown >= RENDER_MAX_ROWS;
  const painted = Math.max(0, o.painted || 0);
  /* Добавя се само когато в тялото наистина стоят точно тези `painted` реда
     (body.children.length === painted). Всяко друго положение — ново търсене,
     сменен филтър, друга подредба, прясно пресъздадена таблица — е пълен
     рендер: иначе към резултата от стария филтър биха се долепили редове от
     новия и таблицата би показала смес, която не отговаря на нищо. */
  const append = painted > 0 && shown > painted && body && body.children.length === painted;
  /* Стои ли в тялото ТОЧНО това, което трябва да се види (таванът е достигнат и
     порцията не е пораснала) — тялото не се пипа. Без този ред достигнатият
     таван би карал всяко следващо извикване да пречертава 3 000 реда наново
     (283 ms в Chromium), за да получи същото тяло. */
  const bodyUpToDate = shown > 0 && painted === shown && body && body.children.length === painted;
  if (body && !append && !bodyUpToDate) {
    body.innerHTML = shown ? o.rowsHtml(rows.slice(0, shown)) : (o.emptyHtml != null ? o.emptyHtml : o.rowsHtml([]));
  } else if (body && append) {
    body.insertAdjacentHTML('beforeend', o.rowsHtml(rows.slice(painted, shown)));
  }
  if (bar) {
    bar.innerHTML = capped ? renderCapHtml(shown, total)
      : (o.moreHtml ? o.moreHtml(rows.length - shown, rows.length) : '');
    autoMoreWatch(bar);
  }
  return shown;
}
window.paintRowWindow = paintRowWindow;

/* Самозареждане на следващата порция (v2.4.88). Когато лентата „Покажи още“
   влезе в полезрението (библиотекарят е превъртял до края на изчертаното),
   бутонът в нея се натиска сам — както в списъците на телефон. Лентата се следи
   ЕДНОКРАТНО: след натискането наблюдението се спира, а paintRowWindow го пуска
   наново, когато изчертае следващата порция и новата лента. Така едно
   превъртане зарежда една порция, а не всички до тавана наведнъж; ако екранът
   е толкова висок, че и новата лента пак се вижда, идва още една — колкото да
   се напълни екранът. При достигнат таван в лентата няма бутон и няма какво
   да се натиска. В jsdom (тестовете) IntersectionObserver липсва — нищо. */
let AUTO_MORE_OBS = null;
/* Кой бутон се следи във всяка лента: същият бутон не се „въоръжава“ втори път
   (иначе всяка промяна в изгледа би го натиснала отново, докато предишната
   порция още идва от базата); нов бутон (нова порция) — да. */
const AUTO_MORE_BTN = new WeakMap();
function autoMoreWatch(bar) {
  if (typeof IntersectionObserver !== 'function' || !bar) return;
  if (!AUTO_MORE_OBS) {
    AUTO_MORE_OBS = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        AUTO_MORE_OBS.unobserve(en.target);
        const btn = autoMoreButton(en.target);
        if (btn && !btn.disabled && en.target.isConnected && AUTO_MORE_BTN.get(en.target) === btn) btn.click();
      }
    }, { rootMargin: '0px 0px 200px 0px' });
  }
  const btn = autoMoreButton(bar);
  if (btn && AUTO_MORE_BTN.get(bar) === btn) return;
  AUTO_MORE_OBS.unobserve(bar);
  AUTO_MORE_BTN.set(bar, btn);
  if (btn) AUTO_MORE_OBS.observe(bar);
}
/* Само бутонът „Покажи още“ — не друг бутон, който някой изглед би сложил в лентата. */
function autoMoreButton(bar) {
  return Array.from(bar.querySelectorAll('button')).find(b => /^\s*Покажи още/.test(b.textContent || '')) || null;
}
/* Първото изчертаване на повечето изгледи слага лентата направо в шаблона на
   раздела (без paintRowWindow) — затова и едно общо наблюдение върху #view:
   след всяка промяна в него (веднъж на кадър) лентите „…More“ се проверяват.
   Лентите на всички прозоречни таблици завършват на „More“ (#bMore, #rMore,
   #ibMore, #ovMore, #anlMore, #chrMore, #prsMore, #acqMore, #mzsMore,
   #perIssuesMore). */
let AUTO_MORE_MO = null;
function autoMoreInit() {
  if (AUTO_MORE_MO || typeof MutationObserver !== 'function' || typeof IntersectionObserver !== 'function') return;
  const view = document.getElementById('view');
  if (!view) return;
  let pending = false;
  AUTO_MORE_MO = new MutationObserver(() => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; view.querySelectorAll('[id$="More"]').forEach(autoMoreWatch); });
  });
  AUTO_MORE_MO.observe(view, { childList: true, subtree: true });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoMoreInit);
else autoMoreInit();
window.autoMoreWatch = autoMoreWatch;

/* Звуков сигнал при сканиране (v1.69.0) — кратък висок тон при успех, двоен
   нисък при отказ. При баркод четец очите са върху книгата, не върху екрана —
   звукът е обратната връзка, която реално се забелязва (както в касовите
   системи и в Koha). Изключва се от „Настройки“ → „Външен вид“ (scan_sound).
   Web Audio API — без звукови файлове; в тестова среда (jsdom) AudioContext
   липсва и функцията просто мълчи. */
let AUDIO_CTX = null;
function beep(kind) {
  try {
    const s = SETTINGS_CACHE || {};
    if (s.scan_sound != null && !+s.scan_sound) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    AUDIO_CTX = AUDIO_CTX || new AC();
    const t0 = AUDIO_CTX.currentTime;
    const tone = (freq, start, dur) => {
      const o = AUDIO_CTX.createOscillator(), g = AUDIO_CTX.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      o.connect(g); g.connect(AUDIO_CTX.destination);
      g.gain.setValueAtTime(0.0001, t0 + start);
      g.gain.exponentialRampToValueAtTime(0.2, t0 + start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
      o.start(t0 + start); o.stop(t0 + start + dur + 0.03);
    };
    if (kind === 'err') { tone(220, 0, 0.13); tone(220, 0.17, 0.13); }
    else tone(880, 0, 0.09);
  } catch (e) { console.error('Звуков сигнал:', e.message); }
}
window.beep = beep;

/* Прозорците се затварят с кратка огледална анимация (v1.69.0). Ако веднага
   след closeModal() се отвори нов прозорец, отложеното изчистване се отменя —
   иначе таймерът би изтрил току-що отвореното съдържание. */
let MODAL_CLOSE_T = null;
/* Колко живее прозорецът СЛЕД затварянето (изчезването е с преход, не мигом).
   Числото е на едно място, защото по него се води и пазачът срещу двойно
   вписване в bootstrap.js: докато прозорецът се вижда, бутонът в него не бива
   да оживява отново. Сменя ли се тук, сменя се и преходът в style.css. */
const MODAL_FADE_MS = 140;
window.MODAL_FADE_MS = MODAL_FADE_MS;
/* Действие след затваряне на прозореца — например опресняване на списъка отдолу.
   Прозорецът се затваря по ТРИ начина: бутон в подножието, ✕ в заглавието и Esc.
   Досега опресняването висеше само на един от бутоните (кардексът на периодиката),
   тоест затваряне с ✕ или с Esc оставяше списъка отзад със старите числа —
   току-що вписан брой продължаваше да се води неполучен. */
let MODAL_ON_CLOSE = null;
function onModalClose(fn) { MODAL_ON_CLOSE = typeof fn === 'function' ? fn : null; }
window.onModalClose = onModalClose;
/* ЗАДЪРЖАНЕ НА ФОКУСА В ПРОЗОРЕЦА (v2.4.44).
   Измерено с отворена форма „Нов документ“: Tab минава поле → „Отказ“ → „Запиши“
   → и ИЗЛИЗА в страничната лента ЗАД затъмнението, където Enter отваря друг
   раздел, а попълнената форма остава отворена и невидима зад него. Затова обходът
   се затваря в кръг, а самият прозорец се обявява като диалог, за да го съобщи и
   екранният четец. Прилага се на двата слоя и на askConfirm(). */
/* Видимостта се проверява само там, където средата НАИСТИНА мери оформление.
   Без това условие клопката е празна навсякъде, където няма истинско
   разполагане (безглав преглед, автоматична проверка): getClientRects() връща
   нула за всичко, списъкът излиза празен, trapTab() се отказва мълчаливо и
   обходът пак излиза в менюто зад затъмнението — тоест поправката би минала за
   налична, без да работи. getClientRects() е и по-точно от offsetParent, който
   е null и за напълно видим елемент с position:fixed. */
function focusables(box) {
  const measured = !!(document.body && document.body.getClientRects().length);
  return [...box.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')]
    .filter(el => !el.disabled && el.tabIndex !== -1 && !el.closest('[hidden]')
      && (!measured || el.getClientRects().length > 0));
}
function trapTab(box, e) {
  if (e.key !== 'Tab') return;
  const f = focusables(box);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && (document.activeElement === first || !box.contains(document.activeElement))) {
    e.preventDefault(); last.focus();
  } else if (!e.shiftKey && (document.activeElement === last || !box.contains(document.activeElement))) {
    e.preventDefault(); first.focus();
  }
}
window.trapTab = trapTab;
function markDialog(box, label) {
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  if (label) box.setAttribute('aria-label', label);
}
function modal(title, body, footer) {
  MODAL_ON_CLOSE = null;
  clearTimeout(MODAL_CLOSE_T);
  $('#veil').classList.remove('closing');
  $('#modal').innerHTML =
    `<header><h2>${esc(title)}</h2><button class="x" onclick="closeModal()">&times;</button></header>
     <div class="body">${body}</div>
     ${footer ? `<footer>${footer}</footer>` : ''}`;
  markDialog($('#modal'), title);
  $('#veil').classList.add('on');
  setTimeout(() => { const i = $('#modal input,#modal select,#modal textarea'); if (i) i.focus(); }, 40);
}
document.addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const on = (sel) => { const v = $(sel); return v && v.classList.contains('on') && !v.classList.contains('closing'); };
  /* Отгоре надолу, по същия ред, по който ги затваря и Esc: въпросът (z-index
     90) е над прегледа преди печат (80), а той — над двата слоя прозорци.
     Прегледът се отваря ВЪРХУ отворен прозорец („Квитанция“ в сметката на
     читателя, „Печат на акта“ и др.) и дотук капанът не го познаваше: Tab
     дърпаше фокуса в прозореца ОТДОЛУ, а „Печат…“, „Запази PDF…“ и „Отказ“
     ставаха недостижими с клавиатура (проверка при прегледа на v2.4.45). */
  if (on('#veilC')) trapTab($('#modalC'), e);
  else if (on('#printPreview')) trapTab($('#printPreview'), e);
  else if (on('#veil2')) trapTab($('#modal2'), e);
  else if (on('#veil')) trapTab($('#modal'), e);
}, true);
function closeModal() {
  const veil = $('#veil');
  if (!veil.classList.contains('on') || veil.classList.contains('closing')) return;
  veil.classList.add('closing');
  clearTimeout(MODAL_CLOSE_T);
  MODAL_CLOSE_T = setTimeout(() => {
    veil.classList.remove('on', 'closing');
    $('#modal').innerHTML = '';
  }, MODAL_FADE_MS);
  const after = MODAL_ON_CLOSE;
  MODAL_ON_CLOSE = null;
  if (after) { try { after(); } catch (err) { console.error('след затваряне на прозорец:', err); } }
}
window.closeModal = closeModal;

/* Втори слой — за помощни прозорци върху вече отворена форма (изборът на УДК).
   Първият слой остава непокътнат, за да не се губи попълненото. */
let MODAL2_CLOSE_T = null;
function modal2(title, body, footer) {
  clearTimeout(MODAL2_CLOSE_T);
  $('#veil2').classList.remove('closing');
  $('#modal2').innerHTML =
    `<header><h2>${esc(title)}</h2><button class="x" onclick="closeModal2()">&times;</button></header>
     <div class="body">${body}</div>
     ${footer ? `<footer>${footer}</footer>` : ''}`;
  markDialog($('#modal2'), title);
  $('#veil2').classList.add('on');
}
function closeModal2() {
  const veil = $('#veil2');
  if (!veil.classList.contains('on') || veil.classList.contains('closing')) return;
  veil.classList.add('closing');
  clearTimeout(MODAL2_CLOSE_T);
  MODAL2_CLOSE_T = setTimeout(() => {
    veil.classList.remove('on', 'closing');
    $('#modal2').innerHTML = '';
  }, MODAL_FADE_MS);
}
window.closeModal2 = closeModal2;

// Esc затваря най-горния отворен прозорец. Прозорец в процес на затваряне
// (.closing, 140 ms) се брои за вече затворен — иначе две бързи натискания
// на Esc биха „изяли“ второто, вместо да затворят и долния слой.
const veilOpen = (sel) => { const v = $(sel); return v.classList.contains('on') && !v.classList.contains('closing'); };
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const pp = $('#printPreview');
  if (pp && pp.classList.contains('on')) ppClose(); // прегледът преди печат е най-отгоре (v1.71.0)
  else if (veilOpen('#veil2')) closeModal2();
  else if (veilOpen('#veil')) closeModal();
});

/* Предпазител при Ctrl+P извън печатните екрани (v1.70.0) — #printArea е
   празен, докато не мине през doPrint() (виж по-долу); печатната таблица
   (@media print{body *{visibility:hidden}}) показва само нея. Без този
   предпазител Ctrl+P на произволен екран (Табло, Книги, Настройки…) даваше
   празна страница без никакво обяснение защо. window.print() тук НЕ се вика
   директно — само предупреждава и връща потребителя към собствения бутон
   „Печат“ на съответния раздел. */
window.addEventListener('beforeprint', () => {
  const pa = $('#printArea');
  if (!pa) return;
  /* От v2.3.0 doPrint() държи документа като низ и пълни #printArea чак при
     „Печат…“ (виж PRINT_HTML по-долу). Ctrl+P при ОТВОРЕН преглед заобикаля
     бутона — затова документът се вкарва тук, иначе тъкмо подготвеният
     документ би излязъл като празна страница. */
  if (!pa.innerHTML.trim() && PRINT_HTML) ppFillPrintArea();
  if (!pa.innerHTML.trim()) {
    toast('Тук няма подготвен документ за печат — ползвайте бутона „Печат“ в съответния раздел.', 'err');
  }
});

/* ---------------- askText: заместител на window.prompt() ----------------
   Electron НЕ поддържа window.prompt() — извикването хвърля „prompt() is not
   supported.“ право в handler-а на бутона. Проверено с истинския Electron 43
   от package.json. Резултатът е най-лошият възможен вид дефект: бутонът не
   прави НИЩО — без прозорец, без съобщение, без грешка на екрана. Точно
   затова „Витрини в каталога“ изглеждаха счупени: „+ Нова витрина“ умираше
   на първия ред и витрина не можеше да се създаде изобщо (а без витрина и
   всичко останало в раздела е безсмислено).

   Тук прозорецът е същият като всички други в програмата (modal/modal2),
   така че се държи еднакво: Enter потвърждава, Esc/× отказва. Връща Promise
   с въведения текст или null при отказ — и ЗАДЪЛЖИТЕЛНО се разрешава при
   всеки изход, за да не увисне извикващият код.

   Ползва втория слой (modal2), ако вече има отворен прозорец — иначе би
   изтрил формата, върху която е извикан (напр. бележка към посещение по
   домовете се пита върху вече отворената картонена справка). */
function askText(title, opts) {
  opts = opts || {};
  const second = veilOpen('#veil');
  const show = second ? modal2 : modal;
  const hide = second ? closeModal2 : closeModal;
  const rootSel = second ? '#modal2' : '#modal';
  return new Promise(resolve => {
    show(title,
      `<form id="askTextF" onsubmit="return false">
         ${/* opts.type: 'password' (v2.4.96, Н18) — прозорец, който пита за
               парола, получава същото поле с „Покажи паролата“ като формите. */''}
         ${fld(opts.label || 'Стойност', 'v', { val: opts.value || '', hint: opts.hint, type: opts.type === 'password' ? 'password' : 'text' })}
       </form>${opts.note ? `<div class="hint">${esc(opts.note)}</div>` : ''}`,
      `<button class="btn" data-ask="cancel">Отказ</button>
       <button class="btn pri" data-ask="ok">${esc(opts.okLabel || 'Готово')}</button>`);
    const box = $(rootSel);
    const input = box.querySelector('input[name="v"]');
    let done = false;
    const finish = (val) => {
      if (done) return;
      done = true;
      document.removeEventListener('keydown', onKey, true);
      hide();
      resolve(val);
    };
    // Esc се обработва и от общия слушател по-горе (той само затваря прозореца);
    // тук е нужен собствен, за да се разреши и обещанието, вместо да увисне.
    /* stopPropagation (одит v2.4.27): общият слушател на Esc е в bubble фазата
       и виждаше #veil2 вече като „.closing“ → падаше на #veil и затваряше и
       формата отдолу (напр. картата „Обслужване по домовете“ с невписаните
       редакции) от едно-единствено натискане. */
    function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); finish(null); } }
    document.addEventListener('keydown', onKey, true);
    box.querySelector('[data-ask="ok"]').addEventListener('click', () => finish(input.value));
    box.querySelector('[data-ask="cancel"]').addEventListener('click', () => finish(null));
    const x = box.querySelector('header .x');
    if (x) x.addEventListener('click', () => finish(null));
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); finish(input.value); }
    });
    input.focus();
    input.select();
  });
}
window.askText = askText;

/* ---------------- askConfirm: заместител на window.confirm() (v2.4.33) ----------------
   Дотук всеки въпрос „Да изтрия ли…?“ минаваше през родния confirm() на
   Electron: системен прозорец с чужд външен вид, бутони „OK“ / „Cancel“ на
   английски, без икона, без отличаване на необратимото от обикновения въпрос
   и с текст, който се чете като едно сиво каре. Тук въпросът е прозорец на
   самата програма (същите #veil/#modal като всички други): икона и цвят по
   вида на действието, заглавие, текстът с неговите редове, бутон „Отказ“ и
   бутон с ИМЕТО на действието („Изтрий“, „Продължи“, „Да“) — червен при
   необратимо действие, основен при обикновен въпрос.

   Видът се извежда от текста, ако не е подаден изрично (opts.kind):
     'delete' — изтриване (червен бутон „Изтрий“; фокусът е на „Отказ“);
     'danger' — друго необратимо действие (червен „Продължи“; фокус на „Отказ“);
     'warn'   — обратимо, но тежко/изненадващо (кехлибарено; фокус на „Отказ“);
     'ask'    — обикновен въпрос (основен бутон „Да“; фокусът е на него).
   Първият ред на текста, отделен с празен ред, става заглавие (както вече
   се пишеха „НЕОБРАТИМО“, „РЕДАКЦИЯ НА ЗАПИС В ИНВЕНТАРНАТА КНИГА“ — главните
   букви се свалят до нормално изписване). opts: { title, okLabel,
   cancelLabel, kind }.

   Връща Promise<boolean> — както confirm(), но асинхронно; разрешава се при
   всеки изход (бутон, Esc), за да не увисне извикващият код. Има СОБСТВЕН
   слой (#veilC/#modalC, над двата слоя прозорци и над прегледа преди печат):
   въпросът се задава и от бутон във форма на първия слой (картата на читател,
   сметката), и от форма на втория (правило за категория в Настройки) — ако
   ползваше modal/modal2, щеше да изтрие точно формата, от която е зададен,
   и при „Отказ“ библиотекарят би загубил попълненото. Фокусът се връща на
   елемента, който е бил активен преди въпроса (бутона, който го е задал).

   Автоматизация и тестове: ако confirm() е подменен с обикновена функция
   (не е [native code] — така правят всички тестове на екранния слой и
   e2e-app.js, които отговарят програмно и записват зададения въпрос),
   въпросът се предава на нея и прозорецът не се отваря. */
const CFM_ICON = {
  delete: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  danger: '<path d="M12 4L2.8 20h18.4L12 4z"/><path d="M12 10v4.5M12 17.4v.01"/>',
  warn: '<path d="M12 4L2.8 20h18.4L12 4z"/><path d="M12 10v4.5M12 17.4v.01"/>',
  ask: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.6a2.4 2.4 0 1 1 3.4 2.2c-.7.4-1 .9-1 1.7M12 16.6v.01"/>'
};
const CFM_LABEL = { delete: 'Изтрий', danger: 'Продължи', warn: 'Продължи', ask: 'Да' };
const CFM_TITLE = { delete: 'Изтриване', danger: 'Необратимо действие', warn: 'Внимание', ask: 'Потвърждение' };
function cfmParse(text, opts) {
  let title = opts.title, body = text;
  const m = /^([^\n]{3,90})\n\n([\s\S]+)$/.exec(text);
  if (m) {
    const line = m[1].trim();
    const letters = line.replace(/[^\p{L}]/gu, '');
    // Заглавие с главни букви → нормално изписване („НЕОБРАТИМО“ → „Необратимо“).
    if (!title) title = letters && letters === letters.toUpperCase() ? line.charAt(0) + line.slice(1).toLowerCase() : line;
    body = m[2]; // редът-заглавие не се повтаря в текста, дори заглавието да е подадено изрично
  }
  const del = /изтри/i.test(text);
  const danger = del || /необратим|анулира|премахван|изключван|спиране|рестартира|изоставя|снемане|замени текущите/i.test(text);
  const kind = CFM_ICON[opts.kind] ? opts.kind : (del ? 'delete' : danger ? 'danger' : 'ask');
  return { kind, title: title || CFM_TITLE[kind], body: body.trim(),
    okLabel: opts.okLabel || CFM_LABEL[kind], cancelLabel: opts.cancelLabel || 'Отказ' };
}
let CFM_CLOSE_T = null;
function askConfirm(text, opts) {
  opts = opts || {};
  text = String(text ?? '');
  const c = window.confirm;
  if (typeof c === 'function' && !/\[native code\]/.test(Function.prototype.toString.call(c))) {
    return Promise.resolve(!!c(text));
  }
  const p = cfmParse(text, opts);
  const veil = $('#veilC'), box = $('#modalC');
  if (!veil || !box) return Promise.resolve(!!(c && c(text)));
  clearTimeout(CFM_CLOSE_T);
  veil.classList.remove('closing');
  box.className = 'modal cfm ' + p.kind;
  /* Ролята стои върху ЦЕЛИЯ прозорец, а не върху .body: „Отказ“ и бутонът на
     действието са в <footer>, тоест дотук самите бутони на диалога оставаха
     ИЗВЪН елемента, обявен за диалог. */
  box.setAttribute('role', 'alertdialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-labelledby', 'cfmTitle');
  box.setAttribute('aria-describedby', 'cfmMsg');
  box.innerHTML =
    `<div class="body">
       <span class="cfmIco" aria-hidden="true">${svgIcon(CFM_ICON[p.kind])}</span>
       <div class="cfmText"><h2 class="cfmTitle" id="cfmTitle"></h2><div class="cfmMsg" id="cfmMsg"></div></div>
     </div>
     <footer>
       <button class="btn" data-ask="cancel">${esc(p.cancelLabel)}</button>
       <button class="btn ${p.kind === 'delete' || p.kind === 'danger' ? 'dgr' : 'pri'}" data-ask="ok">${esc(p.okLabel)}</button>
     </footer>`;
  box.querySelector('.cfmTitle').textContent = p.title;
  box.querySelector('.cfmMsg').textContent = p.body;
  veil.classList.add('on');
  const prev = /** @type {HTMLElement} */ (document.activeElement);
  return new Promise(resolve => {
    let done = false;
    const finish = (val) => {
      if (done) return;
      done = true;
      document.removeEventListener('keydown', onKey, true);
      veil.classList.add('closing');
      CFM_CLOSE_T = setTimeout(() => { veil.classList.remove('on', 'closing'); box.innerHTML = ''; }, MODAL_FADE_MS);
      if (prev && prev.isConnected && typeof prev.focus === 'function') prev.focus();
      resolve(val);
    };
    function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); finish(false); } }
    document.addEventListener('keydown', onKey, true);
    box.querySelector('[data-ask="ok"]').addEventListener('click', () => finish(true));
    box.querySelector('[data-ask="cancel"]').addEventListener('click', () => finish(false));
    // При необратимо действие Enter не бива да го извърши по инерция — фокусът е на „Отказ“.
    box.querySelector(p.kind === 'ask' ? '[data-ask="ok"]' : '[data-ask="cancel"]').focus();
  });
}
window.askConfirm = askConfirm;

/* ---------------- Поле за парична сума (v2.4.51) ----------------
   Записва се в ЕВРО, но до полето стои второ, в ЛЕВА: старите фактури, актове и
   инвентарни описи са в лева и библиотекарката пише каквото пише на документа
   пред нея, вместо да смята наум. Двете се следят взаимно при писане.

   Полето в лева НЯМА атрибут name — formData() събира само наименувани полета,
   тоест към обработчика заминава единствено сумата в евро и нито един канал не
   се променя заради второто поле. */
/* ПОЛЕТАТА СА ТЕКСТОВИ, НЕ <input type="number"> (v2.4.67).
   Измерено в истински Chromium (същият двигател като в Electron), с език на
   прозореца bg-BG: при type="number" запетаята просто НЕ СЕ ПРИЕМА — нито при
   писане, нито при поставяне — и полето остава с цифрите без нея:
       написано или поставено „12,50“ → value „1250“,  validity.badInput = false
       „2,7“                          → value „27“
   Тоест цена, вписана с българската десетична запетая, се записваше СТО ПЪТИ
   по-голяма — в инвентарната книга, в КДБФ, в годишния отчет, — без нито един
   сигнал. Тестовете на екраните вървят в jsdom, който не прави това филтриране,
   затова нищо не го беше хванало.
   Сега полетата са текстови (inputmode="decimal" пази цифровата клавиатура), а
   formData() превръща „12,50“ в „12.50“ за всяко поле с data-money — тоест
   обработчиците получават точно онова, което получаваха от числовото поле при
   вярно въвеждане, и не са пипани. Невалиден текст стига до обработчика както
   е и той решава: цената на документ се отказва поименно (parseBookPrice). */
function mnyField(label, name, opts) {
  opts = opts || {};
  const празно = opts.val === '' || opts.val == null;
  const e = празно ? '' : eur(opts.val);
  const b = празно ? '' : bgn(opts.val);
  return `<div class="field">
    <label for="mf_${name}">${esc(label)}${opts.req ? ' <b class="req" aria-hidden="true">*</b>' : ''}${opts.hint ? ' <span class="fh">' + opts.hint + '</span>' : ''}</label>
    <div class="mnyPair">
      <input id="mf_${name}" name="${name}" type="text" inputmode="decimal" data-money ${opts.req ? 'required' : ''} value="${esc(e)}"
        aria-label="${esc(label)} в евро"><span class="mnyCur">€</span>
      <input type="text" inputmode="decimal" data-bgn-for="${name}" value="${esc(b)}"
        aria-label="${esc(label)} в лева (за документ отпреди 2026 г.)"><span class="mnyCur">лв.</span>
    </div>
    <div class="fh mnyNote">Записва се в евро; дясното поле е за сума по документ в лева.</div>
  </div>`;
}
window.mnyField = mnyField;
/* ПОЛЕ ЗА ДЕСЕТИЧНО ЧИСЛО, КОЕТО НЕ Е ПАРИ (v2.4.69, кръг 44, находка П1).
   (а) КАКВО СТАВАШЕ ДОТУК. Поправката на запетаята от v2.4.67 обхвана само
       полетата за пари. „Кратност на обезщетението“ и „Наказание (дни без
       заемане за всеки ден забава)“ останаха <input type="number"> — а Chromium с
       език bg-BG просто изпуска запетаята: написано „2,5“ → записано 25, „1,5“ →
       15, „0,5“ → 5. Измерено (тестер № 1, сценарий 3): предложението за изгубена
       книга с цена 5,00 € ставаше 125,00 € вместо 12,50 €, а половин ден
       наказание на ден забава — пет дни.
   (б) ЗАЩО Е ГРЕШНО. Двете числа са решение на настоятелството (чл. 43, ал. 2 —
       обезщетението; вътрешните правила — наказанието). Десеткратно по-голямо
       обезщетение, предложено на читател, е точно „изискване на програмата“,
       каквото тя няма право да поставя, а читателят с половин ден наказание на
       ден получава десетократно по-дълго спиране.
   (в) ЗАЩО ПОПРАВКАТА Е ТОЧНО ТАЗИ. Същото лечение като при парите, но без
       второто поле в лева: текстово поле с inputmode="decimal" (цифровата
       клавиатура остава) и маркер data-decimal, по който fieldValue() превръща
       „2,5“ в „2.5“ — обработчиците получават точно видът, който им даваше
       числовото поле при вярно въвеждане. Невалиден текст НЕ се подменя: екранът
       го хваща с badDecimalField() преди записа и казва кое поле, а ако все пак
       стигне до обработчика, той го вижда както е написан.
   КАК СЕ ПОЛЗВА: decField(етикет, име, { val, req, min, hint }) на мястото на
   fld(…, { type: 'number', step: '0.1' }) — само за числата с дробна част.
   Цели числа (дни, брой) си остават type="number": там запетая няма какво да
   изгуби. */
function decField(label, name, opts) {
  opts = opts || {};
  const val = opts.val === '' || opts.val == null ? '' : String(opts.val);
  return `<div class="field"><label for="df_${name}">${esc(label)}${opts.req ? ' <b class="req" aria-hidden="true">*</b>' : ''}${opts.hint ? ' <span class="fh">' + opts.hint + '</span>' : ''}</label>
    <input id="df_${name}" name="${name}" type="text" inputmode="decimal" data-decimal ${opts.req ? 'required' : ''}
      ${opts.min != null ? 'data-min="' + esc(String(opts.min)) + '"' : ''} value="${esc(val)}"></div>`;
}
window.decField = decField;
/* Етикетът на първото десетично поле в `root` с текст, който не е число (или е
   под data-min) — за отказ ПРЕДИ записа, с името на полето. null = всичко е наред.
   Празното поле е позволено: при тези настройки то значи „по подразбиране“. */
function badDecimalField(root) {
  const scope = typeof root === 'string' ? $(root) : root;
  if (!scope) return null;
  for (const el of scope.querySelectorAll('input[data-decimal]')) {
    const raw = String(el.value == null ? '' : el.value).trim();
    if (!raw) continue;
    const n = decimalParse(raw);
    const min = el.getAttribute('data-min');
    if (!Number.isFinite(n) || (min != null && n < Number(min))) {
      const lbl = el.closest('.field') && el.closest('.field').querySelector('label');
      const name = lbl ? (lbl.firstChild ? lbl.firstChild.textContent : lbl.textContent) : el.name;
      return { label: name.replace(/\*/g, '').trim(), value: raw };
    }
  }
  return null;
}
window.badDecimalField = badDecimalField;
/* Отбелязва (или разчиства) поле за пари, чийто текст не е сума — рамка и
   изречение на мястото на бележката под двойката полета. Текстът казва какво
   НЕ е станало (полето в другата валута не е попълнено) и какво да се направи. */
function mnyMark(input, msg) {
  if (!input) return;
  const box = input.closest('.field');
  const note = box && box.querySelector('.mnyNote');
  if (msg) {
    input.setAttribute('aria-invalid', 'true');
    input.style.borderColor = 'var(--red)';
    if (note) {
      if (!note.dataset.orig) note.dataset.orig = note.textContent;
      note.textContent = msg;
      note.style.color = 'var(--red)';
    }
  } else {
    input.removeAttribute('aria-invalid');
    input.style.borderColor = '';
    if (note && note.dataset.orig) { note.textContent = note.dataset.orig; note.style.color = ''; }
  }
}
/* Първото поле за пари в `root`, отбелязано като неразчетено (П3, v2.4.69) —
   { label, value } или null. Викат го saveBook/saveAcq ПРЕДИ проверката за
   задължителни полета: иначе празното поле „€“ би дало „Цена е задължително
   поле.“ — вярно, но подвеждащо, защото човекът е написал сума, само в лева. */
function badMoneyField(root) {
  const scope = typeof root === 'string' ? $(root) : root;
  if (!scope) return null;
  const el = scope.querySelector('input[data-bgn-for][data-bad], input[data-money][aria-invalid="true"]');
  if (!el) return null;
  const lbl = el.closest('.field') && el.closest('.field').querySelector('label');
  // Първият текстов възел на етикета — без звездичката и без подсказката до него.
  const name = lbl ? (lbl.firstChild ? lbl.firstChild.textContent : lbl.textContent) : '';
  return { label: name.replace(/\*/g, '').trim(), value: String(el.value || '').trim(),
    leva: el.hasAttribute('data-bgn-for') };
}
window.badMoneyField = badMoneyField;
/* Един делегиран слушател за цялата програма, вместо закачане във всяка форма:
   прозорците се пресъздават при всяко отваряне и ръчното закачане се пропуска
   лесно (точно това се беше случило с двойното поле за цена в „Книги“).

   НЕРАЗЧЕТЕН ТЕКСТ ВЕЧЕ НЕ СТАВА 0,00 (v2.4.69, кръг 44, находка П3).
   (а) Дотук и двете посоки минаваха през moneyNum(), която връща 0 за всичко
       непознато: „2,40 лв.“ в полето „лв.“ → „0.00“ в полето „€“, записът минаваше
       и цена 0 влизаше в инвентарната книга и в КДБФ (тестер № 1, сценарий 3);
       „1.234,50“ в полето „€“ → „0.00“ в полето „лв.“.
   (б) Нулата е правдоподобна оценка („безплатно“) и по нищо не личи, че е грешка.
   (в) Сега: означението „лв.“ в левовото поле се приема (виж bgnInputParse);
       всичко друго, което не е сума, НЕ попълва другото поле — то се изпразва,
       полето се отбелязва с червено и бележката под него казва защо. При запис
       fieldValue() праща към обработчика САМИЯ написан текст, а не празното поле,
       тоест обработчикът го отказва поименно („Цената „2,4х лв.“ не е число…“),
       вместо празното поле да мине за „0“ или за „няма обявена стойност“. */
document.addEventListener('input', (e) => {
  const el = /** @type {HTMLInputElement} */ (e.target);
  if (!el || el.tagName !== 'INPUT') return;
  const заЛева = el.getAttribute && el.getAttribute('data-bgn-for');
  if (заЛева) {
    const цел = el.form ? el.form.querySelector(`[name="${заЛева}"]`)
      : document.querySelector(`[name="${заЛева}"]`);
    if (!цел) return;
    const raw = String(el.value == null ? '' : el.value).trim();
    const n = raw === '' ? NaN : bgnInputParse(raw);
    if (raw === '' || Number.isFinite(n)) {
      /** @type {HTMLInputElement} */ (цел).value = raw === '' ? '' : (n / EUR_RATE).toFixed(2);
      el.removeAttribute('data-bad');
      mnyMark(el, null); mnyMark(цел, null);
    } else {
      /** @type {HTMLInputElement} */ (цел).value = '';
      el.setAttribute('data-bad', '1');
      mnyMark(el, '„' + raw + '“ не е сума в лева — полето „€“ НЕ е попълнено и записът ще бъде '
        + 'отказан. Напишете сумата с цифри, напр. 2,40.');
    }
    return;
  }
  if (!el.name) return;
  const огледало = /** @type {HTMLInputElement} */ (document.querySelector(`[data-bgn-for="${el.name}"]`));
  if (!огледало) return;
  const raw = String(el.value == null ? '' : el.value).trim();
  const n = raw === '' ? NaN : decimalParse(raw);
  огледало.removeAttribute('data-bad');
  mnyMark(огледало, null);
  if (raw === '' || Number.isFinite(n)) {
    огледало.value = raw === '' ? '' : bgn(n);
    mnyMark(el, null);
  } else {
    огледало.value = '';
    mnyMark(el, '„' + raw + '“ не е сума — полето „лв.“ НЕ е попълнено и записът ще бъде отказан. '
      + 'Напишете сумата с цифри, десетичната част със запетая: 1234,50 (без точка за хилядите).');
  }
});

/* СТОЙНОСТТА НА ЕДНО ПОЛЕ ЗА ОБРАБОТЧИКА — на едно място (v2.4.67).
   Ползват я и formData(), и setupFormData() в src/views/settings.js: докато
   правилото стоеше само във formData, Настройки (които събират полетата си сами)
   записваха „0,10“ € забава на ден като 0 — parseFloat спира на запетаята.
   Поле за пари (data-money, виж mnyField): „12,50“ и „1 234,50“ → „12.50“ и
   „1234.50“ — точно видът, който числовото поле даваше. Друг текст минава
   непроменен и обработчикът го отказва или решава какво е. */
function fieldValue(el) {
  if (el.type === 'checkbox') return el.checked;
  if (el.hasAttribute && el.hasAttribute('data-money')) {
    /* П3 (v2.4.69): ако сумата е написана в полето „лв.“ и не се разчита, полето
       „€“ е празно — но празно тук значи „0“ или „няма обявена стойност“. Затова
       към обработчика отива написаното в „лв.“, с думата за валутата, и той го
       отказва поименно. Виж слушателя за 'input' по-горе. */
    const лв = el.name && (el.form ? el.form.querySelector(`[data-bgn-for="${el.name}"]`)
      : document.querySelector(`[data-bgn-for="${el.name}"]`));
    if (лв && лв.hasAttribute('data-bad')) {
      const t = String(лв.value == null ? '' : лв.value).trim();
      return /лв|лева|bgn/i.test(t) ? t : t + ' лв.';
    }
    const raw = String(el.value == null ? '' : el.value).trim();
    const compact = raw.replace(/\s/g, '');
    return MONEY_RE.test(compact) ? compact.replace(',', '.') : raw;
  }
  /* Десетично число, което не е пари (decField, П1 — v2.4.69): същото правило. */
  if (el.hasAttribute && el.hasAttribute('data-decimal')) {
    const raw = String(el.value == null ? '' : el.value).trim();
    const compact = raw.replace(/\s/g, '');
    return MONEY_RE.test(compact) ? compact.replace(',', '.') : raw;
  }
  return el.value;
}
window.fieldValue = fieldValue;
/** Полетата на формата по `name`. Кои са те, знае само HTML-ът на формата —
    затова отговорът е `any`: договорът (types/ipc-contract.d.ts) проверява
    обектите, сглобени в кода, но не и полетата на форма (виж CONTRIBUTING).
    @param {string} sel
    @returns {any} */
function formData(sel) {
  /** @type {Record<string, any>} */
  const out = {};
  $(sel).querySelectorAll('input,select,textarea').forEach(el => {
    if (!el.name) return;
    out[el.name] = fieldValue(el);
  });
  return out;
}

/* Затворен файлов диалог („Отказ“ в прозореца на Windows) не е грешка — handler-ите
   го връщат като FILE_DIALOG_CANCELLED, а тук се преглъща без червено известие
   (одит v2.4.29: четири места го показваха като „Отказано от потребителя.“). */
const FILE_DIALOG_CANCELLED = 'Отказано от потребителя.';
/** Отговорът на обработчика, без обвивката { ok, data } — или null при грешка
    (тя вече е казана с toast). Типът на данните идва от договора
    (types/ipc-contract.d.ts) за описаните канали.
    @template T
    @param {Promise<IpcResult<T>>} promise
    @param {string | null} [okMsg]   null — без съобщение за успех
    @returns {Promise<T | null>} */
async function call(promise, okMsg) {
  /* „Изчаква се базата данни…“ след 2,5 s (v2.4.96, т. 9) — само при обща база; виж views/network.js. */
  const wait = typeof window.netWaitStart === 'function' ? window.netWaitStart() : null;
  let res;
  try { res = await promise; }
  finally { if (wait != null && typeof window.netWaitEnd === 'function') window.netWaitEnd(wait); }
  if (!res.ok) { if (res.error !== FILE_DIALOG_CANCELLED) toast(res.error || 'Възникна грешка.', 'err'); return null; }
  if (okMsg) { toast(okMsg, 'ok'); markSaved(); }
  return res.data;
}

/* ---------------- Меню „⋯“ за действията на един ред (v2.4.50) ----------------
   В „Читатели“ на всеки ред стояха ШЕСТ бутона по 24 px — при 9 реда това са 54
   бутона на един екран, а най-видното нещо на реда беше червеното „Изтрий“.
   Остават най-често използваните, а останалите се събират тук.

   Изскачащото меню е ЕДНО за цялата страница и стои в <body> с position:fixed.
   Причината е измерена: таблиците са в .wrap{overflow-x:auto}, а това прави
   кутията изрязваща и по вертикала — меню, нарисувано вътре в реда, би било
   отрязано от долния ръб на таблицата. Съдържанието се копира от скрития
   .rowMoreItems на самия ред, тоест всеки раздел си пише бутоните както преди,
   с готовите onclick-ове. */
let ROW_MENU_BTN = null;
function rowMenuClose() {
  const pop = $('#rowMenuPop');
  if (!pop || !pop.classList.contains('on')) return;
  pop.classList.remove('on');
  pop.innerHTML = '';
  if (ROW_MENU_BTN) {
    ROW_MENU_BTN.setAttribute('aria-expanded', 'false');
    /* Фокусът се връща на копчето, а не пада в началото на страницата. */
    if (ROW_MENU_BTN.isConnected) ROW_MENU_BTN.focus();
    ROW_MENU_BTN = null;
  }
}
window.rowMenuClose = rowMenuClose;
function rowMenu(btn) {
  const pop = $('#rowMenuPop');
  /* closest('.rowActs'), а не parentElement: копчето „⋯“ винаги е в .rowActs, но
     разделите го обвиват различно и пряката връзка родител–дете е чуплива. */
  const acts = (btn.closest && btn.closest('.rowActs')) || btn.parentElement;
  const items = acts && acts.querySelector('.rowMoreItems');
  if (!pop || !items) return;
  const same = ROW_MENU_BTN === btn && pop.classList.contains('on');
  rowMenuClose();
  if (same) return;                       // второто натискане по същото копче затваря
  ROW_MENU_BTN = btn;
  pop.innerHTML = items.innerHTML;
  /* Копчетата се обявяват като редове на меню. Без това четецът съобщава „меню,
     0 елемента“ — role="menu" на кутията изисква role="menuitem" в нея. */
  pop.querySelectorAll('button, a').forEach(el => el.setAttribute('role', 'menuitem'));
  pop.classList.add('on');
  btn.setAttribute('aria-expanded', 'true');
  /* Мястото се смята след показването — дотогава менюто няма размери. Ако не
     стига до долния ръб на прозореца, изскача НАГОРЕ; ако излиза вдясно,
     подравнява се по десния си ръб с копчето. */
  const r = btn.getBoundingClientRect(), p = pop.getBoundingClientRect();
  const below = window.innerHeight - r.bottom;
  pop.style.top = (below > p.height + 8 ? r.bottom + 4 : Math.max(8, r.top - p.height - 4)) + 'px';
  pop.style.left = Math.max(8, Math.min(r.right - p.width, window.innerWidth - p.width - 8)) + 'px';
  const first = pop.querySelector('button, a');
  if (first) first.focus();
}
window.rowMenu = rowMenu;
document.addEventListener('click', (e) => {
  const pop = $('#rowMenuPop');
  if (!pop || !pop.classList.contains('on')) return;
  if (pop.contains(e.target)) { setTimeout(rowMenuClose, 0); return; }   // избрано действие
  if (ROW_MENU_BTN && ROW_MENU_BTN.contains(e.target)) return;           // rowMenu() ще се справи
  rowMenuClose();
}, true);
document.addEventListener('keydown', (e) => {
  const pop = $('#rowMenuPop');
  if (!pop || !pop.classList.contains('on')) return;
  if (e.key === 'Escape') { rowMenuClose(); return; }
  /* Стрелките се движат по редовете на менюто — Tab също работи, но при
     role="menu" четецът очаква именно стрелки. */
  if (!/^(ArrowDown|ArrowUp|Home|End)$/.test(e.key) || !pop.contains(document.activeElement)) return;
  const list = [...pop.querySelectorAll('button, a')];
  if (!list.length) return;
  const i = list.indexOf(document.activeElement);
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1
    : e.key === 'ArrowDown' ? (i + 1) % list.length : (i - 1 + list.length) % list.length;
  list[next].focus();
  e.preventDefault();
}, true);
/* Превъртане или преоразмеряване мести реда, а менюто стои на фиксирано място —
   затова се затваря, вместо да увисне до чужд ред. Прихващането (третият
   параметър) е задължително: „scroll“ на вътрешна кутия не се качва нагоре, но
   минава по пътя надолу — точно така се хваща превъртането на .wrap. */
window.addEventListener('scroll', rowMenuClose, true);
window.addEventListener('resize', rowMenuClose);
/* Фокусът излезе от менюто (Tab след последния ред) — менюто не е прозорец и не
   заключва обхождането, затова просто се затваря след него.
   „focusout“, а не „focusin“: проверено в Chromium — Tab след последния ред
   оставя фокуса върху <body> и focusin изобщо не се обажда, тоест менюто щеше да
   виси отворено насред страницата. focusout се обажда винаги, а къде отива
   фокусът се чете от relatedTarget (null, когато пада в <body>). */
document.addEventListener('focusout', (e) => {
  const pop = $('#rowMenuPop');
  if (!pop || !pop.classList.contains('on') || !pop.contains(e.target)) return;
  const to = e.relatedTarget;
  if (to && (pop.contains(to) || (ROW_MENU_BTN && ROW_MENU_BTN.contains(to)))) return;
  /* Затварянето само по себе си връща фокуса на копчето „⋯“; тук това би
     отменило хода на човека, затова копчето се забравя предварително. */
  if (ROW_MENU_BTN) { ROW_MENU_BTN.setAttribute('aria-expanded', 'false'); ROW_MENU_BTN = null; }
  rowMenuClose();
}, true);

/* ---------------- Индикатор за последен автоматичен запис ----------------
   Всяко действие (нов документ, заемане, връщане, отчисляване и т.н.) се
   записва веднага в базата данни — няма отделно "незапазено" състояние и
   няма нужда от бутон „Запази“ за самите данни (той остава само там, където
   формата съдържа много полета и логично трябва изрично потвърждение). */
let LAST_SAVED = null;
function markSaved() {
  LAST_SAVED = new Date();
  const el = $('#savedIndicator');
  if (el) el.innerHTML = '<span class="dot"></span> Запазено в ' +
    LAST_SAVED.toLocaleTimeString('bg-BG', { hour: '2-digit', minute: '2-digit' });
}
function initSavedIndicator() {
  const el = $('#savedIndicator');
  if (el && !LAST_SAVED) el.innerHTML = '<span class="dot"></span> Автоматичен запис — включен';
}

/* Бърз конструктор на форма-поле, за да не се повтаря разметката за всяко поле. */
/* ЕТИКЕТЪТ Е СВЪРЗАН С ПОЛЕТО (v2.4.84, достъпност). Дотук <label> стоеше до
   полето, без for/id — на екрана изглеждаше еднакво, но екранен четец обявяваше
   „поле за текст“ без име, за всяко поле във всяка форма на програмата (axe:
   „label“ — critical). Щракване върху етикета вече слага и курсора в полето. */
let FLD_SEQ = 0;
function fld(label, name, opts) {
  opts = opts || {};
  const val = opts.val ?? '';
  const fid = 'fld_' + String(name).replace(/[^\w-]/g, '_') + '_' + (++FLD_SEQ);
  if (opts.type === 'select') {
    const options = (opts.opts || []).map(o => {
      const v = typeof o === 'object' ? o.v : o, t = typeof o === 'object' ? o.t : o;
      return `<option value="${esc(v)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(t)}</option>`;
    }).join('');
    return `<div class="field"><label for="${fid}">${esc(label)}${opts.req ? ' <b class="req" aria-hidden="true">*</b>' : ''}${opts.hint ? ' <span class="fh">' + opts.hint + '</span>' : ''}</label><select id="${fid}" name="${name}" ${opts.req ? 'required' : ''} ${opts.onchange ? `onchange="${opts.onchange}"` : ''}>
      ${opts.allowEmpty !== false ? `<option value="">${esc(opts.emptyLabel || '—')}</option>` : ''}${options}</select></div>`;
  }
  if (opts.type === 'textarea') {
    return `<div class="field"><label for="${fid}">${esc(label)}</label><textarea id="${fid}" name="${name}" rows="${opts.rows || 3}">${esc(val)}</textarea></div>`;
  }
  if (opts.type === 'checkbox') {
    return `<label class="chk"><input type="checkbox" name="${name}" ${val ? 'checked' : ''}><span>${label}</span></label>`;
  }
  const type = opts.type || 'text';
  // opts.list свързва полето със списък за автодовършване (<datalist>) от вече
  // въведените стойности — контрол на авторитетните данни при въвеждане.
  // opts.req (v1.70.0): освен HTML атрибута required, добавя и видима звездичка
  // в етикета — преди това нямаше никакво визуално обозначение (виж
  // firstMissingRequired() по-долу за защо самият required не стига).
  const input = `<input id="${fid}" name="${name}" type="${type}" ${opts.step ? 'step="' + opts.step + '"' : ''} ${opts.req ? 'required' : ''}
      ${opts.min != null ? 'min="' + esc(String(opts.min)) + '"' : ''} ${opts.onchange ? `onchange="${opts.onchange}"` : ''} ${opts.onkey ? `onkeydown="${opts.onkey}"` : ''}
      ${opts.list ? `list="dl_${opts.list}"` : ''} ${opts.disabled ? 'disabled' : ''}
      ${/* readonly, а НЕ disabled (v2.4.56): disabled полето не влиза във formData(),
           тоест стойността просто изчезва от записа. readonly го показва, не го
           дава за редакция и пак го изпраща — точно каквото трябва на номера на
           вече вписана партида. */''}
      ${opts.ro ? 'readonly' : ''} value="${esc(val)}">`;
  return `<div class="field"><label for="${fid}">${esc(label)}${opts.req ? ' <b class="req" aria-hidden="true">*</b>' : ''}${opts.hint ? ' <span class="fh">' + opts.hint + '</span>' : ''}</label>
    ${type === 'password' ? pwWrapHtml(fid, input) : input}</div>`;
}

/* „ПОКАЖИ ПАРОЛАТА“ — ОКО ДО ВСЯКО ПОЛЕ ЗА ПАРОЛА (v2.4.96, Н18 — Koha 26.05,
   bug 24949).
   (а) КАКВО СТАВАШЕ ДОТУК. Шестте полета за парола в „Настройки“ (защитата на
       ЕГН/№ ЛК — задаване и смяна, ключът за моста към приложението) и
       прозорците, които питат за парола (отключване на защитата, ръчно
       криптирано копие, възстановяване от криптирано копие), показваха само
       точки. Паролата е поне 10 знака и се пише два пъти; една грешна буква
       и човекът не знае коя.
   (б) ЗАЩО Е ЛОШО. Тук грешката не е безобидна: паролата за защита на
       личните данни (ЗЗЛД, ОРЗД чл. 32 — криптирането е мярката за сигурност)
       и паролата на криптираното копие НЕ МОГАТ да се възстановят. Зададена с
       печатна грешка, която човекът не е видял, тя прави ЕГН/№ ЛК на читателите
       и копието невъзстановими. Обратното решение — полето да е винаги видимо
       — е по-лошо: паролата се вижда от всеки зад гърба на библиотекарката.
   (в) ЗАЩО ТОЧНО ТАКА. Видимостта се включва САМО по изричен избор, за едно
       поле, и пада обратно на скрито при затваряне на прозореца (виж
       pwHideAll по-долу) — следващото отваряне е винаги с точки. Самото
       копче:
         • type="button" — не изпраща формата (бутон без тип във <form> е
           „submit“ и Enter в полето би го натиснал);
         • mousedown → preventDefault: щракването с мишката не взима фокуса от
           полето, курсорът остава там, където е бил (и позицията му се пази при
           смяната на типа — някои браузъри я нулират);
         • истински <button> — достига се с Tab, натиска се с Enter/интервал;
         • има име за екранния четец, което казва какво ЩЕ направи: „Покажи
           паролата“ / „Скрий паролата“ (без отделно aria-pressed — двете
           заедно се противоречат при четене);
         • цвят от променливите на стила (--ink2 върху полето) — видимо и в
           четирите стила; контрастът се мери в Chromium (test/fond-v2496). */
const PW_EYE = '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>';
const PW_EYE_OFF = '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/>';
/** @param {string} fid @param {string} inputHtml */
function pwWrapHtml(fid, inputHtml) {
  return `<div class="pwWrap">${inputHtml}<button type="button" class="pwEye" aria-controls="${fid}"
    aria-label="Покажи паролата" title="Покажи паролата" onmousedown="event.preventDefault()"
    onclick="pwToggle(this)">${svgIcon(PW_EYE)}</button></div>`;
}
/** @param {HTMLElement} btn @param {boolean} [forceHide] */
function pwToggle(btn, forceHide) {
  const inp = /** @type {HTMLInputElement | null} */ (document.getElementById(btn.getAttribute('aria-controls') || ''));
  if (!inp) return;
  const show = forceHide ? false : inp.type === 'password';
  const focused = document.activeElement === inp;
  let s = null, e = null;
  try { s = inp.selectionStart; e = inp.selectionEnd; } catch (err) { s = null; e = null; /* тип без избор на текст */ }
  inp.type = show ? 'text' : 'password';
  const label = show ? 'Скрий паролата' : 'Покажи паролата';
  btn.setAttribute('aria-label', label);
  btn.title = label;
  btn.innerHTML = svgIcon(show ? PW_EYE_OFF : PW_EYE);
  btn.classList.toggle('on', show);
  if (s != null && e != null) {
    try { inp.setSelectionRange(s, e); } catch (err) { /* полето вече не е за текст — нищо за пазене */ }
  }
  if (focused && document.activeElement !== inp) inp.focus();
}
window.pwToggle = pwToggle;
/** Връща всички видими пароли под root обратно на точки. @param {ParentNode} root */
function pwHideAll(root) {
  (root || document).querySelectorAll('.pwEye.on').forEach(b => pwToggle(/** @type {HTMLElement} */ (b), true));
}
window.pwHideAll = pwHideAll;
/* Затварянето на прозорец не минава през едно място (× , Esc, „Отказ“, успешен
   запис, askText…), а съдържанието му се трие чак след 140 ms избледняване —
   през които паролата би стояла видима. Затова се следи самият слой: щом
   #veil/#veil2 получи .closing или загуби .on, паролите в него стават точки. */
(function pwWatchVeils() {
  if (typeof MutationObserver !== 'function') return;
  for (const id of ['veil', 'veil2']) {
    const v = document.getElementById(id);
    if (!v) continue;
    new MutationObserver(() => {
      if (!v.classList.contains('on') || v.classList.contains('closing')) pwHideAll(v);
    }).observe(v, { attributes: true, attributeFilter: ['class'] });
  }
})();

/* ---------------- Проверка на задължителните полета преди запис ----------------
   v1.70.0: атрибутът required не се проверява от браузъра, защото формите тук
   не се предават по стандартния начин (onsubmit="return false", saveX() чете
   стойностите директно през formData() и вика IPC) — затова се проверява ръчно
   тук, вместо всяка saveX() да пази собствен списък кои полета са задължителни.
   formSel е CSS селектор към <form> (или друг контейнер с полета в .field).
   Връща етикета на първото празно задължително поле (за съобщение towards
   потребителя), или null ако всичко е попълнено. */
function firstMissingRequired(formSel) {
  const root = $(formSel);
  if (!root) return null;
  const els = root.querySelectorAll('[required]');
  for (const el of els) {
    const empty = el.type === 'checkbox' ? !el.checked : !String(el.value ?? '').trim();
    if (empty) return fieldLabelOf(el);
  }
  return null;
}
function fieldLabelOf(el) {
  const wrap = el.closest('.field');
  const lbl = wrap && wrap.querySelector('label');
  if (!lbl) return el.name || 'Полето';
  const clone = lbl.cloneNode(true);
  clone.querySelectorAll('.fh,.req').forEach(n => n.remove());
  return (clone.textContent || '').trim() || (el.name || 'Полето');
}
window.firstMissingRequired = firstMissingRequired;

/* ---------------- Контрол на авторитетните данни ----------------
   Стойностите, вече въведени във фонда, се предлагат при писане. Така „Вазов, Иван“
   се избира от списъка, вместо да се напише „Иван Вазов“ и записът да се раздвои. */
let AUTH_SUGGEST = null;
async function loadAuthSuggest(force) {
  if (AUTH_SUGGEST && !force) return AUTH_SUGGEST;
  AUTH_SUGGEST = await call(window.api.authorities.suggest()) || {};
  return AUTH_SUGGEST;
}
/* Списъкът се смята веднъж на пускане на програмата. След вписване на нов
   документ или читател той е ОСТАРЯЛ: авторът, издателството или ключовата дума,
   въведени преди минута, не се предлагат до края на деня — точно раздвояването,
   което тази помощ съществува да предотврати. Най-болезнено е при „Запиши и нов“:
   при партида от 40 книги нито едно от вече въведените имена не се подсказва.
   Забравя се само отбелязването; следващата форма го зарежда наново. */
function forgetAuthSuggest() { AUTH_SUGGEST = null; }
window.forgetAuthSuggest = forgetAuthSuggest;
function datalistsHtml(sug) {
  /* Дървото се обхожда ДОКРАЙ: кодът, който библиотекарката ще напише, най-често
     е от дълбочината („821.163.2“), а не от първото ниво. */
  const udkAll = [];
  const walkUdk = (nodes) => {
    for (const [code, label, , kids] of nodes) {
      udkAll.push({ v: code, t: `${code} — ${label}` });
      if (kids && kids.length) walkUdk(kids);
    }
  };
  walkUdk(typeof UDK_TREE !== 'undefined' ? UDK_TREE : []);
  const seen = new Set(udkAll.map(x => x.v));
  for (const v of (sug.udk || [])) if (!seen.has(v)) udkAll.push({ v, t: v });
  const one = (name, values) =>
    `<datalist id="dl_${name}">` +
    values.map(x => typeof x === 'object'
      ? `<option value="${esc(x.v)}">${esc(x.t)}</option>`
      : `<option value="${esc(x)}"></option>`).join('') +
    `</datalist>`;
  return one('author', sug.author || []) + one('publisher', sug.publisher || []) +
         one('city', sug.city || []) + one('keywords', sug.keywords || []) +
         one('series', sug.series || []) + one('udk', udkAll);
}

/* ---------------- Справочници ---------------- */
const EZICI = ['български', 'руски', 'английски', 'немски', 'френски', 'друг'];
const OTDELI = ['за възрастни', 'за деца', 'краеведски', 'справочен', 'периодика', 'служебен'];
const KATEG = ['дете до 14 г.', 'ученик', 'студент', 'възрастен', 'пенсионер', 'специалист'];
const NACHINI = ['закупуване', 'депозит', 'обмен', 'дарение'];
const PARV_DOK = ['фактура', 'депозитен списък', 'акт (разписка)', 'приемо-предавателен протокол', 'без документ — протокол на комисия'];
const PRICHINI = [
  { k: 1, t: 'Остарели по съдържание' }, { k: 2, t: 'Налични много екземпляри от един документ' },
  { k: 3, t: 'Неподходящи за профила на библиотеката' }, { k: 4, t: 'Физически изхабени' },
  { k: 5, t: 'Повредени или невърнати от ползватели' }, { k: 6, t: 'Констатирани като липсващи при инвентаризация' },
  { k: 7, t: 'Неизползваеми носители на информация, които нямат статута на културна ценност' }, { k: 8, t: 'Повредени/унищожени при бедствие или кражба (протокол на МВР)' }
];
/* „ежедневно“ (v2.4.61, находка 1 от одита на периодиката): вестникът — най-често
   срещаната периодика в читалищната библиотека — нямаше своя стойност. Изборът
   започваше от „седмично“ и библиотекарката трябваше да сложи или „нередовно“
   (тогава таблото никога не казва „липсва брой“ — точно при ежедневника, където
   рекламацията има смисъл само в първите дни), или „седмично“ (тогава всеки
   редовно доставен вестник изглежда закъснял с шест дни). Стойността трябва да
   съвпада дословно с FREQ_INTERVAL в handlers/periodicals.js и със списъка в
   db/enum-triggers.js — трите заедно решават предвиждането, а базата отказва
   всичко извън списъка. */
const PER_FREQ = ['ежедневно', 'седмично', 'двуседмично', 'месечно', 'тримесечно', 'полугодишно', 'годишно', 'нередовно'];
const MZS_STATUS = ['заявено', 'изпратено', 'получено', 'върнато', 'отказано'];
const THEMES = [
  { id: '1', name: 'Бронз', spine: '#1A1208', brass: '#8F6D1D', paper: '#F4F0E4' },
  { id: '2', name: 'Наситено синьо', spine: '#0F1B2E', brass: '#2C5C8F', paper: '#EEF2F6' },
  { id: '3', name: 'Горско зелено', spine: '#0E1F14', brass: '#2E6B45', paper: '#EFF3EC' },
  { id: '4', name: 'Бордо', spine: '#22090F', brass: '#7A2036', paper: '#F5EDEC' },
  { id: '5', name: 'Графит', spine: '#1C2126', brass: '#536573', paper: '#EEF0F1' },
  { id: '6', name: 'Кафяво-теракота', spine: '#22140A', brass: '#A65A2E', paper: '#F3ECE3' },
  // Нова визуална идентичност InvLib — цветовете от бранд спецификацията
  // (Primary Navy/Teal), не преоцветена версия на съществуваща тема. brass е
  // по-тъмен тон от брандовия Teal #0EA5A8 нарочно: под бял текст точният Teal
  // дава 3.01:1, под прага на WCAG AA. Виж бележката при html[data-theme="7"]
  // в style.css — стойността тук трябва да съвпада с тази там.
  { id: '7', name: 'InvLib', spine: '#1E3A8A', brass: '#0A8285', paper: '#F8FAFC' },
  // Модерна светла — отделен СТИЛ, не още една гама на класическия: носи и
  // своите правила за форма (виж края на style.css). Затова не се показва като
  // кръгче между класическите гами, а като отделна карта в „Външен вид“.
  { id: '8', name: 'Модерна светла', spine: '#17153B', brass: '#5B45E0', paper: '#F4F5FB', style: 'modern' },
  // Тъмна — тъмна хартия и светло мастило, със същата модерна форма. Печатът и
  // мострите на етикети и карти остават на бяло (виж края на style.css).
  { id: '9', name: 'Тъмна', spine: '#090D19', brass: '#6352E6', paper: '#0E1322', style: 'dark' }
];
/* Стиловете в „Настройки → Външен вид“. Класическият е досегашният вид с
   неговите седем гами; съществуващите инсталации остават на него, докато
   някой не избере друго. */
const UI_STYLES = [
  { id: 'classic', name: 'Класическа',
    desc: 'Досегашният вид на програмата — серифни заглавия, плътни линии и седем цветови гами по избор.' },
  { id: 'modern', name: 'Модерна светла', theme: '8',
    desc: 'Светъл и просторен вид — виолетово-сини акценти, заоблени карти, меки сенки и безсерифен шрифт.' },
  { id: 'dark', name: 'Тъмна', theme: '9',
    desc: 'Тъмен фон и светъл текст — по-малко блясък при слабо осветление. Печатът и етикетите остават на бяло.' },
  { id: 'system', name: 'Системна', theme: 'system',
    desc: 'Следва светлия или тъмния режим на Windows на всеки компютър: светъл — „Модерна светла“, тъмен — „Тъмна“.' }
];
/** @param {string|null|undefined} themeId */
function themeStyle(themeId) {
  if (String(themeId || '') === 'system') return 'system';
  const t = THEMES.find(x => x.id === String(themeId || ''));
  return (t && t.style) || 'classic';
}
/* „Системна“ не е своя гама: на всеки компютър става „Модерна светла“ или
   „Тъмна“ според режима на Windows (prefers-color-scheme). Без отговор от
   системата — „Модерна светла“. */
function osPrefersDark() {
  try { return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { return false; }
}
/** @param {string} id */
function resolveTheme(id) {
  return id === 'system' ? (osPrefersDark() ? '9' : '8') : id;
}

/* ЛИЧНИТЕ НАСТРОЙКИ НА ТОЗИ КОМПЮТЪР (етап 3): размер на интерфейса, размер
   на текста и анимации. Не са в базата — тя е обща за всички компютри и
   структурата ѝ не се пипа, а тези неща зависят от екрана и от човека пред
   него. Пазят се в хранилището на прозореца; без него важат стойностите по
   подразбиране и програмата работи както досега. */
const UI_PREFS_KEY = 'invlib.uiPrefs';
const UI_PREF_CHOICES = {
  density: [['compact', 'Компактен'], ['normal', 'Стандартен'], ['comfy', 'Просторен']],
  text: [['normal', 'Нормален'], ['large', 'Едър'], ['xlarge', 'Много едър']],
  motion: [['on', 'Включени'], ['off', 'Изключени']]
};
/* Последният избор в този прозорец — важи и когато хранилището липсва. */
/** @type {Record<string, string>|null} */ let UI_PREFS_MEM = null;
/** @returns {{density:string, text:string, motion:string}} */
function uiPrefs() {
  /** @type {Record<string, any>} */ let raw = UI_PREFS_MEM || {};
  if (!UI_PREFS_MEM) { try { raw = JSON.parse(window.localStorage.getItem(UI_PREFS_KEY) || '{}') || {}; } catch (e) { raw = {}; } }
  /** @param {'density'|'text'|'motion'} k @param {string} d */
  const pick = (k, d) => (UI_PREF_CHOICES[k].some(c => c[0] === raw[k]) ? String(raw[k]) : d);
  return { density: pick('density', 'normal'), text: pick('text', 'normal'), motion: pick('motion', 'on') };
}
function applyUiPrefs() {
  const p = uiPrefs(), root = document.documentElement;
  if (p.density === 'normal') delete root.dataset.density; else root.dataset.density = p.density;
  if (p.text === 'normal') delete root.dataset.text; else root.dataset.text = p.text;
  if (p.motion === 'on') delete root.dataset.motion; else root.dataset.motion = 'off';
}
/** Движението е изключено — от Windows (намалено движение) или от тук. */
function motionOff() {
  if (document.documentElement.dataset.motion === 'off') return true;
  try { return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
}
window.motionOff = motionOff;
/** @param {string} key @param {string} val */
function setUiPref(key, val) {
  if (!Object.prototype.hasOwnProperty.call(UI_PREF_CHOICES, key)) return;
  const list = UI_PREF_CHOICES[/** @type {'density'|'text'|'motion'} */ (key)];
  if (!list.some(c => c[0] === val)) return;
  const p = /** @type {Record<string, string>} */ (uiPrefs());
  p[key] = val;
  UI_PREFS_MEM = p;
  try { window.localStorage.setItem(UI_PREFS_KEY, JSON.stringify(p)); } catch (e) { /* без хранилище — важи до затваряне */ }
  applyUiPrefs();
  /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll(`#view .uiPrefSeg[data-pref="${key}"] button[data-val]`)).forEach(b => {
    const on = b.dataset.val === val;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}
window.setUiPref = setUiPref;
applyUiPrefs();
/* Последната класическа гама се помни на този компютър, за да може картата
   „Класическа“ да върне точно нея след проба с „Модерна светла“. Не е в базата:
   структурата ѝ не се пипа, а при липса се връща гамата по подразбиране. */
const CLASSIC_KEY = 'invlib.classicTheme';
function lastClassicTheme() {
  let v = null;
  try { v = window.localStorage.getItem(CLASSIC_KEY); } catch (e) { v = null; }
  const t = THEMES.find(x => x.id === v && !x.style);
  return t ? t.id : '7';
}
/** @param {string} styleId */
async function chooseStyle(styleId) {
  const st = UI_STYLES.find(x => x.id === styleId);
  if (!st) return;
  const cur = (SETTINGS_CACHE && SETTINGS_CACHE.theme) || '1';
  if (themeStyle(cur) === styleId) return;
  await setTheme(st.theme || lastClassicTheme());
}
window.chooseStyle = chooseStyle;
async function setTheme(id) {
  await call(window.api.settings.updateTheme(id));
  const chosen = THEMES.find(x => x.id === String(id));
  if (chosen && !chosen.style) { try { window.localStorage.setItem(CLASSIC_KEY, chosen.id); } catch (e) { /* само удобство */ } }
  markSaved();
  await loadSettingsCache();
  /* ТЕМАТА НЕ ПРЕЧЕРТАВА ФОРМАТА (v2.4.71, кръг 45, находка С7).
     (а) Дотук щракването върху тема викаше renderSetup() — цялата страница
     „Настройки“ се пресъздаваше от базата. Тестер (s10-ekran.js): написано
     „гр. Нов град (незаписано)“ в „Населено място“, щракване на „Графит“ →
     полето е старото, без дума.
     (б) Темата се сменя с едно щракване, често „за проба“ насред попълването —
     и изтрива всичко незаписано по другите раздели, което после се записва
     старо с „Запиши настройките“.
     (в) Самата тема вече е приложена (loadSettingsCache → applyTheme); на
     страницата остава само отметката ✓ върху избрания бутон — тя се сменя на
     място. Нищо друго не се пипа. */
  if (VIEW === 'setup') {
    /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('#view .themeSw[data-theme-id]')).forEach(b => {
      const on = b.dataset.themeId === String(id);
      b.classList.toggle('on', on);
      const t = THEMES.find(x => x.id === b.dataset.themeId);
      const nm = b.querySelector('.themeSwName');
      if (nm && t) nm.textContent = t.name + (on ? ' ✓' : '');
    });
    const style = themeStyle(String(id));
    const pv = /** @type {HTMLElement|null} */ (document.querySelector('#view .styleCard[data-style="classic"] .stylePrev'));
    if (pv && chosen && !chosen.style) {
      pv.style.setProperty('--pv-spine', chosen.spine);
      pv.style.setProperty('--pv-brass', chosen.brass);
      pv.style.setProperty('--pv-paper', chosen.paper);
    }
    /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('#view .styleCard[data-style]')).forEach(c => {
      const on = c.dataset.style === style;
      c.classList.toggle('on', on);
      const b = c.querySelector('.styleBtn');
      if (b) { b.textContent = on ? '✓ Избрана' : 'Избери'; b.classList.toggle('pri', !on); /** @type {HTMLButtonElement} */ (b).disabled = on; }
    });
  }
}
window.setTheme = setTheme;
async function setScanSound(on) {
  await call(window.api.settings.updateScanSound(on ? 1 : 0), on ? 'Звукът при сканиране е включен.' : 'Звукът при сканиране е изключен.');
  await loadSettingsCache();
  if (on) beep('ok'); // кратка проба, за да се чуе как звучи
}
window.setScanSound = setScanSound;

/* ---------------- Code 39 баркод (SVG) ---------------- */
const C39 = {'0':'nnnwwnwnn','1':'wnnwnnnnw','2':'nnwwnnnnw','3':'wnwwnnnnn','4':'nnnwwnnnw','5':'wnnwwnnnn',
'6':'nnwwwnnnn','7':'nnnwnnwnw','8':'wnnwnnwnn','9':'nnwwnnwnn','A':'wnnnnwnnw','B':'nnwnnwnnw','C':'wnwnnwnnn',
'D':'nnnnwwnnw','E':'wnnnwwnnn','F':'nnwnwwnnn','G':'nnnnnwwnw','H':'wnnnnwwnn','I':'nnwnnwwnn','J':'nnnnwwwnn',
'K':'wnnnnnnww','L':'nnwnnnnww','M':'wnwnnnnwn','N':'nnnnwnnww','O':'wnnnwnnwn','P':'nnwnwnnwn','Q':'nnnnnnwww',
'R':'wnnnnnwwn','S':'nnwnnnwwn','T':'nnnnwnwwn','U':'wwnnnnnnw','V':'nwwnnnnnw','W':'wwwnnnnnn','X':'nwnnwnnnw',
'Y':'wwnnwnnnn','Z':'nwwnwnnnn','-':'nwnnnnwnw','.':'wwnnnnwnn',' ':'nwwnnnwnn','*':'nwnnwnwnn'};
/* Може ли този низ да бъде отпечатан като Code 39 без да се промени. Одит
   v2.4.14: code39svg() мълчаливо изхвърляше всичко извън азбуката на Code 39 —
   тоест кирилицата — и вдигаше регистъра. Читателска карта с номер „Ч-1042“ се
   отпечатваше като баркод, кодиращ „-1042“, докато под него човешки се четеше
   „Ч-1042“; четецът връщаше низ, който readers:byCard не намира. Сега
   несъвместимият номер се показва като изрично предупреждение вместо като
   баркод, който изглежда редовен. */
function code39Fits(text) {
  const s = String(text == null ? '' : text);
  return s === s.toUpperCase() && !/[^0-9A-Z\-. ]/.test(s);
}
function code39svg(text, w, h) {
  const raw = String(text == null ? '' : text);
  if (raw && !code39Fits(raw)) {
    return `<div style="font-size:9px;line-height:1.25;color:#b00;border:1px dashed #b00;padding:3px 4px;max-width:${(w || 160)}px">`
      + `Номерът „${esc(raw)}“ не може да се отпечата като баркод (позволени са само главни латински букви, `
      + `цифри и знаците - . интервал). Четецът би върнал друга стойност.</div>`;
  }
  const s = '*' + raw.toUpperCase().replace(/[^0-9A-Z\-. ]/g, '') + '*';
  const nw = 1, ww = 2.6, gap = 1;
  let units = 0;
  for (const ch of s) { const p = C39[ch]; if (!p) continue; for (const c of p) units += c === 'w' ? ww : nw; units += gap; }
  if (!units) return '';
  const sc = (w || 160) / units; let x = 0, bars = '';
  for (const ch of s) {
    const p = C39[ch]; if (!p) continue;
    for (let k = 0; k < 9; k++) {
      const wd = (p[k] === 'w' ? ww : nw) * sc;
      if (k % 2 === 0) bars += `<rect x="${x.toFixed(2)}" y="0" width="${wd.toFixed(2)}" height="${h || 40}" fill="#000"/>`;
      x += wd;
    }
    x += gap * sc;
  }
  return `<svg viewBox="0 0 ${w || 160} ${h || 40}" width="100%" height="${h || 40}" preserveAspectRatio="none" shape-rendering="crispEdges">${bars}</svg>`;
}

/* ---------------- Печат: обща инфраструктура ---------------- */
let SETTINGS_CACHE = null;
async function loadSettingsCache() {
  SETTINGS_CACHE = await call(window.api.settings.get());
  updateBrandSub();
  applyTheme();
  return SETTINGS_CACHE;
}
// Библиотеката, която ползва програмата, се описва само в „Настройки“. Всичко останало
// (лентата вляво, заглавията на документите за печат, етикетите, читателските карти)
// чете оттам, за да не се налага една и съща промяна да се прави на две места.
function needsSetup(s) { return !(s && (s.org || s.lib_name)); }
function updateBrandSub() {
  if (!SETTINGS_CACHE) return;
  // Рамката в лентата (.brandMark/#brandName) вече не показва твърдо вписано
  // "ИНВЕНТАР" — показва действителното наименование на библиотеката от
  // Настройки, със същия пад към "Организация", какъвто вече ползват
  // читателската карта (readerCardHtml) и етикетите (lblCard).
  const nameEl = $('#brandName');
  if (nameEl) {
    const name = SETTINGS_CACHE.lib_name || SETTINGS_CACHE.org || '';
    nameEl.textContent = name || 'Попълнете названието в „Настройки“';
    nameEl.classList.toggle('brandNameEmpty', !name);
    nameEl.title = name; // пълният текст като tooltip, ако е дълъг и обвит на няколко реда
  }
  // #brandSub показваше "org · place" — след като организацията/името вече
  // стоят в рамката отгоре (#brandName), повтарянето им тук дублираше
  // същото наименование два пъти в лентата. Затова остава само населеното
  // място; когато то липсва, редът се скрива изцяло — не показва повторно
  // подкана за Настройки, тя вече е в самата рамка.
  const el = $('#brandSub'); if (!el) return;
  const place = SETTINGS_CACHE.place || '';
  el.textContent = place;
  el.style.display = place ? '' : 'none';
}
/* Прилага темата: data-theme носи цветовете, data-shape — формата. Всеки
   стил освен класическия ползва модерната форма (виж края на style.css). */
function applyTheme() {
  const root = document.documentElement;
  const id = resolveTheme((SETTINGS_CACHE && SETTINGS_CACHE.theme) || '1');
  root.dataset.theme = id;
  if (themeStyle(id) === 'classic') delete root.dataset.shape;
  else root.dataset.shape = 'modern';
  watchOsTheme();
}
/* При „Системна“ смяната на режима в Windows се прилага веднага, без
   рестарт. Слушателят се слага веднъж и сам проверява избраната тема. */
let OS_THEME_WATCHED = false;
function watchOsTheme() {
  if (OS_THEME_WATCHED || typeof window.matchMedia !== 'function') return;
  OS_THEME_WATCHED = true;
  try {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => { if (SETTINGS_CACHE && SETTINGS_CACHE.theme === 'system') applyTheme(); };
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', on);
  } catch (e) { /* без системен режим — остава „Модерна светла“ */ }
}
// Заглавната част на всеки официален документ за печат. Празните полета отпадат,
// вместо да оставят празни редове — така документът изглежда правилно и при
// библиотека, която не попълва всичко (напр. няма отделен регистрационен номер).
/* Плочка с показател — ползва се от Таблото, Справките и краеведските раздели. */
function kpi(icon, num, lbl, extra, cls) {
  return `<div class="kpi ${cls || ''}">
    <div class="kpi-ico">${icon}</div>
    <div class="kpi-body">
      <div class="kpi-num">${num}</div>
      <div class="kpi-lbl">${lbl}</div>
      ${extra ? `<div class="kpi-extra">${extra}</div>` : ''}
    </div>
  </div>`;
}

function shead() {
  const s = SETTINGS_CACHE || {};
  const lines = [];
  if (s.org) lines.push(`<b>${esc(s.org)}</b>`);
  if (s.lib_name) lines.push(esc(s.lib_name));
  const place = [s.place ? esc(s.place) : '', s.bulstat ? 'ЕИК ' + esc(s.bulstat) : ''].filter(Boolean).join(' · ');
  if (place) lines.push(place);
  const text = `<div class="porg">${lines.join('<br>')}</div>`;
  // Логото застава вляво от данните на организацията във всеки официален документ.
  return s.logo ? `<div class="pheadRow"><img class="plogo" src="${esc(s.logo)}" alt="">${text}</div>` : text;
}
function ssig(names) { return `<div class="psig">${names.map(n => `<div>${n}</div>`).join('')}</div>`; }
/* „УТВЪРДИЛ“ С ИМЕТО НА РЪКОВОДИТЕЛЯ (v2.4.71, находка И6 от кръг 45).
   (а) Полето „Ръководител“ в Настройки не се печаташе никъде: актът, протоколът
       и КДБФ излизаха с „УТВЪРДИЛ, Председател: …………“, а тестерът търси с grep
       и намира `director` само във формата.
   (б) Документ по чл. 30 и по чл. 40, който отива в счетоводството, трябва да
       казва кой го утвърждава — празна линия без име е слаб документ.
   (в) Името стои под линията за подпис („/Иван Петров/“), както е прието в
       нашите документи; линията остава за подписа. Името идва от СНИМКАТА в
       документа (партида, акт, проверка — колона director от миграция 19), а
       не от живите Настройки: препечатан акт от 2025 г. не бива да носи
       името на днешния председател. Документите без снимка (стари) остават
       само с линия. Текущите справки (Дневник, летопис, указател) подават
       живото име — те са за днес. */
function approverLine(role, name, prefix) {
  const n = String(name == null ? '' : name).trim();
  return (prefix == null ? 'УТВЪРДИЛ, ' : prefix) + esc(role) + ': …………………' + (n ? ' /' + esc(n) + '/' : '');
}
/* ПОДПИСИТЕ НА КОМИСИЯТА — ВСЕКИ НА СВОЯ ЛИНИЯ (v2.4.69, находка Е5 от пълния тест).
   Дотук тримата членове подписваха на ЕДНА линия: „Комисия: 1. Мария Иванова
   2. Петър … 3. …“ стоеше в една клетка на .psig, тоест над един ред за подпис —
   в акта за отчисляване, в протокола от инвентаризация, в акта за дарение и в
   протокола по чл. 3, ал. 2. Три подписа не се побират на една линия, а подписан
   документ, на който не личи кой къде се е подписал, е слаб документ пред
   проверката. Сега комисията е собствен ред от три линии, всяка с името отдолу,
   а ръководителят (и дарителят) — следващ ред. Два последователни .psig остават
   заедно на листа по правилата в style.css (break-before:avoid). Имената идват
   от СНИМКАТА в партидата/акта/проверката, не от живите Настройки. */
function commissionSig(names) {
  const list = (names || []).slice(0, 3);
  while (list.length < 3) list.push('');
  /* Празно име (стара партида без снимка на комисията) остава „…………“ за ръчно
     попълване — по-добре празно, отколкото чуждо име под чужд документ. */
  return ssig(list.map((n, i) => (i === 0 ? 'Комисия: ' : '') + (i + 1) + '. ' + (n ? esc(n) : '…………')));
}
/* ОПАШКАТА НА ДОКУМЕНТА — БЕЛЕЖКАТА И ПОДПИСИТЕ — Е ЕДНО ЦЯЛО С ПОСЛЕДНИТЕ РЕДОВЕ
   НА ТАБЛИЦАТА (v2.4.71, кръг 45, Р1; регресия на Е5 от кръг 44).
   (а) Дотук опашката разчиташе на верига от break-*:avoid между СЪСЕДНИ блокове
       (таблица → бележка → .psig → .psig) в style.css. Chromium не я спазва, щом
       бележката е многоредова и подписите са два .psig: истински PDF (тестерът,
       и в Electron 43) — акт за отчисляване при 44 реда: лист 3 започва с
       „УТВЪРДИЛ, Председател: ……“, при 47 — с „2. Петров, Петър“ (членовете на
       комисията на два листа); актът за дарение — при 48–56 реда; протоколът по
       чл. 3, ал. 2 — при 48–54; КДБФ Част № 1 — при 6–8 и 21–25 партиди;
       инвентарната книга — при 21–24 и 36 вписвания. А където веригата „успява“
       (акт с 50 реда), последният лист носи бележката и подписите — без нито ред
       от описа, който заверяват.
   (б) Подписът удостоверява написаното НАД него. Лист само с подписи (или с
       подписи и изречение „Актът е съставен в два екземпляра“) може да бъде
       подменен или прикрепен към друг опис; комисия, разделена на два листа, не
       личи като една комисия. Актът и протоколът (чл. 30, 33, 40 от Наредба № 3),
       КДБФ (чл. 13) и инвентарната книга (чл. 26, ал. 2) се подписват и заверяват.
   (в) Затова опашката вече НЕ е съседен блок, а ПОСЛЕДЕН РЕД НА САМАТА ТАБЛИЦА:
       една клетка през всички колони, без рамка, в която стоят бележката и
       подписите (.ptail). Ред на таблица Chromium не цепи (break-inside:avoid), а
       break-before:avoid МЕЖДУ РЕДОВЕ на една таблица той спазва — за разлика от
       границата таблица/блок. Правилото в style.css държи с опашката и последните
       ДВА реда (последния документ и реда ОБЩО), а заглавието на таблицата (thead)
       Chromium повтаря на новия лист — тоест, ако опашката не се събира, листът
       с подписите започва със заглавието, последния документ и сбора
       „ОБЩО N документа, сума“, после бележката и комисията. Където преди
       подписите няма таблица, в .ptail влизат само подписите и последната бележка.
       Правилото е тук, върху DOM-а на прегледа и на печата, а не във всеки от
       шаблоните: така важи наведнъж за акта, дарението, протокола по чл. 3, ал. 2,
       протокола от инвентаризация, трите части на КДБФ, инвентарната книга,
       квитанцията, справките — и за всеки нов документ, който завършва с ssig().
       Прегледът получава същото преобразуване, за да показва каквото ще излезе. */
function ppKeepTails(root) {
  if (!root || !root.querySelector('.psig')) return;
  for (const doc of Array.from(root.querySelectorAll('.pdoc'))) {
    const kids = Array.from(doc.children);
    let i = kids.length;
    while (i > 0 && kids[i - 1].classList.contains('psig')) i--;
    if (i === kids.length) continue; // документът не завършва с подписи
    const prev = kids[i - 1];
    const isTable = (el) => el && el.tagName === 'TABLE' && el.tBodies.length > 0;
    // Бележките между таблицата и подписите (.pmeta) — всичките, ако над тях има
    // таблица; иначе само последната, за да не се премести в опашката целият документ.
    let j = i;
    while (j > 0 && kids[j - 1].classList.contains('pmeta')) j--;
    const table = isTable(kids[j - 1]) ? kids[j - 1] : null;
    const from = table ? j : (prev && prev.classList.contains('pmeta') ? i - 1 : i);
    const box = doc.ownerDocument.createElement('div');
    box.className = 'ptail';
    for (const k of kids.slice(from)) box.appendChild(k);
    if (!table) { doc.appendChild(box); continue; }
    let cols = 0;
    for (const tr of Array.from(table.rows)) {
      let n = 0;
      for (const c of Array.from(tr.cells)) n += c.colSpan || 1;
      cols = Math.max(cols, n);
    }
    const body = table.tBodies[table.tBodies.length - 1];
    const tr = doc.ownerDocument.createElement('tr');
    tr.className = 'ptailRow';
    const td = doc.ownerDocument.createElement('td');
    td.className = 'ptailCell';
    td.colSpan = Math.max(1, cols);
    td.appendChild(box);
    tr.appendChild(td);
    body.appendChild(tr);
    table.classList.add('ptailTable');
  }
}
// Името на документа се задава тук, защото всяка разпечатка минава през
// setPrintPage непосредствено преди doPrint. Така не се променят дванайсетте
// извиквания на doPrint, всяко от които е дълъг вложен шаблон.
let PRINT_DOC_NAME = '';
let PRINT_PAGE_OPTS = {}; // пази последните opts за прегледа преди печат (v1.71.0)
function setPrintPage(opts) {
  opts = opts || {};
  PRINT_DOC_NAME = opts.name || '';
  PRINT_PAGE_OPTS = opts;
  let st = document.getElementById('dynPrintStyle');
  if (!st) { st = document.createElement('style'); st.id = 'dynPrintStyle'; document.head.appendChild(st); }
  const size = opts.widthMm ? opts.widthMm + 'mm ' + opts.heightMm + 'mm' : 'A4' + (opts.landscape ? ' landscape' : '');
  st.textContent = `@media print{ @page{size:${size};margin:${opts.margin || '14mm 12mm'}${printPageBoxes(opts)}} `
    + `${opts.labels ? '' : printFirstPageCss(opts)}${opts.extraCss || ''} }`;
}
/* НОМЕРАЦИЯ НА СТРАНИЦИТЕ И № НА ДОКУМЕНТА НА ВСЕКИ СЛЕДВАЩ ЛИСТ (v2.4.69, кръг 44, Е9).
   (а) Нито един многостраничен документ нямаше номер на страницата: акт и протокол
       на по няколко листа, КДБФ, инвентарната книга (50 листа), летописът (60),
       указателят (130). Лист 2 и нататък не казваше и на кой документ принадлежи.
   (б) Актът, протоколът и инвентарната книга се прошнуроват, подписват и заверяват
       (чл. 26, ал. 2 и чл. 30 от Наредба № 3): без „стр. N от M“ не личи липсващ или
       подменен лист, а разпилян лист без № на документа не може да бъде върнат на
       мястото си.
   (в) Chromium (от версия 131; Electron 43 е на 146) рисува полетата на @page —
       @bottom-right с counter(page)/counter(pages) и @top-right с името — в
       САМИЯ печатен рендер, тоест и window.print(), и printToPDF ги дават еднакво,
       без да се пипа нито един от двайсетте шаблона на документи и без
       displayHeaderFooter (което би добавило датата и адреса на страницата).
       Проверено в PDF: „стр. 1 от 2“, „стр. 2 от 2“, а името стои от лист 2 нататък
       (@page:first го маха — на лист 1 заглавието вече е в самия документ).
       Етикетите и картите (opts.labels / размер на ролка) нямат номерация: там
       полето на листа е мястото на първия ред етикети. */
function cssStr(s) {
  return '"' + String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]+/g, ' ') + '"';
}
function printPageBoxes(opts) {
  if (opts.labels || opts.widthMm || opts.pageNumbers === false) return '';
  const name = String(opts.name || '').slice(0, 110);
  return `; @bottom-right{content:"стр. " counter(page) " от " counter(pages); font:8pt serif; color:#333; vertical-align:middle}`
    + (name ? ` @top-right{content:${cssStr(name)}; font:8pt serif; color:#333; vertical-align:bottom}` : '');
}
function printFirstPageCss(opts) {
  if (opts.widthMm || opts.pageNumbers === false || !opts.name) return '';
  return '@page:first{@top-right{content:none}} ';
}
window.setPrintPage = setPrintPage;
/* Windows предлага заглавието на страницата като име на PDF файла в „Microsoft
   Print to PDF“. Затова преди печат заглавието се сменя с името на конкретния
   документ и се връща обратно веднага след това — иначе всяка разпечатка щеше да
   се казва „InvLib · Библиотечна система“. */
const APP_TITLE = document.title;
// Знаците, забранени в имена на файлове под Windows, плюс кавичките и тиретата от
// оформлението, които правят името нечетимо в диалога за запис.
/* ИМЕТО НА ФАЙЛА НЕ ЗАВЪРШВА С ТОЧКА (v2.4.61).
   ===========================================================================
   Имената на документите в програмата са написани както се пишат на български
   и затова свършват със съкращение: „КДБФ 2026 г.“, „Инвентарна книга —
   18.09.2026 г.“, „Периодични издания 2026 г.“. handlers/print.js долепя
   разширението (name + '.pdf'), тоест диалогът „Запази PDF…“ предлагаше
   „КДБФ 2026 г..pdf“ — с две точки. Освен че в папката с документите за
   проверката това изглежда като печатна грешка, Windows МАХА крайните точки и
   интервали от имената на файлове: предложеното и записаното име се
   разминават, а ръчно въведено такова име Explorer отказва.
   Правилото стои ТУК, а не в шаблоните: името се съставя на двайсетина места
   (по едно setPrintPage на документ) и всяко от тях щеше да трябва да го помни.
   Точките ВЪТРЕ в името се пазят — „18.09.2026 г.“ и „инв. № 1000“ трябва да
   останат четими. Водещите точки също падат: файл, чието име започва с точка,
   е скрит в Linux и macOS. */
function safeFileName(name) {
  return String(name || '').trim()
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/[„“”«»]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 120)
    .replace(/^[.\s]+/, '')
    .replace(/[.\s]+$/, '');
}
/* ---------- Преглед преди печат (v1.71.0) ----------
   Системният печатен диалог на Windows НЕ визуализира съдържанието на
   Electron прозорец — панелът за преглед показва „Това приложение не
   поддържа визуализация на печата“. Затова doPrint() вече първо показва
   документа на екрана в #printPreview (бял „лист“ с размера и полетата от
   setPrintPage), а window.print() се вика чак при натискане на „Печат…“.
   Всички печатни пътища минават през doPrint(), така прегледът важи
   навсякъде: протоколи, актове, картони, разписки, етикети, карти. */
let PRINT_JOB_NAME = '';
/* Ограничава extraCss от setPrintPage() до листа на прегледа — иначе
   .lbl/.lblsheet правилата биха застигнали и примерните етикети, показани
   на екрана в раздел „Баркод етикети“. Форматът на extraCss е наш собствен
   генериран низ (селектор{...}селектор{...}), без вложени скоби. */
function ppScopeCss(css) {
  return String(css || '').replace(/(^|\})\s*([.#\w])/g, '$1 #ppSheet $2');
}
/* Действие, което трябва да се случи САМО ако печатът наистина е потвърден
   (v2.2.0). От v1.71.0 doPrint() отваря преглед с бутон „Отказ“ — печат може и
   да не последва. Дотогава напр. напомнителните писма се вписваха в регистъра
   на напомнянията още преди прегледа и при отказ на всички просрочили читатели
   стоеше „изпратено напомняне“, което не е било изпратено. Обратното извикване
   се задава при doPrint(html, docName, onConfirmed) и се изпълнява веднъж — при
   „Печат…“ (ppPrint) или при успешно „Запази PDF…“ (ppSavePdf); „Отказ“/Esc го
   изхвърля. */
let PRINT_DONE_CB = null;
function ppConfirmed() {
  const cb = PRINT_DONE_CB;
  PRINT_DONE_CB = null;
  // Грешка във вписването не бива да спира самия печат — той вече е тръгнал.
  if (cb) { try { cb(); } catch (e) { console.error(e); } }
}
/* Печатният документ се ПАЗИ като низ и влиза в #printArea чак когато печатът
   наистина тръгне (v2.3.0). Дотогава doPrint() слагаше едно и също HTML на ДВЕ
   места наведнъж: в #printArea (скрит на екрана, виждан само от @media print —
   виж style.css) и в #ppSheet (листът на прегледа). При „Баркод етикети →
   Всички“ с 14 750 етикета това са 63,81 МБ HTML, разпарсени ДВА пъти — измерено
   в Chromium: 2 242 510 DOM възела, 282 МБ JS heap и 37 044 ms замръзнал
   прозорец. Втората половина от тази работа е чиста загуба: докато прегледът е
   отворен, никой не печата, а бутонът „Отказ“ е равноправен изход. */
let PRINT_HTML = '';
/* Пълни #printArea непосредствено преди window.print()/printToPDF — това е
   единственото място, което печатният изглед показва. */
function ppFillPrintArea() {
  const area = $('#printArea');
  if (area) { area.innerHTML = PRINT_HTML; ppKeepTails(area); }
}
/* Освобождава паметта на двете тежки места. Без това #printArea оставаше пълен
   до затварянето на програмата: измерено СЛЕД ppClose() и връщане на Табло —
   69,65 МБ / 2 243 016 възела, които вече никой не гледа и които браузърът няма
   как да събере, защото са живи DOM възли. */
function ppFreeDom() {
  const area = $('#printArea'); if (area) area.innerHTML = '';
  const sheet = $('#ppSheet'); if (sheet) sheet.innerHTML = '';
}
/* ПОРЦИИ ОТ ЕДИН ГОЛЯМ ПЕЧАТ (v2.4.69, кръг 44, Е4). printLabelSheet() разделя
   хиляди етикети/карти на отделни последователни документи; PRINT_NEXT носи какво
   става след ТОЗИ документ: onDone — след „Печат…“ (когато системният диалог се
   затвори) или след записан PDF, тоест отваря следващата порция; onCancel — при
   „Отказ“/Esc/×, тоест казва докъде е стигнал печатът. doPrint() го нулира, за да не
   наследи обикновен документ продължението на предишния печат на етикети. */
let PRINT_NEXT = null;
function ppSetNext(next) { PRINT_NEXT = next || null; }
/* СУМАТА И НОМЕРЪТ НЕ СЕ КЪСАТ НА ДВА РЕДА (v2.4.87).
   В тясна колона „7.59 € / 14.84 лв.“ се разпадаше на четири реда — „7.59“,
   „€ /“, „14.84“, „лв.“ — знакът на валутата отделен от числото, а всеки ред на
   инвентарната книга ставаше четири реда висок (125 вписвания — 13 листа вместо
   около 5). Същото с „№ 1 / 2026“ в заглавията: „2026“ сам на втори ред.
   Тук всяка сума („7.59 €“, „14.84 лв.“) и всеки номер („№ 1 / 2026“) става
   неразкъсваема единица (span.pnw → white-space:nowrap). Текстът на документа
   остава дума по дума същият; пипа се само ТЕКСТЪТ между таговете — не
   атрибутите и не съдържанието на <style>, <script> и <svg>. Редът може да се
   пречупи между двете суми („7.59 € /“ и „14.84 лв.“), но не вътре в тях. */
const PNW_RE = /-?\d[\d.,]*\s(?:€|лв\.)|№\s?[^\s<,;:()]+(?:\s\/\s[^\s<,;:()]+)?/g;
function ppNoBreak(html) {
  const s = String(html || '');
  if (!/[€№]|лв\./.test(s)) return s;
  let skip = 0;
  return s.split(/(<[^>]*>)/).map(part => {
    if (part.charAt(0) === '<') {
      const m = /^<(\/?)(style|script|svg)\b/i.exec(part);
      if (m) skip = Math.max(0, skip + (m[1] ? -1 : 1));
      return part;
    }
    return skip || !part ? part : part.replace(PNW_RE, (x) => '<span class="pnw">' + x + '</span>');
  }).join('');
}
function doPrint(html, docName, onConfirmed) {
  PRINT_DONE_CB = typeof onConfirmed === 'function' ? onConfirmed : null;
  PRINT_NEXT = null;
  PRINT_HTML = html = ppNoBreak(html);
  PRINT_JOB_NAME = safeFileName(docName || PRINT_DOC_NAME);
  const o = PRINT_PAGE_OPTS || {};
  const sheet = $('#ppSheet');
  // Размер и полета на листа — същите, които @page ще наложи при печата.
  sheet.style.width = (o.widthMm || (o.landscape ? 297 : 210)) + 'mm';
  sheet.style.minHeight = (o.heightMm || (o.landscape ? 210 : 297)) + 'mm';
  sheet.style.padding = o.margin || '14mm 12mm';
  let st = document.getElementById('ppExtraStyle');
  if (!st) { st = document.createElement('style'); st.id = 'ppExtraStyle'; document.head.appendChild(st); }
  st.textContent = ppScopeCss(o.extraCss || '');
  sheet.innerHTML = html;
  ppKeepTails(sheet); // опашката с подписите — както ще излезе на листа (Р1)
  $('#ppTitle').textContent = PRINT_JOB_NAME || 'Преглед преди печат';
  // Прозорецът за печат на Windows не показва визуализация на Electron
  // съдържание — затова подсказката сочи към „Запази PDF…“, а не към
  // „Microsoft Print to PDF“ (v1.72.0).
  $('#ppHint').textContent =
    '„Запази PDF…“ записва документа като PDF файл и го отваря — там се вижда точно какво ще се отпечата.';
  $('#printPreview').classList.add('on');
  // По подразбиране листът се побира по ширината на прозореца — чак след
  // като слоят е видим, защото дотогава clientWidth на .ppScroll е 0.
  requestAnimationFrame(() => ppZoom('fit'));
}
/* „Отказ“ (и Esc) отменя отложеното действие — печат не е бил направен — и
   освобождава паметта на прегледа. Затвореният преглед няма причина да държи
   десетки мегабайта DOM до края на работния ден. */
function ppClose() {
  PRINT_DONE_CB = null;
  PRINT_HTML = '';
  $('#printPreview').classList.remove('on');
  ppFreeDom();
  // ppPrint()/ppSavePdf() вземат PRINT_NEXT ПРЕДИ да извикат ppClose(); ако тук
  // още има нещо, прегледът е затворен без печат — това е отказ от порцията.
  const next = PRINT_NEXT; PRINT_NEXT = null;
  if (next && typeof next.onCancel === 'function') {
    try { next.onCancel(); } catch (e) { console.error(e); toast('Печатът на порциите е спрян, но съобщението докъде е стигнал не можа да се покаже: ' + (e && e.message || e), 'err'); }
  }
}
window.ppClose = ppClose;
/* Мащаб на прегледа (v1.72.0). Ползва се CSS свойството zoom (Chromium-only,
   но програмата Е Chromium) вместо transform:scale — zoom участва в подредбата,
   затова скроловете и центрирането остават верни. „fit“ побира листа по
   ширината на видимата област; +/− стъпват по готовите нива. */
const PP_ZOOM_STEPS = [0.4, 0.55, 0.7, 0.85, 1, 1.25, 1.5, 2, 3];
let PP_ZOOM = 1;
function ppApplyZoom(z) {
  PP_ZOOM = Math.max(PP_ZOOM_STEPS[0], Math.min(PP_ZOOM_STEPS[PP_ZOOM_STEPS.length - 1], z));
  const sheet = $('#ppSheet');
  if (sheet) sheet.style.zoom = PP_ZOOM;
  const pct = $('#ppZoomPct');
  if (pct) pct.textContent = Math.round(PP_ZOOM * 100) + '%';
}
function ppZoom(dir) {
  if (dir === 'fit') {
    const scroll = $('.ppScroll'), sheet = $('#ppSheet');
    if (!scroll || !sheet) return;
    // offsetWidth е в „нескалирани“ пиксели — zoom не го променя.
    const avail = scroll.clientWidth - 36; // минус padding на .ppScroll
    const w = sheet.offsetWidth;
    ppApplyZoom(w > 0 && avail > 0 ? avail / w : 1);
    return;
  }
  const i = PP_ZOOM_STEPS.findIndex(s => s >= PP_ZOOM - 0.001);
  const at = i < 0 ? PP_ZOOM_STEPS.length - 1 : i;
  ppApplyZoom(PP_ZOOM_STEPS[Math.max(0, Math.min(PP_ZOOM_STEPS.length - 1, at + (dir > 0 ? 1 : -1)))]);
}
window.ppZoom = ppZoom;
function ppPrint() {
  ppConfirmed(); // преди ppClose(), който изхвърля отложеното действие
  const html = PRINT_HTML; // ppClose() изчиства и низа, и двата DOM контейнера
  const next = PRINT_NEXT; PRINT_NEXT = null; // печатът тръгва — не е отказ
  ppClose();
  // Едва тук документът влиза в DOM — и то само веднъж, вече без листа на
  // прегледа, който ppClose() изпразни. Пикът в паметта е ЕДНО копие вместо две.
  PRINT_HTML = html;
  ppFillPrintArea();
  if (PRINT_JOB_NAME) document.title = PRINT_JOB_NAME;
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
    window.print();
    // Връща се след диалога; в Electron window.print() блокира до затварянето му.
    document.title = APP_TITLE;
    // Отпечатаното вече не е нужно на никого — освобождава се веднага.
    PRINT_HTML = '';
    ppFreeDom();
    // Следващата порция (Е4) — едва СЛЕД като диалогът за печат е затворен и
    // паметта на тази порция е освободена.
    if (next && typeof next.onDone === 'function') next.onDone();
  }, 150)));
}
window.ppPrint = ppPrint;
/* Запази PDF… (v1.72.0) — печатният документ директно като PDF файл, без
   системния диалог (който на Windows не визуализира Electron съдържание).
   printToPDF в главния процес минава през същия печатен рендер (@media
   print + @page от setPrintPage), т.е. PDF-ът е точно каквото би отпечатал
   window.print(). Слоят на прегледа остава отворен, но в печатния изглед е
   скрит (visibility). От v2.3.0 #printArea НЕ се пълни от doPrint(), а тук —
   непосредствено преди самото записване — и се изпразва веднага след него,
   независимо от изхода (отказ от диалога, грешка при запис). */
async function ppSavePdf() {
  const btn = $('#ppPdfBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Запазване…'; }
  ppFillPrintArea();
  let next = null;
  try {
    const res = await window.api.print.savePdf({ fileName: PRINT_JOB_NAME || 'Документ' });
    if (!res.ok) {
      if (res.error !== 'Отказано от потребителя.') toast(res.error, 'err');
      return;
    }
    toast('PDF файлът е записан и отворен: ' + (res.data && res.data.path || ''), 'ok');
    ppConfirmed(); // записаният PDF е равностоен на отпечатан документ
    next = PRINT_NEXT; PRINT_NEXT = null; // записан е — не е отказ
    ppClose();
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Запази PDF…'; }
    // При успех ppClose() вече е изчистил; при отказ/грешка прегледът остава
    // отворен, но скритото копие в #printArea няма за какво да стои.
    const area = $('#printArea'); if (area) area.innerHTML = '';
  }
  // Следващата порция (Е4) — след като паметта на тази е освободена.
  if (next && typeof next.onDone === 'function') next.onDone();
}
window.ppSavePdf = ppSavePdf;
/* Размерите на трите вида етикети се задават в „Баркод етикети“ → „Формат на печат“.
   kind избира кой размер важи: 'fund' — етикет за фонда, 'sig' — етикет за сигнатура
   (гръбче), 'card' — читателска карта. */
function labelSize(kind) {
  const s = SETTINGS_CACHE || {};
  if (kind === 'sig') return { w: +s.sig_w || 25, h: +s.sig_h || 35 };
  if (kind === 'card') return { w: +s.card_w || 90, h: +s.card_h || 60 };
  return { w: +s.lbl_w || 40, h: +s.lbl_h || 30 };
}
const LABEL_DOC_NAME = { fund: 'Баркод етикети за фонда', sig: 'Етикети за сигнатура',
  card: 'Читателски карти' };
/* Как се казва ЕДИН и МНОГО от всеки вид (v2.4.69, Е10): въпросът преди 2 828
   читателски карти казваше „Печат на 2828 етикета“. */
const LABEL_NOUN = { fund: ['етикет', 'етикета'], sig: ['етикет за сигнатура', 'етикета за сигнатура'],
  card: ['читателска карта', 'читателски карти'] };
const labelNoun = (kind, n) => (LABEL_NOUN[kind] || LABEL_NOUN.fund)[Number(n) === 1 ? 0 : 1];
/* ---------- Побиране на колоните в A4 листа (v2.3.0) ----------
   „Колони на листа“ (lbl_cols) беше ЕДНА обща настройка за трите вида етикети, а
   те са с много различна ширина: етикет за фонда 40 мм, за сигнатура 25 мм,
   читателска карта 90 мм. С фабричните стойности (lbl_cols=3, lbl_gap=3,
   lbl_margin=8) три читателски карти искат 3×90 + 2×3 = 276 мм при налични
   210 − 2×8 = 194 мм. Chromium не се оплаква — просто реже всяка трета карта
   вертикално и библиотекарят го открива чак върху отпечатания лист.
   Затова колоните се СМАЛЯВАТ до колкото наистина се събират. */
const A4_W_MM = 210, A4_H_MM = 297;
/* Допуск при сравняване на милиметри: 4 × 48,5 = 194 и 210 − 2 × 8 = 194 трябва да
   се „събират“, а плаващата запетая дава 194.00000000000003. */
const MM_EPS = 0.01;
function fitLabelCols(want, w, gap, marg) {
  const avail = A4_W_MM - 2 * marg;
  // cols×w + (cols−1)×gap ≤ avail  ⇔  cols ≤ (avail + gap) / (w + gap)
  const fit = Math.floor((avail + gap + MM_EPS) / (w + gap));
  return Math.max(1, Math.min(want, fit));
}
/* Броят етикети в подадения HTML. И трите генератора (lblCard, sigLblCard,
   readerCardHtml) започват всеки етикет с <div class="lbl…>, затова броенето не
   изисква callers-ите да подават число — така таванът важи за ВСИЧКИ печатни
   пътища за етикети, включително „Печат на диапазон“ с огромен диапазон.
   Празното място „започни от позиция N“ е <div class="lbl-skip"> и НЕ се брои. */
function labelCount(html) {
  return (String(html || '').match(/<div class="lbl[ "]/g) || []).length;
}
/* Праг, над който се иска изрично потвърждение (v2.3.0). Остава за съвместимост на
   обясненията по-долу; от v2.4.69 големият печат се дели на партиди по
   LABEL_BATCH_MAX и въпросът се задава, щом партидите са повече от една. */
const LABEL_CONFIRM_OVER = 500;
/* ГОЛЕМИЯТ ПЕЧАТ — НА ПАРТИДИ, ВСЯКА ОТДЕЛЕН ДОКУМЕНТ (v2.4.69, кръг 44, Е4).
   (а) Какво ставаше дотук. „Карти за всички“ (2 828 читатели) и „Всички“ за фонда
       строяха ЕДИН документ. Измерено с истинския PDF (karti-mashtab.js,
       etiketi-mashtab.js): 200 карти — 1,5 s и 564 МБ; 500 — 11 s и 1,7 ГБ;
       1 000 — 67 s и 4,7 ГБ; 3 000 етикета — 56 s и 4 ГБ; 2 828 карти не
       завършиха за 15 минути. А въпросът преди печат обещаваше „десетки секунди“.
   (б) На обикновения компютър в читалището (4–8 ГБ) това значи замръзнала програма
       и принтер, който не получава нищо — точно при годишното преиздаване на
       картите или при преетикетиране на фонда.
   (в) Защо точно така. Кръг 41 показа, че нарязването на ЕДИН документ на
       части не помага (печатът пак е един и пак държи всичко). Тук партидите са
       ОТДЕЛНИ документи: прегледът на следващата се отваря сам, след като
       предишната е отпечатана или записана като PDF (PRINT_NEXT в doPrint/ppPrint/
       ppSavePdf), и в паметта стои само една партида. Партидата е цял брой листове
       (никога половин лист — иначе следващата би започнала от средата на нов
       лист), до 300 етикета: 12 листа по 24, 7 по 40, 37 листа карти по 8. „Отказ“
       спира и казва докъде е стигнал печатът. */
const LABEL_BATCH_MAX = 300;
/* Колко етикета се събират на един A4 лист при текущите настройки — за да е
   съобщението с истински брой листове, а не с кръгло предположение. Старият вид
   (едно поле за четирите страни, едно разстояние) остава за извикващите отвън. */
function labelsPerSheet(w, h, gap, marg, cols) {
  const rows = Math.max(1, Math.floor((A4_H_MM - 2 * marg + gap + MM_EPS) / (h + gap)));
  return Math.max(1, cols * rows);
}
/* ФОРМАТЪТ НА ЛИСТА — ПОЛЕ ОТГОРЕ/ОТЛЯВО И РАЗСТОЯНИЕ ПО ДВЕТЕ ПОСОКИ ПООТДЕЛНО
   (v2.4.69, кръг 44, Е2).
   (а) Дотук формата имаше ЕДНО поле за четирите страни и ЕДНО разстояние за двете
       посоки, а редовете на лист се смятаха неявно — Chromium просто пренасяше
       мрежата. Готовите листове не са симетрични: Avery L7160 (3×7, 63,5×38,1) има
       горе 15,1 мм, ляво 7,2, хоризонтално 2,5 и вертикално 0. Измерено в PDF
       (mreja.py): първият ред излизаше 8 мм по-високо, последният 7 мм по-ниско;
       4×10 48,5×25,4 (горе 21,5) — 0 от 37 етикета в клетката си и 11 реда вместо 10.
   (б) Етикет извън клетката си на готов лист е разхабен лист: половината баркод
       остава на съседния етикет и не се чете.
   (в) Сега четирите числа са отделни (settings.lbl_mt/lbl_ml/lbl_gx/lbl_gy, от
       миграция 18; когато ги няма — от старите lbl_margin/lbl_gap, за да не мръдне
       нищо), а листовете се строят ИЗРИЧНО: всяка страница е своя мрежа с точно
       cols × rows етикета и нов лист след нея. Долното и дясното поле се приемат
       равни на горното и лявото (готовите листове са центрирани) — само за
       сметката колко се събират; @page е с долно поле 0, за да не може закръгляне
       на пиксел да избута последния ред на следващата страница. */
function labelSheetLayout(kind) {
  const s = SETTINGS_CACHE || {};
  const { w, h } = labelSize(kind);
  const num = (v, d) => (v === '' || v == null || !Number.isFinite(+v)) ? d : +v;
  const margin = num(s.lbl_margin, 8), gap = num(s.lbl_gap, 3);
  const mt = num(s.lbl_mt, margin), ml = num(s.lbl_ml, margin);
  const gx = num(s.lbl_gx, gap), gy = num(s.lbl_gy, gap);
  const roll = s.lbl_mode === 'roll';
  const fitCols = Math.max(1, Math.floor((A4_W_MM - 2 * ml + gx + MM_EPS) / (w + gx)));
  const rows = Math.max(1, Math.floor((A4_H_MM - 2 * mt + gy + MM_EPS) / (h + gy)));
  /* СОБСТВЕН БРОЙ КОЛОНИ ЗА ВСЕКИ ВИД (v2.4.69, Е10 и Х1). „Колони на листа“ е
     настройката на ГОТОВИЯ ЛИСТ за етикетите за фонда. Сигнатурните етикети и
     картите се режат от обикновен лист — за тях колоните са толкова, колкото се
     събират: 25×35 дава 7 × 7 = 49 на лист (дотук — общите 3, тоест 21), а картите
     90×60 — 2 × 4, без съобщението за намалени колони („от 3 на 2…“), което
     излизаше при ВСЯКА отпечатана карта с фабричните настройки. */
  const want = kind === 'fund' ? Math.max(1, Math.min(8, +s.lbl_cols || 3)) : fitCols;
  const cols = Math.max(1, Math.min(want, fitCols));
  const border = s.lbl_border == null || +s.lbl_border ? '1px dashed #999' : 'none';
  return { w, h, mt, ml, gx, gy, roll, want, cols, rows, perSheet: roll ? 1 : cols * rows, border };
}
/* ЛИСТОВЕТЕ СЕ БРОЯТ С ПРАЗНИТЕ ПОЗИЦИИ (v2.4.71, кръг 45, Р5).
   (а) Дотук въпросът смяташе ceil(n / perSheet) и не знаеше за „Започни от позиция
       N“: инв. № 1000–1400 на фабричния лист 3 × 8 (24 на лист) от позиция 20 —
       въпросът казваше „16 листа“, а от принтера излизаха 17 (първите 19 клетки
       на първия лист остават празни, а партидите вземат цели листове).
   (б) Библиотекарката слага в тавата толкова готови листа, колкото ѝ е казано —
       готовият лист етикети е скъп, а липсващият се открива по средата на печата.
   (в) Затова празните клетки (skip) влизат в сметката: ceil((n + skip) / perSheet),
       и въпросът казва, че първите skip клетки остават празни. При ролка skip е 0. */
async function confirmManyLabels(n, kind, perSheet, nb, per, skip) {
  const what = labelNoun(kind, n);
  // При ролка perSheet е 1 — тогава „листа A4" е безсмислица и числото подвежда.
  const roll = perSheet <= 1;
  skip = roll ? 0 : Math.max(0, parseInt(skip, 10) || 0);
  const sheets = Math.ceil((n + skip) / perSheet);
  nb = nb || 1; per = per || n;
  return askConfirm(
    'ПЕЧАТ НА ' + n + ' ' + what.toUpperCase() + '\n\n'
    + (roll ? 'Печатът е на ролка — това са ' + n + ' ' + what + ' един след друг.\n\n'
            : 'Това са ' + sheets + ' листа A4 при сегашния формат (' + perSheet + ' на лист)'
              + (skip ? ', като първите ' + skip + ' ' + (skip === 1 ? 'клетка' : 'клетки')
                + ' на първия лист остават празни' : '') + '.\n\n')
    + 'Един документ с толкова ' + (kind === 'card' ? 'карти' : 'етикети') + ' не може да се подготви на обикновен '
    + 'компютър: измерено, 1 000 читателски карти искат над минута и 4,7 ГБ памет, 3 000 етикета — '
    + 'почти минута и 4 ГБ, а през това време програмата не отговаря.\n\n'
    + 'Затова печатът върви на партиди: ' + nb + ' отделни документа по до ' + per + ' '
    + (roll ? '' : '(цели листове) ') + '— прегледът на всяка следваща партида се отваря сам, щом '
    + 'предишната е отпечатана („Печат…“) или записана („Запази PDF…“). „Отказ“ спира печата и '
    + 'програмата казва докъде е стигнал.\n\n'
    + (kind === 'card'
      ? 'Ако картите трябват само на новозаписаните читатели, по-бързо е да ги отпечатате от „Читатели“ поединично.\n\n'
      : 'Ако трябват етикети само за част от фонда, ползвайте „От инвентарен №“ и „До инвентарен №“.\n\n')
    + 'Да започна ли печата на партиди?',
    { kind: 'warn', title: 'Печат на ' + n + ' ' + what, okLabel: 'Започни (партида 1 от ' + nb + ')' });
}
/* Елемент извън екрана, в който се мери дали текстът се побира в етикета (Е3, Е6).
   Стои в <body>, затова при печат е скрит (style.css: body > :not(#printArea)).
   Без истинско оформление (тестовете с jsdom) всичко „се побира“ — мащаб 1. */
function lblProbe() {
  let p = document.getElementById('lblProbe');
  if (!p) {
    p = document.createElement('div');
    p.id = 'lblProbe';
    p.setAttribute('aria-hidden', 'true');
    p.style.cssText = 'position:absolute;left:-10000px;top:0;visibility:hidden;pointer-events:none;contain:layout';
    document.body.appendChild(p);
  }
  return p;
}
const LBL_SCALES = [1, 0.92, 0.85, 0.78, 0.72, 0.66, 0.6];
/* Най-големият мащаб на шрифта (--lfs за етикета за фонда, --sfs за сигнатурния), при
   който съдържанието влиза в етикета. fits:false — дори най-дребният не стига. */
function lblFitScale(labelHtml, w, h, border, varName, overflows) {
  const p = lblProbe();
  p.innerHTML = labelHtml;
  const el = /** @type {HTMLElement} */ (p.firstElementChild);
  if (!el || !el.getBoundingClientRect().width) { p.innerHTML = ''; return { scale: 1, fits: true }; }
  el.style.width = w + 'mm'; el.style.height = h + 'mm'; el.style.border = border;
  let res = { scale: LBL_SCALES[LBL_SCALES.length - 1], fits: false };
  for (const sc of LBL_SCALES) {
    el.style.setProperty(varName, String(sc));
    if (!overflows(el)) { res = { scale: sc, fits: true }; break; }
  }
  p.innerHTML = '';
  return res;
}
const overBox = (el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;
/* Височината на лентите на етикета за фонда: 11 мм, докато етикетът позволява, но
   никога под 6,5 мм (Code 39 иска поне 6,35 мм). */
function lblBarMm(h) {
  return Math.round(Math.max(6.5, Math.min(11, (h - 5) * 0.45)) * 10) / 10;
}
/* Първият параметър приема ДВА вида (v2.3.1):
     • готов HTML низ — както досега (единична карта, всички извиквания извън
       logo-org.js); от v2.4.69 се разделя на отделните етикети (<template>);
     • { rows, card } — самите редове и функцията за ЕДИН етикет; тогава низът
       се сглобява ЧАК след като библиотекарят е потвърдил — и то само за
       текущата партида.
   opts.start (v2.4.69, Е2) — позицията на листа, от която да започне първият
   етикет (1 = горе вляво), за допечатване на полуизползван лист.

   ЗАЩО ВЪПРОСЪТ Е ТУК, а не в logo-org.js. Всичко, от което зависи въпросът —
   размерът на етикета, режимът „ролка“, колоните и редовете, които реално се
   събират на A4, партидите — живее в този файл. Ако въпросът се вдигне при
   извикващия, всеки от петте печатни бутона трябва да преповтори тази сметка. */
async function printLabelSheet(cards, kind, opts) {
  opts = opts || {};
  const s = SETTINGS_CACHE || {};
  const L = labelSheetLayout(kind);
  const { w, h } = L;
  const docName = (LABEL_DOC_NAME[kind] || 'Етикети') + ' — ' + bg(today());
  const lazy = !!(cards && typeof cards === 'object' && Array.isArray(cards.rows) && typeof cards.card === 'function');
  let items = /** @type {string[]} */ ([]); // при готов низ — отделните етикети
  if (!lazy) {
    const t = document.createElement('template');
    t.innerHTML = String(cards || '');
    items = Array.from(t.content.children).map(e => e.outerHTML);
  }
  const n = lazy ? cards.rows.length : items.length;
  const startPos = L.roll ? 1 : Math.max(1, Math.min(L.perSheet, parseInt(opts.start, 10) || 1));
  const skip = startPos - 1;
  // Партиди: цели листове, до LABEL_BATCH_MAX етикета; първата — без празните места.
  const cap = L.roll ? LABEL_BATCH_MAX : Math.max(1, Math.floor(LABEL_BATCH_MAX / L.perSheet)) * L.perSheet;
  const batches = [];
  for (let i = 0, first = true; i < n; first = false) {
    const take = Math.max(1, first ? cap - skip : cap);
    batches.push([i, Math.min(n, i + take)]);
    i += take;
  }
  if (!batches.length) batches.push([0, 0]);
  if (batches.length > 1 && !await confirmManyLabels(n, kind, L.perSheet, batches.length, cap, skip)) return false;

  const warns = [];
  if (L.roll) {
    // Един етикет на страница с точния размер на ролката. „Поле на листа“ важи
    // само за A4 — тук НЕ се изважда от размера на етикета: ролковите принтери
    // сами калибрират собствения си печатаем участък, а изваждане на полето от
    // малък етикет (напр. 20×10 мм при поле 8 мм) даваше отрицателна височина —
    // невалидна CSS стойност, която браузърът тихо пренебрегва.
    // ПРАЗНИЯТ ПОСЛЕДЕН ЕТИКЕТ (v2.4.69, Е7): дотук всеки етикет носеше
    // page-break-after:always — и последният, тоест ролката винаги изхвърляше
    // един празен етикет повече (3 етикета → 4 страници в PDF). Сега новата
    // страница е ПРЕДИ всеки следващ етикет (.lbl + .lbl), не след всеки.
    setPrintPage({
      name: docName, widthMm: w, heightMm: h, margin: '0mm', labels: true,
      extraCss: `.lblsheet{display:block}` +
        `.lbl{width:${w}mm;height:${h}mm;border:none}` +
        `.lbl + .lbl{break-before:page;page-break-before:always}` + lblFundCss(kind, w, h, 'none', warns)
    });
  } else {
    /* Редът на двете съобщения има значение. Самият етикет, по-широк от
       печатаемата площ, е ИСТИНСКИЯТ проблем и се проверява ПРЪВ: при него
       колоните стават 1, тоест `cols < want` също е вярно, и ако намаляването
       се обяви първо, библиотекарят получава успокоителното „колоните са намалени,
       готово", а етикетът пак ще излезе отрязан. */
    if (w > A4_W_MM - 2 * L.ml + MM_EPS) {
      toast('Етикетът е широк ' + w + ' мм, а на A4 при поле отляво ' + L.ml + ' мм остават '
        + (A4_W_MM - 2 * L.ml) + ' мм — ще се отреже при печат. Намалете ширината или полето.', 'err');
    } else if (L.cols < L.want) {
      // Мълчаливото рязане е по-лошо от намаляването на колоните. Съобщението е
      // само за етикета за фонда — там колоните са настройка на готовия лист.
      toast('Колоните са намалени от ' + L.want + ' на ' + L.cols + ' — при ширина ' + w
        + ' мм, разстояние ' + L.gx + ' мм и поле ' + L.ml + ' мм на A4 се събират '
        + L.cols + '. Иначе последната колона щеше да се отреже при печат.');
    }
    setPrintPage({
      name: docName, landscape: false, labels: true,
      // Горе и вляво — полетата на листа; долу и вдясно 0 (виж labelSheetLayout).
      margin: `${L.mt}mm 0mm 0mm ${L.ml}mm`,
      extraCss: `.lblsheet{display:block}` +
        `.lblpage{display:grid;grid-template-columns:repeat(${L.cols},${w}mm);grid-auto-rows:${h}mm;` +
        `column-gap:${L.gx}mm;row-gap:${L.gy}mm;justify-content:start;align-content:start}` +
        `.lbl{width:${w}mm;height:${h}mm;border:${L.border}}` + lblFundCss(kind, w, h, L.border, warns)
    });
  }
  /* ПРАЗНА БИБЛИОТЕКА (v2.4.69, Е10): новото читалище, което още не е попълнило
     „Настройки“, печаташе етикети и карти без никакво име — без дума. */
  if ((kind === 'fund' || kind === 'card') && needsSetup(s)) {
    warns.push('В „Настройки“ не е попълнено наименованието на библиотеката — '
      + (kind === 'card' ? 'картите излизат' : 'етикетите излизат') + ' без име. Попълнете „Организация“ '
      + 'или „Наименование на библиотеката“ и отпечатайте наново, ако трябва да личи чии са.');
  }
  if (kind === 'sig') LBL_SIG_UNFIT.length = 0;

  const htmlOf = (a, b) => (lazy ? cards.rows.slice(a, b).map(r => cards.card(r)) : items.slice(a, b));
  const printBatch = (k) => {
    const [a, b] = batches[k];
    const labels = htmlOf(a, b);
    let body;
    if (L.roll) body = labels.join('');
    else {
      const cells = (k === 0 ? Array(skip).fill('<div class="lbl-skip"></div>') : []).concat(labels);
      const pages = [];
      for (let i = 0; i < cells.length; i += L.perSheet) pages.push(`<div class="lblpage">${cells.slice(i, i + L.perSheet).join('')}</div>`);
      body = pages.join('<div class="pbreak"></div>');
    }
    if (kind === 'sig' && LBL_SIG_UNFIT.length && k === 0) {
      warns.push(pl(LBL_SIG_UNFIT.length, 'сигнатура не се събира', 'сигнатури не се събират')
        + ' в етикета ' + w + '×' + h + ' мм дори с най-дребния шрифт и ще излезе отрязана: '
        + LBL_SIG_UNFIT.slice(0, 5).map(x => '„' + x + '“').join(', ')
        + (LBL_SIG_UNFIT.length > 5 ? ' и други' : '') + '. Увеличете размера на сигнатурния етикет.');
    }
    const nb = batches.length;
    doPrint(`<div class="pdoc lbldoc"><div class="lblsheet">${body}</div></div>`,
      nb > 1 ? docName + ' — партида ' + (k + 1) + ' от ' + nb : docName);
    const hint = [];
    if (nb > 1) {
      hint.push('Партида ' + (k + 1) + ' от ' + nb + ' (' + labelNoun(kind, 2) + ' ' + (a + 1) + '–' + b + ' от ' + n + '). '
        + (k + 1 < nb ? 'След „Печат…“ или „Запази PDF…“ се отваря следващата; „Отказ“ спира печата.' : 'Това е последната партида.'));
    }
    if (skip && k === 0) hint.push('Първият етикет е на позиция ' + startPos + ' от листа (първите ' + skip + ' клетки остават празни).');
    for (const x of warns) hint.push(x);
    if (hint.length) $('#ppHint').textContent = hint.join(' ');
    if (k === 0) for (const x of warns) toast(x, 'warn');
    ppSetNext({
      onDone: () => {
        if (k + 1 < nb) printBatch(k + 1);
        /* „Изпратени за печат“, не „отпечатани“ (v2.4.69, преглед на кръга):
           window.print() в Electron не казва дали диалогът на Windows е бил
           отказан — програмата не може да знае, че всичко е излязло на хартия. */
        else if (nb > 1) toast('Всички ' + nb + ' партиди са изпратени за печат — ' + n + ' ' + labelNoun(kind, n)
          + '. Ако сте отказали някоя в прозореца за печат на Windows, отпечатайте я отново — номерата на всяка партида '
          + 'стоят в заглавието ѝ.', 'ok');
      },
      onCancel: () => {
        if (nb <= 1 || k === 0) return;
        const row = lazy ? cards.rows[a] : null;
        const nextName = row && row.inv_number != null ? ' Първият неотпечатан е инв. № ' + row.inv_number + '.'
          : (row && row.name ? ' Първата неотпечатана е на „' + row.name + '“.' : '');
        toast('Печатът е спрян: отпечатани са партиди 1–' + k + ' от ' + nb + ' (' + a + ' от ' + n + ' '
          + labelNoun(kind, n) + '). Останалите ' + (n - a) + ' не са отпечатани.' + nextName, 'warn');
      }
    });
  };
  printBatch(0);
  return true;
}
window.printLabelSheet = printLabelSheet;
/* Мащабът на заглавната част и височината на лентите на етикета за фонда (Е3) —
   смятат се ВЕДНЪЖ за целия печат (името на библиотеката е едно и също върху
   всички етикети) и влизат в extraCss като --lfs и --lbh. */
/* МАЛЪК ЕТИКЕТ: ОТПАДАТ ЦЕЛИ РЕДОВЕ, А НЕВМЕСТИМИЯТ НОМЕР СЕ КАЗВА (v2.4.71, кръг 45, Р3).
   (а) Дотук, ако заглавието не влезе и с най-дребния шрифт, .lhead (overflow:hidden)
       го режеше където свари — на готовия лист L7651 (38,1 × 21,2 мм) редът
       „НЧ „Васил Левски – 1922““ излизаше разрязан хоризонтално по средата на
       буквите. А при ниските етикети (L7656, 46 × 11,1 мм) не се събират дори
       баркодът и номерът — номерът излизаше отрязан, докато прегледът твърдеше
       „Баркодът и номерът не са засегнати“. Единственият предложен изход
       („съкратете „Организация“ в Настройки“) сменя и главите на актовете и КДБФ.
   (б) Половин ред на етикета е по-лошо от липсващ ред: изглежда като грешка на
       принтера, а отрязан номер не може да се прочете от човек, когато четецът
       не хване баркода. А официалното име на читалището в документите не бива
       да се съкращава заради размера на етикета.
   (в) Затова, щом шрифтът не стига, отпадат ЦЕЛИ редове, по реда на важността им:
       първо свързващото „Библиотека при“, после населеното място, накрая цялата
       заглавна част — всеки път с пробата в истински размер (lblFitScale). Кое е
       отпаднало, се казва (нищо мълчаливо). Ако и без заглавна част баркодът и
       номерът не се събират, предупреждението казва колко висок трябва да е
       етикетът. Настройките и документите не се пипат. (Отметка „без заглавна
       част“ в „Формат на печат“ би искала нова колона в settings — докладвано.) */
function lblFundCss(kind, w, h, border, warns) {
  if (kind !== 'fund') return '';
  const bar = lblBarMm(h);
  const s = SETTINGS_CACHE || {};
  const size = String(w).replace('.', ',') + ' × ' + String(h).replace('.', ',') + ' мм';
  // Пробата е с най-дългия обичаен номер (7 цифри); сглобява се от същите части
  // като lblCard(), без да я вика — броят извикани етикети е броят отпечатани.
  const probe = (head) => lblFundHtml(head, '1234567').replace('class="lbl lbl-fund"',
    `class="lbl lbl-fund" style="--lbh:${bar}mm"`);
  const cut = (html, cls) => html.replace(new RegExp('<div class="' + cls + '">[^<]*</div>'), '');
  const over = (el) => {
    const head = el.querySelector('.lhead');
    return overBox(el) || !!(head && head.scrollHeight > head.clientHeight + 1);
  };
  const full = lblHeadHtml();
  // Стъпките: цялата заглавна част → без „Библиотека при“ → и без мястото → без нея.
  /** @type {Array<{ head: string, hide: string[], lost: string[] }>} */
  const steps = [{ head: full, hide: [], lost: [] }];
  if (full.indexOf('class="lh1"') >= 0) {
    const last = steps[steps.length - 1];
    steps.push({ head: cut(last.head, 'lh1'), hide: ['lh1'], lost: ['„Библиотека при“'] });
  }
  if (full.indexOf('class="lh3"') >= 0 && full.indexOf('class="lh2"') >= 0) {
    const last = steps[steps.length - 1];
    steps.push({ head: cut(last.head, 'lh3'), hide: last.hide.concat('lh3'), lost: last.lost.concat('„' + (s.place || '') + '“') });
  }
  if (full) steps.push({ head: '', hide: ['lhead'], lost: ['цялата заглавна част'] });
  let pick = null, fit = null;
  for (const st of steps) {
    fit = lblFitScale(probe(st.head), w, h, border, '--lfs', over);
    if (fit.fits) { pick = st; break; }
  }
  if (!pick) pick = steps[steps.length - 1];
  const numberFits = fit && fit.fits;
  if (!numberFits) {
    const need = lblNeedMm(probe(''), w, border);
    warns.push('В етикет ' + size + ' не се събират дори баркодът и номерът под него — номерът ще излезе '
      + 'отрязан' + (need ? ' (нужни са поне ' + String(need).replace('.', ',') + ' мм височина)' : '')
      + (full ? ', а заглавната част е махната' : '') + '. Изберете по-висок етикет в „Баркод етикети“ → '
      + '„Формат на печат“.');
  } else if (pick.hide.indexOf('lhead') >= 0) {
    warns.push('Етикетът ' + size + ' е твърде малък за името на библиотеката дори на един ред — етикетите '
      + 'излизат БЕЗ заглавна част, само с баркода и номера (цели). Ако името трябва да личи, изберете по-голям '
      + 'етикет. Актовете, КДБФ и другите документи не се променят.');
  } else if (pick.hide.length) {
    warns.push('Етикетът ' + size + ' е нисък за цялата заглавна част: ' + (pick.lost.length > 1 ? 'отпадат редовете ' : 'отпада редът ')
      + pick.lost.join(' и ') + ' — името, баркодът и номерът остават цели. Ако редът трябва да личи, '
      + 'изберете по-висок етикет. Актовете, КДБФ и другите документи не се променят.');
  }
  return `.lbl-fund{--lfs:${numberFits && fit ? fit.scale : 1};--lbh:${bar}mm}`
    + pick.hide.map(c => `.lbl-fund .${c}{display:none}`).join('');
}
/* Колко висок трябва да е етикетът, за да събере пробата (мм, закръглено нагоре до
   0,5). 0 — без истинско оформление (jsdom), тогава числото не се казва. */
function lblNeedMm(labelHtml, w, border) {
  const p = lblProbe();
  p.innerHTML = labelHtml;
  const el = /** @type {HTMLElement} */ (p.firstElementChild);
  let mm = 0;
  if (el) {
    el.style.width = w + 'mm'; el.style.height = 'auto'; el.style.border = border;
    const px = el.getBoundingClientRect().height;
    if (px > 0) mm = Math.ceil(px * 25.4 / 96 * 2) / 2;
  }
  p.innerHTML = '';
  return mm;
}
/* Етикет за фонда: наименование на библиотеката, населено място, баркод (Code 39)
   и инвентарният номер под баркода.
   Заглавната част (v1.71.1, по изрична заявка): когато „Организация“ е
   попълнена в Настройки, етикетът показва три реда — фиксиран свързващ
   текст „Библиотека при“, после самата организация (напр. читалището),
   после населеното място. Само свързващият текст е твърдо вписан в кода —
   организацията и мястото идват изцяло от Настройки, така че етикетът
   остава верен за всяка библиотека, не само за тази, за която е поръчан.
   Ако „Организация“ не е попълнена (самостоятелна библиотека извън
   читалищна структура), пада се към старото едноредово наименование от
   „Наименование на библиотеката“.
   От v2.4.69 (Е3) трите реда са в .lhead — единствената част, която се свива. */
/* Кодът върху етикета — ЕДИН източник за лентите и за цифрите под тях.

   Одит на документите v2.4.17: баркодът се чертаеше от `barcode || inv_number`, а
   човешкият текст под него беше `inv_number ?? barcode` — два различни източника.
   Книга с попълнен ISBN в полето „баркод“ получаваше гръбен етикет, чиито ленти
   кодират ISBN на ЗАГЛАВИЕТО, а цифрите под тях сочат ЕКЗЕМПЛЯРА. Тоест
   идентичността на физическия екземпляр, заради която етикетът съществува, се
   губеше. Точно този клас дефект беше поправен за читателските карти във v2.4.14
   и остана тук.

   Предпочита се ИНВЕНТАРНИЯТ НОМЕР: той е това, с което екземплярът е вписан в
   инвентарната книга, в акта и в КДБФ, а books:byBarcode така или иначе търси и по
   двете полета. Баркодът остава резервен само когато инвентарен номер няма. */
function lblCode(b) {
  if (b && b.inv_number != null && String(b.inv_number) !== '') return String(b.inv_number);
  return (b && b.barcode) ? String(b.barcode) : '';
}
function lblHeadHtml() {
  const s = SETTINGS_CACHE || {};
  const head = s.org
    ? `<div class="lh1">Библиотека при</div><div class="lh2">${esc(s.org)}</div>`
    : (s.lib_name ? `<div class="lh2">${esc(s.lib_name)}</div>` : '');
  const place = s.place ? `<div class="lh3">${esc(s.place)}</div>` : '';
  return head || place ? `<div class="lhead">${head}${place}</div>` : '';
}
/* ШИРИНАТА НА ЛЕНТИТЕ НА ЕТИКЕТА ЗА ФОНДА = МОДУЛИ × МОДУЛ (v2.4.71, кръг 45, Р2).
   (а) Дотук <svg> беше width:100% (style.css, .lbl svg) и лентите се разтягаха по
       цялата ширина на етикета, каквато и да е тя: Avery L7160 (63,5 мм), инв. № 1 —
       модул 1,31 мм, баркод 56,7 мм и само 2 модула празно отстрани (измерено в
       PDF при 300 dpi); при 40×30 — 2–5 модула.
   (б) Нормата за Code 39 иска празно поле (тиха зона) от поне 10 модула от всяка
       страна: иначе ръчният четец „хваща“ ръба на етикета или шарката на
       корицата като лента. Отделно изрязан етикет се чете, но залепен на тъмна
       корица и с евтин четец — на ръба. Прекалено широкият модул не помага, само
       прави баркода по-труден за хващане с четеца.
   (в) Същата сметка като при читателската карта (readerCardHtml, Е10): полезната
       ширина е етикетът минус отстъпите на .lbl (2 × 2,5 мм) и рамката; модулът е
       толкова, че от двете страни да остават поне 10 модула, но не повече от
       0,5 мм; ширината на лентите = модули × модул (--bw на самия <svg>). */
function lblFundBarMm(code) {
  const s = SETTINGS_CACHE || {};
  const w = labelSize('fund').w;
  const framed = s.lbl_mode !== 'roll' && (s.lbl_border == null || +s.lbl_border);
  const avail = w - 5 - (framed ? 0.6 : 0);
  const units = code ? code39Units(code) : 0;
  if (!units || !(avail > 0)) return 0;
  const mod = Math.min(0.5, avail / (units + 20));
  return Math.floor(units * mod * 100) / 100;
}
function lblFundHtml(headHtml, code) {
  const bw = lblFundBarMm(code);
  const svg = code39svg(code, 150, 40);
  return `<div class="lbl lbl-fund">
    ${headHtml}
    ${bw && svg.startsWith('<svg ') ? svg.replace('<svg ', `<svg style="--bw:${bw}mm" `) : svg}
    <div class="l3">${esc(code)}</div></div>`;
}
function lblCard(b) {
  return lblFundHtml(lblHeadHtml(), lblCode(b));
}
/* Ширина на лентите за Code 39 с тиха зона от поне 10 модула от двете страни
   (v2.4.69, кръг 44, Е10). Модулите се броят както в code39svg(): тясна лента 1,
   широка 2,6, междусимволен интервал 1. */
function code39Units(text) {
  let units = 0;
  for (const ch of '*' + String(text == null ? '' : text).toUpperCase() + '*') {
    const p = C39[ch]; if (!p) continue;
    for (const c of p) units += c === 'w' ? 2.6 : 1;
    units += 1;
  }
  return units;
}
/* Читателска карта, стандартен размер 90 x 60 мм. Оформена е като истинска карта:
   заглавна лента с логото и името на библиотеката, име на читателя и данни от
   регистрацията, баркод на номера на картата долу. */
function readerCardHtml(r) {
  const s = SETTINGS_CACHE || {};
  const name = s.lib_name || s.org || '';
  const valid = r.re_registered_at || r.registered_at || '';
  /* ТИХАТА ЗОНА (v2.4.69, кръг 44, Е10). Лентите заемаха цялата ширина между
     отстъпите от 3 мм: при кратък номер („100001“ — 8 знака със звездичките) един
     модул е ~0,7 мм, а нормата за Code 39 иска празно поле от поне 10 модула, тоест
     ~7 мм от всяка страна — имаше 3. Ръчните скенери тогава „хващат“ ръба на
     картата като лента. Сега ширината на лентите е units × модул, а модулът е
     толкова, че от двете страни да остават поне 10 модула (и не повече от 0,5 мм —
     по-широк баркод не се чете по-добре, само по-трудно се хваща с четеца). */
  const avail = labelSize('card').w - 6;
  const units = r.card_no ? code39Units(r.card_no) : 0;
  const mod = units ? Math.min(0.5, avail / (units + 20)) : 0;
  const bw = units ? Math.round(units * mod * 100) / 100 : 0;
  return `<div class="lbl rcard">
    <div class="rc-top">
      ${s.logo ? `<img class="rc-logo" src="${esc(s.logo)}" alt="">` : ''}
      <div class="rc-org">
        ${name ? `<div class="rc-name">${esc(name)}</div>` : ''}
        ${s.place ? `<div class="rc-place">${esc(s.place)}</div>` : ''}
      </div>
    </div>
    <div class="rc-title">ЧИТАТЕЛСКА КАРТА</div>
    <div class="rc-body">
      <div class="rc-reader">${esc(r.name || '')}</div>
      <div class="rc-meta">
        <span>Категория: <b>${esc(r.category || '—')}</b></span>
        <span>Рег. ${esc(bg(valid) || '—')}</span>
      </div>
    </div>
    <div class="rc-bar"${bw ? ` style="--bw:${bw}mm"` : ''}>
      ${/* Одит на документите v2.4.17: при празен номер на карта тук се падаше към
            вътрешния номер на реда (readers.id) — и в лентите, и в текста. Но
            readers:byCard сравнява САМО с card_no, тоест такава карта не се
            намира при сканиране; а когато друг читател има номер на карта, равен
            на този вътрешен номер (последователните числови номера са нормата),
            картата сочи ЧУЖД гражданин и заемането, сметката и наказанието отиват
            при него. Празният номер вече се казва вместо да се измисля. */ ''}
      ${r.card_no
        ? `${code39svg(r.card_no, 200, 34)}<div class="rc-no">№ ${esc(r.card_no)}</div>`
        : `<div class="rc-no" style="color:#b00;font-size:8px;line-height:1.2">Няма номер на карта — въведете го в картона на читателя, преди да отпечатате картата.</div>`}
    </div>
  </div>`;
}
/* Сигнатурите, които и с най-дребния шрифт не влизат — за предупреждението в
   прегледа (printLabelSheet ги изрежда). */
const LBL_SIG_UNFIT = [];
const LBL_SIG_FIT = new Map();
/* УДК на смислени неделими части: нов ред може да започне само на интервал или ПРЕД
   „(“, „-“, „:“, „+“, „/“, „=“ и пред отварящата кавичка — никога вътре в число,
   никога СЛЕД тире („821.163.2-“ / „31“ откъсваше допълнителния определител от
   основното число) и никога между кавичките на определителя за време
   („"1878/1944"“ е едно цяло). Интервалите се пазят („-37 Яворец“, „-31 В12“). */
function sigSegs(text) {
  return String(text).trim().split(/\s+/).filter(Boolean).map(word => {
    const segs = word.match(/"[^"]*"?|\([^)"]*\)?|[-:+/=]?[^-:+/=("]+|[-:+/=("]/g) || [word];
    // Част, по-дълга от 14 знака (напр. „+929Хемингуей,Ърнест1899“), сама не се
    // събира на гръбче 25 мм — тя единствена може да се пренесе и по средата.
    return segs.map(p => `<span class="ls-seg${p.length > 14 ? ' ls-long' : ''}">${esc(p)}</span>`).join('<wbr>');
  }).join(' ');
}
function sigLblCard(b) {
  /* Книга без УДК и без авторски знак даваше празен ограден правоъгълник, разпръснат
     из листа без нито дума — за разлика от всяко друго отрязване в програмата, което
     се съобщава. Сега етикетът казва защо е празен, за да не бъде залепен така. */
  /* ЕДНО ПРАВИЛО ЗА СИГНАТУРАТА (v2.4.69, кръг 44, П4 — етикетната част).
     (а) Дотук етикетът печаташе УДК на първия ред и `author_mark || call_number` на
         втория. Внесена сигнатура „821.163.2-31 В12“ (в полето „Сигнатура“, без
         авторски знак) излизаше „821.163.2-31“ / „821.163.2-31 В12“ — УДК два пъти;
         а книга, описана с помощниците (УДК + „Предложи“ за знака), имаше на
         етикета едно, в инвентарната книга — празна колона.
     (б) Сигнатурата е адресът на книгата на рафта и реквизит по чл. 16, ал. 1:
         гръбчето, инвентарната книга и каталогът трябва да казват едно и също.
     (в) Правилото е едно — effectiveCallNumber (handlers/books.js, огледало в
         src/views/books.js): попълнената „Сигнатура“ се печата САМА (тя вече съдържа
         всичко, което библиотеката е решила да пише); иначе — УДК и авторски знак,
         на два реда. */
  const own = String(b.call_number == null ? '' : b.call_number).trim();
  const udk = String(b.udk == null ? '' : b.udk).trim();
  const avt = String(b.author_mark == null ? '' : b.author_mark).trim();
  if (!own && !udk && !avt) {
    return `<div class="lbl lbl-sig" style="color:#b00;font-size:8px;line-height:1.15;
      display:flex;align-items:center;justify-content:center;text-align:center;padding:2px">
      инв. № ${esc(String(b.inv_number ?? '—'))}: няма УДК и авторски знак</div>`;
  }
  const whole = own ? (typeof effectiveCallNumber === 'function' ? effectiveCallNumber(b) : own) : '';
  const inner = own
    ? `<div class="ls-sig">${sigSegs(whole)}</div>`
    : `${udk ? `<div class="ls-udk">${sigSegs(udk)}</div>` : ''}${avt ? `<div class="ls-avt">${sigSegs(avt)}</div>` : ''}`;
  /* Шрифтът се смалява, докато всичко влезе (Е6) — мери се в истинския шрифт, един
     път за всяка различна сигнатура и размер. */
  const { w, h } = labelSize('sig');
  const s = SETTINGS_CACHE || {};
  const border = s.lbl_border == null || +s.lbl_border ? '1px dashed #999' : 'none';
  const key = w + '×' + h + '|' + border + '|' + inner;
  let fit = LBL_SIG_FIT.get(key);
  if (!fit) {
    if (LBL_SIG_FIT.size > 5000) LBL_SIG_FIT.clear();
    fit = lblFitScale(`<div class="lbl lbl-sig">${inner}</div>`, w, h, border, '--sfs', overBox);
    LBL_SIG_FIT.set(key, fit);
  }
  if (!fit.fits) LBL_SIG_UNFIT.push(own || [udk, avt].filter(Boolean).join(' '));
  return `<div class="lbl lbl-sig"${fit.scale < 1 ? ` style="--sfs:${fit.scale}"` : ''}>${inner}</div>`;
}
