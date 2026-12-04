// Онлайн каталог + Витрини в каталога — обединени в един файл, защото
// функциите на витрините (bulkAddToShelf/applyBulkShelf и др.) викат
// renderCatalog() и обратно; физически бяха съседни секции и в app.js.

/* ---------------- Онлайн каталог ---------------- */
async function renderCatalog() {
  const [status, s, rc, ap] = await Promise.all([
    call(window.api.catalog.status()), call(window.api.settings.get()), call(window.api.catalog.remoteCheck()),
    call(window.api.catalog.autoPushStatus())
  ]);
  if (!status) return;
  const notSetUp = !status.ghUser || !status.ghRepo;
  /* Автоматичното публикуване се проваля тихо (изтекъл токен, разместено
     хранилище, липсваща мрежа) — дотук грешката отиваше само в конзолата, която
     никой не отваря, а екранът продължаваше да обещава обновяване на всеки
     5 минути. Ако последният опит е бил неуспешен, това се казва тук. */
  const autoPushWarn = ap && ap.error ? `<div class="note" style="border-left-color:var(--red)">
      <b>Автоматичното публикуване не е успяло.</b> Последен опит:
      ${esc(ap.at ? new Date(ap.at).toLocaleString('bg-BG', { dateStyle: 'short', timeStyle: 'short' }) : '')} ч. — ${esc(ap.error)}<br>
      Каталогът на сайта <b>остава със старото съдържание</b>, докато това не се оправи.
      ${/* v2.4.85: докато не върви, опитите се разреждат (5, 10, 20 … 60 минути) — казва се кога е следващият. */''}
      ${ap.nextTryAt ? `Следващ автоматичен опит: ${esc(new Date(ap.nextTryAt).toLocaleTimeString('bg-BG', { hour: '2-digit', minute: '2-digit' }))} ч.
      (докато не върви, програмата опитва все по-рядко — до веднъж на час).<br>` : ''}
      Натиснете „Публикувай в GitHub сега“ по-долу, за да опитате веднага и да видите пълното съобщение.</div>` : '';
  /* ЗАПИСЪТ НА katalog.json — ОТДЕЛНО ОТ ПУБЛИКУВАНЕТО (v2.4.69, кръг 44, К1 и К3).
     (а) Дотук този екран знаеше само за провален `git push`. Спрян от
         предпазителя запис (празна или пробна база върху истинския каталог) и
         неуспешен запис в недостъпна папка се виждаха само при вписване на НОВА
         книга — редакция, гише и изтриване мълчаха.
     (б) И в двата случая сайтът показва стар фонд, а библиотекарката няма
         откъде да го разбере.
     (в) Обработчикът помни последния опит (catalog:autoPushStatus → `write`) и
         лентата стои, докато следващият запис не мине. При спрян запис до нея
         стои изходът — „Запиши въпреки това…“, с въпрос, който казва двете
         числа. Правилото (кое се спира) е в main.js; тук е само показването. */
  const wr = ap && ap.write;
  const writeWarn = wr && !wr.ok ? `<div class="note" id="catWriteWarn" style="border-left-color:var(--red)">
      <b style="color:var(--red)">${wr.blocked ? 'Записът на онлайн каталога е спрян.' : 'Записът на онлайн каталога не успява.'}</b>
      Последен опит: ${esc(new Date(wr.at).toLocaleString('bg-BG', { dateStyle: 'short', timeStyle: 'short' }))} ч.<br>
      ${esc(wr.message ? wr.message.charAt(0).toUpperCase() + wr.message.slice(1) : (wr.error || ''))}
      ${wr.blocked ? `<div class="toolbar" style="margin-top:8px">
        <button class="btn dgr" onclick="catalogForceWrite(${Number(wr.published) || 0}, ${Number(wr.now) || 0})">Запиши въпреки това…</button></div>` : ''}
    </div>` : '';
  $('#view').innerHTML = `
    ${writeWarn}
    ${autoPushWarn}
    <div class="note"><b>Публичен каталог.</b> Извеждат се само библиографски данни и наличност.
    Лични данни на читатели, цени и служебни бележки <b>не</b> се включват никъде в изведения файл. Каталогът се
    публикува през <b>GitHub</b> — ${s && s.cat_url ? `сайтът <b>${esc(s.cat_url)}</b> чете` : 'сайтът на библиотеката чете'}
    файла на живо от там, без нужда от друг сървър.</div>

    ${rc && rc.mismatch && rc.remote ? `<div class="note" style="border-left-color:var(--red)">
      <b style="color:var(--red)">Внимание — папката сочи към чуждо хранилище.</b><br>
      Свързаната папка е работно копие на <b>${esc(rc.remote.user)}/${esc(rc.remote.repo)}</b>, а в настройките
      по-долу е записано <b>${esc(status.ghUser || '—')}/${esc(status.ghRepo || '—')}</b>. Публикуването е спряно,
      за да не се презапише каталогът на друга библиотека. Клонирайте своето хранилище и изберете неговата папка.
    </div>` : ''}

    ${notSetUp ? `<div class="card" style="border-left:3px solid var(--brass)">
      <h3 style="margin-top:0">Собствен каталог на ${esc(status.libName || 'библиотеката')}</h3>
      <div class="note" style="margin-top:0">Всяка библиотека публикува своя каталог в <b>собствено</b> хранилище
      в GitHub. Направете го веднъж:</div>
      <ol class="steps">
        <li>Създайте безплатен профил в <b>github.com</b>, ако нямате.</li>
        <li>Създайте ново <b>публично</b> хранилище. Предложено име:
            <code>${esc(status.suggestedRepo)}</code> — може и друго, само с латински букви и тирета.</li>
        <li>На този компютър клонирайте хранилището:<br>
            <code>git clone https://github.com/ПОТРЕБИТЕЛ/${esc(status.suggestedRepo)}.git</code></li>
        <li>Попълнете потребителя и хранилището в полетата по-долу и запишете.</li>
        <li>Изберете клонираната папка в „Работна папка“ — оттам нататък всичко е автоматично.</li>
      </ol>
      <div class="hint">Каталогът на всяка библиотека е отделен. Програмата никога не публикува в чуждо
      хранилище — ако папката сочи другаде, публикуването се спира.</div>
    </div>` : ''}

    <div class="card"><h3 style="margin-top:0">Работна папка (git clone на хранилището)</h3>
      ${status.folder ? `
        ${/* ТЕКСТЪТ КАЗВА КОГА, А НЕ САМО ЧЕ (v2.4.64). Записът вече има две скорости:
              промените по фонда влизат във файла веднага (4 секунди), а заемането и
              връщането — до около минута, защото при 15 000 документа всеки запис е
              4,82 МБ и 180 ms, а гишето сканира през 10 – 20 секунди. Това е видима
              за библиотекаря разлика: натиска „Генерирай katalog.json“ веднага след
              връщане и трябва да знае, че бутонът записва и него, без да чака. */''}
        <div class="note">Свързана папка: <b style="font-family:var(--mono)">${esc(status.folder)}</b> —
        <code>katalog.json</code> се записва там автоматично при всяка промяна във фонда (нова книга, редакция,
        отчисляване) — веднага; а заемането и връщането на гишето — до около минута, за да не се пренаписва
        целият файл при всяко сканиране. Бутонът „Генерирай katalog.json“ по-долу записва всичко натрупано веднага.
        ${status.isGitRepo
          /* v2.4.85: ритъмът на публикуването — фондът при следващия цикъл, наличността най-много на 30 минути,
             веднага след пускане и при затваряне (handlers/catalog.js, autoPushTick/publishOnQuit). */
          ? '<br><b>Разпозната като git хранилище</b> — публикуването в GitHub става автоматично: промените по фонда — '
            + 'до 5 минути, заемането и връщането — най-много веднъж на 30 минути, а също малко след пускане и при '
            + 'затваряне на програмата. Бутонът по-долу публикува веднага.'
            /* v2.4.71 (кръг 45, М5): таймерът генерира katalog.json наново, ако базата е
               писана от друго работно място (handlers/catalog.js, DB_SEEN) — казва се тук,
               за да знае библиотекарката, че промените на другия компютър също стигат до сайта. */
            + ' Промените, направени на друго работно място към същата база, също влизат в <code>katalog.json</code> — най-късно при следващото автоматично публикуване.'
          : '<br><span style="color:var(--red)">Внимание: тази папка не е git хранилище (липсва .git) — направете <code>git clone</code> на хранилището веднъж и изберете тази папка отново.</span>'}
        </div>
        <div class="toolbar">
          <button class="btn pri" onclick="catalogGitPublishNow()">Публикувай в GitHub сега</button>
          <button class="btn" onclick="catalogWriteNow()">Генерирай katalog.json (без push)</button>
          <button class="btn dgr" onclick="catalogDisconnect()">Спри автоматичния запис</button>
        </div>`
      : `
        <div class="note">Едно и само веднъж — на този компютър направете <code>git clone</code> на хранилището
        (<code>git clone https://github.com/${esc(status.ghUser || 'ПОТРЕБИТЕЛ')}/${esc(status.ghRepo || 'ХРАНИЛИЩЕ')}.git</code>
        — попълнете полетата по-долу, за да се сглоби точната команда),
        после изберете тук получената папка. Програмата ще записва <code>katalog.json</code> там автоматично при
        всяка промяна във фонда, и ще го публикува в GitHub сама (git add/commit/push) — не е нужен друг скрипт или
        планирана задача.</div>
        <button class="btn pri" onclick="catalogChooseFolder()">Избери папката на хранилището…</button>`}
      <div class="hint" style="margin-top:10px">Записи, които ще излязат в каталога: <b>${status.total}</b> ·
      от тях налични: <b>${status.available}</b></div>
    </div>

    <div class="card" style="margin-top:16px"><h3 style="margin-top:0">Хранилище в GitHub</h3>
      <div class="note" style="margin-top:0">Адресът, който сайтът ползва, се сглобява сам от потребителя,
      хранилището и клона в GitHub. Сменяйте ги само ако направите ново хранилище.</div>
      <form id="ghF" onsubmit="return false"><div class="grid g3">
        ${fld('Потребител в GitHub', 'gh_user', { val: status.ghUser || '', hint: 'потребителското име в GitHub' })}
        ${fld('Хранилище', 'gh_repo', { val: status.ghRepo || '', hint: 'името на хранилището с каталога' })}
        ${fld('Клон', 'gh_branch', { val: status.ghBranch || 'main', hint: 'клонът на работната папка (обикновено main)' })}
      </div></form>
      <div class="toolbar"><button class="btn pri" onclick="saveGhSettings()">Запиши и сглоби адреса</button></div>
      <div class="hint" style="margin-top:10px">Адрес, който ползва сайтът:<br>
      <code style="word-break:break-all">${esc(status.rawUrl || '(попълнете потребител и хранилище)')}</code>
      ${/* v2.4.85: каталогът се публикува в отделния клон „katalog“ (един commit, подменян всеки път), а
            клонът на работната папка получава копие веднъж дневно — за по-стари копия на сайта. */''}
      ${status.rawUrl && status.publishBranch && status.publishBranch !== status.ghBranch ? `<br>Резервен адрес (jsDelivr):
      <code style="word-break:break-all">${esc(status.cdnUrl || '')}</code><br>
      Каталогът се публикува в отделния клон <b>${esc(status.publishBranch)}</b>, за да не трупа история в хранилището.
      Клонът <b>${esc(status.ghBranch || 'main')}</b> получава копие <b>веднъж дневно</b>
      (<code style="word-break:break-all">${esc(status.rawUrlMain || '')}</code>) — ако сайтът ви още чете оттам,
      сменете адреса в страницата на каталога с горния, иначе наличността на сайта ще изостава с до един ден.` : ''}</div>
      ${/* v2.4.94: страницата на сайта е общ шаблон без данни на конкретна библиотека —
            програмата я извежда с попълнени потребител/хранилище/клон отгоре. */''}
      <div class="toolbar" style="margin-top:10px"><button class="btn" onclick="exportKatalogPage()">Страница за сайта…</button></div>
      <div class="hint">Записва страницата на онлайн каталога (HTML) с вече попълнени хранилище и клон отгоре.
      Поставете съдържанието ѝ в редактора на сайта (напр. uCoz → Page Editor). Името на библиотеката и книгите
      страницата чете от каталога, тоест при смяна на името не е нужно да се поставя отново — само при смяна на хранилището.</div>
    </div>

    <div class="card" style="margin-top:16px"><h3 style="margin-top:0">Витрини в каталога</h3>
      <div class="note" style="margin-top:0">Ръчно подбрани тематични списъци („Лято 2026“, „Краезнание“…),
      които страницата на сайта показва като бутони над резултатите. „Нови постъпления“ се показва
      автоматично от датата на постъпване — не е нужна витрина за нея. Книги се добавят тук по инв. №/баркод
      или от „Книги“ — маркирате с отметките и натискате „Във витрина…“.</div>
      <div id="shelvesBox">зареждане…</div>
      <div class="toolbar" style="margin-top:8px">
        <button class="btn pri" onclick="createShelf()">+ Нова витрина</button>
      </div>
    </div>

    <div class="card" style="margin-top:16px"><h3 style="margin-top:0">Публичен адрес на сайта</h3>
      <p class="hint" style="margin-top:0">Редактира се в „Настройки“ → „Библиотека“ → „Адрес на сайта“.</p>
      <div class="hint">Текущ адрес: <b>${esc(s ? s.cat_url || '—' : '—')}</b></div>
    </div>

    <div class="card" style="margin-top:16px"><h3 style="margin-top:0">Ръчно извеждане</h3>
      <p style="font-size:13.5px;margin-top:0">Извежда снимка на данните във файл по избор, независимо от папката за
      автоматично публикуване по-горе.</p>
      <div class="toolbar">
        <button class="btn" onclick="exportCatalog()">Каталог (JSON)…</button>
        <button class="btn" onclick="exportCatalogCsv()">Целия фонд (CSV)…</button>
      </div>
    </div>

    <div class="card" style="margin-top:16px"><h3 style="margin-top:0">Библиотечни формати за обмен</h3>
      <p style="font-size:13.5px;margin-top:0">Извежда фонда в стандартните формати, които други
      библиотечни системи разпознават. Смисълът е данните да не са заключени в тази програма: при
      преминаване към <b>COBISS</b> или включване в сводния каталог се подава един файл, вместо да
      се преписват записите на ръка.<br>
      Изнасят се същите документи, които влизат и в онлайн каталога: <b>без отчислените</b>
      (библиотеката вече не ги притежава) и <b>без отдел „служебен“</b>.</p>
      <div class="toolbar">
        <button class="btn" onclick="exportMarc()">UNIMARC / MARCXML…</button>
        <button class="btn" onclick="exportDc()">Dublin Core…</button>
      </div>
      <div class="hint" style="margin-top:8px">
        <b>UNIMARC</b> носи пълното библиографско описание — полета 200 (заглавие и автор),
        210 (издателски данни), 215 (обем), 606 (предметни рубрики), 675 (УДК), 700 (автор с
        разделени фамилия и име) и 995 (данни за екземпляра: инвентарен номер, отдел, сигнатура).<br>
        <b>Dublin Core</b> е по-простият формат, който приемат хранилищата на цифрово съдържание
        и агрегаторите.
      </div>
    </div>`;
  loadShelvesBox();
}
/* ---------------- Витрини в каталога ---------------- */
async function loadShelvesBox() {
  const box = $('#shelvesBox'); if (!box) return;
  const shelves = await call(window.api.shelves.list());
  if (!shelves) { box.textContent = 'Витрините не се заредиха.'; return; }
  /* КОЛОНАТА КАЗВА КОЛКО ВИЖДА ПОСЕТИТЕЛЯТ, А НЕ КОЛКО РЕДА ИМА (v2.4.57).
     =====================================================================
     Дотук тук стоеше броят редове в витрината, а сайтът публикува само
     наличните и неслужебните документи. Едно отчисляване стигаше двете да се
     разминат: екранът казваше „Класика (2)“, а витрината на сайта излизаше с
     една книга — и нищо не подсказваше, че втората е излязла от фонда.
     shelves:list вече връща двете числа поотделно (n = публикуваните, stale =
     редовете, които сайтът изхвърля); тук се показват и двете, защото
     непубликуваният ред не е грешка, която да се крие, а нещо за разчистване. */
  box.innerHTML = shelves.length ? `
    <div class="wrap" style="border:0;box-shadow:none"><table class="ledger"><thead>
      <tr><th>Витрина</th><th>На сайта</th><th style="width:230px"><span class="vh">Действия</span></th></tr></thead><tbody>
      ${shelves.map(sh => `<tr><td><b>${esc(sh.name)}</b>${sh.stale
        ? ` <span class="badge warn" title="Редове, които стоят във витрината, но не се публикуват — отчислени или служебни документи. Отворете витрината, за да ги махнете.">+${sh.stale} непубликувани</span>` : ''}</td>
        <td class="num">${sh.n}</td>
        <td><button class="btn sm" onclick="openShelf(${sh.id})">Отвори</button>
            <button class="btn sm" onclick="renameShelf(${sh.id}, '${jsq(sh.name)}')">Преименувай</button>
            <button class="btn sm dgr" onclick="deleteShelf(${sh.id})">Изтрий</button></td></tr>`).join('')}
    </tbody></table></div>`
    : '<div class="hint">Още няма витрини. Създайте първата — напр. „Нови български романи“ или „Краезнание“.</div>';
}
async function createShelf() {
  const name = await askText('Нова витрина', {
    label: 'Име на витрината', hint: 'вижда се на сайта', okLabel: 'Създай',
    note: 'Например „Лято 2026“, „Краезнание“, „Нови български романи“.'
  });
  if (!name || !name.trim()) return;
  const id = await call(window.api.shelves.create(name.trim()), 'Витрината е създадена.');
  if (id != null) { loadShelvesBox(); openShelf(id); }
}
window.createShelf = createShelf;
async function renameShelf(id, current) {
  const name = await askText('Преименуване на витрината', {
    label: 'Ново име на витрината', value: current || '', okLabel: 'Преименувай'
  });
  if (!name || !name.trim()) return;
  const ok = await call(window.api.shelves.rename({ id, name: name.trim() }), 'Преименувана.');
  if (ok !== null) loadShelvesBox();
}
window.renameShelf = renameShelf;
async function deleteShelf(id) {
  if (!await askConfirm('Изтриване на витрината? Книгите в нея остават непокътнати във фонда — маха се само списъкът от сайта.')) return;
  const ok = await call(window.api.shelves.delete(id), 'Витрината е изтрита.');
  if (ok !== null) loadShelvesBox();
}
window.deleteShelf = deleteShelf;
async function openShelf(id) {
  const [shelves, items] = await Promise.all([call(window.api.shelves.list()), call(window.api.shelves.items(id))]);
  if (!shelves || !items) return;
  const sh = shelves.find(x => x.id === id);
  if (!sh) return;
  modal('Витрина „' + sh.name + '“', `
    <div class="note" style="margin-top:0">Добавете книга по инвентарен номер или баркод — или маркирайте
    няколко в „Книги“ и използвайте „Във витрина…“. Промените се публикуват при следващото автоматично
    качване на каталога.</div>
    <input id="shelfScan" class="scan" placeholder="Инв. № или баркод — Enter за добавяне…" autocomplete="off">
    <div style="margin-top:12px">
      ${/* Редът, който НЕ стига до сайта, се казва на глас (v2.4.57). Досега
            списъкът тук изглеждаше точно както витрината на сайта, а не беше
            той: отчисленият документ седеше между останалите като редови член.
            Причината се изписва дословно — „отчислен с акт № 3/2026“ — защото
            „отчислен“ само по себе си не казва на библиотекарката къде да
            търси документа, ако сметне, че е сгрешено. */''}
      ${items.length ? `<div class="wrap" style="border:0;box-shadow:none"><table class="ledger"><thead>
        <tr><th>Инв. №</th><th>Заглавие</th><th>Автор</th><th>На сайта</th><th style="width:100px"><span class="vh">Действия</span></th></tr></thead><tbody>
        ${items.map(b => `<tr><td class="num">${b.inv_number ?? ''}</td><td>${esc(b.title)}</td>
          <td>${esc(b.author || '')}</td>
          <td>${b.published ? '<span class="badge ok">да</span>'
            : `<span class="badge warn">не — ${esc(b.status === 'отчислен'
                ? (b.act_no != null ? 'отчислен с акт № ' + b.act_no + '/' + b.act_year : 'отчислен')
                : (b.department === 'служебен' ? 'служебен документ'
                  : (b.status == null ? 'без попълнен статус (запис от по-стар внос)' : String(b.status))))}</span>`}</td>
          <td><button class="btn sm dgr" onclick="removeFromShelf(${id}, ${b.id})">Махни</button></td></tr>`).join('')}
        </tbody></table></div>` : '<div class="hint">Витрината е празна.</div>'}
    </div>`,
    `<button class="btn" onclick="closeModal()">Затвори</button>`);
  const el = $('#shelfScan');
  if (el) {
    el.focus();
    el.addEventListener('keydown', async e => {
      if (e.key !== 'Enter') return; e.preventDefault();
      const code = el.value.trim(); el.value = ''; if (!code) return;
      const res = await window.api.shelves.addBook({ shelfId: id, code });
      if (!res.ok) return toast(res.error, 'err');
      toast('Добавена: инв. № ' + res.data.inv_number + ' — ' + res.data.title, 'ok');
      markSaved();
      openShelf(id);
      loadShelvesBox(); // броячът на витрината в списъка зад прозореца (v2.4.29)
    });
  }
}
window.openShelf = openShelf;
async function removeFromShelf(shelfId, bookId) {
  const ok = await call(window.api.shelves.removeBook({ shelfId, bookId }), 'Махната от витрината.');
  if (ok !== null) { openShelf(shelfId); loadShelvesBox(); }
}
window.removeFromShelf = removeFromShelf;
/* Групово добавяне от отметките в „Книги" */
async function bulkAddToShelf() {
  const n = BOOKS_SELECTED.size;
  if (!n) return;
  const shelves = await call(window.api.shelves.list());
  if (!shelves) return;
  if (!shelves.length) {
    toast('Още няма витрини — създайте първата в „Онлайн каталог“ → „Витрини в каталога“.', 'err');
    return;
  }
  modal('Във витрина — ' + n + ' избрани документа', `
    <form id="shelfPickF" onsubmit="return false">
      ${fld('Витрина', 'shelfId', { type: 'select', allowEmpty: false,
        opts: shelves.map(sh => ({ v: sh.id, t: sh.name + ' (' + sh.n + ')' })) })}
    </form>
    <div class="hint">Отчислени и служебни документи се подминават автоматично.</div>`,
    `<button class="btn" onclick="closeModal()">Отказ</button>
     <button class="btn pri" onclick="applyBulkShelf()">Добави</button>`);
}
window.bulkAddToShelf = bulkAddToShelf;
async function applyBulkShelf() {
  const d = formData('#shelfPickF');
  const r = await call(window.api.shelves.addBooks({ shelfId: parseInt(d.shelfId, 10), ids: [...BOOKS_SELECTED] }));
  if (r == null) return;
  closeModal();
  /* Пропуснатите се показват поименно. Дотук тук идваше само число и отметнат
     документ без статус (обичайно при записи от по-стар внос) изчезваше от
     витрината без нито дума защо — точно тихият отказ, срещу който единичното
     добавяне вече дава подробно обяснение. */
  const skipped = (r && r.skipped) || [];
  toast((r.added === 1 ? '1 документ добавен' : r.added + ' документа добавени') + ' във витрината'
    + (skipped.length ? ', ' + skipped.length + (skipped.length === 1 ? ' пропуснат' : ' пропуснати') : '') + '.',
    skipped.length ? 'err' : 'ok');
  if (skipped.length) {
    modal('Документи, които не влязоха във витрината', `
      <div class="note" style="border-left-color:var(--red);margin-top:0">
        Тези документи не се публикуват в онлайн каталога и затова не бяха добавени.
        Документ „без попълнен статус“ обикновено идва от по-стар внос — отворете го,
        задайте статус „наличен“ и го добавете отново.</div>
      <div class="wrap"><table class="ledger"><thead><tr><th>Инв. №</th><th>Заглавие</th><th>Причина</th></tr></thead><tbody>
      ${skipped.map(x => `<tr><td class="num">${esc(String(x.inv_number ?? '—'))}</td>
        <td>${esc(x.title || '')}</td><td>${esc(x.reason)}</td></tr>`).join('')}
      </tbody></table></div>`,
      `<button class="btn pri" onclick="closeModal()">Разбрах</button>`);
  }
  markSaved();
}
window.applyBulkShelf = applyBulkShelf;
// Броят на пропуснатите се казва: иначе разликата между „15 000 във фонда“ и
// „14 620 изведени“ изглежда като загубени записи.
function exportSkipped(d) {
  return d && d.excluded ? ` (${d.excluded} отчислени/служебни не се изнасят)` : '';
}
async function exportMarc() {
  const res = await window.api.catalog.exportMarc();
  if (!res.ok) return res.error === 'Отказано от потребителя.' ? null : toast(res.error, 'err');
  toast(`Изведени ${res.data.count} записа в UNIMARC${exportSkipped(res.data)}: ${res.data.path}`, 'ok');
}
window.exportMarc = exportMarc;
async function exportDc() {
  const res = await window.api.catalog.exportDc();
  if (!res.ok) return res.error === 'Отказано от потребителя.' ? null : toast(res.error, 'err');
  toast(`Изведени ${res.data.count} записа в Dublin Core${exportSkipped(res.data)}: ${res.data.path}`, 'ok');
}
window.exportDc = exportDc;
async function catalogChooseFolder() {
  const res = await window.api.catalog.chooseFolder();
  if (!res.ok) return toast(res.error, 'err');
  /* К1 (v2.4.69): спрян или неуспешен първи запис се казва ВЕДНАГА, а не с
     обещанието „katalog.json се обновява автоматично“ — вж. catalog:chooseFolder. */
  const w = res.write || /** @type {Partial<NonNullable<typeof res.write>>} */ ({});   // стар обработчик без write
  if (res.adopted) {
    toast(`Папката е свързана с хранилището ${res.adopted.user}/${res.adopted.repo} — настройките са попълнени сами.`, 'ok');
  } else if (res.mismatch) {
    toast('Папката е свързана, но сочи към друго хранилище — вижте предупреждението по-горе.', 'err');
  } else if (!w.blocked && !w.error) {
    toast('Папката е свързана — katalog.json се обновява автоматично.', 'ok');
  }
  if (w.blocked || w.error) {
    toast('Папката е свързана, но ' + (w.message ? w.message.charAt(0).toLowerCase() + w.message.slice(1)
      : 'записът на katalog.json не мина — вижте предупреждението в „Онлайн каталог“.'), 'err');
  }
  renderCatalog();
}
/* Изходът от предпазителя (К1): записва каталога въпреки рязкото свиване, след
   въпрос с двете числа. Самият ред в следата се пише в обработчика. */
