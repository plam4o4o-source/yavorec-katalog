/* ---------------- Работа в локална мрежа — екранът (v2.4.96) ----------------
   Главният процес (handlers/network.js) следи общата база и праща три вида
   събития. Тук те стават видими:
     • 'net:status'        — индикатор в лявата лента („Обща база · още 2
                             компютъра“ / „Няма връзка с базата“) и лента горе,
                             докато връзката я няма (т. 2, т. 5);
     • 'db:externalChange' — „Друг компютър записа промени…“ с бутон „Обнови“;
                             таблото се опреснява само, когато нищо не се пише
                             (т. 3);
     • 'db:schemaNewer'    — друг компютър обнови базата до по-нова версия:
                             лента, която не се затваря, и бутон към
                             обновлението в общата папка (т. 7).
   Плюс бележката „Изчаква се базата данни…“, когато действие се бави (т. 9) —
   call() в core.js вика netWaitStart/netWaitEnd.
   При локална база (самостоятелен компютър) нищо от това не се показва. */

/** @type {any} */
let NET_STATE = null;
/** @type {any} */
let NET_CHANGE = null;
let NET_SCHEMA = null;

const netClock = (iso) => {
  const d = new Date(String(iso || ''));
  return Number.isNaN(d.getTime()) ? '—' : String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
};
function netOthersText(list) {
  return (list || []).map(o => o.host + (o.user ? ' (' + o.user + ')' : '')
    + (o.op ? ' — ' + o.op.text + ' от ' + netClock(o.op.since) : '')).join(', ');
}

function netDrawIndicator() {
  const el = $('#netIndicator');
  if (!el) return;
  const s = NET_STATE;
  if (!s || !s.isNetwork) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  const down = s.state === 'down';
  const n = (s.others || []).length;
  el.className = 'netIndicator' + (down ? ' down' : '');
  el.innerHTML = `<span class="dot" aria-hidden="true"></span><span>${down ? 'Няма връзка с базата'
    : 'Обща база' + (n ? ' · още ' + pl(n, 'компютър', 'компютъра') : '')}</span>`;
  el.title = down
    ? 'Мрежовата папка с базата не отговаря от ' + netClock(s.since) + '.'
    : 'Базата е в мрежова папка.' + (n ? ' Свързани в момента: ' + netOthersText(s.others) + '.' : ' Друг компютър в момента не е свързан.');
}

function netDrawBanner() {
  const el = $('#netBanner');
  if (!el) return;
  const s = NET_STATE;
  let html = '';
  if (NET_SCHEMA) {
    html = `<div class="note w" role="alert"><b>Друг компютър обнови общата база до по-нова версия на InvLib.</b>
      Тази програма е по-стара и спря да записва, за да не развали данните. Затворете я и обновете InvLib на
      този компютър.
      <div class="toolbar" style="margin:8px 0 0">
        ${NET_SCHEMA.installerDir ? '<button type="button" class="btn pri" onclick="netOpenInstaller()">Отвори обновлението в общата папка</button>' : ''}
        <button type="button" class="btn" onclick="window.close()">Затвори програмата</button>
      </div></div>`;
  } else if (s && s.isNetwork && s.state === 'down') {
    html = `<div class="note w" role="alert"><b>Връзката с мрежовата папка с базата е прекъсната</b> (от ${esc(netClock(s.since))}).
      Не въвеждайте нищо, докато не се върне — програмата проверява сама и ще каже.</div>`;
  } else if (s && s.isNetwork && s.ioError) {
    html = `<div class="note w" role="alert"><b>Връзката с базата се върна.</b> Докато я нямаше, някое действие не
      завърши. За да продължите безопасно, рестартирайте програмата — отнема няколко секунди.
      <div class="toolbar" style="margin:8px 0 0"><button type="button" class="btn pri" onclick="netRelaunch()">Рестартирай програмата</button></div></div>`;
  } else if (NET_CHANGE) {
    const it = NET_CHANGE.items[NET_CHANGE.items.length - 1] || {};
    const more = NET_CHANGE.count - 1;
    html = `<div class="note" role="status"><b>Друг компютър записа промени:</b>
      „${esc(it.action || '')}“${it.detail ? ' — ' + esc(it.detail) : ''}${it.user ? ' (' + esc(it.user) + ')' : ''}${more > 0 ? ' и още ' + more : ''}.
      Екранът показва данните отпреди промяната.
      <div class="toolbar" style="margin:8px 0 0">
        <button type="button" class="btn pri" onclick="netRefreshView()">Обнови екрана</button>
        <button type="button" class="btn" onclick="netDismissChange()">Скрий</button>
      </div></div>`;
  }
  el.hidden = !html;
  el.innerHTML = html;
}

/** Нищо не се пише в момента: няма отворен прозорец и в полето с курсора няма
    написано (таблото държи курсора в празното поле за сканиране — то не пречи). */
