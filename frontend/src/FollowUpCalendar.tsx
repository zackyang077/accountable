import {useData} from './data';
import {localDate} from './format';

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function FollowUpCalendar() {
  const {state} = useData();
  const month = state.today.slice(0, 7);
  const first = localDate(month + '-01');
  const last = new Date(first);
  last.setMonth(last.getMonth() + 1, 0);
  const monthName = first.toLocaleDateString('en-US', {month: 'long'});
  const firstColumn = (first.getDay() + 6) % 7 + 1;
  const scheduled = new Set(Object.values(state.dashboard.tasks).flat().map(task => task.follow_up_date));

  return <section className="follow-up-calendar" aria-label={monthName + ' follow-up calendar'}>
    <h2>{monthName} <span>{first.getFullYear()}</span></h2>
    <div className="calendar-days">
      {weekdays.map(day => <span key={day} aria-hidden="true">{day[0]}</span>)}
      {Array.from({length: last.getDate()}, (_, index) => {
        const day = index + 1;
        const date = month + '-' + String(day).padStart(2, '0');
        const hasFollowUp = scheduled.has(date);
        return <time key={date} dateTime={date} aria-current={date === state.today ? 'date' : undefined}
          className={hasFollowUp ? 'scheduled' : undefined} style={day === 1 ? {gridColumnStart: firstColumn} : undefined}>
          {day}{hasFollowUp && <small className="sr-only">, scheduled follow-up</small>}
        </time>;
      })}
    </div>
    <p className="calendar-key">Scheduled follow-up</p>
  </section>;
}
