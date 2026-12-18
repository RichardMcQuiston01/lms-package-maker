# @richardmcquiston01/lms-package-maker

- Author: [Richard McQuiston](mailto:richard.mcquiston@gmail.com)
- Website: https://richardmcquiston.com/

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/P1V529Z7ZP)

## Table of Contents

| [Overview](#overview) | [Getting Started](#getting-started) | [Buy Me a Coffee](#buy-me-a-coffee) | [License](#license) | [Copyright](#copyright) |

## Overview

Generate LMS compatible learning content with the ability to export into as many formats as possible(SCORM, xAPI, LTI, etc.). Available via a Web Application, Docker container, or Electron application.

Author content once and export it as an HTML5 package that any LMS can import: SCORM 1.2, SCORM 2004, xAPI, cmi5, AICC, or plain HTML5. Packages are verified against [reactive-lms](https://github.com/RichardMcQuiston01/reactive-lms) so both projects improve together.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the design and [ROADMAP.md](ROADMAP.md) for milestones.

[Back to Top](#table-of-contents)

## Getting Started

### Prerequisites

- [Bun](https://bun.sh) 1.4+ (workspaces, tests)
- Node.js 22+
- PostgreSQL 16+ (Prisma) for the web app and Docker; the [desktop app](#desktop-app) needs no database

### Installation

```bash
bun install
cp apps/web/.env.example apps/web/.env
```

### Packages

Each package under `packages/` is built to be published on its own (ESM, typed, `exports` map). They are marked `private` until a release is cut; remove that flag to publish.

| Package | Purpose |
| --- | --- |
| `identity` | The `IdentityProvider` contract, plus `header` and `single-user` providers |
| `model` | Course Model types and validation |
| `runtime` | Browser runtime: SCORM 1.2 API, SCORM 2004 API, xAPI (LRS) or `postMessage` to the host |
| `player` | Static course player generated from a Course Model |
| `exporters` | `Exporter` interface and deterministic zip |
| `exporter-html5` | Plain HTML5 package |
| `exporter-scorm12` | SCORM 1.2 package, with the SCORM 1.2 schema files (see `schemas/NOTICE.md` for origin and license) |
| `exporter-xapi` | xAPI (TinCan) package with `tincan.xml` |
| `exporter-aicc` | AICC package: `course.crs`, `.au`, `.des`, `.cst` |
| `exporter-cmi5` | cmi5 package with `cmi5.xml` (checked against the cmi5 course structure schema; see `schemas/NOTICE.md`) |
| `exporter-scorm2004` | SCORM 2004 4th Edition package, with the content packaging, ADL and simple sequencing schema files (see `schemas/NOTICE.md`) |

The browser scripts are bundled from source into `*.generated.ts` files (`bun run build:bundles`); a test fails if they are stale.

### Conformance tests

`packages/conformance` runs exported packages against a pinned [reactive-lms](https://github.com/RichardMcQuiston01/reactive-lms) commit (`packages/conformance/reactive-lms.json`): its package detection and manifest parser, its real SCORM 1.2 `CmiStore` as `window.API` in Chromium, and its HTML5 `postMessage` mapper. reactive-lms reads SCORM 2004 manifests but has no `API_1484_11` yet, so the SCORM 2004 runtime is checked in Chromium against a strict stand-in host (`packages/conformance/src/scorm2004Host.ts`) that enforces the SCORM 2004 call order, value ranges and `session_time` format. reactive-lms has no AICC support at all and detects `tincan.xml` packages but has no LRS, so the xAPI runtime is checked against a stand-in LRS (`packages/conformance/src/standInLrs.ts`), a real local HTTP server that checks the version header, authorization, statement shape, State API parameters and the CORS preflight. The cmi5 runtime is checked against a stand-in cmi5 LMS (`packages/conformance/src/standInCmi5Lms.ts`) that adds the one-time `fetch` address, `LMS.LaunchData`, and the cmi5 verb, ordering, result, duration, category and launch-mode rules. The AICC runtime is checked against a stand-in AICC LMS (`packages/conformance/src/standInAiccLms.ts`) that answers GetParam in the AICC layout and checks every PutParam against the AICC data model.

```bash
bun run conformance:fetch   # clone the pinned commit into .cache/ and install it
bun run conformance:browser # install the Chromium that the pinned Playwright expects
bun run test                # conformance tests skip locally if the checkout is missing
```

On CI (`CI` set) a missing checkout fails the run. To move the pin, change the commit in `reactive-lms.json`, run `conformance:fetch`, and make the tests pass.

### Browser tests

`packages/e2e` drives the built web app in Chromium: sign-up, authoring, media upload, a quiz, preview, SCORM and HTML5 export and sign-out with built-in accounts, plus header mode (including a forged header and the proxy secret) and single-user mode. They start `next start` themselves, so build first and give them a migrated database:

```bash
bun run build:web
DATABASE_URL=postgresql://... bun run test   # skipped locally if the build or DATABASE_URL is missing; a failure on CI
```

### Docker

```bash
cp .env.example .env   # set AUTH_SECRET (openssl rand -base64 48) and POSTGRES_PASSWORD
docker compose up --build
```

Open http://localhost:3000. The image runs the Next standalone server as a non-root user, applies migrations on start (set `SKIP_MIGRATIONS=true` to skip), keeps uploads and exports in the `/data` volume and answers `/api/health`. It reads the same settings as the app (`DATABASE_URL`, `AUTH_SECRET`, `IDENTITY_PROVIDER`, ...). Instead of `DATABASE_URL` you can give `DATABASE_HOST`, `DATABASE_USER`, `DATABASE_PASSWORD`, `DATABASE_NAME` (and `DATABASE_PORT`); the entrypoint builds the URL and encodes the password, which is what compose does. For `header` or `single-user` identity, pass those variables to the `app` service.

### Usage

```bash
bun run test        # unit tests
bun run typecheck   # packages and web app
cd apps/web && bunx prisma migrate dev && bun run dev
```

Open http://localhost:3000 and create a course (blank, or from a template). The settings on the left are an accordion: one section open at a time (Pages, Theme, Completion, Media, Sequencing, Accessibility, ...), so there is less scrolling. The right side has **Edit** and **Preview** tabs, and the preview can be collapsed to the right edge of the window. When you are ready, pick a format in the **Export format** list (SCORM 1.2, SCORM 2004, xAPI, cmi5, AICC or HTML5) and press **Export**. Exports are also kept under `LMS_DATA_DIR`.

The database tests need `DATABASE_URL` pointing at a migrated PostgreSQL database; without it they are skipped locally, and CI provides one.

### Desktop app

An Electron app runs the editor on your own computer with no database and no sign-in. Courses are kept as plain files in the app's data folder (`LMS_STORAGE=files`), and the built-in server only answers to `127.0.0.1`/`localhost` on its own port (`LMS_ALLOWED_HOSTS`).

```bash
bun run desktop        # build everything and start the app
bun run desktop:dist   # build a Windows installer into apps/desktop/release
```

- **Data.** Courses, media and exports live in the app's `data` folder inside the per-user application data folder (on Windows, `%APPDATA%`), so uninstalling the app leaves your courses in place.
- **Installer.** The "Desktop installer" workflow builds the Windows installer on a Windows runner; download it from the workflow run's artifacts (it also runs for tags starting with `v`). It is **not code signed**, so Windows SmartScreen will warn before running it. The last installer page has a checked "Donate" box that opens the Ko-fi page when you click Finish.
- **Not yet checked.** The installer has not been run on a real Windows machine, and the app has only been run on Linux here.
- **Settings.** The app sets `LMS_STORAGE=files`, `IDENTITY_PROVIDER=single-user` and `LMS_ALLOWED_HOSTS` itself; a `DATABASE_URL` in your environment is ignored.

### Visual page editor

Each page opens in a visual editor ([Tiptap](https://tiptap.dev), MIT): paragraph and heading styles, bold, italic, underline, highlight, code, sub- and superscript, lists, quotes, code blocks, rules, links, tables and undo/redo. The **HTML** button switches to the raw HTML and back. What the editor offers is what the server keeps when a page is saved: headings start at "Heading 1" = `<h3>` because the page title is the `<h2>`, and there is no strike-through.

- Uploaded images, audio and video show as real images and players while you edit; the page keeps `src="media:<id>"`. Select an image to edit its description.
- A page that uses markup the visual editor cannot hold (`<div>`, `<span>`, `<figure>`, `<dl>`, ...) opens in the HTML view and says why. Choosing the visual view then warns that the markup would be removed, and only goes ahead if you confirm.
- The toolbar follows the WAI-ARIA toolbar pattern: one Tab stop (the control used last), Left/Right/Home/End move between controls (wrapping, skipping disabled ones), Space or Enter presses and leaves focus on the button so several can be pressed in a row, and Escape returns to the text. Buttons are labelled and report their state (`aria-pressed`). Formatting with the mouse keeps the caret in the text.

### Quizzes

Add questions to any page in the editor (a page with questions becomes a quiz page). A question has one right answer or several, is worth 1 to 100 points, and can show an explanation after the learner answers. Pick how the course finishes under Completion:

- **Every page viewed** (default): questions are practice. The score is still reported.
- **Quiz passed**: set a pass mark in percent. Each time the learner has answered every question, the package reports that attempt as it happened: its score (0 to 100, `cmi.core.score.*`) and *passed* or *failed*. Learners can press Try again, and every completed attempt is reported, including a worse one after a pass. The package never decides which attempt counts; the system that records the data does. If you want the best attempt, implement that where results are stored. The SCORM manifest declares the pass mark (`adlcp:masteryscore`).

Scoring is exact: a pick-several question is right only when the learner picks exactly the right set, with no partial credit. Answers, the latest score and visited pages are saved in the LMS's suspend data, so learners resume where they left off.

The right answers travel inside the package so it can mark answers without a server, which is how SCORM 1.2 content works. A determined learner can read them in the page source; use an LMS-side assessment if that matters.

### SCORM 2004

The SCORM 2004 (4th Edition) export has the same single-SCO shape as SCORM 1.2: the player handles pages and quizzes, and the package reports through `API_1484_11`:

- Status is sent as `cmi.completion_status` and `cmi.success_status`. A pass sets both *completed* and *passed*; a fail sets *failed* and leaves completion *incomplete*, so the learner can retry. Every attempt is reported, as in SCORM 1.2.
- Scores go to `cmi.score.raw`, `min`, `max` and `scaled`; progress goes to `cmi.progress_measure`; `session_time` is an ISO 8601 duration.
- A pass mark is declared as the primary objective's minimum normalized measure (`imsss:minNormalizedMeasure`), the counterpart of `adlcp:masteryscore`. Success is then also derived from the scaled score by the LMS.
- **By default no sequencing or navigation rules are used.** The whole course is one SCO and pages are navigated inside the player.

#### Sequencing: one SCO per module

In the editor's *Sequencing (SCORM 2004)* panel you can instead deliver each module as its own SCO (`module-1.html`, `module-2.html`, ...), sharing one set of player files, with one of three rules for moving between them. Only the SCORM 2004 export uses this; the other formats still deliver one unit.

| Setting | What the manifest says |
| --- | --- |
| Any order | `choice` and `flow` on: the learner picks any module from the LMS contents list |
| In order | `choice` off, `flow` on: modules follow one another through the LMS Continue and Previous buttons |
| Locked until complete | `choice` and `flow` on, plus a *stop forward traversal while not opened yet or not completed* rule on every module but the last, so the LMS contents list will not let the learner choose a module past an incomplete one |

- Each module reports its own status, score, location and suspend data, so a learner resumes inside the module they left. The module page shows only that module's pages.
- **Completion rule.** With *complete when every page has been viewed*, a module completes when its pages have all been viewed and the course completes when every module has (the LMS's default rollup). With *pass the quiz*, a module that has questions completes by passing them **at the course's pass mark**, so every quiz module must be passed; a module without questions completes by being viewed. A failed quiz leaves that module incomplete, which keeps the next module locked in *Locked until complete*.
- **Course score.** With a pass mark, the course (the organization) carries it as its minimum normalized measure and each module's score rolls up weighted by its share of the course's points, so the course score is the points-weighted average of the module scores. Modules without questions weigh nothing.
- **Status.** The manifest validates against the SCORM 2004 schemas, and the module pages are tested against the stand-in SCORM 2004 host. *Any order*, *In order* and *Locked until complete* were tried on SCORM Cloud (SCORM 2004): modules were delivered one by one, each reported its own status and score, the LMS's Next and Previous buttons moved between them, and *In order* and *Any order* behaved as described. **Known limit of *Locked until complete*:** on SCORM Cloud the rule stops the contents list from choosing a module past an incomplete one, but the LMS's own **Next button still moves forward** from an incomplete module, because the standard applies *stop forward traversal* to choosing a module, not to Continue. How other LMSs treat it has not been tried, and how an LMS draws its own Continue, Previous and contents controls is up to the LMS. Do not rely on *Locked until complete* to stop a learner who uses Next.

If an LMS offers both `API` and `API_1484_11`, each package uses the one it was built for.

### xAPI

The xAPI (TinCan) export is a `tincan.xml` plus the player. Import it into an LRS or LMS that launches TinCan packages. The LRS opens `index.html` with the standard launch parameters (`endpoint`, `auth`, `actor`, `registration`) and the package talks to it directly from the browser:

- Statements: `initialized`, `scored` (when a quiz is marked), `completed`, `passed`, `failed` (each with `result.score` when there is one) and `terminated` (with `result.duration`). The course Activity id is `urn:lms-package-maker:course:<course id>`, the same on every export. As with SCORM, every quiz attempt is reported as it happened.
- Saved progress (page, answers, status) lives in the LRS State API under the state id `lms-package-maker.state`, so a learner resumes.
- The LRS must allow cross-origin requests from where the package is hosted (CORS) with the `Authorization`, `Content-Type` and `X-Experience-API-Version` headers.
- Opened without launch parameters (a preview, or from disk) the package runs on its own and sends nothing. A broken launch (an `endpoint` without an `actor`, or an LRS that refuses the request) is shown at the top of the page; the course still works.
- Not included: statements per page or per question, cmi5 (a separate export), and the TinCan XML schema (`tincan.xsd`), whose origin and license I could not confirm, so `tincan.xml` is checked for well-formedness only.

### cmi5

The cmi5 export is a `cmi5.xml` (one course with one assignable unit, AU) plus the player. A cmi5 LMS launches the AU with `endpoint`, `fetch`, `actor`, `registration` and `activityId`; the package then POSTs to the one-time `fetch` address for its token, reads `LMS.LaunchData` and the learner preferences, and sends statements built from the LMS's context template. A course that finishes by viewing every page is `moveOn="Completed"`; one that finishes by passing the quiz is `moveOn="Passed"` with the pass mark as `masteryScore`.

cmi5 is stricter than SCORM or plain xAPI, so it differs from the other exports in what it can report:

- `initialized` first and `terminated` last, with durations; `completed`, `passed` and `failed` carry the moveOn category, and `passed`/`failed` the mastery score. A `passed` or `completed` is sent once per registration, and a `failed` never follows a `passed`.
- **Only one of `passed` or `failed` per session.** Every quiz attempt is still on record, as a `scored` statement with its score, but the cmi5 result is `passed` the first time the learner passes (sent at once), otherwise `failed` for the most recent attempt when the session ends. If the window is closed without the page ending cleanly, a pending `failed` is not sent.
- In `Browse` and `Review` launch modes only `initialized` and `terminated` are sent. The "Exit course" button goes to the LMS's `returnURL` when it gave one; closing the window ends the session too.
- If the score and the `masteryScore` the LMS gave disagree, the LMS's mastery score decides between `passed` and `failed`.
- Not included: the learner's language and audio preferences are read but not used, there are no statements per page or question, and a course is one AU (no blocks or objectives).

### AICC

The AICC export is the four course description files (`course.crs`, `.au`, `.des`, `.cst`, level 1, one assignable unit) beside the player. An AICC LMS launches `index.html` with `AICC_SID` and `AICC_URL`, and the package speaks HACP (the HTTP AICC Communication Protocol) to that address:

- **Start:** `GetParam` reads the learner's location, status, suspend data and mastery score.
- **During:** `PutParam` sends `Lesson_Location`, `Lesson_Status` (`Incomplete`, `Completed`, `Passed`, `Failed`), `Score=raw,max,min`, `Time=HH:MM:SS` and the suspend data under `[Core_Lesson]`, each time something changes.
- **End:** a last `PutParam` (an unfinished attempt says `Incomplete,Suspend`), then `ExitAU`.
- **Every quiz attempt is reported as it happened.** AICC keeps one status and one score, so a later worse attempt replaces an earlier pass; the LMS decides what counts.
- A quiz course carries its pass mark as `mastery_score` (0 to 100) in the `.au` file.
- The browser POSTs to `AICC_URL` and reads the answer, so the LMS must allow that cross-origin request (CORS) or serve the package from its own address.
- Not included: the optional `.ort`, `.pre` and `.cmp` files, blocks, and `PutComments`, `PutObjectives`, `PutInteractions`, `PutPath` and `PutPerformance`. The LMS's `Mastery_Score` is read but not used.
- **Written from public descriptions and sample implementations, not from the AICC CMI001 document.** The exit-flag syntax, the `Score` field order and the `version` value (3.5) are the parts most worth checking against your LMS.
- **Checked on SCORM Cloud (AICC).** Both a view-all course and a quiz course imported, launched and reported correctly: a view-all course finished as `complete`; a quiz course showed `passed` at 100%, `failed` at 40% with an 80% pass mark, resumed at the page the learner left, and the Exit course button ended the session. That covers the file layout, the status words, `Score`, `Time`, the unfinished-exit flag and `mastery_score` on one real LMS. Other AICC LMSs have not been tried.

### Exit course

SCORM 1.2, SCORM 2004, xAPI, cmi5 and AICC packages have an **Exit course** button. It ends the session on purpose: the standard's own final save and exit call (`LMSFinish`, `Terminate`, a `terminated` statement, or `PutParam` then `ExitAU`), waiting until requests still in flight have been sent. It then closes the window if the LMS opened it with a script, because browsers refuse to close any other window; otherwise the page says "The session has ended. You can close this window." In cmi5 it goes to the LMS's `returnURL` instead when one was given. Closing the window without the button still ends the session, and pressing the button first means it ends only once. If the LMS refuses the final calls, the page says the session could not be ended cleanly and the button stays usable to try again.

The plain HTML5 export has no button, because it lives inside someone else's page (the host decides what happens to the frame), and the editor preview has none either. A content button is ordinary SCORM, xAPI and AICC practice, but I have not checked it against the text of each specification: it only calls the exit calls those standards already require at the end of a session.

### Templates and themes

A new course starts from a template chosen in the New course form: a blank course, a lesson with a quiz, compliance training (locked sequencing, SCORM 2004) or an onboarding guide. Templates are ordinary course content with placeholder text to replace; each is tested to be valid and free of accessibility errors.

A course can also have a theme (the Theme panel in the editor): one of five colour presets (Blue, Ocean, Forest, Plum, High contrast) and one of three fonts (clean sans-serif, classic serif, wide and open). Fonts are system fonts, so a package still makes no external requests. Presets only, no free colour picker, so every colour pair is known to meet WCAG 2.2 AA contrast in light and dark mode: the model tests check each pair, and the axe-core audit runs against every preset. The theme is part of the course, so every export (HTML5, SCORM, xAPI, cmi5, AICC) looks the same.

### Accessibility

Two kinds of check target WCAG 2.2 level A and AA:

- **The editor's Accessibility panel** reads each page's HTML and lists what it can see: images without alternative text (an empty `alt=""` is accepted for decoration), links with no text or only "here" or "read more", empty headings and skipped heading levels, tables without header cells, autoplaying media, duplicate page titles and an invalid course language. Each item names the page, the WCAG success criterion and how to fix it, with a button that opens the page. It also warns that video needs captions and audio a transcript, because the editor cannot attach caption tracks yet and so cannot check them: put a transcript in the page text. *Errors* are definite failures; *warnings* need a person's judgment.
- **The generated player** is audited with [axe-core](https://github.com/dequelabs/axe-core) in Chromium (`packages/conformance/src/accessibility.browser.test.ts`) in light and dark mode, at 1280 and 320 pixels wide, on a text page, a page with a table and an image, a quiz before answering and after right and wrong answers. The player has a main landmark, a skip link, a labelled contents list, explicit light and dark colours that meet AA contrast, visible focus, and quiz feedback in live regions that screen readers announce.

What this does **not** show: automated checks find only part of what WCAG asks for, and nobody has tested the player with a screen reader or switch device yet. So the packages are built to meet WCAG 2.2 AA, but conformance is not claimed. The editor's own interface is not covered by these checks.

### Media

Upload PNG, JPEG, GIF, WebP images, MP3, WAV, OGG, M4A audio and MP4, WebM video from the editor's Media panel, then press Insert to put the file into the open page. Files are kept through [storage-adapters](https://github.com/RichardMcQuiston01/storage-adapters) under `LMS_DATA_DIR`. Pages refer to a file as `src="media:<id>"`; exports copy the files into the package under `media/`, rewrite the links to those paths and list the files in the SCORM manifest.

- The type comes from the file's first bytes, not its name. SVG is refused because it can carry script.
- The limit is 25 MB per file and 100 files per course. The storage adapters hold text values, so bytes are stored as base64 (about a third larger) and read whole into memory; larger video needs a binary-capable store.
- A file that a page still uses cannot be deleted. Audio and video can only use uploaded files, not outside addresses.
- Preview plays audio and video but cannot seek, because the preview route does not support range requests yet.

### Identity

The app asks one question of whatever signs people in: *who is this request from?* The answer comes from an **identity provider**, chosen with `IDENTITY_PROVIDER`:

| Provider | Use it when | Settings |
| --- | --- | --- |
| `builtin` (default) | You run the app on its own and want simple email and password accounts | `ALLOW_SIGN_UP` |
| `header` | A login proxy (oauth2-proxy, Authelia, an SSO ingress, ...) in front of the app already authenticates people | `IDENTITY_PROXY_SECRET` (required), `IDENTITY_USER_HEADER`, `IDENTITY_NAME_HEADER`, `IDENTITY_EMAIL_HEADER`, `IDENTITY_SECRET_HEADER`, `IDENTITY_SIGN_IN_URL`, `IDENTITY_SIGN_OUT_URL` |
| `single-user` | One person runs the app on their own machine (the desktop app uses it) | `SINGLE_USER_NAME`; in production also `IDENTITY_SINGLE_USER_ACKNOWLEDGED=true` |

Courses belong to the id the provider returns. The app never looks inside an id, so a host can use whatever it already has; it only checks that the id is 1 to 255 characters without control characters. With any provider other than `builtin`, the app's own sign-in, sign-up and sign-out pages and routes are off (they answer 404).

**`header` mode is only safe when the app can be reached through the proxy alone.** Anyone who can reach the app directly could send the user header themselves, so the proxy must also send the shared secret (`IDENTITY_SECRET_HEADER`, default `x-identity-proxy-secret`); a request without it is treated as signed out. The app refuses to start in `header` mode without a secret.

**Bring your own login.** The contract is the small package [`@richardmcquiston01/lms-package-maker-identity`](packages/identity): implement `IdentityProvider` (`identify({ headers })` returns the person, nobody, or an error) and pass it where the app builds its services (`apps/web/lib/identity/fromEnvironment.ts`). The same package holds the `header` and `single-user` providers.

Account management beyond signing in (password reset, email verification, sharing, an admin screen) is **out of scope on purpose**: use a provider that already does it.

#### Built-in accounts

Sign in with an email and password (scrypt-hashed). The first account is created from the sign-up page and takes over any courses made before sign-in existed. After that sign-up is closed unless `ALLOW_SIGN_UP=true`. Sessions last 14 days in an HttpOnly, SameSite=Lax cookie, repeated failed sign-ins are rate limited (per server process), and state-changing requests from other sites are refused (for every provider).

In production set `AUTH_SECRET` (at least 32 random characters, `openssl rand -base64 48`), which signs the short-lived preview links for every provider, and serve the app over HTTPS so the cookie is marked `Secure`.

Stack: Next.js, Prisma, TailwindCSS. Stored files use [storage-adapters](https://github.com/RichardMcQuiston01/storage-adapters) and errors go through [error-log-adapter](https://github.com/RichardMcQuiston01/error-log-adapter), so both sinks can be swapped without changing application code.

### Examples

[Back to Top](#table-of-contents)

## Buy Me a Coffee

If this app, code, or repository has helped you or someone you know, please consider donating. I appreciate any help to offset the costs of development and/or AI Credits.

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/P1V529Z7ZP)

[Back to Top](#table-of-contents)

## License

Apache 2

[Back to Top](#table-of-contents)

## Copyright

(c)2026 Richard McQuiston. All rights reserved.

[Back to Top](#table-of-contents)