async function catalogForceWrite(published, now) {
  if (!await askConfirm('ЗАПИС ВЪПРЕКИ ПРЕДПАЗИТЕЛЯ\n\n'
    + 'Публикуваният онлайн каталог има ' + published + ' записа, а тази база ще го замени с ' + now + '.\n\n'
    + 'Потвърдете само ако това НАИСТИНА е фондът за публикуване (например след голямо отчисляване). '
    + 'Ако базата е нова, пробна или възстановена от старо копие — откажете и първо възстановете правилната база: '
    + 'след следващото публикуване сайтът ще показва само ' + now + ' записа.',
  { kind: 'danger', okLabel: 'Запиши въпреки това' })) return;
  const res = await window.api.catalog.writeNow({ force: true });
  if (!res.ok) return toast(res.error, 'err');
  toast('Каталогът е записан с ' + now + ' записа. Ще се появи на сайта след следващото публикуване.', 'ok');
  renderCatalog();
}
window.catalogForceWrite = catalogForceWrite;
window.catalogChooseFolder = catalogChooseFolder;
/* ВЪПРОСЪТ КАЗВА КАКВО СЛЕДВА, А НЕ САМО КАКВО СПИРА (v2.4.65, кръг 42, Б21).
   Дотук питаше „Спиране на автоматичния запис на katalog.json?“ и отговаряше
   „Изключено.“ — а последицата е, че от този миг ПУБЛИЧНИЯТ каталог на сайта
   на читалището замръзва: файлът остава качен и достъпен, но вече не следва
   инвентарната книга. Читателят продължава да вижда наличности, които може и
   да не съществуват. Самият ред в одитната следа се вписва в обработчика
   (handlers/catalog.js) — екранът само предупреждава по-рано. */
