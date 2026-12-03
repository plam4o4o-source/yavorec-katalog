/* Приемане на данни от други библиотечни системи.
 *
 * Целта е читалище с изоставена стара база (АБ, iLib, чужд Excel) да мине на
 * „InvLib“ без преписване на ръка. Затова се четат най-разпространените
 * формати на износ: CSV/TSV (с точка и запетая, запетая или табулация) и XLSX.
 *
 * Нарочно БЕЗ външни зависимости — добавянето на пакет усложнява изграждането и
 * подписването. XLSX се чете с наличния zlib, а кирилицата в стари файлове —
 * с TextDecoder, който Electron поддържа с пълен ICU.
 */
const fs = require('fs');
const zlib = require('zlib');

/* ---------------- Кодиране ---------------- */
// Старите български износи обикновено са Windows-1251, новите — UTF-8. Изборът
// става по BOM, а при липса — по това дали текстът се разчита смислено като UTF-8.
function decodeBuffer(buf) {
  if (buf.length >= 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) {
    return { text: buf.slice(3).toString('utf8'), encoding: 'UTF-8 (BOM)' };
  }
  if (buf.length >= 2 && buf[0] === 0xFF && buf[1] === 0xFE) {
    return { text: new TextDecoder('utf-16le').decode(buf.slice(2)), encoding: 'UTF-16LE' };
  }
  const utf8 = buf.toString('utf8');
  // U+FFFD се появява там, където байтовете не са валиден UTF-8.
  const bad = (utf8.match(/�/g) || []).length;
  if (bad === 0) return { text: utf8, encoding: 'UTF-8' };
  try {
    return { text: new TextDecoder('windows-1251').decode(buf), encoding: 'Windows-1251' };
  } catch (e) {
    return { text: utf8, encoding: 'UTF-8 (с нечетими знаци)' };
  }
}

/* ---------------- CSV / TSV ---------------- */
// Разделителят се определя по първия ред: брои се кой знак се среща най-често
// извън кавички. Точката и запетаята е обичайна за български Excel.
function detectDelimiter(firstLine) {
  const counts = { ';': 0, ',': 0, '\t': 0, '|': 0 };
  let inQ = false;
  for (let i = 0; i < firstLine.length; i++) {
    const c = firstLine[i];
    if (c === '"') { inQ = !inQ; continue; }
    if (!inQ && c in counts) counts[c]++;
  }
  let best = ';', n = -1;
  for (const [d, c] of Object.entries(counts)) if (c > n) { n = c; best = d; }
  return n > 0 ? best : ';';
}
function parseDelimited(text, delimiter) {
  const rows = [];
  let row = [], field = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQ = false;
      } else field += c;
      continue;
    }
    if (c === '"') { inQ = true; continue; }
    if (c === delimiter) { row.push(field); field = ''; continue; }
    // BUG FIX (одит #5): по-рано \r само се прескачаше и НИКОГА не прекратяваше
    // ред сам по себе си — работеше за \r\n (защото следващият \n довършваше
    // реда), но файл със самотно \r като край на ред (стар Mac износ, някои
    // конфигурации на LibreOffice) нямаше нито един \n в целия текст, затова
    // целият файл се срутваше в един объркан "ред". Библиотекарят виждаше
    // "0 добавени" и предполагаше повреден файл. Сега самотно \r (т.е. не е
    // последвано веднага от \n) прекратява реда точно както \n би го направил;
    // \r\n продължава да работи както преди — \r се прескача, а \n довършва.
    if (c === '\r') {
      if (text[i + 1] === '\n') continue;
      row.push(field); rows.push(row); row = []; field = '';
      continue;
    }
    if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; continue; }
    field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(v => String(v).trim() !== ''));
}
// Проверка за незатворена кавичка (одит #11): огледва СЪЩАТА логика за inQ като
// parseDelimited, но интересува я само крайното състояние. Ако текстът свърши,
// докато inQ е още true, значи има нечетен брой кавички някъде — последното поле
// е погълнало остатъка от файла в себе си и следващите редове са изчезнали като
// отделни записи, без каквото и да е съобщение за грешка.
function hasUnterminatedQuote(text) {
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') { if (text[i + 1] === '"') i++; else inQ = false; }
      continue;
    }
    if (c === '"') inQ = true;
  }
  return inQ;
}
// Проверка за подозрителен брой колони (одит #11): автоматичното откриване на
// разделител гледа само първия ред, затова файл със смесен разделител (заглавен
// ред с ",", редове с данни с ";") тихо разбива данните в грешни колони, без явна
// грешка — просто повечето стойности кацат в грешните полета. Ако почти всички
// редове с данни имат различен брой колони от заглавния ред, това е силен знак,
// че разпознатият разделител (или самите данни) не съвпада.
function rowColumnCountWarning(rows) {
  if (rows.length < 2) return null;
  const headerCols = rows[0].length;
  if (headerCols <= 1) return null; // няма с какво да се сравнява
  let mismatched = 0;
  for (let i = 1; i < rows.length; i++) if (rows[i].length !== headerCols) mismatched++;
  if (mismatched / (rows.length - 1) > 0.6) {
    return `Повечето редове с данни имат различен брой колони от заглавния ред (${headerCols}). `
      + 'Възможно е разпознатият разделител да е грешен, или файлът да смесва различни разделители — '
      + 'проверете внимателно съответствието на колоните преди да внесете.';
  }
  return null;
}

