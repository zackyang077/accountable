import {describe, expect, it} from 'vitest';
import type {Deal, Stage} from '../types';
import {destination, moveDeals, totals} from './board';

function card(id: number, position: number, stage: Stage = 'New', probability = 17): Deal {
  return {id, name: 'Deal ' + id, organization_id: 1, main_contact_id: null, stage, value_cents: 15,
    probability, position, expected_close_date: '2026-11-30', actual_close_date: null, late: true};
}
const base = [card(1, 0), card(2, 1), card(3, 2), card(4, 0, 'Qualified')];
const today = '2026-12-07';
describe('dropping a deal', () => {
  it.each([
    ['before:1', [4, 1, 2, 3]], ['after:1', [1, 4, 2, 3]], ['after:3', [1, 2, 3, 4]], ['stage:New', [1, 2, 3, 4]],
  ] as const)('inserts at %s and compacts both columns', (over, order) => {
    const target = destination(base, 4, over)!;
    const result = moveDeals(base, 4, target, today);
    expect(result.filter(d => d.stage === 'New').sort((a,b) => a.position-b.position).map(d => d.id)).toEqual(order);
    expect(result.find(d => d.id === 4)).toMatchObject({stage: 'New', probability: 10, late: true});
  });
  it('preserves an override when moving down in the same column', () => {
    const result = moveDeals(base, 1, destination(base, 1, 'after:3')!, today);
    expect(result.find(d => d.id === 1)).toMatchObject({probability: 17, position: 2});
    expect(result.find(d => d.id === 2)?.position).toBe(0);
  });
  it('moves into empty closed stages, then prevents a Won exit and allows Won reorder', () => {
    const target = destination(base, 1, 'stage:Won')!;
    const won = moveDeals(base, 1, target, today);
    expect(won.find(d => d.id === 1)).toMatchObject({actual_close_date: today, stage: 'Won', probability: 100, late: false});
    expect(destination(won, 1, 'stage:Lost')).toBeNull();
    expect(destination([...won, card(5, 1, 'Won', 100)], 1, 'after:5')).toEqual({stage: 'Won', position: 1});
  });
  it('rounds after aggregation and keeps closed deals out of the open total', () => {
    const rows = [card(1, 0, 'New', 10), card(2, 1, 'New', 10), card(3, 0, 'Won', 100)];
    expect(totals(rows.filter(d => d.stage === 'New'))).toEqual({value_cents: 30, weighted_cents: 3});
    expect(totals(rows)).toEqual({value_cents: 45, weighted_cents: 18});
  });
});
