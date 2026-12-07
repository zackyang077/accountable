# Implementation and verification

1. Configure Prettier, the recommended TypeScript, React Hooks and accessibility ESLint rules, Ruff and ty. Enforce a complexity limit of 15 per function in both languages.
2. Run Gitleaks on Git history, staged changes and the current contents of tracked and new non-ignored files. This keeps the git-ignored local `.env` outside the working-tree scan. A force-added `.env` is scanned.
3. Measure coverage against the application source in both unit suites. Use the existing isolated test runner for both commands and run Playwright only in the full check.
4. Format the code, resolve diagnostics and exercise uncovered behavior through unit tests. Run `npm run format`, `npm run check:quick` and `npm run check` from the repository root.
