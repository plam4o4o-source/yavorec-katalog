/* ---------------- Напомняния за просрочени ----------------
   Текстовете се готвят автоматично, но изпращането остава решение на библиотекаря:
   отваря се пощенският клиент с попълнено писмо, или текстът се копира за SMS. */
async function openReminders() {
  const rows = await call(window.api.loans.reminders());
  if (!rows) return;
  if (!rows.length) return toast('Няма просрочени заемания.', 'ok');
  window._REMINDERS = rows;
  modal('Напомняния за просрочени материали', `
    <div class="note" style="margin-top:0">Текстовете са готови. Изпращането е ръчно —
    прегледайте и променете, ако е нужно. „Отвори в пощата“ стартира пощенския клиент
    с попълнени получател, тема и съобщение.</div>
    ${rows.map((r, i) => `
      <div class="remCard">
        <div class="remHead">
          <span class="remName">${esc(r.name)}</span>
          <span class="remBadge">${r.n} ${r.n === 1 ? 'просрочен' : 'просрочени'}</span>
          <span class="badge ${r.level >= 3 ? 'warn' : ''}" title="Степента расте с давността на най-старото просрочие (праговете са в Настройки)">Напомняне № ${r.level}</span>
          ${r.lastNotice ? `<span class="hint" title="Последно регистрирано напомняне по това просрочие">последно: № ${r.lastNotice.level} · ${bg(tsDay(r.lastNotice.ts))}</span>` : '<span class="hint">няма пращано досега</span>'}
          ${Number(r.fine) > 0 ? `<span class="hint">${mny(r.fine)}</span>` : ''}
        </div>
        <div class="remBody">
          <div class="remMeta">
            Имейл: <b>${r.email ? esc(r.email) : '— няма записан —'}</b>${
              /* v2.4.69 (Г11): при дете писмото е до родителя, а имейлът в картона е
                 на детето — обработчикът не го ползва и казва защо в email_note. */
              r.email_note ? ` <span class="hint">(${esc(r.email_note)})</span>` : ''} ·
            Телефон: <b>${r.phone ? esc(r.phone) : '— няма записан —'}</b>
          </div>
          <label class="fh" for="remB${i}">Писмо по електронна поща</label>
          <textarea class="remText" id="remB${i}" rows="9">${esc(r.body)}</textarea>
          <div class="toolbar" style="margin-top:6px">
            <button class="btn pri" onclick="remMail(${i})" ${r.email ? '' : 'disabled'}>Отвори в пощата</button>
            <button class="btn" onclick="remCopy('remB${i}', ${i}, 'копиране')">Копирай писмото</button>
            ${/* v2.4.96 (Н7): само за читател с онлайн достъп (съгласие + ПИН) и
                  само при активиран онлайн достъп — online_app идва готово от
                  loans:reminders. Иначе бутонът изобщо не се рисува. */
              r.online_app ? `<button class="btn" onclick="remApp(${i})"
                title="Същият текст отива като лично съобщение в мобилното приложение на читателя">Изпрати и в приложението</button>` : ''}
          </div>
          <label class="fh" for="remS${i}" style="margin-top:10px;display:block">Кратък текст за SMS</label>
          <textarea class="remText" id="remS${i}" rows="2">${esc(r.sms)}</textarea>
          <div class="toolbar" style="margin-top:6px">
            <button class="btn" onclick="remCopy('remS${i}', ${i}, 'SMS')">Копирай SMS-а</button>
            <span class="hint" id="remLen${i}">${r.sms.length} знака</span>
          </div>
        </div>
      </div>`).join('')}`,
    `<button class="btn" onclick="closeModal()">Затвори</button>
     <button class="btn" onclick="openNoticeLog()">Регистър на напомнянията</button>
     <button class="btn" onclick="printOverdueNotices()">Печат на всички / PDF</button>`);
  rows.forEach((r, i) => {
    const t = $('#remS' + i);
    if (t) t.addEventListener('input', () => {
      const n = t.value.length;
      $('#remLen' + i).textContent = n + ' знака' + (n > 160 ? ' — над един SMS' : '');
    });
  });
}
window.openReminders = openReminders;
/* Отбелязва в регистъра (notice_log), че напомнянето реално е минало към читателя.
   Така списъкът показва „последно: № 2 · 12.05" и повторните не се пращат на сляпо. */
