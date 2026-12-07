export const STAGES = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'] as const;
export type Stage = (typeof STAGES)[number];
export const PROBABILITY: Record<Stage, number> = {New: 10, Qualified: 25, Proposal: 50, Negotiation: 75, Won: 100, Lost: 0};
export const isOpen = (stage: Stage) => stage !== 'Won' && stage !== 'Lost';
export type Kind = 'organizations' | 'contacts' | 'deals';
export type Status = 'Lead' | 'Qualified' | 'Customer';
export interface Organization {id: number; name: string; website: string; industry: string; notes: string}
export interface Contact {
  id: number; name: string; organization_id: number | null; status: Status;
  job_title: string; email: string; phone: string;
}
export interface Deal {
  id: number; name: string; organization_id: number; main_contact_id: number | null;
  stage: Stage; value_cents: number; probability: number; position: number;
  expected_close_date: string; actual_close_date: string | null; late: boolean;
}
export interface TimelineEvent {
  id: number; kind: 'activity' | 'stage'; type: 'Note' | 'Call' | 'Email' | 'Stage';
  description: string; occurred_at: string; contact_id: number | null; deal_id: number | null;
  follow_up_date: string | null; done: boolean;
}
export interface Totals {value_cents: number; weighted_cents: number}
export interface Month {month: string; value_cents: number; count: number}
export interface AppState {
  today: string; organizations: Organization[]; contacts: Contact[]; deals: Deal[]; events: TimelineEvent[];
  dashboard: {
    tasks: Record<'overdue' | 'today' | 'later', TimelineEvent[]>;
    open: Totals; columns: (Totals & {stage: Stage})[];
    months: Month[]; funnel: {stage: Stage; value_cents: number}[];
  }
}
export interface DeletionImpact {
  record: {id: number; name: string}; revision: string;
  organization: {id: number; name: string} | null; main_contact: {id: number; name: string} | null;
  blocked: boolean; contacts: {id: number; name: string}[]; deals: {id: number; name: string}[];
  timeline_count: number; follow_up_count: number;
}
