import {money} from '../format';
import type {Totals} from '../types';
import './open-summary.css';

export function OpenMetrics({values, count}: {values: Totals; count: number}) {
  return <dl className="open-metrics">
    <div><dt>Open value</dt><dd>{money(values.value_cents)}</dd>
      <dd className="metric-note">{count} open {count === 1 ? 'deal' : 'deals'}</dd></div>
    <div><dt>Expected revenue</dt><dd>{money(values.weighted_cents)}</dd>
      <dd className="metric-note">Weighted by probability</dd></div>
  </dl>;
}