/* Минава през call(), а не „изстрелване и забрава“: това е официалният регистър,
   по който се вдига нивото на следващото напомняне. Дотук резултатът изобщо не се
   проверяваше и провалът беше напълно невидим — списъкът после показваше „няма
   пращано досега“ и ескалацията тръгваше пак от ниво 1. */
/* v2.4.96 (Н7): `body` — текстът, който РЕАЛНО е тръгнал (съдържанието на полето
   в момента на изпращането, с поправките на библиотекарката), за регистъра на
   напомнянията. Служителят се добавя от обработчика. */
async function remLog(i, channel, body) {
  const r = (window._REMINDERS || [])[i];
  if (!r) return false;
  /* Директно, без call(): call() вече показва СВОЯ toast с техническата грешка,
     а тук трябва да се каже какво означава тя за библиотекаря. Две червени
     съобщения за един провал са шум. */
  let res;
  try { res = await window.api.notices.log({ reader_id: r.reader_id, level: r.level || 1, channel, loans_count: r.n, body: body == null ? null : String(body) }); }
  catch (e) { res = { ok: false, error: e && e.message }; }
  if (!res || !res.ok) {
    toast('Напомнянето е подготвено, но НЕ се вписа в регистъра — следващия път ще тръгне пак от същото ниво.'
      + (res && res.error ? ' (' + res.error + ')' : ''), 'err');
    return false;
  }
  return true;
}
async function remMail(i) {
  const r = (window._REMINDERS || [])[i];
  if (!r) return;
  const body = $('#remB' + i).value;
  /* „ОТВОРИ В ПОЩАТА“ ОТВАРЯ ПОЩАТА ВИНАГИ (v2.4.71, находка Ч9).
     (а) КАКВО СТАВАШЕ ДОТУК. Кирилицата се кодира по 6 знака на буква и писмото
         по подразбиране е 1 975 – 2 698 знака дори за един документ (таван 1 900).
         Първото повикване се отказваше всеки път; после текстът се копираше и
         пощата се отваряше с втори опит — а ако буферът откажеше, оставаше само
         червено „твърде дълго“ и пощата изобщо не се отваряше.
     (б) Бутонът трябва да прави това, което пише на него.
     (в) Дължината се преценява ТУК, преди първото повикване, и текстът се
         копира веднага — докато натискането на бутона е още „жест на
         потребителя“ (след обиколка по IPC достъпът до буфера може да бъде
         отказан). Каналът получава и кратък текст (`fallbackBody`) и, ако
         пълният не се побира, отваря пощата с адресата, темата и него. Ако и
         копирането не стане, текстът се маркира и кратката бележка казва откъде
         да се вземе. Регистърът се пипа само когато текстът наистина е тръгнал
         (цял в писмото или в буфера). */
  const url = 'mailto:' + encodeURIComponent(r.email || '') + '?subject=' + encodeURIComponent(r.subject || '')
    + '&body=' + encodeURIComponent(body || '');
  const tooLong = url.length > 1900;
  let copied = false;
  if (tooLong) {
    try { await navigator.clipboard.writeText(body); copied = true; }
    catch (e) {
      const ta = $('#remB' + i);
      try { if (ta) { ta.select(); copied = document.execCommand('copy') === true; } }
      catch (e2) { copied = false; }
    }
  }
  const fallbackBody = copied
    ? 'Текстът на напомнянето е копиран в системния буфер — поставете го тук с Ctrl+V.'
    : 'Поставете тук текста на напомнянето от програмата (прозорец „Напомняния“ → „Копирай писмото“).';
  const res = await window.api.loans.mailto({ email: r.email, subject: r.subject, body, fallbackBody });
  if (!res || !res.ok) return toast((res && res.error) || 'Пощата не се отвори.', 'err');
  const shortened = !!(res.data && res.data.shortened);
  if (!shortened) {
    await remLog(i, 'имейл', body);
    return toast('Писмото е отворено в пощенския клиент.', 'ok');
  }
  if (copied) {
    await remLog(i, 'имейл', body);
    return toast('Писмото е отворено с адреса и темата; текстът е твърде дълъг за пощенския клиент и е копиран — '
      + 'поставете го в писмото с Ctrl+V.', 'ok');
  }
  const ta = $('#remB' + i); if (ta) ta.select();
  toast('Писмото е отворено с адреса и темата, но без текста (твърде дълъг за пощенския клиент), а копирането не стана. '
    + 'Текстът е маркиран — натиснете Ctrl+C тук и го поставете в писмото. Напомнянето НЕ е вписано като изпратено; '
    + 'впишете го с „Копирай писмото“.', 'err');
}
window.remMail = remMail;
async function remCopy(id, i, channel) {
  const el = $('#' + id);
  if (!el) return;
  /* Регистърът се пипа САМО ако копирането наистина е станало. Дотук и двата пътя
     можеха да се провалят (достъпът до системния буфер се отказва при заключена
     политика или извън потребителски жест), а програмата въпреки това казваше
     „Копирано.“ и вписваше напомняне № 2 като изпратено — библиотекарят лепваше в
     съобщението каквото е било в буфера отпреди. */
  let copied = false;
  try {
    await navigator.clipboard.writeText(el.value);
    copied = true;
  } catch (e) {
    // Резервен път, ако достъпът до системния буфер е отказан.
    try { el.select(); copied = document.execCommand('copy') === true; }
    catch (e2) { copied = false; }
  }
  if (!copied) {
    el.select(); // текстът остава маркиран, за да може ръчно с Ctrl+C
    return toast('Копирането не стана — текстът е маркиран, натиснете Ctrl+C.', 'err');
  }
  if (i != null) await remLog(i, channel || 'копиране', el.value);
  toast('Копирано.', 'ok');
}
window.remCopy = remCopy;

