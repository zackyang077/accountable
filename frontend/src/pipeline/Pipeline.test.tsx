import {act, cleanup, render, renderHook, screen, within} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import {useDealMove} from './useDealMove';
import {Pipeline} from './Pipeline';
import {DataContext} from '../data';
import {STAGES, type AppState} from '../types';
import type {ReactNode} from 'react';

const rows: AppState['deals'] = [
  {id: 1, name: 'Studio fit-out', stage: 'Qualified', organization_id: 1, main_contact_id: null, value_cents: 1000000,
    probability: 40, position: 0, expected_close_date: '2026-11-15', actual_close_date: null, late: true},
];
const empty = {value_cents: 0, weighted_cents: 0};
const open = {value_cents: 1000000, weighted_cents: 400000};
const state: AppState = {
  today: '2026-12-07', organizations: [{id:1,name:'Aster',website:'',industry:'',notes:''}], contacts: [], events: [], deals: rows,
  dashboard: {open, columns: STAGES.map(stage => ({stage, ...(stage === 'Qualified' ? open : empty)})),
    tasks: {overdue: [], today: [], later: []}, months: [], funnel: []},
};
const refresh = vi.fn();
const wrapper = ({children}: {children: ReactNode}) => <DataContext.Provider value={{state, refresh}}>{children}</DataContext.Provider>;
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

it('shows a Late card, deal ID, accessible move handle, and all six add controls', () => {
  render(<Pipeline/>, {wrapper});
  const deal = within(screen.getByRole('region', {name:'Qualified'}));
  expect(deal.getByText('Late')).toBeTruthy();
  expect(deal.getByText('D-001')).toBeTruthy();
  expect(deal.getByRole('button', {name:'Drag Studio fit-out'})).toBeTruthy();
  expect(deal.getByRole('link', {name:'Aster'}).getAttribute('href')).toBe('#/organizations/1');
  for (const stage of STAGES) {
    expect(within(screen.getByRole('region', {name:stage})).getByRole('button', {name:'Add deal'})).toBeTruthy();
  }
});

it('updates totals immediately and restores the saved stage, order and totals on a rejected drop', async () => {
  let reject!: (error: Error) => void;
  vi.stubGlobal('fetch', vi.fn(() => new Promise((_, no) => { reject = no; })));
  const {result} = renderHook(useDealMove, {wrapper});
  let save!: Promise<void>;
  act(() => { save = result.current.move(1, 'stage:Won'); });
  expect(result.current.optimistic).toBe(true);
  expect(result.current.deals[0]).toMatchObject({stage:'Won', probability:100, late:false});
  const {totals} = await import('./board');
  expect(totals(result.current.deals.filter(d => d.stage === 'Qualified'))).toEqual(empty);
  await act(async () => { reject(new Error('Unable to save move')); await save; });
  expect(result.current.error).toBe('Unable to save move');
  expect(result.current.deals).toEqual(rows);
  expect(totals(result.current.deals)).toEqual(open);
  expect(refresh).not.toHaveBeenCalled();
});
