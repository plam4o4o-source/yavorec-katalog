# InvLib — библиотечна система за читалищни, общински и училищни библиотеки

[![CI](https://github.com/plam4o4o-source/yavorec-katalog/actions/workflows/ci.yml/badge.svg)](https://github.com/plam4o4o-source/yavorec-katalog/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/plam4o4o-source/yavorec-katalog)](https://github.com/plam4o4o-source/yavorec-katalog/releases)
[![License: GPL-3.0-or-later](https://img.shields.io/badge/License-GPL--3.0--or--later-blue.svg)](LICENSE)
[![Уебсайт](https://img.shields.io/badge/уебсайт-invlib.com-8b6914)](https://invlib.com/)

> **English summary.** *InvLib* is a free, open-source library management
> system (ILS) for small public, community, and school libraries in Bulgaria
> — particularly the *chitalishte* (community culture center) libraries. It is
> an offline-first Windows desktop application (Electron + SQLite) covering
> the full workflow required by the Bulgarian library regulation *Наредба № 3
> от 18.11.2014 г.*: accession/inventory books, cataloging with UDC and
> authority control, reader records and circulation, barcode labels and
> reader cards (Code 39), overdue notices, annual statistics, deaccession
> acts, stocktaking, MARC exports (UNIMARC/MARCXML, Dublin Core), automatic
> backups, and a self-hosted public online catalog published via GitHub.
> The interface is in Bulgarian, since the regulatory domain it implements
> is Bulgarian. Development happens in the open in this repository: every
> release is built from tagged source by GitHub Actions, tested by CI (530+
> tests), and documented in a bilingual [CHANGELOG](electron-app/CHANGELOG.md).

„InvLib“ е **безплатна програма с отворен код** за управление на фонда на
малка читалищна, общинска или училищна библиотека — инвентарна книга, каталог,
читатели и заемане, КДБФ, дневник, отчисляване, инвентаризация и още, по
образеца на **Наредба № 3 от 18.11.2014 г.** Работи **офлайн**, на Windows,
без месечен абонамент и без изпращане на данни където и да е.

Това хранилище съдържа и публичния онлайн каталог
([пример на chyavorec.org](https://chyavorec.org)), захранван от
`katalog.json`, който самата програма публикува тук при всяка промяна — от
v2.4.85 в отделния клон `katalog` (един commit, подменян всеки път), а в `main`
веднъж дневно.

Уебсайт на самата програма: **[invlib.com](https://invlib.com/)**.

## Снимки на екрана (Screenshots)

| | |
|---|---|
| ![Табло](docs/screenshots/01-tablo.png) | ![Книги](docs/screenshots/02-knigi.png) |
| Табло — състоянието на библиотеката с един поглед | Библиотечен фонд — търсене, филтри, групова редакция |
| ![Инвентарна книга](docs/screenshots/03-inventarna-kniga.png) | ![Преглед преди печат](docs/screenshots/06-pregled-pechat.png) |
| Инвентарна книга по Приложение № 4 към чл. 16, ал. 1 | Преглед преди печат — всеки документ първо на екрана |
| ![Баркод етикети](docs/screenshots/05-barkod-etiketi.png) | ![Онлайн каталог](docs/screenshots/07-onlain-katalog.png) |
| Баркод етикети (Code 39) и читателски карти | Публичният онлайн каталог на сайта на библиотеката |

*Снимките показват реалния интерфейс, зареден с примерни данни.*

## Основни възможности

- **Инвентарна книга и КДБФ** по образците от Наредба № 3, с печат и PDF
- **Каталогизация** — УДК класификация, авторитетен контрол на автори и
  заглавия, авторски знак, въвеждане на записи по ISBN (Google Books / SRU)
- **Читатели и заемане** — читателски карти, срокове и продължения по
  категория, календар на затворените дни, наказания и обезщетения,
  напомнителни писма, читателска сметка с квитанции
- **Баркоди** — етикети за фонда, етикети за сигнатура и читателски карти
  (Code 39), печат на A4 или ролков лейбъл принтер; работа с USB баркод
  четец, включително защита срещу сгрешена клавиатурна подредба (кирилица)
- **Преглед преди печат** на всички 25 печатни документа (плюс 8 изнасяния
  на файл: CSV, UNIMARC/MARCXML, Dublin Core, страницата на каталога за сайта)
- **Отчисляване** с актове по чл. 30 – 39 и **инвентаризация** по чл. 40 – 41
  (включително мобилно сканиране с телефон)
- **Дневник на библиотеката** (Раздел А/Б) и годишни справки
- **Краезнание** — аналитично описание на статии, летопис, персоналии
- **Периодика, МЗС (междубиблиотечно заемане), витрини, предложения за покупка**
- **Онлайн каталог** — програмата публикува `katalog.json` в GitHub
  хранилище, а страница на сайта на библиотеката го чете на живо (без
  сървър, без абонамент); никакви лични данни на читатели не се публикуват
- **Извеждане** — UNIMARC/MARCXML, Dublin Core, CSV; **въвеждане** от друга система
- **Защита на данните** — локална SQLite база, шифроване на ЕГН/№ ЛК с
  парола, анонимизиране на стари заемания, одитна следа по служител,
  автоматични резервни копия
- **Работа в локална мрежа** — споделена база данни за няколко компютъра
- **Автоматично обновяване** от GitHub Releases

## За кого е предназначена

Читалищни библиотеки, малки общински и селски библиотеки, училищни и
специализирани сбирки, културни институции — всяка малка българска
библиотека, която води инвентарна книга по Наредба № 3 и няма бюджет за
скъпа интегрирана система. Програмата е **универсална**: името на
библиотеката, населеното място, комисията и всички реквизити се въвеждат
веднъж в „Настройки“ — в кода няма нищо, вписано за конкретна библиотека.

## Инсталиране (за библиотекари)

1. Изтеглете последния `InvLib-Setup-X.Y.Z.exe` от
   [GitHub Releases](https://github.com/plam4o4o-source/yavorec-katalog/releases).
2. Стартирайте инсталатора и следвайте стъпките (на български).
3. При първо стартиране програмата отваря „Настройки“ — попълнете данните
   на библиотеката.

Подробният наръчник е в
[`docs/narachnik-za-bibliotekarya.pdf`](docs/narachnik-za-bibliotekarya.pdf),
а описание на всеки раздел — в
[`electron-app/README-bibliotekar.md`](electron-app/README-bibliotekar.md).
Инсталаторът засега е без цифров подпис — ако Windows SmartScreen или
антивирусна програма предупреди, вижте
[какво означава това и какво се прави](electron-app/README-bibliotekar.md#цифров-подпис-и-антивирусни-програми).

### Изисквания

- Windows 10 или 11, 64-bit
- няколкостотин МБ място на диска; базата данни расте с фонда (SQLite файл)
- Интернет е нужен само за: автоматично обновяване, търсене по ISBN,
  публикуване на онлайн каталога и анонимното отчитане на инсталацията
  (случаен номер + версия + вид Windows, без никакви лични данни — виж
  [ARCHITECTURE.md](docs/ARCHITECTURE.md#анонимно-отчитане-на-инсталациите-install-reportjs-v2456))
  — всичко останало работи изцяло офлайн

## Разработка (за програмисти)

```bash
git clone https://github.com/plam4o4o-source/yavorec-katalog.git
cd yavorec-katalog/electron-app
npm install        # включва electron-rebuild за better-sqlite3
npm start          # стартира програмата в режим за разработка
npm test           # node:test — всички тестове (2540+)
```

Изисквания за разработка: Node.js 22+, npm. За build на Windows
инсталатора: `npm run build` (electron-builder; официалните издания се
строят от GitHub Actions при push на таг `vX.Y.Z`).

## Документация

| Документ | Съдържание |
|---|---|
| [`electron-app/README.md`](electron-app/README.md) | техническа документация: структура, build, схема на БД, IPC, версии |
| [`electron-app/README-bibliotekar.md`](electron-app/README-bibliotekar.md) | за библиотекаря: настройки, раздели, цифров подпис/антивирусни |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | архитектурни решения и извлечени уроци, версия по версия |
| [`docs/naredba-3-karta.md`](docs/naredba-3-karta.md) | кой член от Наредба № 3 коя функция изпълнява |
| [`docs/narachnik-za-bibliotekarya.pdf`](docs/narachnik-za-bibliotekarya.pdf) | наръчник за ежедневната работа |
| [`electron-app/CHANGELOG.md`](electron-app/CHANGELOG.md) | всички издания, двуезично (BG/EN) |
| [`CONTRIBUTING.bg.md`](CONTRIBUTING.bg.md) · [`CONTRIBUTING.md`](CONTRIBUTING.md) | как се предлагат промени — среда, тестове, преглед |
| [`CODE_OF_CONDUCT.bg.md`](CODE_OF_CONDUCT.bg.md) · [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) | правила за общуване |

## Принос (Contributing)

Приемат се доклади за грешки, предложения и pull request-и — вижте
[`CONTRIBUTING.md`](CONTRIBUTING.md) (на английски) или
[`CONTRIBUTING.bg.md`](CONTRIBUTING.bg.md) за стила на кода, изискванията към
тестовете и процеса. Участието е и при
[правилата за общуване](CODE_OF_CONDUCT.bg.md).

- **Грешка** — [Issues](https://github.com/plam4o4o-source/yavorec-katalog/issues),
  шаблонът „Доклад за грешка“.
- **Предложение** — същото място, шаблонът „Предложение за подобрение“.
- **Обратна връзка от библиотека или тестер** — шаблонът „Обратна връзка от
  библиотека“.
- **Въпрос или разговор** —
  [Discussions](https://github.com/plam4o4o-source/yavorec-katalog/discussions).

Не прилагайте лични данни на читатели (имена, ЕГН, адреси, телефони) в доклади
и снимки на екрана.

## Сигурност

За уязвимости вижте [`SECURITY.md`](SECURITY.md) — предпочитаният канал е
GitHub Security Advisories (частен доклад), не публичен issue.

## Code signing policy

Free code signing provided by [SignPath.io](https://signpath.io), certificate by
[SignPath Foundation](https://signpath.org) — **кандидатства се**; дотогава изданията
са неподписани. Какво се подписва, как се сглобява, кой одобрява и какви данни
изпраща програмата: [`CODE_SIGNING_POLICY.md`](CODE_SIGNING_POLICY.md).

## Лиценз

[GNU General Public License v3.0 or later](LICENSE) (GPL-3.0-or-later).
Български неофициален превод за улеснение: [`LICENSE.bg.md`](LICENSE.bg.md)
(меродавен е английският текст в `LICENSE`).

### Данни от трети страни

**Таблицата на УДК** (`electron-app/src/udk.json`, от която се прави
`electron-app/src/udk.js`) е официалният **съкратен указател** — 1920 основни
кода и 739 общи определителя — на Универсалната десетична класификация,
българска версия, хармонизирана с официалното национално издание на УДК от
2017 г. Разпространява се със самата програма, с посочване на източника и при
лиценза CC BY-SA 3.0 (пълните подробности стоят в `src/udk.json`/`src/udk.js`,
където се редактират). Пълната схема на УДК (над 70 000 индекса) остава чужда
собственост и НЕ е тук. Кодовете в `additions` на същия файл не идват оттам —
те са от собствената съкратена таблица на проекта (GPL-3.0) и са отбелязани
отделно.

**Авторската таблица** (двузначните числа за авторския знак) **идва с
програмата** от v2.4.63 — `electron-app/db/author-table.js`, зарежда се при
първото пускане. Библиотека, която работи по свое издание на авторските
таблици, внася своя файл от „Настройки → Фонд → Авторски знак“; внесеното
застава върху вграденото и не се подменя при обновяване.

## Пътна карта (Roadmap)

- **Цифров подпис на всеки изпълним файл** — нужен е заради Smart App Control в
  Windows 11 и премахва предупрежденията на SmartScreen и антивирусните програми;
  сглобяването вече е подготвено за SignPath Foundation (повторна кандидатура, виж
  [`CODE_SIGNING_POLICY.md`](CODE_SIGNING_POLICY.md)); проучени са SignPath Foundation
  (повторна кандидатура при натрупана публична видимост), Azure Trusted
  Signing и Certum Open Source ([подробности](electron-app/README-bibliotekar.md#цифров-подпис-и-антивирусни-програми))
- **Обратна връзка от още библиотеки** — програмата е универсална по
  замисъл; целта е да бъде изпробвана и от други читалищни/общински/училищни
  библиотеки и развивана по реалните им нужди
- Подобрения, предлагани от практиката, се вписват и обсъждат в
  [Issues](https://github.com/plam4o4o-source/yavorec-katalog/issues);
  идеи се сверяват и с утвърдени системи като Koha (виж
  [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), раздел „Koha като
  източник на идеи“)

## Статус на проекта

**В активна разработка и в реална ежедневна употреба** в библиотеката на
НЧ „Васил Левски – 1922“, с. Яворец (общ. Габрово), чийто публичен каталог
се захранва от това хранилище. Изданията са редовни (виж
[Releases](https://github.com/plam4o4o-source/yavorec-katalog/releases)),
всяко с описание в CHANGELOG и пълен тестов пакет.

## Автор

<img src="docs/assets/dev-logo.png" alt="Пламен Христов" height="72">

Пламен Христов.
