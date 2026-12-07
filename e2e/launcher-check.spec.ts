import { test, expect, section } from './app';
import { clearDeals } from './deal-fixtures';

test('restarting both servers preserves a table the salesperson emptied', async ({ app, page, request }) => {
  await page.goto(app.url);
  await expect(page.getByRole('heading', {name: 'Dashboard', exact: true})).toBeVisible();
  const health = await page.evaluate(async () => (await fetch('/api/health')).json());
  expect(health).toMatchObject({ status: 'ok' });
  const proxy = await request.get(app.url + '/api/health', {
    headers: {Origin: new URL(app.api).origin},
  });
  expect(proxy.ok()).toBe(true);
  expect(proxy.headers()['access-control-allow-origin']).toBeUndefined();
  await clearDeals(request, app.api);
  await page.goto('about:blank');
  await app.stop();
  await app.start();
  await page.goto(app.url);
  const state = await page.evaluate(async () => (await fetch('/api/state')).json());
  await section(page, 'Deals');
  await expect(page.getByText('No deals yet.')).toBeVisible();
  expect(state.deals).toEqual([]);
  expect(state.organizations.length).toBeGreaterThan(0);
});
