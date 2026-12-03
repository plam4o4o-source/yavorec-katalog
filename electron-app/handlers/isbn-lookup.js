// Търсене по ISBN (Google Books и Open Library) + SRU (MARC внасяне) —
// извадени от main.js в отделен модул (Фаза 4, стъпка 10 от разбиването на
// монолита на модули по домейн). Изцяло самостоятелен: чисти функции +
// само две IPC handler-и, никой друг код в main.js не ги вика.
//
// Заявките се правят от главния процес, а не от интерфейса, защото
// Content-Security-Policy на страницата допуска само собствени ресурси.
// net.fetch минава през мрежовия стек на Chromium, тоест ползва системните
// настройки за прокси, за разлика от обикновения https модул на Node.
//
// За разлика от Google Books/Open Library (търговски метаданни), SRU носи
// истински библиотечни MARC записи. НБКМ и COBISS изискват подписано
// споразумение за достъп до техните SRU/Z39.50 сървъри, затова по
// подразбиране се ползва каталогът на Library of Congress — публичен,
// безплатен, без регистрация. Адресът е сменяем от Настройки.
/** @param {any} ipcMain @param {Record<string, any>} deps   (без run — каналите тук връщат { ok, … } сами) */
module.exports = function registerIsbnLookupHandlers(ipcMain, deps) {
  const { net, getDb } = deps;

  function normalizeIsbn(raw) {
    const s = String(raw || '').replace(/[^0-9Xx]/g, '').toUpperCase();
    return (s.length === 10 || s.length === 13) ? s : '';
  }
  // Езиковите кодове на двете услуги са двубуквени (bg, en…), а програмата пази езика с
  // думи на български, както е в падащото меню.
  const ISBN_LANG = {
    bg: 'български', en: 'английски', ru: 'руски', de: 'немски', fr: 'френски',
    es: 'испански', it: 'италиански', tr: 'турски', el: 'гръцки', ro: 'румънски',
    sr: 'сръбски', mk: 'македонски', pl: 'полски', cs: 'чешки', uk: 'украински'
  };
  // Осем секунди таван на заявка: при недостъпна услуга бутонът в интерфейса не бива да
  // стои „зает“ неопределено дълго. Двете услуги се питат едновременно, така че общото
  // изчакване също е около осем секунди.
  /* ОТГОВОРЪТ ОТ ИНТЕРНЕТ Е ОГРАНИЧЕН (v2.4.92). Дотук res.text()/res.json()
     четяха колкото им дадат: чужд или подменен сървър (адресът по подразбиране
     на SRU е http, тоест и някой в същата мрежа) можеше да върне гигабайти и да
     запълни паметта, или XML с хиляди незатворени полета, върху които разборът
     е квадратичен — вече СЛЕД изтичането на времевия таван. Истински отговор за
     една книга е няколко килобайта. */
  const MAX_LOOKUP_BYTES = 1024 * 1024;
  async function readLimited(res) {
    const tooBig = () => new Error('Отговорът на услугата е необичайно голям (над 1 MB) и не е прочетен.');
    const len = res.headers && typeof res.headers.get === 'function' ? Number(res.headers.get('content-length')) : NaN;
    if (len > MAX_LOOKUP_BYTES) throw tooBig();
    if (res.body && typeof res.body.getReader === 'function') {
      const reader = res.body.getReader();
      const chunks = []; let total = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > MAX_LOOKUP_BYTES) { try { await reader.cancel(); } catch (e) { /* вече прекъснат */ } throw tooBig(); }
        chunks.push(Buffer.from(value));
      }
      return Buffer.concat(chunks).toString('utf8');
    }
    const text = await res.text();
    if (text.length > MAX_LOOKUP_BYTES) throw tooBig();
    return text;
  }
  async function fetchJson(url) {
    const res = await net.fetch(url, {
      headers: { 'User-Agent': 'Inventar-Library-System' },
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) {
      // 4xx/5xx е отговор на услугата, а не липса на връзка — двете се разграничават,
      // за да не се каже „няма интернет“, когато книгата просто я няма.
      const err = /** @type {HttpStatusError} */ (new Error('HTTP ' + res.status)); err.httpStatus = res.status; throw err;
    }
    return JSON.parse(await readLimited(res));
  }
  /* Кръг 45, Ф1 — авторите от Google Books и Open Library.

     (а) Какво ставаше: двете услуги връщат имената в ЕСТЕСТВЕН ред („Иван Вазов“),
     а програмата ги слепваше със запетая: книга с двама автори влизаше с автор
     „Иван Вазов, Алеко Константинов“. Навсякъде другаде в програмата полето
     „Автор“ се чете като „Фамилия, Име; Фамилия, Име“ — авторският знак
     (author-mark.js basisOf), проверката на знаците и авторитетните записи вземат
     частта ПРЕДИ първата запетая за фамилия. Тестерът получи знак „И-18“ (по
     „Иван Вазов“) вместо „В-14“ (по „Вазов“).
     (б) Защо е грешно: знакът отива на етикета и на рафта — книгата се нарежда
     под „И“ вместо под „В“ и читателят не я намира; по Наредба № 3 описанието на
     документа (и мястото му във фонда) трябва да е вярно, а сгрешеният знак
     се хваща едва при проверката на знаците, ако изобщо.
     (в) Защо точно така: всеки автор се обръща поотделно във „Фамилия, Име“ по
     СЪЩОТО правило, което вече ползват basisOf() и splitName() в catalog.js —
     фамилията е последната дума; име, което вече съдържа запетая, се оставя
     както е. Авторите се съединяват с „; “ — разделителят, по който basisOf()
     намира ПЪРВИЯ автор. Псевдоним от две думи („Елин Пелин“ → „Пелин, Елин“)
     остава неразпознат, но библиотекарката вижда полето попълнено и го поправя;
     предложението за знак и без това казва по коя дума е строено.
     SRU е проверен: там авторът идва от MARC 100$a/700$a, който по правило вече е
     „Фамилия, Име“ — виж marcToBook() по-долу. */
  function invertName(name) {
    const s = String(name || '').replace(/\s+/g, ' ').trim();
    if (!s || s.includes(',')) return s;
    const w = s.split(' ');
    if (w.length < 2) return s;
    return w[w.length - 1] + ', ' + w.slice(0, -1).join(' ');
  }
  /** @param {Array<string|null|undefined>|undefined} names */
  function joinAuthors(names) {
    return (names || []).map(invertName).filter(Boolean).join('; ');
  }
  async function lookupGoogleBooks(isbn) {
    const d = await fetchJson(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}`);
    const v = d && d.items && d.items[0] && d.items[0].volumeInfo;
    if (!v) return null;
    const img = v.imageLinks || {};
    return {
      source: 'Google Books',
      title: v.title || '',
      subtitle: v.subtitle || '',
      author: joinAuthors(v.authors),  // Ф1: „Фамилия, Име; Фамилия, Име“
      publisher: v.publisher || '',
      year: (v.publishedDate || '').slice(0, 4),
      pages: v.pageCount ? String(v.pageCount) : '',
      language: ISBN_LANG[v.language] || '',
      annotation: v.description || '',
      keywords: (v.categories || []).join(', '),
      // Изображенията идват през http; https е нужно, за да се покажат в каталога на сайта.
      cover_url: (img.thumbnail || img.smallThumbnail || '').replace(/^http:/, 'https:'),
      city: ''
    };
  }
  async function lookupOpenLibrary(isbn) {
    const d = await fetchJson(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`);
    const v = d && d['ISBN:' + isbn];
    if (!v) return null;
    const pub = (v.publish_places || [])[0];
    return {
      source: 'Open Library',
      title: v.title || '',
      subtitle: v.subtitle || '',
      author: joinAuthors((v.authors || []).map(a => a && a.name)),  // Ф1
      publisher: (v.publishers || []).map(p => p.name).join(', '),
      year: String(v.publish_date || '').match(/\d{4}/)?.[0] || '',
      pages: v.number_of_pages ? String(v.number_of_pages) : '',
      language: '',
      annotation: (v.notes && (v.notes.value || v.notes)) || '',
      keywords: (v.subjects || []).slice(0, 8).map(s => s.name).join(', '),
      cover_url: (v.cover && (v.cover.large || v.cover.medium || v.cover.small)) || '',
      city: pub ? pub.name : ''
    };
  }
  /* Одит v2.4.14: полето в настройките е свободен текст и се долепя до заявка,
   която програмата изпълнява сама — адрес от вида http://192.168.1.1/ превръщаше
   търсенето в опипване на локалната мрежа. Затова адресът вече се проверява
   (виж sru:lookup по-долу).

   Стойността по подразбиране НЕ се сменя на https: порт 210 е регистрираният
   порт за Z39.50 и шлюзът на Библиотеката на Конгреса там говори обикновен HTTP;
   мълчаливата смяна щеше да счупи търсенето по ISBN на всяка инсталация, а
   съобщението за грешка щеше да казва само „няма връзка със сървъра“. Рискът тук
   е чужд библиографски запис да влезе в каталога — неприятно, но поправимо от
   библиотекаря, за разлика от изгубена функция, която той не може да диагностицира. */
