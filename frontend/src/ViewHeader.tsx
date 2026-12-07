import {ArrowRight, CalendarDays} from 'lucide-react';
import {useData} from './data';
import {localDate} from './format';
import './view-header.css';

const dateline = new Intl.DateTimeFormat('en-US', {weekday: 'long', month: 'long', day: 'numeric'});

export function ViewHeader({title}: {title: 'Dashboard' | 'Pipeline'}) {
  const {state} = useData();
  const destination = title === 'Dashboard' ? 'pipeline' : 'dashboard';
  return <header className="page-header">
    <div>
      <p className="view-date"><CalendarDays size={15} aria-hidden="true"/>
        <time dateTime={state.today}>{dateline.formatToParts(localDate(state.today)).map(part =>
          part.type === 'day' ? <span key="day" className="mono">{part.value}</span> : part.value)}</time>
      </p>
      <h1>{title}</h1>
    </div>
    <a className="view-link" href={'#/' + destination}>View {destination}<ArrowRight size={16} aria-hidden="true"/></a>
  </header>;
}
