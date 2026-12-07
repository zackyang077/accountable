import {
  Area, AreaChart, Bar, BarChart, LabelList, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {localDate, money, monthLabel} from '../format';
import type {Month} from '../types';

const plotEdges = {left: 38, right: 38};
const labels = {fontFamily: 'JetBrains Mono, monospace', fontSize: 10, fontWeight: 500, fill: '#073b4c'};
const rule = {stroke: '#dce5e6', strokeDasharray: '3 4'};

function chartMoney(cents: number) {
  return cents >= 100_000 && cents % 100_000 === 0 ? 'USD ' + cents / 100_000 + 'k' : money(cents);
}

export function MonthlyWins({months}: {months: Month[]}) {
  const maxRevenue = Math.max(1, ...months.map(month => month.value_cents));
  const maxCount = Math.max(1, ...months.map(month => month.count));
  const showYear = months[0]?.month.slice(0, 4) !== months.at(-1)?.month.slice(0, 4);
  const monthTick = (month: string) => localDate(month + '-01').toLocaleDateString('en-US', {
    month: 'short', ...(showYear && {year: '2-digit'}),
  });
  return <section className="panel monthly-panel" aria-label="Monthly wins">
    <div className="panel-heading"><h2>Won revenue</h2><span className="muted">By actual close month</span></div>
    {months.length ? <>
      <div className="chart-scroll"><div className="aligned-charts" style={{minWidth: Math.max(300, months.length * 85)}}>
        <div className="chart-series">Revenue (USD)</div>
        <ResponsiveContainer width="100%" height={110} minWidth={0} initialDimension={{width: 600, height: 110}}>
          <AreaChart data={months} margin={{...plotEdges, top: 23, bottom: 2}}>
            <XAxis dataKey="month" scale="point" hide/>
            <YAxis domain={[0,maxRevenue]} hide/>
            <ReferenceLine y={maxRevenue / 2} {...rule}/><ReferenceLine y={0} {...rule}/>
            <Tooltip labelFormatter={value => monthLabel(String(value))} formatter={value => [money(Number(value)), 'Won revenue']}/>
            <Area dataKey="value_cents" type="linear" stroke="#06d6a0" strokeWidth={3} fill="#06d6a0" fillOpacity={0.12}
              dot={{fill:'white',stroke:'#08785e',strokeWidth:2,r:3.6}} isAnimationActive={false}>
              <LabelList dataKey="value_cents" position="top" offset={10} {...labels} formatter={value => chartMoney(Number(value))}/>
            </Area>
          </AreaChart>
        </ResponsiveContainer>
        <div className="chart-series">Deals won <span className="sr-only">Count</span></div>
        <ResponsiveContainer className="won-count-chart" width="100%" height={81} minWidth={0} initialDimension={{width: 600, height: 81}}>
          <BarChart data={months} margin={{...plotEdges, top: 18, bottom: 2}}>
            <XAxis dataKey="month" scale="point" tickFormatter={monthTick} interval={0} tick={{...labels,fill:'#4d6b72'}}
              tickLine={false} axisLine={false} tickMargin={7} height={24}/>
            <YAxis domain={[0,maxCount]} allowDecimals={false} hide/>
            <ReferenceLine y={0} {...rule}/>
            <Tooltip labelFormatter={value => monthLabel(String(value))} formatter={value => [String(value), 'Deals won']}/>
            <Bar dataKey="count" fill="#ffc145" barSize={22} maxBarSize={22} radius={[3,3,0,0]} isAnimationActive={false}/>
            {months.map(({month, count}) => <ReferenceDot key={month} x={month} y={count} r={0}
              label={{value: count, position: 'top', className: 'won-count-label', ...labels}}/>)}
          </BarChart>
        </ResponsiveContainer>
      </div></div>
      <table className="sr-only" aria-label="Monthly won revenue and deal count"><thead><tr><th>Month</th><th>Revenue (USD)</th><th>Deals won</th></tr></thead>
        <tbody>{months.map(m => <tr key={m.month}><th scope="row">{monthLabel(m.month)}</th><td>{money(m.value_cents)}</td><td>{m.count}</td></tr>)}</tbody></table>
    </> : <p className="empty">Close a deal in Won to see monthly revenue and win counts.</p>}
  </section>;
}
