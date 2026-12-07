Application development has not yet started.

The MVP intent interview is complete. All six decisions are reflected in the
product requirements and success criteria in `docs/intent.md`.

The [MVP specification](spec.md) covers the five screens, sales calculations,
record relationships, local operation and acceptance checks. Its opening section
lists four proposed defaults for product review.

The project skill `$brand` applies `docs/BRAND.md` to Accountable UI design,
implementation, and review. It lives in `.agents/skills/brand/SKILL.md`.

The local `main` branch tracks `upstream/main` in Ed Donner’s course repository.
By default, `git push` targets `origin` at `git@github.com:zackyang077/accountable.git`.

Playwright MCP is configured for this project in `.codex/config.toml`.
Start a new Codex session in this repository and run `/mcp` to see the
`playwright` server. A browser smoke check opened a test page and read its title.
