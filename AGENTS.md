# Accountable

Read [the product specification](docs/spec.md) first. It describes how Accountable works today.

## Working on a change

Each change has a folder at `docs/changes/<branch name>/`. Its `intent.md` explains the problem and intended outcome. Its `plan.md` describes how to implement and verify the change. When reading change documents, read only the folder for the current Git branch.

When a change affects product behavior, update `docs/spec.md` to describe the result. Update [the project status](docs/STATUS.md) when you finish a piece of work.

## Project references

- [Technology stack](docs/TECH_STACK.md)
- [Project standards](docs/STANDARDS.md)
- [Brand guide for UI work](.claude/skills/brand/SKILL.md)
- [Local setup and project status](docs/STATUS.md)
- [Review policy](docs/REVIEW.md)

This repository is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`.

## Testing

Run `npm test` from the project root before calling any work finished, and fix failures until it passes.

It runs the type check, the backend unit tests (pytest), the frontend unit tests (Vitest) and the end-to-end tests (Playwright), ends with a summary, and exits with an error if any of them failed. It takes about two minutes on 10 cores, and uses its own temporary databases. It picks the number of end-to-end workers from the machine's cores and memory. `ACCOUNTABLE_TEST_WORKERS=2 npm test` sets it by hand.

Pytest and Playwright refuse to start on their own, because `npm test` is what sets up those databases.