/* ---------------- „Изпрати и в приложението“ (v2.4.96, Н7) ----------------
   Текстът от полето „Писмо по електронна поща“ (с поправките на
   библиотекарката) отива като лично съобщение в мобилното приложение. Правилото
   — онлайн достъп, съгласие + ПИН, таванът от 2 000 знака и съкращаването —
   е в обработчика (notices:sendApp); тук само се казва какво е станало, и ако
   текстът е съкратен — колко и как. */
async function remApp(i) {
  const r = (window._REMINDERS || [])[i];
  if (!r) return;
  const ta = $('#remB' + i);
  const body = ta ? /** @type {HTMLTextAreaElement} */ (ta).value : r.body;
  let res;
  try { res = await window.api.notices.sendApp({ reader_id: r.reader_id, level: r.level || 1, loans_count: r.n, body }); }
  catch (e) { res = { ok: false, error: e && e.message }; }
  if (!res || !res.ok) {
    toast('Напомнянето НЕ е изпратено в приложението и не е вписано в регистъра'
      + (res && res.error ? ': ' + res.error : '.'), 'err');
    return;
  }
  const d = res.data;
  const where = ' Вписано в регистъра на напомнянията с канал „приложение“.';
  if (d && d.shortened) {
    toast('Изпратено в приложението, но СЪКРАТЕНО: писмото е ' + d.original_length + ' знака, а съобщението побира най-много 2000. '
      + (d.dropped
        ? 'Последните ' + d.dropped + (d.dropped === 1 ? ' документ от списъка е заменен' : ' документа от списъка са заменени')
          + ' с ред „… и още ' + d.dropped + '“ — сумата и подписът са запазени.'
        : 'Текстът е отрязан на граница на ред и завършва с бележка, че е съкратен.')
      + where, 'warn');
    return;
  }
  toast('Изпратено в приложението на читателя — вижда го до около минута, докато InvLib е отворен и има интернет.' + where, 'ok');
}
window.remApp = remApp;

