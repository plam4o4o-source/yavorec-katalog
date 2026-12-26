# Code signing policy / Политика за подпис на кода

Releases of InvLib from **v2.5.0** on are signed with an open-source code signing
certificate issued by [Certum](https://www.certum.eu) (Asseco Data Systems S.A.):

- **Publisher shown by Windows:** Open Source Developer Plamen Hristov
- **Issuer:** Certum Code Signing 2021 CA
- **SHA-1 thumbprint:** `F38C93F6DFC01273A695D38B0F4FA25EA7584C3A`, valid until 2027-12-26

Releases up to and including v2.4.97 are **unsigned**. Each release states in its
notes whether it is signed.

> **BG:** Изданията на InvLib от **v2.5.0** нататък са подписани със сертификат за
> отворен код на Certum, издател „Open Source Developer Plamen Hristov“. Изданията до
> v2.4.97 включително са **неподписани**. Описанието на всяко издание казва дали е
> подписано.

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
  (`.github/workflows/podpisano-izdanie.yml`) from the `main` branch of this public
  repository. No file is built on a personal computer.
- The private key is held in Certum's SimplySign cloud HSM and is unlocked with a
  one-time code from the author's phone. It is never available to GitHub.
- The build hands the unsigned files over in three rounds; the author confirms the run
  and signs them with `electron-app/scripts/podpishi.ps1`. Only the signature of each
  file is sent back and attached to the copy GitHub built, so a different file cannot
  enter the release.
- Every executable in the finished installer is checked for a valid, timestamped
  signature (`electron-app/scripts/verify-release-signatures.ps1`) before the release is
  published. If any file is unsigned or invalid, nothing is published.
- The same path is exercised on every change to the build with a temporary self-signed
  certificate (`.github/workflows/podpis-certum-proba.yml`).

## Team roles / Роли

| Role | Members |
|---|---|
| Committers and reviewers | [Plamen Hristov](https://github.com/plam4o4o-source) |
| Approvers | [Plamen Hristov](https://github.com/plam4o4o-source) |

Every signing request is approved manually by an approver. All team members use
multi-factor authentication for GitHub and SimplySign. External contributions are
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
