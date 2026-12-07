import type { Locator, Page } from '@playwright/test';
import { test, expect, section, dialog, row, save, addDeal } from './app';
import { clearDeals, fixtureDeal } from './deal-fixtures';

const column = (page: Page, stage: string) => page.getByRole('region', { name: stage, exact: true });
const card = (page: Page, name: string) => page.locator('[data-deal-id]').filter({ hasText: name });

async function drag(page: Page, from: Locator, target: Locator, position: number | 'gap above') {
  const handle = from.getByRole('button', { name: /drag/i });
  const source = (await handle.count()) ? handle : from;
  await target.scrollIntoViewIfNeeded();
  await source.scrollIntoViewIfNeeded();
  const a = await source.boundingBox();
  const b = await target.boundingBox();
  if (!a || !b) throw new Error('Cannot locate drag source or target');
  const targetY = position === 'gap above' ? await target.evaluate(element => {
    const previous = element.previousElementSibling;
    const top = element.getBoundingClientRect().top;
    if (!previous || previous.getBoundingClientRect().bottom >= top) throw new Error('Expected a gap between the cards');
    return (previous.getBoundingClientRect().bottom + top) / 2;
  }) : b.y + b.height * position;
  const x = a.x + a.width / 2, y = a.y + a.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 12, y, { steps: 3 });
  await page.mouse.move(b.x + b.width / 2, targetY, { steps: 24 });
  await page.mouse.up();
}

async function order(page: Page, stage: string, names: string[]) {
  const cards = column(page, stage).locator('[data-deal-id]');
  await expect(cards).toHaveCount(names.length);
  for (const [index, name] of names.entries()) await expect(cards.nth(index)).toContainText(name);
}

test('real card drops, reordering, closed outcomes and stage history reconcile with the dashboard', async ({ app, page, request }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const org = await clearDeals(request, app.api);
  for (const [name, stage, dollars, probability] of [
    ['Mobile workshop', 'New', 1000, 10], ['Service plan', 'New', 5000, 10],
    ['Design review', 'Proposal', 2000, 50], ['Systems rollout', 'Proposal', 3000, 50],
    ['Prior sale A', 'Won', 100, 100], ['Prior sale B', 'Won', 200, 100],
  ] as const) {
    await fixtureDeal(request, app.api, { name, stage, value_cents: dollars * 100, probability, organization_id: org.id });
  }
  const anchor = 'Mobile workshop';
  const first = 'Design review', last = 'Systems rollout';
  await page.goto(app.url);
  await section(page, 'Deals');
  await expect(row(page, anchor)).toContainText('Late');
  await row(page, anchor).getByRole('button', { name: 'Edit' }).click();
  await dialog(page).getByLabel('Probability (%)', { exact: true }).fill('33');
  await save(page);
  await section(page, 'Pipeline');
  await expect(card(page, anchor)).toContainText('Late');
  await expect(card(page, anchor)).toContainText('33%');
  await drag(page, card(page, anchor), card(page, 'Service plan'), 0.85);
  await order(page, 'New', ['Service plan', anchor]);
  await page.reload();
  await order(page, 'New', ['Service plan', anchor]);
  await expect(card(page, anchor)).toContainText('33%');

  await drag(page, card(page, anchor), card(page, last), 'gap above');
  await order(page, 'Proposal', [first, anchor, last]);
  await expect(card(page, anchor)).toContainText('50%');
  await page.reload();
  await order(page, 'Proposal', [first, anchor, last]);
  await section(page, 'Deals');
  await expect(row(page, anchor)).toContainText('Proposal');
  await expect(row(page, anchor)).toContainText('50%');
  await row(page, anchor).getByRole('link', { name: anchor }).click();
  const event = page.getByRole('listitem').filter({ hasText: 'Moved from New to Proposal' });
  await expect(event).toHaveCount(1);
  await expect(event.getByRole('button')).toHaveCount(0);
  await section(page, 'Dashboard');
  await expect(page.getByText('Moved from New to Proposal', { exact: true })).toBeVisible();
  const open = page.getByRole('region', { name: 'Open pipeline', exact: true });
  await expect(open).toContainText(/Open value\s*USD 11,000/);
  await expect(open).toContainText(/Expected revenue\s*USD 3,500/);
  const shares = open.getByRole('figure', {name: 'Share of open value'});
  await expect(shares.locator('dl')).toContainText(/Proposal\s*55%/);
  const funnel = page.getByRole('region', { name: 'Sales funnel', exact: true });
  await expect(funnel.locator('[data-stage="Qualified"]')).toContainText(/USD 0$/);
  await expect(funnel.locator('[data-stage="Proposal"]')).toContainText(/USD 6,000$/);
  await section(page, 'Pipeline');
  await expect(open).toContainText(/Open value\s*USD 11,000/);
  await expect(open).toContainText(/Expected revenue\s*USD 3,500/);
  await expect(shares.locator('dl')).toContainText(/Proposal\s*55%/);
  const proposalTotals = column(page, 'Proposal').locator('dl');
  await expect(proposalTotals).toContainText(/Value\s*USD 6,000/);
  await expect(proposalTotals).toContainText(/Weighted\s*USD 3,000/);
  await drag(page, card(page, anchor), column(page, 'Qualified'), 0.65);
  await order(page, 'Qualified', [anchor]);
  await expect(card(page, anchor)).toContainText('25%');
  await section(page, 'Deals');
  await row(page, anchor).getByRole('button', { name: 'Edit' }).click();
  await dialog(page).getByRole('combobox', { name: 'Stage', exact: true }).selectOption({ label: 'Proposal' });
  await save(page);
  await section(page, 'Pipeline');
  await order(page, 'Proposal', [first, last, anchor]);

  await column(page, 'Lost').getByRole('button', { name: /add deal/i }).click();
  await expect(dialog(page).getByRole('combobox', { name: 'Stage', exact: true })).toHaveValue('Lost');
  await expect(dialog(page).getByLabel('Probability (%)', { exact: true })).toHaveValue('0');
  await addDeal(page, 'Returning customer', org.name, '200', '2027-01-10');
  await order(page, 'Lost', ['Returning customer']);
  await drag(page, card(page, 'Returning customer'), column(page, 'Negotiation'), 0.65);
  await order(page, 'Negotiation', ['Returning customer']);
  await expect(card(page, 'Returning customer')).toContainText('75%');
  await drag(page, card(page, 'Prior sale B'), card(page, 'Prior sale A'), 0.15);
  await order(page, 'Won', ['Prior sale B', 'Prior sale A']);
  await drag(page, card(page, 'Prior sale B'), column(page, 'Lost'), 0.65);
  await order(page, 'Won', ['Prior sale B', 'Prior sale A']);
  await page.reload();
  await order(page, 'Won', ['Prior sale B', 'Prior sale A']);
  await section(page, 'Deals');
  await row(page, 'Prior sale B').getByRole('button', { name: 'Edit' }).click();
  await expect(dialog(page).getByRole('combobox', { name: 'Stage', exact: true })).toBeDisabled();
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await section(page, 'Dashboard');
  // The same USD 1,000 deal reached Proposal twice. Only its first visit counts.
  await expect(funnel).toContainText(/Proposal\s*USD\s*6,000/);
  await expect(funnel).toContainText(/Qualified\s*USD\s*1,000/);
});