/* ======================================================================
   РЕГИСТЪР НА НАПОМНЯНИЯТА (v2.4.96, Н7 — идеята е от Koha 26.11 „Notices
   management“, bug 33260: списък на генерираните известия с преглед,
   повторно изпращане и печат).
   ======================================================================
   (а) КАКВО СТАВАШЕ ДОТУК. Регистърът (notice_log) съществуваше само за
       стълбицата на степените и за таблото — на екрана се виждаше единствено
       „последно: № 2 · 12.05“ в прозореца „Напомняния“, и то само за читател,
       който ДНЕС е просрочил. Какво е пратено, на кого, от кого и с какъв
       текст — нямаше къде да се види.
   (б) ЗАЩО Е ЛОШО. Когато читателят каже „не съм получавал писмо“ или „там
       пишеше друга сума“, библиотекарката трябва да покаже точно писмото, а
       при санкция — че е напомняла преди нея (чл. 43 от Наредба № 3).
   (в) ЗАЩО ТОЧНО ТАКА. Прозорец от „Просрочени“ (и от „Напомняния“), защото
       оттам се пращат напомнянията. По подразбиране — последните 30 дни, с
       филтър по читател и по канал. „Преглед“ показва ЗАПИСАНИЯ текст;
       „Отпечатай отново“ печата него (не сглобява ново писмо) с бележка, че е
       копие, и НЕ се вписва като ново напомняне (виж notices:reprinted в
       handlers/notices.js — защо). При заварен ред без текст това се казва
       честно, а новото писмо с днешните данни е ОТДЕЛНО действие, което се
       вписва като ново напомняне. */
