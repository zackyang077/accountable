import { spawnSync } from 'node:child_process';

for (const suite of ['test:backend', 'test:frontend', 'test:e2e']) {
  const result = spawnSync(process.execPath, [process.env.npm_execpath, 'run', suite], {
    stdio: 'inherit',
  });
  if (result.error) console.error(result.error.message);
  if (result.status !== 0) process.exitCode = 1;
}