/* ---------------- XLSX ----------------
   XLSX е ZIP архив с XML вътре. Тук се чете ръчно: обхожда се централната
   директория на архива, изваждат се двата нужни файла и се разчита първият лист. */
// Лимити срещу изчерпване на паметта/процесора при внасяне на повреден или
// злонамерено скалъпен .xlsx (Фаза 3, сигурност — "hand-rolled XLSX парсер
// без лимити" от анализа). Разопаковането (inflateRawSync) на малка компресирана
// част в огромна разопакована ("zip bomb") е класически риск за такъв ръчен
// парсер; maxOutputLength спира разопаковането веднага, вместо да позволи да
// изяде цялата налична памет на компютъра на библиотекаря.
const MAX_XLSX_FILE_SIZE = 60 * 1024 * 1024; // суров .xlsx файл — разумен таван за библиотечен внос
// BUG FIX (одит #12): само XLSX имаше лимит за размер — CSV/TSV внасяне нямаше
// никакъв, а parseDelimited обхожда текста знак по знак. Измерено на тази машина:
// файл от 100 MB с един ред отнема ~29 секунди в parseDelimited() без никаква
// обратна връзка към библиотекаря (вижда замръзнал прозорец). Границата е същата
// като при XLSX — прост и достатъчен таван, вместо streaming парсър, който би
// усложнил кода без реална нужда за библиотечен обем от документи.
const MAX_DELIMITED_FILE_SIZE = 60 * 1024 * 1024;
const MAX_XLSX_ENTRIES = 2000; // вътрешни части в архива (истински .xlsx има под 20–30)
const MAX_XLSX_ENTRY_UNCOMPRESSED = 150 * 1024 * 1024; // разопакован размер на ЕДНА вътрешна част
/* v2.4.92: таванът беше само НА ЧАСТ, а частите могат да са 2 000 и да сочат едни и
   същи данни — архив от 103 КБ с 21 записа заемаше 2,3 ГБ памет. Общ таван за
   всичко разопаковано и отказ на два записа към едно и също място. */
