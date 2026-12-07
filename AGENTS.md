# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/BRAND.md`: the look, for UI work
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Tests

Run `npm test` from the repository root before marking a code change complete.
It runs the backend tests (pytest), frontend unit tests (Vitest), and end-to-end
tests (Playwright in Google Chrome). All three suites run even if one fails.
The command exits nonzero if any suite fails. Fix failures and rerun `npm test`.
