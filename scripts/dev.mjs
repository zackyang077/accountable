// Run both servers as direct children so one Ctrl+C closes the workspace.
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const frontend = join(root, 'frontend');
const require = createRequire(join(frontend, 'package.json'));
const python = join(root, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const apiPort = process.env.ACCOUNTABLE_API_PORT || '8000';
const webPort = process.env.ACCOUNTABLE_WEB_PORT || '5173';
if (!existsSync(python)) {
  console.error('Run uv sync --frozen before starting Accountable.');
  process.exit(1);
}
const children = new Set();
let closing = false;
function stop(code) {
  if (closing) return;
  closing = true;
  process.exitCode = code;
  for (const child of children) child.kill();
}
function launch(command, args, cwd) {
  const child = spawn(command, args, {cwd, stdio: 'inherit'});
  children.add(child);
  child.once('error', error => { console.error(error.message); stop(1); });
  child.once('exit', code => { children.delete(child); stop(code ?? 1); });
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
launch(python, ['-m', 'uvicorn', 'backend.main:app', '--host', '127.0.0.1', '--port', apiPort], root);
const vite = join(dirname(require.resolve('vite/package.json')), 'bin/vite.js');
launch(process.execPath, [vite, '--host', '127.0.0.1', '--port', webPort, '--strictPort'], frontend);
