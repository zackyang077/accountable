import { test, expect, section, dialog, row, save } from './app';

test('seeded sections, charts and local fonts work offline; saved data survives two starts until reset', async ({ app, page }) => {
  await page.goto(app.url);
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
  await expect(page.locator('.recharts-surface').first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(() =>
    Array.from(document.fonts).filter(font => font.status === 'loaded').map(font => font.family).join(' ')
  );
  expect(fonts).toMatch(/Instrument Sans/i);
  expect(fonts).toMatch(/JetBrains Mono/i);
  const monthly = page.getByRole('region', {name: 'Monthly wins'});
  const counts = await monthly.locator('tbody tr td:last-child').allTextContents();
  const labels = monthly.locator('.won-count-label');
  await expect(labels).toHaveText(counts);
  expect(await labels.evaluateAll(elements => elements.every(element => {
    const label = element.getBoundingClientRect();
    const plot = element.closest('svg')!.getBoundingClientRect();
    return label.height > 0 && label.top >= plot.top && label.bottom <= plot.bottom;
  }))).toBe(true);
  for (const name of ['Organizations', 'Contacts', 'Deals', 'Pipeline']) {
    await section(page, name);
    if (name === 'Pipeline') await expect(page.getByRole('heading', { name: 'Won', exact: true })).toBeVisible();
    else await expect(page.getByRole('row').nth(1)).toBeVisible();
  }

  await section(page, 'Organizations');
  const firstRow = page.getByRole('row').nth(1);
  const original = (await firstRow.getByRole('link').first().innerText()).trim();
  const edited = 'Renamed offline customer';
  await firstRow.getByRole('button', { name: 'Edit', exact: true }).click();
  await dialog(page).getByLabel('Name', { exact: true }).fill(edited);
  await save(page);
  await page.reload();
  await expect(row(page, edited)).toBeVisible();
  await page.goto('about:blank');
  await app.stop();
  await app.start();
  await page.goto(app.url);
  await section(page, 'Organizations');
  await expect(row(page, edited)).toBeVisible();
  await expect(row(page, original)).toHaveCount(0);

  await page.goto('about:blank');
  await app.stop();
  await app.reset();
  await app.start();
  await page.goto(app.url);
  await section(page, 'Organizations');
  await expect(row(page, original)).toBeVisible();
  await expect(row(page, edited)).toHaveCount(0);
});
