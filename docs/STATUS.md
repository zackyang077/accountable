Application development has not yet started.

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
