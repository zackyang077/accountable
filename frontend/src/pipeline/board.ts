import {isOpen, PROBABILITY, STAGES, type Deal, type Stage, type Totals} from '../types';

export type Destination = {stage: Stage; position: number};
export function column(deals: Deal[], stage: Stage) {
  return deals.filter(d => d.stage === stage).sort((a,b) => a.position - b.position);
}
// Destination indices refer to the column after removing the dragged card.
export function destination(deals: Deal[], id: number, over: string): Destination | null {
  const moving = deals.find(d => d.id === id);
  if (!moving) return null;
  const [edge, key] = over.split(':');
  const anchor = deals.find(d => d.id === Number(key));
  const stage = edge === 'stage' ? STAGES.find(stage => stage === key) : anchor?.stage;
  if (!stage || (moving.stage === 'Won' && stage !== 'Won') || anchor?.id === id) return null;
  const remaining = column(deals.filter(d => d.id !== id), stage);
  const position = anchor ? remaining.findIndex(d => d.id === anchor.id) + Number(edge === 'after') : remaining.length;
  return {stage, position};
}
export function moveDeals(deals: Deal[], id: number, target: Destination, today: string): Deal[] {
  const moving = deals.find(d => d.id === id)!;
  const same = moving.stage === target.stage;
  const stage = target.stage;
  const updated = {...moving, stage, probability: same ? moving.probability : PROBABILITY[stage],
    actual_close_date: same ? moving.actual_close_date : isOpen(stage) ? null : today,
    late: isOpen(stage) && moving.expected_close_date < today};
  const remaining = deals.filter(d => d.id !== id);
  const changed = column(remaining, stage);
  changed.splice(target.position, 0, updated);
  const renumber = (rows: Deal[]) => rows.map((row, position) => ({...row, position}));
  return [
    ...remaining.filter(d => d.stage !== stage && d.stage !== moving.stage),
    ...(!same ? renumber(column(remaining, moving.stage)) : []), ...renumber(changed),
  ];
}
export function totals(deals: Deal[]): Totals {
  let face = 0;
  let weighted = 0n;
  for (const deal of deals) {
    face += deal.value_cents;
    weighted += BigInt(deal.value_cents) * BigInt(deal.probability);
  }
  return {value_cents: face, weighted_cents: Number((weighted + 50n) / 100n)};
}
