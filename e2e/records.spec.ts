import type { Page } from '@playwright/test';
import { test, expect, section, dialog, row, save, addDeal } from './app';

test('renaming a deal from an older tab preserves a later close and its history', async ({ app, page, context }) => {
  const name = 'Research workspace';
  const renamed = 'Research workspace expansion';
  await page.goto(app.url + '/#/deals');
  await row(page, name).getByRole('button', { name: 'Edit' }).click();
  await dialog(page).getByLabel('Name', { exact: true }).fill(renamed);

  const otherTab = await context.newPage();
  await otherTab.goto(app.url + '/#/deals');
  await row(otherTab, name).getByRole('button', { name: 'Edit' }).click();
  await dialog(otherTab).getByLabel('Stage', { exact: true }).selectOption('Lost');
  await save(otherTab);
  await page.bringToFront();
  await save(page);

  await page.reload();
  await row(page, renamed).getByRole('link', { name: renamed }).click();
  const details = page.getByRole('main');
  await expect(details.locator('dt', { hasText: /^Stage$/ }).locator('+ dd')).toHaveText('Lost');
  await expect(details.locator('dt', { hasText: 'Actual close date' }).locator('+ dd')).toHaveText('Dec 7, 2026');
  const timeline = page.getByRole('list', { name: 'Timeline' });
  await expect(timeline.getByText('Moved from New to Lost', { exact: true })).toHaveCount(1);
  await expect(timeline.getByText('Moved from Lost to New', { exact: true })).toHaveCount(0);
  await otherTab.close();
});

async function checkSort(page: Page, table: string, newName: string) {
  const search = page.getByRole('searchbox').or(page.getByLabel(`Search ${table}`, { exact: true }));
  await search.fill(newName.toUpperCase());
  await expect(page.getByRole('row').nth(1)).toContainText(newName);
  await expect(page.getByRole('row')).toHaveCount(2);
  await search.fill('');
  const heading = page.getByRole('columnheader', { name: /^Name\b/i }).getByRole('button');
  const column = page.locator('tbody tr td:first-child');
  await heading.click();
  const first = await column.allTextContents();
  expect(first.length).toBeGreaterThan(1);
  await heading.click();
  await expect.poll(() => column.allTextContents()).toEqual(first.toReversed());
}

test('manage linked organizations, contacts and deals from their tables and detail pages', async ({ app, page }) => {
  const org = 'Cypress Cooperative';
  const contact = 'Lila Sutton';
  const deal = 'Cypress annual supply';
  await page.goto(app.url);
  await section(page, 'Organizations');
  await page.getByRole('button', { name: 'Add organization' }).click();
  await dialog(page).getByLabel('Name', { exact: true }).fill(org);
  await save(page);
  await checkSort(page, 'organizations', org);
  await row(page, org).getByRole('button', { name: 'Edit' }).click();
  await dialog(page).getByLabel('Industry', { exact: true }).fill('Manufacturing');
  await save(page);
  await expect(row(page, org)).toContainText('Manufacturing');

  await section(page, 'Contacts');
  await page.getByRole('button', { name: 'Add contact' }).click();
  await dialog(page).getByLabel('Name', { exact: true }).fill(contact);
  await dialog(page).getByLabel('Phone', { exact: true }).fill('212-555-0116');
  await save(page);
  await checkSort(page, 'contacts', contact);
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption({ label: 'Customer' });
  await expect(row(page, contact)).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption({ label: 'Lead' });
  await expect(row(page, contact)).toBeVisible();
  await row(page, contact).getByRole('button', { name: 'Edit' }).click();
  await dialog(page).getByRole('combobox', { name: 'Organization', exact: true }).selectOption({ label: org });
  await save(page);
  await expect(row(page, contact)).toContainText(org);

  await section(page, 'Deals');
  await page.getByRole('button', { name: 'Add deal' }).click();
  await addDeal(page, deal, org, '10000', '2027-01-10');
  await checkSort(page, 'deals', deal);
  await row(page, deal).getByRole('button', { name: 'Edit' }).click();
  await dialog(page).getByRole('combobox', { name: 'Main contact', exact: true }).selectOption({ label: contact });
  await save(page);
  await row(page, deal).getByRole('link', { name: deal }).click();
  await expect(page.getByRole('heading', { name: deal, exact: true })).toBeVisible();
  await page.getByRole('link', { name: contact, exact: true }).click();
  await expect(page.getByRole('link', { name: deal, exact: true })).toBeVisible();
  await page.getByRole('link', { name: org, exact: true }).click();
  await expect(page.getByRole('link', { name: contact, exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: deal, exact: true })).toBeVisible();

  await section(page, 'Organizations');
  const deleteOrg = () => row(page, org).getByRole('button', { name: 'Delete' }).click();
  await deleteOrg();
  await expect(dialog(page).getByRole('link', { name: contact, exact: true })).toBeVisible();
  await expect(dialog(page).getByRole('link', { name: deal, exact: true })).toBeVisible();
  await expect(dialog(page).getByRole('button', { name: 'Delete', exact: true })).toHaveCount(0);
  await dialog(page).getByRole('link', { name: contact, exact: true }).click();
  await expect(page.getByRole('heading', { name: contact })).toBeVisible();
  await section(page, 'Contacts');
  const deleteContact = () => row(page, contact).getByRole('button', { name: 'Delete' }).click();
  await deleteContact();
  await expect(dialog(page)).toContainText(deal);
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(row(page, contact)).toBeVisible();
  await deleteContact();
  await dialog(page).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(row(page, contact)).toHaveCount(0);
  await section(page, 'Organizations');
  await deleteOrg();
  await expect(dialog(page).getByRole('link', { name: contact, exact: true })).toHaveCount(0);
  await expect(dialog(page).getByRole('link', { name: deal, exact: true })).toBeVisible();
  await dialog(page).getByRole('link', { name: deal, exact: true }).click();
  await expect(page.getByRole('heading', { name: deal, exact: true })).toBeVisible();
  await section(page, 'Deals');
  await row(page, deal).getByRole('button', { name: 'Delete' }).click();
  await dialog(page).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(row(page, deal)).toHaveCount(0);
  await section(page, 'Organizations');
  await deleteOrg();
  await dialog(page).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(row(page, org)).toHaveCount(0);
});
