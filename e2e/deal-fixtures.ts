import type { APIRequestContext } from '@playwright/test';
import { expect } from './app';

export async function clearDeals(request: APIRequestContext, api: string) {
  const response = await request.get(api + '/state');
  expect(response.ok()).toBe(true);
  const state = await response.json();
  for (const deal of state.deals) {
    const path = api + '/deals/' + deal.id;
    const preview = await request.get(path + '/deletion');
    expect(preview.ok()).toBe(true);
    const deleted = await request.delete(path, {data: await preview.json()});
    expect(deleted.ok(), await deleted.text()).toBe(true);
  }
  return state.organizations[0] as { id: number; name: string };
}

export async function fixtureDeal(request: APIRequestContext, api: string, data: {
  name: string; organization_id: number; value_cents: number; stage: string; probability?: number;
}) {
  const response = await request.post(api + '/deals', { data: { expected_close_date: '2026-12-01', ...data } });
  expect(response.ok(), await response.text()).toBe(true);
  return (await response.json()).id as number;
}
