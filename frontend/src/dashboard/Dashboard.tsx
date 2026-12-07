import {useState} from 'react';
import {ArrowRightLeft, Check, FileText, Mail, Phone} from 'lucide-react';
import {request, useData} from '../data';
import {dateLabel, localDate, money} from '../format';
import {OpenMetrics} from '../pipeline/OpenMetrics';
import {OpenStageShare} from '../pipeline/OpenStageShare';
import {ViewHeader} from '../ViewHeader';
import {isOpen, type AppState, type TimelineEvent} from '../types';
import {MonthlyWins} from './MonthlyWins';
import './dashboard.css';

function RecordLinks({state, event, related}: {state: AppState; event: TimelineEvent; related?: boolean}) {
  if (event.contact_id !== null) {
    const owner = state.contacts.find(c => c.id === event.contact_id);
    if (!owner) return null;
    const organization = related && state.organizations.find(o => o.id === owner.organization_id);
    return <><a href={'#/contacts/' + owner.id}>{owner.name}</a>{organization && <>
      <span className="separator"> · </span><a href={'#/organizations/' + organization.id}>{organization.name}</a>
    </>}</>;
  }
  const deal = state.deals.find(d => d.id === event.deal_id);
  if (!deal) return null;
  const contact = state.contacts.find(c => c.id === deal.main_contact_id);
  const org = state.organizations.find(o => o.id === deal.organization_id);
  const connection = contact ?? org;
  return <><a href={'#/deals/' + deal.id}>{deal.name}</a>{related && connection && <>
    <span className="separator"> · </span><a href={'#/' + (contact ? 'contacts/' : 'organizations/') + connection.id}>{connection.name}</a>
  </>}</>;
}
const groups = [['overdue', 'Overdue'], ['today', 'Due today'], ['later', 'Later']] as const;

function FollowUps() {
  const {state, refresh} = useData();
  const [hidden, setHidden] = useState<number[]>([]);
  const [error, setError] = useState('');
  async function complete(id: number) {
    setHidden(ids => [...ids, id]);
    setError('');
    try {
      await request('/api/activities/' + id + '/complete', 'POST');
    } catch (err) {
      setHidden(ids => ids.filter(item => item !== id));
      setError(err instanceof Error ? err.message : 'Could not complete the follow-up.');
      return;
    }
    try { await refresh(); setHidden(ids => ids.filter(item => item !== id)); }
    catch { setError('Follow-up completed. Refresh to see the latest activity.'); }
  }
  const tasks = state.dashboard.tasks;
  const count = Object.values(tasks).flat().filter(t => !hidden.includes(t.id)).length;
  return <section className="panel agenda" aria-label="Follow-ups">
    <div className="panel-heading"><h2>Follow-ups</h2><span className="remaining"><b>{count}</b> remaining</span></div>
    {error && <p role="alert" className="error-banner">{error}</p>}
    {groups.map(([key, title]) => {
      const rows = tasks[key].filter(t => !hidden.includes(t.id));
      return <section className={'task-group ' + key} aria-label={title} key={key}>
        <h3>{title}<span className="group-count">{rows.length}</span></h3>
        {rows.length ? <ul>{rows.map(t => <li key={t.id}>
          <time dateTime={t.follow_up_date!} title={dateLabel(t.follow_up_date!)}>{localDate(t.follow_up_date!).toLocaleDateString('en-US', {month:'short', day:'numeric', ...(t.follow_up_date!.slice(0,4) !== state.today.slice(0,4) && {year:'numeric'})})}</time>
          <div className="task-copy"><strong>{t.description}</strong><div className="related"><RecordLinks state={state} event={t} related/></div></div>
          <button onClick={() => void complete(t.id)} className="complete-task"><Check size={13}/>Mark done</button>
        </li>)}</ul> : <p className="empty">No {key === 'today' ? 'follow-ups due today' : key === 'later' ? 'upcoming follow-ups' : 'overdue follow-ups'}.</p>}
      </section>;
    })}
  </section>;
}

function PipelineOverview() {
  const {state} = useData();
  const {open, columns} = state.dashboard;
  return <section className="panel pipeline-overview" aria-label="Open pipeline">
    <div className="panel-heading"><h2>Open pipeline</h2></div>
    <OpenMetrics values={open} count={state.deals.filter(deal => isOpen(deal.stage)).length}/>
    <OpenStageShare stages={columns}/>
  </section>;
}
function Funnel() {
  const {state} = useData();
  const funnel = state.dashboard.funnel;
  const max = Math.max(1,...funnel.map(row => row.value_cents));
  return <section className="panel funnel-panel" aria-label="Sales funnel">
    <div className="panel-heading"><h2>Sales funnel</h2><span className="muted">Value reaching each stage</span></div>
    <div className="funnel-list">
    {funnel.map(row => <div className="funnel-row" key={row.stage} data-stage={row.stage}>
      <span>{row.stage}</span><span className="funnel-track"><i style={{width: 100*row.value_cents/max + '%'}}/></span>
      <strong>{money(row.value_cents)}</strong></div>)}
    </div>
    {!state.deals.length && <p className="empty">Add a deal to start tracking stage value.</p>}
  </section>;
}
const eventIcons = {Stage: ArrowRightLeft, Note: FileText, Call: Phone, Email: Mail};
function RecentActivity() {
  const {state} = useData();
  const [limit, setLimit] = useState(4);
  return <section className="panel feed-panel" aria-label="Recent activity">
    <div className="panel-heading"><h2>Recent activity</h2></div>
    <ul>{state.events.slice(0,limit).map(e => {
      const Icon = eventIcons[e.type];
      return <li key={e.kind + '-' + e.id}><span className="event-icon" title={e.type}><Icon size={15}/></span>
        <div><span className="event-description">{e.description}</span><div className="related"><RecordLinks state={state} event={e}/> · {e.type === 'Stage' ? 'Stage change' : e.type}</div></div>
        <time dateTime={e.occurred_at} title={dateLabel(e.occurred_at)}>{localDate(e.occurred_at).toLocaleDateString('en-US', {
          month:'short', day:'numeric', ...(e.occurred_at.slice(0,4) !== state.today.slice(0,4) && {year:'numeric'}),
        })}<br/>{e.occurred_at.slice(11,16)}</time></li>;
    })}</ul>
    {!state.events.length && <p className="empty">Log an activity or add a deal to begin the history.</p>}
    {state.events.length > limit && <button className="secondary show-more" onClick={() => setLimit(n => n + 12)}>Show more activity</button>}
  </section>;
}
export function Dashboard() {
  const {state} = useData();
  return <>
    <ViewHeader title="Dashboard"/>
    <div className="dashboard-grid"><FollowUps/><PipelineOverview/></div>
    <MonthlyWins months={state.dashboard.months}/>
    <div className="dashboard-lower"><Funnel/><RecentActivity/></div>
  </>;
}
