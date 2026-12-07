# Accountable MVP

## Run locally

Install Node.js 24 or later, npm, and uv. Install Google Chrome for the browser tests.
From the repository root, run these commands once with an internet connection.

```sh
npm ci
uv sync --frozen
```

uv installs the required Python 3.12 interpreter when needed. Start the app with
`npm run dev`, open [Accountable](http://127.0.0.1:5173), and press Ctrl+C in the
terminal to stop both local servers. After setup the app can start and save changes
offline. FastAPI uses port 8000 and Vite uses port 5173 on loopback.

The first start creates `data/accountable.db` with examples relative to the local
date. Later starts preserve changes, including emptied tables. To **replace all saved
records** with fresh examples, stop the app, run `npm run seed`, then restart.
Back up the database file with the app stopped if you want to keep your current data.

Run `npm test` for pytest, Vitest and Chrome. The tests create disposable databases
and start their own servers. `npm run build` checks TypeScript and builds the frontend.

## Implementation and verification

### Review fixes · 2026-12-07

- New records receive fresh IDs even after a deletion or sample reset. The API requires the current deletion preview and rechecks the record, its relationships and its timeline before deleting. A test upgraded a database created by the previous branch revision and verified the complete CRM snapshot, including a saved edit.
- Record and activity forms submit only changed values. A two-tab Chrome test closed a deal as Lost, renamed it from an older form, and verified its close date and stage history after reload. The pipeline test now drops into the visible gap between two cards and checks the saved position.
- Vite disables cross-origin access to the API proxy. FastAPI checks the loopback hostname and the origin of browser writes, including follow-up completion. Same-origin requests continue to work on custom local ports.
- Startup protects the local SQLite database and its transaction files. On macOS and Linux the app uses owner-only permissions for its data directory and files. On Windows it sets a user-specific access control list. If you set `ACCOUNTABLE_DB` on Windows, use a private directory or give Accountable a new directory to create.

On macOS, `npm test` passed 38 backend, 22 frontend and 7 Chrome tests. The Windows-specific permissions test is skipped on macOS. The production build passed.

### Original MVP implementation

1. The local launcher, SQLite schema, first-run examples, reset and isolated test
   database are in place. Startup and persistence tests passed, including reopening
   an emptied table.
2. The JSON API owns linked deletions, deal ordering, stage history, close dates,
   activities and reports. All 28 backend tests passed before wiring the screens.
3. Organizations, Contacts and Deals support search, sorting, relationship links,
   create/edit/delete, deletion previews and timeline editing. A changed deletion
   impact is shown for review. The Chrome record journey created a name-and-phone
   lead, assigned it to a deal, and cleared both organization blockers before deletion.
4. The six-column pipeline supports in-column reordering and cross-column drops,
   including empty destinations. Board previews update totals immediately. Failed writes
   restore saved data. Chrome verified exact order after refresh, manual percentages,
   a read-only stage event, Lost reopening, and reordering within Won.
5. The dashboard groups open follow-ups, preserves completed activities in history,
   charts wins by actual close month and shows pipeline and reached-stage values.
   The browser tests followed a task through two local midnights and closed a
   November forecast in December. Opening a January opportunity preserved December's win.

### Packaged experience

On 2026-12-07, `npm test` passed all 55 tests on macOS (28 pytest, 21 Vitest
and 6 Playwright tests in installed Google Chrome). `npm run build` passed the
TypeScript check and Vite production build. The isolated Chrome restart test
also passed three consecutive runs.

| Environment | Checks performed |
| --- | --- |
| macOS, Apple Silicon | Clean `npm ci` and `uv sync --frozen` with Node 26.13.1 and Python 3.12.12. Started with offline package managers and external browser requests blocked. Installed Google Chrome 158 rendered all five sections with local fonts and charts. |
| Linux, Debian Bookworm ARM64 container | Completed the locked npm and uv setup, then disconnected the container from its external network. Verified loopback startup, seeded API data, frontend code, local fonts and chart assets. An edit survived a process restart and `npm run seed` restored the examples. All 28 pytest and 21 Vitest cases passed on Linux. The offline production build succeeded. |
| Windows | The [Windows verification job](../.github/workflows/windows.yml) runs locked setup, the test suites (including offline startup in Chrome), and the build on a native runner. Its workflow passed local syntax validation. A native run is pending. |

Inspected all five sections at 1120 × 800 and 1600 × 980 in Chrome, including
record detail pages, forms and blocker lists. The monthly line points align with
the corresponding count bars. The board scrolls horizontally at 1120 pixels
and fits all six columns at 1600. The visual walkthrough completed with zero
browser console errors or external requests.

The Chrome journeys use temporary SQLite databases and loopback ports. They cover
offline persistence and reset, newly empty tables, linked-record deletion,
follow-up completion, real drag gestures and the December close.

The root `npm test` command ran all 55 tests successfully after the runner was
updated to continue after a failed suite. An isolated check simulated a failure
in each suite in turn. In all three cases, all suites ran and `npm test` exited
with status 1.

## Project references

The Week 1 Day 3 intent, specification, implementation plan and review policy
are in `community_contributions/zackyang077/`. They were merged into this fork’s
`main` in [pull request #1](https://github.com/zackyang077/accountable/pull/1).

The MVP intent interview is complete. All six decisions are reflected in the
product requirements and success criteria in `docs/intent.md`.

The [MVP specification](spec.md) covers the five screens, sales calculations,
record relationships, local operation and acceptance checks. Its opening section
lists four proposed defaults for product review.

The [MVP implementation plan](plan.md) maps the build into six phases and lists
the unit tests, Chrome end-to-end journeys and visual checks for acceptance.

The project skill `$brand` applies `docs/BRAND.md` to Accountable UI design,
implementation, and review. It lives in `.agents/skills/brand/SKILL.md`.

## Dashboard and pipeline mockups

The selected design is **Daybook**. Playwright compared the running app and
[Daybook](mockups/daybook.html) in Google Chrome at 1600 × 925 and 1120 × 800.
The sidebar, page header, follow-up panel, monthly chart panel and board summary
matched the reference in position and size at both widths. Six stage columns
fit on the desktop. At laptop width the board scrolls horizontally and each
column keeps its Add deal button in view while its cards scroll.

| Screen | Desktop before | Daybook and finished app | Finished desktop | Finished laptop |
| --- | --- | --- | --- | --- |
| Dashboard | [Before](ui-check/dashboard-before.png) | [Comparison](ui-check/dashboard-comparison.png) | [1600 px](ui-check/dashboard-desktop.png) | [1120 px](ui-check/dashboard-laptop.png) |
| Pipeline | [Before](ui-check/pipeline-before.png) | [Comparison](ui-check/pipeline-comparison.png) | [1600 px](ui-check/pipeline-desktop.png) | [1120 px](ui-check/pipeline-laptop.png) |

The live screenshots use the app’s local records, which give USD 81,500 in
expected revenue. Daybook’s example gives USD 90,000. The calendar dots and
stage shares in the app update with the underlying records. The monthly chart
labels every win count, including zero. After the visual fixes, `npm test`
passed all 55 tests and `npm run build` passed.

Open any HTML file below directly in a browser. Use the left navigation to switch
between Dashboard and Pipeline. The three designs share a December 7, 2026 sample
with USD 200,000 in open deals and USD 90,000 in expected revenue. Reloading a
mockup restores the sample so the designs can be compared again.

| HTML mockup | Design | Playwright screenshots |
| --- | --- | --- |
| [Daybook](mockups/daybook.html) | Follow-up calendar and compact stage labels | [Dashboard](mockups/daybook-dashboard.png) · [Pipeline](mockups/daybook-pipeline.png) |
| [Signal](mockups/signal.html) | Recent-record shortcuts and a grid showing the expected share of open value | [Dashboard](mockups/signal-dashboard.png) · [Pipeline](mockups/signal-pipeline.png) |
| [Folio](mockups/folio.html) | Narrow navigation and a radial view of open value by stage | [Dashboard](mockups/folio-dashboard.png) · [Pipeline](mockups/folio-pipeline.png) |

Verified all three in Chrome with Playwright offline, including local fonts,
follow-up completion, opening linked records, adding and moving a deal, and
recalculated totals. All six stages fit at 1,600 pixels and scroll horizontally
at 1,120 pixels.

## Repository and browser setup

The local `main` branch tracks `upstream/main` in Ed Donner’s course repository.
By default, `git push` targets `origin` at `git@github.com:zackyang077/accountable.git`.

Playwright MCP is configured for this project in `.codex/config.toml`.
Start a new Codex session in this repository and run `/mcp` to see the
`playwright` server. A browser smoke check opened a test page and read its title.