function netIdle() {
  if (document.querySelector('.veil.on')) return false;
  const a = /** @type {HTMLInputElement | null} */ (document.activeElement);
  return !(a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && String(a.value || '') !== '');
}
async function netRefreshView() {
  NET_CHANGE = null;
  netDrawBanner();
  if (typeof RENDERERS !== 'undefined' && RENDERERS[VIEW]) {
    const main = $('#main'); const y = main ? main.scrollTop : 0;
    await RENDERERS[VIEW]();
    if (main) main.scrollTop = y;
  }
}
window.netRefreshView = netRefreshView;
function netDismissChange() { NET_CHANGE = null; netDrawBanner(); }
window.netDismissChange = netDismissChange;
async function netRelaunch() { await call(window.api.net.relaunch()); }
window.netRelaunch = netRelaunch;
async function netOpenInstaller() { await call(window.api.net.openInstallerDir()); }
window.netOpenInstaller = netOpenInstaller;

/** Само истинско състояние от handlers/network.js — всичко друго се чете като „локална база“. */
function netNormalize(s) {
  const ok = s && typeof s === 'object' && s.isNetwork === true;
  if (!ok) return { isNetwork: false, state: 'local', since: null, others: [], ioError: false, schemaNewer: false, host: '', busy: null };
  return { isNetwork: true, state: s.state === 'down' ? 'down' : 'ok', since: typeof s.since === 'string' ? s.since : null,
    others: Array.isArray(s.others) ? s.others : [], ioError: s.ioError === true, schemaNewer: s.schemaNewer === true,
    host: String(s.host || ''), busy: s.busy || null };
}
function netApplyStatus(raw) {
  const was = NET_STATE;
  const s = netNormalize(raw);
  NET_STATE = s;
  if (was && was.state === 'down' && s.state === 'ok' && !s.ioError) toast('Връзката с мрежовата папка с базата е възстановена.', 'ok');
  netDrawIndicator();
  netDrawBanner();
}

/* ---------------- „Изчаква се базата данни…“ (т. 9) ----------------
   Докато друг компютър държи базата (внос, приключване на инвентаризация),
   действието тук чака до 20 s. Без бележка това изглежда като замръзнала
   програма; с нея — казва се кого чакаме, ако той го е обявил. */
let NET_WAIT_SEQ = 0;
/** @type {Map<number, any>} */
const NET_WAITS = new Map();
function netWaitStart() {
  if (!NET_STATE || !NET_STATE.isNetwork) return null;
  const id = ++NET_WAIT_SEQ;
  NET_WAITS.set(id, setTimeout(() => {
    const el = $('#netWait');
    if (!el) return;
    const busy = (NET_STATE && NET_STATE.others || []).filter(o => o.op);
    el.textContent = 'Изчаква се базата данни…' + (busy.length ? ' ' + busy.map(o => 'Компютърът ' + o.host
      + (o.user ? ' (' + o.user + ')' : '') + ' прави „' + o.op.text + '“ от ' + netClock(o.op.since) + '.').join(' ') : '');
    el.hidden = false;
  }, 2500));
  return id;
}
function netWaitEnd(id) {
  const t = NET_WAITS.get(id);
  if (t) clearTimeout(t);
  NET_WAITS.delete(id);
  if (!NET_WAITS.size) { const el = $('#netWait'); if (el) el.hidden = true; }
}
window.netWaitStart = netWaitStart;
window.netWaitEnd = netWaitEnd;

/* Преди действие, което засяга и другите компютри (възстановяване, изтриване на
   всички данни, обновяване), се казва кой е свързан в момента (т. 5). true =
   продължи (няма други или човекът е потвърдил). */
async function netConfirmOthers(what) {
  const others = NET_STATE && NET_STATE.isNetwork ? (NET_STATE.others || []) : [];
  if (!others.length) return true;
  const yes = await askConfirm('С общата база в момента работят и други компютри\n\n'
    + 'Свързани: ' + netOthersText(others) + '.\n\n' + what + ' засяга и тях: незаписаната им работа ще се загуби, '
    + 'а програмата им може да спре. Помолете колегите да запишат и затворят InvLib, преди да продължите.',
    { kind: 'danger', title: 'Други компютри са свързани', okLabel: 'Продължи въпреки това' });
  return yes;
}
window.netConfirmOthers = netConfirmOthers;

(function netInit() {
  const api = window.api && window.api.net;
  if (!api) return; // по-стар preload
  api.onStatus((s) => netApplyStatus(s));
  api.onExternalChange((c) => {
    if (!c || !c.count) return;
    /* Таблото е само за четене — опреснява се само, ако никой не пише в момента. */
    if (VIEW === 'dash' && netIdle()) { netRefreshView(); return; }
    NET_CHANGE = NET_CHANGE
      ? { count: NET_CHANGE.count + c.count, items: NET_CHANGE.items.concat(c.items).slice(-5) }
      : c;
    netDrawBanner();
  });
  api.onSchemaNewer((info) => { NET_SCHEMA = info || {}; netDrawBanner(); });
  // Смяна на раздел зарежда данните наново — бележката за чуждата промяна вече не е нужна.
  window.addEventListener('hashchange', () => { if (NET_CHANGE) { NET_CHANGE = null; netDrawBanner(); } });
  api.status().then((res) => { if (res && res.ok) netApplyStatus(res.data); }, () => {});
})();