const NLOG_CHANNELS = ['печат', 'имейл', 'копиране', 'SMS', 'приложение'];
let NLOG_F = { days: '30', reader: '', channel: '' };
/** @type {ReturnType<typeof setTimeout> | null} */
let NLOG_T = null;
async function openNoticeLog() {
  const opt = (v, label, cur) => `<option value="${esc(v)}"${String(cur) === String(v) ? ' selected' : ''}>${esc(label)}</option>`;
  modal('Регистър на напомнянията', `
    <div class="note" style="margin-top:0">Всяко отпечатано, изпратено или копирано напомняне — с дата и час,
      степен, канал и служител. От v2.4.96 се пази и <b>самият текст</b>, както е отпечатан или изпратен:
      „Преглед“ го показва, „Отпечатай отново“ печата него (като копие — не като ново напомняне).</div>
    <div class="toolbar">
      <label class="vh" for="nlDays">Период</label>
      <select id="nlDays" onchange="noticeLogLoad()">
        ${opt('30', 'последните 30 дни', NLOG_F.days)}${opt('90', 'последните 90 дни', NLOG_F.days)}
        ${opt('365', 'последната година', NLOG_F.days)}${opt('0', 'всички', NLOG_F.days)}
      </select>
      <label class="vh" for="nlReader">Читател</label>
      <input id="nlReader" type="search" style="flex:1;max-width:320px" placeholder="Читател — име или № на карта"
        value="${esc(NLOG_F.reader)}">
      <label class="vh" for="nlChannel">Канал</label>
      <select id="nlChannel" onchange="noticeLogLoad()">
        ${opt('', 'всички канали', NLOG_F.channel)}${NLOG_CHANNELS.map(c => opt(c, c, NLOG_F.channel)).join('')}
      </select>
      <span style="flex:1"></span>
      <span class="hint" id="nlCount" aria-live="polite"></span>
    </div>
    <div class="wrap"><table class="ledger"><thead><tr><th>Дата и час</th><th>Читател</th><th>Степен</th><th>Канал</th>
      <th class="num">Документи</th><th>Служител</th><th style="width:230px"><span class="vh">Действия</span></th></tr></thead>
      <tbody id="nlBody"></tbody></table></div>`,
    '<button class="btn" onclick="closeModal()">Затвори</button>');
  const inp = $('#nlReader');
  if (inp) inp.addEventListener('input', () => {
    if (NLOG_T) clearTimeout(NLOG_T);
    NLOG_T = setTimeout(() => { NLOG_T = null; noticeLogLoad(); }, 300);
  });
  await noticeLogLoad();
}
window.openNoticeLog = openNoticeLog;
async function noticeLogLoad() {
  const val = (sel) => { const e = /** @type {HTMLInputElement | null} */ ($(sel)); return e ? e.value : ''; };
  if ($('#nlDays')) NLOG_F = { days: val('#nlDays') || '30', reader: val('#nlReader').trim(), channel: val('#nlChannel') };
  const res = await call(window.api.notices.list({
    days: parseInt(NLOG_F.days, 10) || 0, reader: NLOG_F.reader, channel: NLOG_F.channel || null
  }));
  const body = $('#nlBody');
  if (!res || !body) return;
  const period = res.from ? 'от ' + bg(res.from) + ' г. насам' : 'за целия регистър';
  const count = $('#nlCount');
  if (count) {
    count.textContent = res.rows.length
      ? (res.more ? 'Показани са последните ' + res.limit + ' напомняния ' + period + ' — стеснете периода или филтъра.'
        : pl(res.rows.length, 'напомняне', 'напомняния') + ' ' + period + '.')
      : '';
  }
  body.innerHTML = res.rows.length ? res.rows.map(r => `<tr>
      <td class="nowrap">${bg(tsDay(r.ts))}<span class="sep">, </span><span class="hint">${esc(tsTime(r.ts))} ч.</span></td>
      <td>${r.reader_name ? esc(r.reader_name) + (r.card_no ? ' <span class="hint">(' + esc(r.card_no) + ')</span>' : '')
        : '<span class="hint">(изтрит читател)</span>'}</td>
      <td class="nowrap">№ ${esc(String(r.level || 1))}</td>
      <td>${esc(r.channel || '—')}</td>
      <td class="num">${esc(String(r.loans_count ?? ''))}</td>
      <td>${r.employee ? esc(r.employee) : '<span class="hint">не е записан</span>'}</td>
      <td><button class="btn sm" onclick="noticeLogView(${Number(r.id)})">Преглед</button>
        ${r.has_body
          ? `<button class="btn sm" onclick="printNoticeCopy(${Number(r.id)})">Отпечатай отново</button>`
          : '<span class="hint" title="Напомнянето е вписано преди v2.4.96, когато регистърът още не пазеше текста">текстът не е пазен</span>'}</td>
    </tr>`).join('')
    : `<tr><td colspan="7" class="empty">Няма вписани напомняния ${esc(period)}${NLOG_F.reader || NLOG_F.channel ? ' по този филтър' : ''}.</td></tr>`;
}
window.noticeLogLoad = noticeLogLoad;
function noticeLogMeta(r) {
  return `${bg(tsDay(r.ts))} г., ${esc(tsTime(r.ts))} ч. · ${r.reader_name ? esc(r.reader_name) : '(изтрит читател)'}
    · напомняне № ${esc(String(r.level || 1))} · канал „${esc(r.channel || '—')}“
    · ${r.employee ? 'служител: ' + esc(r.employee) : 'служителят не е записан'}`;
}
async function noticeLogView(id) {
  const r = await call(window.api.notices.get({ id }));
  if (!r) return;
  if (!r.has_body || r.body == null) {
    /* Заварен ред: какво е пишело, базата не знае — и не се измисля. Новото
       писмо е отделно действие с ДНЕШНИТЕ данни и се вписва като ново
       напомняне; затова бутонът казва точно това. */
    modal2('Напомняне без пазен текст', `
      <div class="remMeta">${noticeLogMeta(r)}</div>
      <div class="note w">Текстът на това напомняне <b>не е пазен</b> — то е вписано преди v2.4.96, когато регистърът
        пазеше само датата, степента и канала. Какво точно е пишело в писмото, програмата не знае.</div>
      ${r.reader_name ? `<p>Можете да сглобите <b>ново</b> напомнително писмо до този читател с днешните данни (днешните
        просрочени документи и сума). То ще се впише в регистъра като ново напомняне с днешна дата.</p>` : ''}`,
      `<button class="btn" onclick="closeModal2()">Затвори</button>
       ${r.reader_name ? `<button class="btn pri" onclick="noticeLogRebuild(${Number(r.reader_id)})">Сглоби ново писмо с днешните данни</button>` : ''}`);
    return;
  }
  modal2('Напомняне от ' + tsDay(r.ts).split('-').reverse().join('.'), `
    <div class="remMeta">${noticeLogMeta(r)}</div>
    <label class="fh" for="nlText">Текстът, както е ${r.channel === 'печат' ? 'отпечатан' : 'изпратен'}</label>
    <textarea class="remText" id="nlText" rows="16" readonly>${esc(r.body)}</textarea>`,
    `<button class="btn" onclick="closeModal2()">Затвори</button>
     <button class="btn pri" onclick="printNoticeCopy(${Number(r.id)})">Отпечатай отново</button>`);
}
window.noticeLogView = noticeLogView;
/* Печата ЗАПИСАНИЯ текст — дословно, с бележка най-горе, че е копие и от
   коя дата е. Не се сглобява наново: сумата и документите са тези от деня на
   напомнянето. Потвърденият печат оставя ред в одитната следа
   (notices:reprinted), не ново напомняне в регистъра. */
