# Code signing policy / Политика за подпис на кода

Free code signing provided by [SignPath.io](https://signpath.io), certificate by
[SignPath Foundation](https://signpath.org).

> **Status:** InvLib is applying to the SignPath Foundation open-source program.
> Until the application is approved, releases are published **unsigned**, and this
> page does not describe any release as SignPath-signed. Each release states in its
> notes whether it is signed.
>
> **Състояние:** InvLib кандидатства в програмата на SignPath Foundation за проекти с
> отворен код. Докато заявката не е одобрена, изданията излизат **неподписани** и
> никое издание не се представя като подписано от SignPath. Описанието на всяко
> издание казва дали е подписано.

## What is signed / Какво се подписва

Only the Windows release of InvLib built from this repository:

- the installer `InvLib-Setup-<version>.exe` and its uninstaller;
- `InvLib.exe`, `elevate.exe`, the Chromium DLLs shipped with Electron that are not
  already signed by Microsoft, and the SQLite module (`better_sqlite3.node`) compiled
  in the same build;
- the NSIS plug-in DLLs that the installer extracts and loads.

Windows 11 Smart App Control checks every one of these files separately, so the
release is signed file by file, not only the installer.

## Build and provenance / Сглобяване и произход

- Every signed file is built by GitHub Actions on GitHub-hosted runners
  (`.github/workflows/release-electron.yml`) from a tagged commit of this public
  repository. No file is built or signed on a personal computer.
- The workflow submits the build output to SignPath as a GitHub Actions artifact, so
  SignPath verifies its origin (repository, commit, workflow run). The artifact
  configurations are kept in `.signpath/artifact-configurations/`.
- Every build is checked file by file after signing
  (`electron-app/scripts/verify-release-signatures.ps1`); a release with any
  unsigned or invalid file fails.
- The same signing path is exercised on every change to the build with a temporary
  self-signed certificate (`.github/workflows/podpis-proba.yml`).

## Team roles / Роли

| Role | Members |
|---|---|
| Committers and reviewers | [Plamen Hristov](https://github.com/plam4o4o-source) |
| Approvers | [Plamen Hristov](https://github.com/plam4o4o-source) |

Every signing request is approved manually by an approver. All team members use
multi-factor authentication for GitHub and SignPath. External contributions are
reviewed by a committer before they are merged.

## Privacy policy / Поверителност

This program will not transfer any information to other networked systems unless
specifically requested by the user or the person installing or operating it, with
the two automatic exceptions below.

**Automatic (no user action):**

1. **Update check** — on start the program asks GitHub
   (`github.com/plam4o4o-source/yavorec-katalog`) whether a newer release exists and
   downloads it. No library data is sent.
2. **Anonymous installation count** — on first start, after an update and at most
   once a day, the program sends exactly three values to `invlib.com`: a random
   installation ID created on the computer, the program version and a coarse OS
   label (e.g. "Windows 11"). No library data, no names, no hardware identifiers.
   It can be turned off with `"installReporting": false` in `config.json`
   (see the librarian handbook, section 11.4).

**Only when the user asks for it:**

- ISBN lookup — the ISBN is sent to Google Books and Open Library; SRU search —
  the query is sent to the Library of Congress or to a server the library sets.
- Publishing the online catalogue — the catalogue (books only, no reader data) is
  pushed to the GitHub repository the library configures.
- Online access for readers — data is sent to the server the library configures.
- Bug reports and links open the user's own mail client or browser.

The library database stays on the library's own computers or network share.

## Contact / Връзка

support@invlib.com — for questions about signing, or to report a signed file that
should not have been signed.