const MAX_XLSX_TOTAL_UNCOMPRESSED = 300 * 1024 * 1024;
const MAX_XLSX_COLUMNS = 16384;   // XFD — последната колона, която Excel познава
function unzipEntries(buf) {
  if (buf.length > MAX_XLSX_FILE_SIZE) {
    throw new Error('Файлът е твърде голям за внасяне (над ' + Math.round(MAX_XLSX_FILE_SIZE / 1024 / 1024) + ' MB).');
  }
  const out = {};
  let total = 0;
  const seenOffsets = new Set();
  // Краят на централната директория (EOCD) носи къде започва тя.
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0 && i > buf.length - 66000; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Файлът не е валиден XLSX архив.');
  const count = buf.readUInt16LE(eocd + 10);
  if (count > MAX_XLSX_ENTRIES) throw new Error('XLSX архивът съдържа необичайно много вътрешни части.');
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    if (p < 0 || p + 46 > buf.length) throw new Error('Повреден или недовършен XLSX архив.');
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOff = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nameLen).toString('utf8');
    // Локалният запис има собствени дължини на име и допълнителни данни.
    if (localOff < 0 || localOff + 30 > buf.length) throw new Error('Повреден или недовършен XLSX архив.');
    const lNameLen = buf.readUInt16LE(localOff + 26);
    const lExtraLen = buf.readUInt16LE(localOff + 28);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    const raw = buf.slice(dataStart, dataStart + compSize);
    if (name.endsWith('.xml') || name.endsWith('.rels')) {
      if (seenOffsets.has(localOff)) throw new Error('Повреден XLSX архив: две вътрешни части сочат едни и същи данни.');
      seenOffsets.add(localOff);
      try {
        out[name] = method === 0 ? raw : zlib.inflateRawSync(raw, { maxOutputLength: MAX_XLSX_ENTRY_UNCOMPRESSED });
      } catch (err) {
        throw new Error('Част от XLSX архива не може да бъде разопакована (повреден файл или неочаквано голям размер).');
      }
      total += out[name].length;
      if (total > MAX_XLSX_TOTAL_UNCOMPRESSED) throw new Error('XLSX архивът е твърде голям след разопаковане (над '
        + Math.round(MAX_XLSX_TOTAL_UNCOMPRESSED / 1024 / 1024) + ' MB) — повреден файл или не е таблица.');
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}
const xmlUnescape = (s) => String(s)
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCharCode(+d))
  .replace(/&amp;/g, '&');
/* Съдържанието на всеки <име …>…</име> в `xml` — с indexOf, ЛИНЕЙНО (v2.4.92).
   Дотук това се правеше с /<t[^>]*>([\s\S]*?)<\/t>/g: при отварящи тагове без
   затварящ всеки от тях претърсва текста докрай — 40 000 такива са 2 секунди,
   милион (10 КБ компресирани) — половин час замръзнал прозорец. Тук липсващият
   затварящ таг просто спира търсенето. */
function tagInner(xml, name) {
  const out = [];
  const open = '<' + name, close = '</' + name + '>';
  let pos = 0;
  for (;;) {
    const s = xml.indexOf(open, pos);
    if (s < 0) break;
    const after = xml[s + open.length];
    if (after !== '>' && after !== ' ' && after !== '/' && after !== '\t' && after !== '\n' && after !== '\r') { pos = s + open.length; continue; }
    const gt = xml.indexOf('>', s);
    if (gt < 0) break;
    if (xml[gt - 1] === '/') { pos = gt + 1; continue; }   // <t/> — празно
    const e = xml.indexOf(close, gt);
    if (e < 0) break;
    out.push(xml.slice(gt + 1, e));
    pos = e + close.length;
  }
  return out;
}
function colToIndex(ref) {
  const m = String(ref).match(/^([A-Z]+)/);
  if (!m) return 0;
  let n = 0;
  for (const ch of m[1]) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}
