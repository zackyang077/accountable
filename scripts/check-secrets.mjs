import { execFileSync } from "node:child_process";
import { copyFileSync, lstatSync, mkdirSync, mkdtempSync, readlinkSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { ROOT, runSync } from "./setup.mjs";

function scan(label, ...args) {
  console.log(`Gitleaks — ${label}`);
  const result = runSync("gitleaks", [...args, "--redact", "--no-banner", "--verbose"]);
  if (result.error?.code === "ENOENT") throw new Error("Install the Gitleaks CLI and add it to PATH.");
  if (result.error) throw result.error;
  if (result.status !== 0) process.exitCode = 1;
}

// Directory mode doesn't consult Git's ignore rules. Give it the same paths
// Git would commit, including new files, using their current on-disk contents.
function copyWorkingTree(destination) {
  const paths = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--deduplicate"], {
    cwd: ROOT,
    encoding: "utf8",
  });
  // Git can still list tracked children after a directory becomes a symlink.
  // Check each parent without following the link into an unrelated directory.
  const directories = new Map([[ROOT, true]]);
  function isWorkingDirectory(folder) {
    if (!directories.has(folder)) {
      const inside =
        isWorkingDirectory(path.dirname(folder)) && lstatSync(folder, { throwIfNoEntry: false })?.isDirectory();
      directories.set(folder, Boolean(inside));
    }
    return directories.get(folder);
  }
  for (const file of paths.split("\0").filter(Boolean)) {
    const source = path.join(ROOT, file);
    if (!isWorkingDirectory(path.dirname(source))) continue;
    const stat = lstatSync(source, { throwIfNoEntry: false });
    if (!stat || !(stat.isFile() || stat.isSymbolicLink())) continue;
    const target = path.join(destination, file);
    mkdirSync(path.dirname(target), { recursive: true });
    // Git stores the link text. Its target can live outside the repository.
    if (stat.isSymbolicLink()) writeFileSync(target, readlinkSync(source));
    else copyFileSync(source, target);
  }
}

scan("Git history", "git", "--log-opts=--all --diff-merges=first-parent", ".");
scan("staged changes", "git", "--pre-commit", "--staged", ".");

const directory = mkdtempSync(path.join(tmpdir(), "accountable-gitleaks-"));
try {
  copyWorkingTree(directory);
  scan("working tree", "dir", directory);
} finally {
  rmSync(directory, { recursive: true, force: true });
}
