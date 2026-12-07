import type { Page } from '@playwright/test';
import { test, expect, section, dialog, row, save } from './app';

async function openRecord(page: Page, table: string, name: string) {
  await section(page, table);
  await row(page, name).getByRole('link', { name, exact: true }).click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
}

async function log(page: Page, type: string, description: string, when: string, followUp: string) {
  await page.getByRole('button', { name: 'Log activity' }).click();
  await dialog(page).getByRole('combobox', { name: 'Type', exact: true }).selectOption({ label: type });
  await dialog(page).getByLabel('Description', { exact: true }).fill(description);
  await dialog(page).getByLabel('Occurred at', { exact: true }).fill(when);
  await dialog(page).getByLabel('Follow-up date', { exact: true }).fill(followUp);
  await save(page);
}
const timelineItem = (page: Page, text: string) => page.getByRole('listitem').filter({ hasText: text });
const group = (page: Page, name: string) => page.getByRole('region', { name, exact: true });

test('a salesperson can log, reschedule, clear, complete and delete follow-ups as the local day advances', async ({ app, page }) => {
  const customer = 'Maya Chen';
  const deal = 'Research workspace';
  const call = 'Call back about the floor plan';
  const note = 'Prepare the workspace proposal';
  await page.clock.install({ time: new Date('2026-12-07T10:00:00') });
  await page.goto(app.url);
  await openRecord(page, 'Contacts', customer);
  await log(page, 'Call', call, '2026-12-07T09:15', '2026-12-11');
  await timelineItem(page, call).getByRole('button', { name: 'Edit' }).click();
  await dialog(page).getByLabel('Follow-up date').fill('2026-12-08');
  await save(page);
  await openRecord(page, 'Deals', deal);
  await log(page, 'Note', note, '2026-12-07T09:45', '2026-12-08');
  await section(page, 'Dashboard');
  const calendar = page.getByRole('region', {name: 'December follow-up calendar'});
  const scheduledDay = calendar.locator('time[datetime="2026-12-08"]');
  await expect(scheduledDay).toContainText('scheduled follow-up');
  await expect(group(page, 'Later')).toContainText(call);
  await expect(group(page, 'Later')).toContainText(note);
  await expect(group(page, 'Later')).toContainText('Sam Okafor');
  const serviceTask = group(page, 'Later').getByRole('listitem').filter({ hasText: 'Confirm the service scope with purchasing' });
  await expect(serviceTask).toContainText('Atlas Works');
  const feed = page.getByRole('region', { name: 'Recent activity', exact: true });
  const feedText = await feed.innerText();
  expect(feedText.indexOf(note)).toBeGreaterThanOrEqual(0);
  expect(feedText.indexOf(note)).toBeLessThan(feedText.indexOf(call));

  await group(page, 'Later').getByRole('link', { name: deal, exact: true }).click();
  await timelineItem(page, note).getByRole('button', { name: 'Edit' }).click();
  await dialog(page).getByLabel('Follow-up date').fill('');
  await save(page);
  await section(page, 'Dashboard');
  await expect(group(page, 'Later')).not.toContainText(note);
  await expect(feed).toContainText(note);
  await app.clock('2026-12-08T00:01:00');
  await page.clock.fastForward('14:01:00');
  await expect(group(page, 'Due today')).toContainText(call);
  await expect(scheduledDay).toHaveAttribute('aria-current', 'date');
  await app.clock('2026-12-09T00:01:00');
  await page.clock.fastForward('24:00:00');
  const late = group(page, 'Overdue');
  await expect(late).toContainText(call);
  await late.getByRole('listitem').filter({ hasText: call }).getByRole('button', { name: /Mark done/ }).click();
  await expect(late).not.toContainText(call);
  await expect(scheduledDay).toHaveText('8');
  await expect(feed).toContainText(call);
  await openRecord(page, 'Contacts', customer);
  await expect(timelineItem(page, call)).toBeVisible();
  const timeline = page.getByRole('list').filter({ hasText: call });
  await expect(timeline.getByRole('listitem').first()).toContainText(call);
  await openRecord(page, 'Deals', deal);
  await timelineItem(page, note).getByRole('button', { name: 'Delete' }).click();
  await dialog(page).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(timelineItem(page, note)).toHaveCount(0);
  await section(page, 'Dashboard');
  await expect(feed).not.toContainText(note);
  await expect(feed).toContainText(call);
});