function parseXlsx(buf) {
  const files = unzipEntries(buf);
  // Общият низов пул: клетките от тип "s" сочат към него по номер.
  const shared = [];
  const ssFile = files['xl/sharedStrings.xml'];
  if (ssFile) {
    const xml = ssFile.toString('utf8');
    for (const si of xml.split('<si>').slice(1)) {
      shared.push(tagInner(si, 't').map(xmlUnescape).join(''));
    }
  }
  const sheetName = Object.keys(files).find(f => /^xl\/worksheets\/sheet1\.xml$/.test(f))
    || Object.keys(files).find(f => /^xl\/worksheets\/.*\.xml$/.test(f));
  if (!sheetName) throw new Error('В XLSX файла няма намерен лист с данни.');
  const sheet = files[sheetName].toString('utf8');
  const rows = [];
  for (const rowXml of sheet.split(/<row[\s>]/).slice(1)) {
    const cells = [];
    /* Клетките — с indexOf, линейно (виж tagInner). Самозатварящата се клетка
       (<c r="A1"/>) вече не поглъща следващата: старият израз я четеше като
       отваряща и стигаше до </c> на съседната. */
    let pos = 0;
    for (;;) {
      const s = rowXml.indexOf('<c', pos);
      if (s < 0) break;
      if (!/\s/.test(rowXml[s + 2] || '')) { pos = s + 2; continue; }   // <col>, <c> без атрибути и др.
      const gt = rowXml.indexOf('>', s);
      if (gt < 0) break;
      let attrs = rowXml.slice(s + 2, gt), inner = '';
      if (attrs.endsWith('/')) { attrs = attrs.slice(0, -1); pos = gt + 1; }
      else {
        const e = rowXml.indexOf('</c>', gt);
        if (e < 0) break;
        inner = rowXml.slice(gt + 1, e); pos = e + 4;
      }
      const ref = (attrs.match(/r="([A-Z]+\d+)"/) || [])[1] || '';
      const type = (attrs.match(/t="(\w+)"/) || [])[1] || 'n';
      let val = '';
      if (type === 'inlineStr') {
        val = tagInner(inner, 't').map(xmlUnescape).join('');
      } else {
        const v = (inner.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        if (v != null) val = type === 's' ? (shared[+v] ?? '') : xmlUnescape(v);
      }
      const idx = ref ? colToIndex(ref) : cells.length;
      /* „ZZZZZ1“ е колона № 12 356 630: редът се допълваше с толкова празни
         клетки — 260 МБ на ред (v2.4.92). Excel стига до XFD. */
      if (idx >= MAX_XLSX_COLUMNS) throw new Error('XLSX файлът сочи колона отвъд последната възможна (' + ref + ') — повреден файл.');
      while (cells.length < idx) cells.push('');
      cells[idx] = val;
    }
    rows.push(cells);
  }
  return rows.filter(r => r.some(v => String(v).trim() !== ''));
}

/* ---------------- Разчитане на файл ---------------- */
function readTable(filePath) {
  const buf = fs.readFileSync(filePath);
  if (filePath.toLowerCase().endsWith('.xlsx')) {
    return { rows: parseXlsx(buf), encoding: 'XLSX', delimiter: null, warning: null };
  }
  // BUG FIX (одит #12): таван за размер на CSV/TSV, огледан по MAX_XLSX_FILE_SIZE —
  // виж бележката при константата защо и колко реално отнема без него.
  if (buf.length > MAX_DELIMITED_FILE_SIZE) {
    throw new Error('Файлът е твърде голям за внасяне (над '
      + Math.round(MAX_DELIMITED_FILE_SIZE / 1024 / 1024) + ' MB).');
  }
  const { text, encoding } = decodeBuffer(buf);
  const firstLine = text.split(/\r?\n/)[0] || '';
  const delimiter = detectDelimiter(firstLine);
  const rows = parseDelimited(text, delimiter);
  // BUG FIX (одит #11): двете евристики по-долу не спират внасянето (текстът може
  // и да е напълно наред) — само подготвят предупреждение, за да не остане
  // библиотекарят с "0 добавени" без обяснение защо.
  const warnParts = [];
  if (hasUnterminatedQuote(text)) {
    warnParts.push('Файлът съдържа незатворена кавичка (") — възможно е част от данните да са '
      + 'се слели в едно поле и следващи редове да липсват.');
  }
  const colWarning = rowColumnCountWarning(rows);
  if (colWarning) warnParts.push(colWarning);
  return { rows, encoding, delimiter, warning: warnParts.length ? warnParts.join(' ') : null };
}

/* ---------------- Разпознаване на колоните ----------------
   Заглавията на колоните се сравняват с познатите наименования от българските
   библиотечни системи и от обикновените таблици. Съответствието се предлага, но
   библиотекарят го проверява и поправя преди внасяне. */
const HEADER_MAP = {
  inv_number: ['инвентарен номер', 'инвентарен №', 'инв. №', 'инв.№', 'инв №', 'инвн', 'инвентарен',
    'inv', 'inv_number', 'inventory number', 'номер', 'no', '№'],
  title: ['заглавие', 'заглавие на документа', 'наименование', 'title', 'zaglavie'],
  subtitle: ['подзаглавие', 'subtitle'],
  author: ['автор', 'автори', 'author', 'authors', 'avtor'],
  /* v2.3.0 — series/series_no бяха в IMPORT_FIELDS (тоест можеха да се съотнесат
     РЪЧНО), но липсваха тук, затова колона „Поредица" никога не се разпознаваше сама
     и мълчаливо оставаше празна, ако библиотекарят не я посочи. Двата списъка вече
     се сравняват от тест — всяко ново поле в единия чупи теста, вместо да си замине
     мълчаливо, както стана със series при самия внос. */
  series: ['поредица', 'серия', 'библиотека (поредица)', 'series'],
  series_no: ['№ в поредицата', 'номер в поредицата', 'книга от поредицата', 'series_no', 'series no'],
  publisher: ['издателство', 'издател', 'изд', 'изд-во', 'publisher', 'izdatelstvo'],
  city: ['място на издаване', 'място', 'град', 'place', 'city'],
  year: ['година', 'год', 'г', 'година на издаване', 'year', 'godina'],
  isbn: ['isbn', 'issn', 'isbn/issn', 'исбн'],
  pages: ['страници', 'стр', 'обем', 'бр страници', 'pages'],
  language: ['език', 'language', 'ezik'],
  udk: ['удк', 'udk', 'udc'],
  call_number: ['сигнатура', 'шифър', 'call number', 'signatura'],
  author_mark: ['авторски знак', 'авторски-знак', 'author mark'],
  keywords: ['ключови думи', 'предметни рубрики', 'рубрики', 'keywords', 'subjects'],
  annotation: ['анотация', 'резюме', 'бележки', 'annotation', 'abstract'],
  price: ['цена', 'стойност', 'price', 'cena'],
  department: ['отдел', 'местонахождение', 'фонд', 'department'],
  category_name: ['вид', 'вид документ', 'категория', 'type', 'category'],
  status: ['състояние', 'статус', 'status'],
  volume: ['том', 'част', 'volume'],
  barcode: ['баркод', 'barcode'],
  register_date: ['дата на постъпване', 'дата на вписване', 'дата', 'date'],
  description: ['забележка', 'бележка', 'note']
};
const norm = (s) => String(s || '').toLowerCase().trim()
  .replace(/[. ]/g, ' ').replace(/\s+/g, ' ').replace(/[«»„“"']/g, '');
function guessMapping(headers) {
  /** @type {Record<string, string>} индекс на колоната → поле */
  const map = {};
  const used = new Set();
  headers.forEach((h, i) => {
    const n = norm(h);
    if (!n) return;
    for (const [field, names] of Object.entries(HEADER_MAP)) {
      if (used.has(field)) continue;
      if (names.some(x => n === x)) { map[i] = field; used.add(field); return; }
    }
  });
  // Втори опит — частично съвпадение, само за неразпознатите колони.
  headers.forEach((h, i) => {
    if (map[i]) return;
    const n = norm(h);
    if (!n) return;
    for (const [field, names] of Object.entries(HEADER_MAP)) {
      if (used.has(field)) continue;
      if (names.some(x => n.includes(x) && x.length >= 3)) { map[i] = field; used.add(field); return; }
    }
  });
  return map;
}

/* ВАЛУТАТА НА ЦЕНАТА ВЪВ ВХОДНИЯ ФАЙЛ (v2.4.66).
   Разпознаването на формата на входа живее тук — кодиране, разделител, повредена
   кавичка, а вече и валутата пред или след числото. handlers/data-import.js
   решава какво да прави с нея (превръщане по курса, отчет); тук само се казва
   какво пише във файла. Затова и думите за лева стоят тук, а не в обработчик:
   test/evro-v2451.test.js пази обработчиците от текст, който описва ЗАПИСАНА сума
   като лева, а това е разпознаване на ВХОД — друго нещо.
     • „лв“, „лв.“, „лева“, „BGN“ → { leva: true }
     • „€“, „EUR“, „евро“          → { leva: false }
     • без валута                  → { leva: false } (решава обработчикът)
   Отпред или отзад, с или без интервал, с какъвто и да е регистър. */
const LEVA_RE = /^(?:лв\.?|лева|bgn)\s*|\s*(?:лв\.?|лева|bgn)$/iu;
const EURO_RE = /^(?:€|eur|евро)\s*|\s*(?:€|eur|евро)$/iu;
function splitCurrency(raw) {
  const s = String(raw ?? '').trim();
  /* `currency` (v2.4.69) казва дали клетката САМА означава валутата — нужно е, за
     да може валутата от заглавието на колоната да важи за неозначените клетки
     (виж headerCurrency по-долу), без да надвие изрично написаното. */
  if (LEVA_RE.test(s)) return { amount: s.replace(LEVA_RE, '').trim(), leva: true, currency: 'leva' };
  if (EURO_RE.test(s)) return { amount: s.replace(EURO_RE, '').trim(), leva: false, currency: 'euro' };
  return { amount: s, leva: false, currency: null };
}
/* ВАЛУТАТА ОТ ЗАГЛАВИЕТО НА КОЛОНАТА (v2.4.69, кръг 44, находка П2).
   (а) КАКВО СТАВАШЕ ДОТУК. Стар опис от Excel с колона „Цена (лв.)“ и ЧИСЛА в
       клетките (2,4 / 1,6 / 12,5 — Excel не пише валута в числова клетка): всяка
       цена влизаше като ЕВРО, тоест 1,95583 пъти по-голяма, без нито дума в
       отчета — бележката „числата без валута са приети за евро“ излизаше само
       ако поне една клетка съдържа „лв.“ (тестер № 1, сценарий 6; същото като
       Н1 от кръг 43).
   (б) ЗАЩО Е ГРЕШНО. Стойността на фонда (чл. 13, ал. 3, т. 2; годишният отчет)
       се надува почти двойно за целия пренесен стар фонд — а това е първият
       ден с програмата и най-големият единичен запис в нея.
   (в) ЗАЩО ТОЧНО ТАКА. Заглавието на колоната е единственото място, където
       човекът, водил описа, е казал валутата — и тя важи за ЦЯЛАТА колона.
       Разпознава се същият запис като в клетката („лв“, „лв.“, „лева“, „BGN“;
       „€“, „EUR“, „евро“), където и да стои в заглавието — „Цена (лв.)“,
       „Цена, лв“, „Стойност в лева“. Изрично означена клетка печели пред
       заглавието. Отчетът ВИНАГИ казва колко цени са приети за евро и колко са
       превърнати (handlers/data-import.js). */
const HEADER_LEVA_RE = /(?:^|[\s(,;:/\-])(?:лв\.?|лева|bgn)(?=$|[\s),;:/.\-])/iu;
const HEADER_EURO_RE = /€|(?:^|[\s(,;:/\-])(?:eur|евро)(?=$|[\s),;:/.\-])/iu;
function headerCurrency(header) {
  const h = String(header ?? '').trim();
  if (!h) return null;
  if (HEADER_LEVA_RE.test(h)) return 'leva';
  if (HEADER_EURO_RE.test(h)) return 'euro';
  return null;
}

module.exports = {
  readTable, guessMapping, HEADER_MAP, splitCurrency, headerCurrency, decodeBuffer, parseDelimited, parseXlsx,
  hasUnterminatedQuote, rowColumnCountWarning, MAX_DELIMITED_FILE_SIZE, tagInner,
  /* unzipEntries се ползва и от handlers/author-mark.js: .docx и .odt са същият
     ZIP контейнер като .xlsx, а тук той вече е с таваните срещу „zip bomb“. */
  unzipEntries
};