async function printNoticeCopy(id) {
  const r = await call(window.api.notices.get({ id }));
  if (!r) return;
  if (!r.has_body || r.body == null) { noticeLogView(id); return; }
  const day = bg(tsDay(r.ts));
  setPrintPage({ name: 'Копие на напомняне от ' + tsDay(r.ts).split('-').reverse().join('.'), landscape: false,
    margin: '14mm 12mm', pageNumbers: false });
  closeModal2();
  doPrint(`<div class="pdoc">
    <div class="pmeta"><b>КОПИЕ на напомняне от ${day} г., ${esc(tsTime(r.ts))} ч.</b>
      (напомняне № ${esc(String(r.level || 1))}, канал „${esc(r.channel || '—')}“${r.employee ? ', служител ' + esc(r.employee) : ''}).
      Отпечатано отново на ${bg(today())} г. от текста, записан в регистъра на напомнянията; копието не е ново напомняне.</div>
    <div class="pmeta" style="white-space:pre-wrap;margin-top:4mm">${esc(r.body)}</div></div>`, null, async () => {
    let res;
    try { res = await window.api.notices.reprinted({ id: r.id }); }
    catch (e) { res = { ok: false, error: e && e.message }; }
    if (!res || !res.ok) {
      toast('Копието е отпечатано, но не се вписа в одитната следа' + (res && res.error ? ' (' + res.error + ')' : '') + '.', 'err');
    }
  });
}
window.printNoticeCopy = printNoticeCopy;
/* Ново писмо с ДНЕШНИТЕ данни — отделно действие (не „повторен печат“):
   печатното писмо до този читател по обичайния път, вписано като ново
   напомняне с текущата степен (printOverdueNotices в logo-org.js). */
async function noticeLogRebuild(readerId) {
  closeModal2();
  closeModal();
  await printOverdueNotices({ readerId });
}
window.noticeLogRebuild = noticeLogRebuild;
