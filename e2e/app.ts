import { test as base, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

async function availablePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a loopback TCP port');
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return address.port;
}

async function stopTree(child: ChildProcess) {
  if (!child.pid) return;
  if (process.platform === 'win32') {
    await new Promise<void>((resolve, reject) => {
      const taskkill = spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
      taskkill.on('error', reject);
      taskkill.on('close', () => resolve());
    });
  } else {
    try { process.kill(-child.pid, 'SIGTERM'); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error; }
  }
}

class LocalApp {
  constructor(
    readonly directory: string, readonly webPort: number, readonly apiPort: number,
  ) {}

  readonly logs: string[] = [];
  private server?: ChildProcess;
  get url() { return `http://127.0.0.1:${this.webPort}`; }
  get api() { return `http://127.0.0.1:${this.apiPort}/api`; }

  async clock(isoDateTime: string) {
    const next = join(this.directory, 'clock-next.txt');
    await writeFile(next, isoDateTime);
    await rename(next, join(this.directory, 'clock.txt'));
  }

  private npm(script: 'dev' | 'seed') {
    // Invoking npm's JS entry point preserves paths with spaces on Windows.
    const cli = process.env.npm_execpath;
    const child = cli
      ? spawn(process.execPath, [cli, 'run', script], this.options())
      : spawn(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', script], {
          ...this.options(), shell: process.platform === 'win32',
        });
    const append = (chunk: Buffer) => {
      this.logs.push(chunk.toString());
      if (this.logs.length > 300) this.logs.shift();
    };
    child.stdout?.on('data', append);
    child.stderr?.on('data', append);
    return child;
  }

  private options() {
    return {
      detached: process.platform !== 'win32',
      env: {
        ...process.env,
        ACCOUNTABLE_DB: join(this.directory, 'storage', 'accountable.sqlite3'),
        ACCOUNTABLE_CLOCK_FILE: join(this.directory, 'clock.txt'),
        ACCOUNTABLE_WEB_PORT: String(this.webPort),
        ACCOUNTABLE_API_PORT: String(this.apiPort),
        UV_OFFLINE: '1',
        npm_config_offline: 'true',
      },
    };
  }

  async start() {
    this.server = this.npm('dev');
    let spawnError: Error | undefined;
    this.server.on('error', err => { spawnError = err; });
    for (let i = 0; i < 160; i++) {
      if (spawnError) throw spawnError;
      if (this.server.exitCode !== null) throw new Error(this.logs.join(''));
      try {
        const responses = await Promise.all([fetch(this.url), fetch(`${this.url}/api/health`)]);
        if (responses.every(r => r.ok) && responses[1].headers.get('content-type')?.includes('application/json')) return;
      } catch { /* servers are still starting */ }
      await delay(150);
    }
    throw new Error(`App did not start.\n${this.logs.join('')}`);
  }

  async stop() {
    if (!this.server) return;
    await stopTree(this.server);
    this.server = undefined;
    await expect.poll(async () => {
      const replies = await Promise.allSettled([fetch(this.url), fetch(`${this.api}/health`)]);
      return replies.every(r => r.status === 'rejected');
    }).toBe(true);
  }

  async reset() {
    const child = this.npm('seed');
    await new Promise<void>((resolve, reject) => {
      child.once('error', reject);
      child.once('exit', code => code === 0 ? resolve() : reject(new Error(this.logs.join(''))));
    });
  }
}

export const test = base.extend<{ app: LocalApp; offlineBrowser: void }>({
  app: async ({ page }, use, testInfo) => {
    const directory = await mkdtemp(join(tmpdir(), 'accountable-e2e-'));
    const webPort = await availablePort();
    let apiPort = await availablePort();
    while (apiPort === webPort) apiPort = await availablePort();
    const app = new LocalApp(directory, webPort, apiPort);
    try {
      await app.clock('2026-12-07T10:00:00');
      await app.start();
      await use(app);
    } finally {
      // Unload the browser before shutting down Vite with module requests in flight.
      try {
        if (!page.isClosed()) await page.goto('about:blank');
      } finally {
        await app.stop();
      }
      if (testInfo.status !== testInfo.expectedStatus) {
        await testInfo.attach('server-output', { body: app.logs.join(''), contentType: 'text/plain' });
      }
      await rm(directory, { recursive: true, force: true });
    }
  },
  offlineBrowser: [async ({ page, context }, use) => {
    const errors: string[] = [];
    await context.route(/^https?:/, route => {
      const url = new URL(route.request().url());
      if (['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) return route.continue();
      errors.push(`External request: ${url.href}`);
      return route.abort();
    });
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await use();
    expect(errors, 'browser console, uncaught exceptions and external requests').toEqual([]);
  }, { auto: true }],
});

export { expect };

export async function section(page: Page, name: string) {
  await page.getByRole('navigation').getByRole('link', { name, exact: true }).click();
  await expect(page.getByRole('heading', { name, exact: true }).first()).toBeVisible();
}

export const dialog = (page: Page) => page.getByRole('dialog');
export const row = (page: Page, name: string) =>
  page.getByRole('row').filter({ has: page.getByRole('link', { name, exact: true }) });
export const save = async (page: Page) => {
  await dialog(page).getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
};
export async function addDeal(page: Page, name: string, organization: string, amount: string, date: string, stage?: string) {
  const form = dialog(page);
  await form.getByLabel('Name', { exact: true }).fill(name);
  await form.getByRole('combobox', { name: 'Organization', exact: true }).selectOption({ label: organization });
  if (stage) await form.getByRole('combobox', { name: 'Stage', exact: true }).selectOption({ label: stage });
  await form.getByLabel('Value (USD)', { exact: true }).fill(amount);
  await form.getByLabel('Expected close date', { exact: true }).fill(date);
  await save(page);
}
