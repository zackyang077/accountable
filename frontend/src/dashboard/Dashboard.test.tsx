import {act, cleanup, fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Dashboard} from './Dashboard';
import {DataContext} from '../data';
import {STAGES, type AppState, type TimelineEvent} from '../types';

const zero = {value_cents: 0, weighted_cents: 0};
const empty: AppState = {today: '2026-12-07', organizations: [], contacts: [], deals: [], events: [],
  dashboard: {open: zero, columns: STAGES.map(stage => ({stage,...zero})), months: [], tasks: {overdue:[], today:[], later:[]},
    funnel: STAGES.map(stage => ({stage, value_cents:0}))}};
function event(id: number, deal_id: number, follow_up_date: string): TimelineEvent {
  return {id, kind:'activity', type:'Call', description:'Follow up ' + id, deal_id, contact_id:null,
    occurred_at:'2026-12-04T12:00:00', follow_up_date, done:false};
}
function show(state: AppState, refresh = vi.fn(async () => {})) {
  return render(<DataContext.Provider value={{state, refresh}}><Dashboard/></DataContext.Provider>);
}
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe('sales dashboard', () => {
  it('explains empty reports and renders all six funnel stages with USD values', () => {
    show(empty);
    expect(screen.getByText('No overdue follow-ups.')).toBeTruthy();
    expect(screen.getByText('No follow-ups due today.')).toBeTruthy();
    expect(screen.getByText('No upcoming follow-ups.')).toBeTruthy();
    expect(screen.getByText(/Close a deal in Won/)).toBeTruthy();
    expect(screen.getByText(/begin the history/)).toBeTruthy();
    const funnel = within(screen.getByRole('region', {name:'Sales funnel'}));
    for (const stage of STAGES) expect(funnel.getByText(stage)).toBeTruthy();
    expect(funnel.getAllByText('USD 0')).toHaveLength(6);
  });
  it('uses one month series, with labels for USD revenue and win count, including a zero month', () => {
    show({...empty, dashboard:{...empty.dashboard, months:[
      {month:'2026-11', value_cents:1000000, count:1}, {month:'2026-12', value_cents:0, count:0}, {month:'2027-01',value_cents:2500000,count:2},
    ]}});
    const chart = within(screen.getByRole('region', {name:'Monthly wins'}));
    expect(chart.getByText('Won revenue')).toBeTruthy();
    const rows = within(chart.getByRole('table')).getAllByRole('row').slice(1);
    expect(rows.map(row => row.textContent)).toEqual(['Nov 2026USD 10,0001','Dec 2026USD 00','Jan 2027USD 25,0002']);
    expect(chart.getByText('Count')).toBeTruthy();
  });
  it('links tasks to the deal and main contact or organization, and restores a rejected completion', async () => {
    const company = {id:1,name:'Aster',industry:'',website:'',notes:''};
    const person = {id:2,name:'Lou',organization_id:1,status:'Lead' as const,phone:'',email:'',job_title:''};
    const deal = {id:3,name:'Pilot',organization_id:1,main_contact_id:2,stage:'New' as const,
      value_cents:50000, probability:10, position:0,expected_close_date:'2026-12-09',actual_close_date:null,late:false};
    show({...empty, organizations:[company],contacts:[person],deals:[deal,{...deal,id:4,name:'Expansion',main_contact_id:null}],
      dashboard:{...empty.dashboard,tasks:{overdue:[event(1,3,'2026-12-06')],today:[event(2,4,'2026-12-07')],later:[]}}});
    const overdue = within(screen.getByRole('region',{name:'Overdue'}));
    const today = within(screen.getByRole('region',{name:'Due today'}));
    expect(overdue.getByRole('link',{name:'Pilot'}).getAttribute('href')).toBe('#/deals/3');
    expect(overdue.getByRole('link',{name:'Lou'}).getAttribute('href')).toBe('#/contacts/2');
    expect(today.getByRole('link',{name:'Aster'}).getAttribute('href')).toBe('#/organizations/1');
    let reject!: (reason: Error) => void;
    vi.stubGlobal('fetch', vi.fn(() => new Promise((_, fail) => { reject = fail; })));
    fireEvent.click(overdue.getByRole('button',{name:'Mark done'}));
    expect(overdue.queryByText('Follow up 1')).toBeNull();
    await act(async () => reject(new Error('Database unavailable')));
    expect(overdue.getByText('Follow up 1')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('Database unavailable');
  });
});