const SRU_ENDPOINT_DEFAULT = 'http://lx2.loc.gov:210/lcdb';
  const MARC_LANG = {
    bul: 'български', eng: 'английски', rus: 'руски', ger: 'немски', deu: 'немски',
    gre: 'гръцки', ell: 'гръцки', fre: 'френски', fra: 'френски', spa: 'испански',
    ita: 'италиански', tur: 'турски', rum: 'румънски', ron: 'румънски',
    scr: 'сръбски', srp: 'сръбски', mac: 'македонски', mkd: 'македонски',
    pol: 'полски', cze: 'чешки', ces: 'чешки', ukr: 'украински'
  };
  function xmlUnescape(str) {
    return String(str || '')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
      // Извън Unicode (> 0x10FFFF) String.fromCodePoint хвърля RangeError и цялото
      // търсене се докладваше като „няма връзка със сървъра“ (одит v2.4.25).
      .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => { const c = parseInt(n, 16); return c <= 0x10FFFF ? String.fromCodePoint(c) : ''; })
      .replace(/&#(\d+);/g, (_, n) => { const c = parseInt(n, 10); return c <= 0x10FFFF ? String.fromCodePoint(c) : ''; })
      .replace(/&amp;/g, '&');
  }
  // Целенасочен парсер само за MARCXML структурата (leader/controlfield/datafield/subfield),
  // не общ XML парсер — MARCXML е достатъчно регулярен формат за това. Записите се
  // разпознават по <leader>, който е уникален за всеки MARC запис в отговора.
  function parseMarcXml(xml) {
    const records = [];
    const parts = String(xml || '').split(/<leader>/i).slice(1);
    for (const part of parts) {
      const endIdx = part.search(/<\/record>/i);
      const chunk = endIdx >= 0 ? part.slice(0, endIdx) : part;
      const fields = {};
      const dfRe = /<datafield\s+tag="(\d{3})"[^>]*>([\s\S]*?)<\/datafield>/gi;
      let m;
      while ((m = dfRe.exec(chunk))) {
        const subs = [];
        const sfRe = /<subfield\s+code="([^"]*)"\s*>([\s\S]*?)<\/subfield>/gi;
        let sm;
        while ((sm = sfRe.exec(m[2]))) subs.push({ code: sm[1], text: xmlUnescape(sm[2]).trim() });
        (fields[m[1]] = fields[m[1]] || []).push(subs);
      }
      records.push(fields);
    }
    return records;
  }
  function subVal(subs, code) {
    const s = (subs || []).find(x => x.code === code);
    return s ? s.text : '';
  }
  // MARC подполетата свършват с ISBD пунктуация (" /", " :", " ,"...), която тук не ни
  // трябва — маха се последната пунктуационна group заедно с празнините около нея.
  const trimMarcPunct = (s) => String(s || '').replace(/\s*[:;,./]+\s*$/, '').trim();
  /** @returns {SruRecord} */
  function marcToBook(fields) {
    const f245 = (fields['245'] || [])[0] || [];
    const title = trimMarcPunct(subVal(f245, 'a'));
    const subtitle = trimMarcPunct(subVal(f245, 'b'));
    const authorSubs = (fields['100'] || [])[0] || (fields['700'] || [])[0] || [];
    /* Кръг 45, Ф1 (проверка на SRU): 100$a е „Фамилия, Име,“ — редът вече е
       правилният за авторския знак. Но trimMarcPunct() махаше и точката на
       инициал: „Вазов, И.“ ставаше „Вазов, И“ — а така изписан инициал
       авторитетните записи не сливат с „Вазов, И.“ от ръчно въведените книги.
       Точката след единична буква е част от името, не ISBD пунктуация. */
    const rawAuthor = subVal(authorSubs, 'a');
    const author = /(^|[\s,.])[A-Za-zА-Яа-яЁё]\.\s*$/.test(rawAuthor.trim())
      ? rawAuthor.trim() : trimMarcPunct(rawAuthor);
    const fPub = (fields['264'] || [])[0] || (fields['260'] || [])[0] || [];
    const city = trimMarcPunct(subVal(fPub, 'a'));
    const publisher = trimMarcPunct(subVal(fPub, 'b'));
    const year = (subVal(fPub, 'c').match(/\d{4}/) || [])[0] || '';
    const f300 = (fields['300'] || [])[0] || [];
    const pages = (subVal(f300, 'a').match(/\d+/) || [])[0] || '';
    const langCode = subVal((fields['041'] || [])[0] || [], 'a').toLowerCase();
    const keywords = (fields['650'] || [])
      .map(s => trimMarcPunct(subVal(s, 'a'))).filter(Boolean).join(', ');
    const isbn = subVal((fields['020'] || [])[0] || [], 'a').replace(/\s*\(.*\)\s*$/, '').trim();
    return {
      source: 'SRU (MARC)', title, subtitle, author, publisher, city, year, pages,
      language: MARC_LANG[langCode] || '', keywords, annotation: '', cover_url: '', isbn
    };
  }
  async function sruLookupIsbn(isbn, endpoint) {
    /* Адресът се сглобява през URL, а не с „?…“ на сляпо (одит v2.4.25): адрес,
       записан с вече наличен „?x=1“, получаваше втори „?“ и същото невярно
       „няма връзка“. */
    let url;
    try {
      const u = new URL(endpoint);
      u.searchParams.set('version', '1.1');
      u.searchParams.set('operation', 'searchRetrieve');
      u.searchParams.set('recordSchema', 'marcxml');
      u.searchParams.set('maximumRecords', '1');
      u.searchParams.set('query', 'bath.isbn=' + isbn);
      url = u.toString();
    } catch (err) {
      throw new Error('Адресът на SRU сървъра не е валиден: ' + endpoint);
    }
    const res = await net.fetch(url, {
      headers: { 'User-Agent': 'Inventar-Library-System' },
      signal: AbortSignal.timeout(10000)
    });
    if (!res.ok) { const err = /** @type {HttpStatusError} */ (new Error('HTTP ' + res.status)); err.httpStatus = res.status; throw err; }
    const xml = await readLimited(res);
    if (/<numberOfRecords>0<\/numberOfRecords>/i.test(xml)) return null;
    /* Един запис има десетки полета; хиляди значат не-MARC или опит да се забави
       разборът (всяко незатворено поле претърсва текста докрай). */
    if ((xml.match(/<datafield\b/gi) || []).length > 2000) throw new Error('Отговорът на библиографския сървър не прилича на запис за една книга.');
    const records = parseMarcXml(xml);
    if (!records.length) return null;
    const book = marcToBook(records[0]);
    return book.title ? book : null;
  }

  ipcMain.handle('sru:lookup', /** @param {unknown} e @param {IpcArg<'sru:lookup'>} raw @returns {IpcAsyncReply<'sru:lookup'>} */ async (e, raw) => {
    const isbn = normalizeIsbn(raw);
    if (!isbn) return { ok: false, error: 'Невалиден ISBN — очакват се 10 или 13 цифри.' };
    const s = getDb().prepare('SELECT sru_endpoint FROM settings WHERE id = 1').get() || {};
    const endpoint = (s.sru_endpoint || '').trim() || SRU_ENDPOINT_DEFAULT;
    /* Адресът идва от свободно поле в настройките и се долепя до заявка, която
       програмата изпълнява сама. Приемат се само http/https и само истински
       адрес — иначе file:, а на Windows и други схеми, стават достъпни оттук. */
    let parsed;
    try { parsed = new URL(endpoint); } catch (e) { parsed = null; }
    if (!parsed || (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')) {
      /* Отговор, не изключение (v2.4.73): изключение извън run() стигаше до екрана
         като отхвърлено обещание и там излизаше „Няма връзка с интернет“ —
         библиотекарката търсеше мрежата, а сгрешеното е адресът в настройките. */
      return { ok: false, error: 'Адресът на библиографския сървър (SRU) в „Настройки“ не е валиден http(s) адрес: ' + endpoint };
    }
    try {
      const data = await sruLookupIsbn(isbn, endpoint);
      if (!data) return { ok: false, error: 'Няма намерен MARC запис с този ISBN в „' + endpoint + '“.' };
      return { ok: true, data };
    } catch (err) {
      return { ok: false, error: 'Няма връзка със SRU сървъра (' + endpoint + ') или той не отговаря.' };
    }
  });

  ipcMain.handle('isbn:lookup', /** @param {unknown} e @param {IpcArg<'isbn:lookup'>} raw @returns {IpcAsyncReply<'isbn:lookup'>} */ async (e, raw) => {
    const isbn = normalizeIsbn(raw);
    if (!isbn) return { ok: false, error: 'Невалиден ISBN — очакват се 10 или 13 цифри.' };
    // Двете услуги се питат заедно и се допълват: Google Books обикновено дава език и
    // анотация, Open Library — място на издаване и предметни рубрики.
    const [rg, ro] = await Promise.allSettled([lookupGoogleBooks(isbn), lookupOpenLibrary(isbn)]);
    const g = rg.status === 'fulfilled' ? rg.value : null;
    const o = ro.status === 'fulfilled' ? ro.value : null;
    if (!g && !o) {
      // Ако и двете услуги са се провалили с изключение, проблемът е във връзката, а не в
      // това, че книгата липсва — съобщението трябва да казва правилното нещо.
      const bothFailed = rg.status === 'rejected' && ro.status === 'rejected';
      return {
        ok: false,
        error: bothFailed
          ? 'Няма връзка с Google Books и Open Library. Проверете интернет връзката и опитайте пак.'
          : 'Няма намерено заглавие с този ISBN в Google Books и Open Library.'
      };
    }
    const pick = (k) => (g && g[k]) || (o && o[k]) || '';
    const sources = [g && g.source, o && o.source].filter(Boolean);
    return {
      ok: true, data: {
        isbn,
        title: pick('title'), subtitle: pick('subtitle'), author: pick('author'),
        publisher: pick('publisher'), city: pick('city'), year: pick('year'),
        pages: pick('pages'), language: pick('language'), keywords: pick('keywords'),
        annotation: pick('annotation'), cover_url: pick('cover_url'),
        sources: sources.join(' и ')
      }
    };
  });
};
