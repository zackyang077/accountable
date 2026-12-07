import path from "node:path";

import { ROOT, runSync, setup } from "./setup.mjs";

setup();

const bin = (...parts) => path.join(ROOT, "node_modules", ...parts);
const node = process.execPath;
const uv = ["uv", "run", "--no-sync"];
const pythonSources = ["backend", "e2e"]; // The browser suite has a Python socket probe.
const prettier = [node, bin("prettier", "bin", "prettier.cjs")];
const unitOnly = process.argv.includes("--unit");
const format = process.argv.includes("--format");
const checks = format
  ? [
      ["Prettier", ...prettier, "--write", "frontend"],
      ["Ruff format", ...uv, "ruff", "format", ...pythonSources],
    ]
  : [
      ["Prettier", ...prettier, "--check", "frontend"],
      ["ESLint", node, bin("eslint", "bin", "eslint.js"), "--max-warnings=0", "frontend"],
      ["Ruff format", ...uv, "ruff", "format", "--check", ...pythonSources],
      ["Ruff check", ...uv, "ruff", "check", ...pythonSources],
      ["ty", ...uv, "ty", "check", ...pythonSources, "--error-on-warning"],
      ["Gitleaks", node, "scripts/check-secrets.mjs"],
      ["npm test", "npm", "test", ...(unitOnly ? ["--", "--unit"] : [])],
    ];

const failed = [];
for (const [name, command, ...args] of checks) {
  console.log(`\n${name}`);
  const result = runSync(command, args);
  if (result.error) console.error(result.error.message);
  if (result.status !== 0) failed.push(name);
}

if (failed.length) {
  console.error(`\nFailed: ${failed.join(", ")}`);
  process.exitCode = 1;
} else {
  console.log(format ? "\nFormatting complete." : "\nAll checks passed.");
}
