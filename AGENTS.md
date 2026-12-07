# Accountable

Read [the product specification](docs/spec.md) first. It describes how Accountable works today.

## Working on a change

Each change has a folder at `docs/changes/<branch name>/`. Its `intent.md` explains the problem and intended outcome. Its `plan.md` describes how to implement and verify the change. When reading change documents, read only the folder for the current Git branch.

When a change affects product behavior, update `docs/spec.md` to describe the result. Update [the project status](docs/STATUS.md) when you finish a piece of work.

At Deploy, after the review fixes and before the merge, follow [Improve the harness](docs/IMPROVE.md).

## Project references

- [Technology stack](docs/TECH_STACK.md)
- [Project standards](docs/STANDARDS.md)
- [Brand guide for UI work](.claude/skills/brand/SKILL.md)
- [Local setup and project status](docs/STATUS.md)
- [Review policy](docs/REVIEW.md)

This repository is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`.

## Testing

Run `npm run check` from the project root before calling any work finished, and fix failures until it passes. The full check runs Prettier, ESLint, Ruff, ty, Gitleaks and `npm test`. ESLint and Ruff enforce a maximum cyclomatic complexity of 15 per function. Both unit suites enforce at least 80% coverage.

`npm test` runs the frontend TypeScript check, the backend unit tests (pytest), the frontend unit tests (Vitest) and the end-to-end tests (Playwright). It ends with a summary and exits with an error if any layer fails. It uses its own temporary databases and picks the number of end-to-end workers from the machine's cores and memory. `ACCOUNTABLE_TEST_WORKERS=2 npm test` sets it by hand.

Use `npm run check:quick` while editing to run the same checks and coverage thresholds with the Playwright suites omitted. Use `npm run format` to apply Prettier and Ruff formatting. Install the Gitleaks CLI (v8.19 or newer) on your PATH for either check command.

Pytest and Playwright refuse to start on their own, because `npm test` is what sets up those databases.