async function catalogDisconnect() {
  if (!await askConfirm('СПИРАНЕ НА ОНЛАЙН КАТАЛОГА\n\n'
    + 'Програмата ще спре да записва katalog.json в свързаната папка.\n\n'
    + 'Вече публикуваният файл НЕ се изтрива: онлайн каталогът остава достъпен в интернет, но '
    + 'замръзва в сегашния си вид и от днес нататък няма да отговаря на инвентарната книга — '
    + 'читателите ще виждат стар фонд и стари наличности.\n\n'
    + 'Ако искате каталогът да изчезне от сайта, премахнете файла ръчно от папката или от '
    + 'хранилището в GitHub.', { kind: 'danger', okLabel: 'Спри записа' })) return;
  await call(window.api.catalog.disconnectFolder(),
    'Онлайн каталогът е спрян. Публикуваният файл остава в интернет непроменен.');
  renderCatalog();
}
window.catalogDisconnect = catalogDisconnect;
async function catalogWriteNow() {
  const res = await window.api.catalog.writeNow();
  if (!res.ok) return toast(res.error, 'err');
  toast('Каталогът е обновен.', 'ok');
  renderCatalog();
}
window.catalogWriteNow = catalogWriteNow;
async function catalogGitPublishNow() {
  toast('Публикуване в GitHub…', 'ok');
  const res = await window.api.catalog.gitPublishNow();
  if (!res.ok) return toast(res.error, 'err');
  toast(res.committed ? 'Публикувано в GitHub.' : 'Няма промяна за публикуване.', 'ok');
  renderCatalog();
}
window.catalogGitPublishNow = catalogGitPublishNow;
async function exportKatalogPage() {
  const r = await window.api.catalog.exportPage();
  if (!r || !r.ok) { if (r && r.error && !/Отказано от потребителя/.test(r.error)) toast(r.error, 'err'); return; }
  toast('Страницата е записана: ' + r.data.path + '. Поставете я в редактора на сайта — тя чете каталога от '
    + r.data.ghUser + '/' + r.data.ghRepo + '.', 'ok');
}
window.exportKatalogPage = exportKatalogPage;
async function saveGhSettings() {
  const d = formData('#ghF');
  await call(window.api.catalog.updateGh(d), 'Настройките за GitHub са записани.');
  renderCatalog();
}
window.saveGhSettings = saveGhSettings;
async function exportCatalog() {
  const path = await call(window.api.catalog.export());
  if (path) toast('Каталогът е записан в ' + path, 'ok');
}
window.exportCatalog = exportCatalog;
async function exportCatalogCsv() {
  const path = await call(window.api.catalog.exportCsv());
  if (path) toast('Таблицата е записана в ' + path, 'ok');
}
window.exportCatalogCsv = exportCatalogCsv;
