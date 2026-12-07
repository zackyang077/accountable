import {useId} from 'react';
import {money} from '../format';
import {isOpen, type Stage} from '../types';
import './open-summary.css';

type StageValue = {stage: Stage; value_cents: number};

export function OpenStageShare({stages}: {stages: StageValue[]}) {
  const hatch = useId();
  const open = stages.filter(({stage}) => isOpen(stage));
  const total = open.reduce((sum, row) => sum + row.value_cents, 0);
  const max = Math.max(1, ...open.map(row => row.value_cents));
  return <figure className="stage-share">
    <figcaption>Share of open value</figcaption>
    {total === 0 ? <p className="empty">Open deals have no value to chart.</p> : <>
      <svg viewBox="0 0 400 72" preserveAspectRatio="none" aria-hidden="true">
        <defs><pattern id={hatch} width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M-2 2 2-2M0 8 8 0m-2 10 4-4" fill="none" stroke="#073b4c" strokeOpacity=".23"/>
        </pattern></defs>
        <path d="M0 12H400M0 32H400M0 52H400" stroke="#d8e3e4" strokeDasharray="2 4"/>
        {open.map(({stage, value_cents}, index) => {
          const height = value_cents / max * 62;
          return <g key={stage} data-stage={stage} transform={`translate(${index * 100 + 14},${71 - height})`}>
            <title>{stage} · {money(value_cents)}</title>
            <rect width="72" height={height} fill="var(--stage)"/>
            <rect width="72" height={height} fill={`url(#${hatch})`}/>
          </g>;
        })}
        <path d="M0 71.5h400" stroke="#afc0c3"/>
      </svg>
      <dl>{open.map(({stage, value_cents}) => <div key={stage} title={money(value_cents)}>
        <dt>{stage}</dt><dd>{Math.round(100 * value_cents / total)}%</dd>
      </div>)}</dl>
    </>}
  </figure>;
}
