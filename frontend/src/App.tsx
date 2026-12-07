import {lazy, Suspense, useSyncExternalStore, useEffect} from 'react';
import {ArrowRightLeft, BriefcaseBusiness, Building2, Columns3, LayoutGrid, UsersRound} from 'lucide-react';
import {DataProvider} from './data';
import {FollowUpCalendar} from './FollowUpCalendar';
import {RecordsPage} from './records';
import {Pipeline} from './pipeline/Pipeline';
import './style.css';

const Dashboard = lazy(() => import('./dashboard/Dashboard').then(module => ({default: module.Dashboard})));

const sections = [
  {path: 'dashboard', title: 'Dashboard', Icon: LayoutGrid},
  {path: 'organizations', title: 'Organizations', Icon: Building2},
  {path: 'contacts', title: 'Contacts', Icon: UsersRound},
  {path: 'deals', title: 'Deals', Icon: BriefcaseBusiness},
  {path: 'pipeline', title: 'Pipeline', Icon: Columns3},
] as const;
function onLocationChange(notify: () => void) {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
}
export function App() {
  const hash = useSyncExternalStore(onLocationChange, () => window.location.hash);
  const [path = 'dashboard', id] = hash.slice(1).split('/').filter(Boolean);
  const section = sections.find(item => item.path === path);
  useEffect(() => {
    document.title = (section?.title ?? 'Page unavailable') + ' · Accountable';
    window.scrollTo(0, 0);
  }, [section, id]);
  let page;
  if (section?.path === 'organizations' || section?.path === 'contacts' || section?.path === 'deals') {
    page = <RecordsPage key={hash} kind={section.path} id={id === undefined ? undefined : Number(id)}/>;
  } else if (section?.path === 'pipeline') {
    page = <Pipeline/>;
  } else if (section?.path === 'dashboard') {
    page = <Suspense fallback={<p role="status">Loading dashboard…</p>}><Dashboard/></Suspense>;
  } else {
    page = <section className="panel"><h1>Page unavailable</h1>
      <a href="#/dashboard"><ArrowRightLeft size={16}/> Return to dashboard</a>
    </section>;
  }
  return <DataProvider>{({ready, notice}) =>
    <div className="workspace">
      <aside className="sidebar">
        <div className="sidebar-inner">
          <a className="brand" href="#/dashboard"><img src="/accountable.svg" alt=""/>Accountable</a>
          <nav aria-label="Main navigation">{sections.map(({path: route, title, Icon}) =>
            <a key={route} href={'#/' + route} aria-current={route === path ? 'page' : undefined}>
              <Icon size={18} strokeWidth={1.65} aria-hidden="true"/>{title}
            </a>)}</nav>
          {ready && <FollowUpCalendar/>}
        </div>
      </aside>
      <main className="content">{notice}{ready && page}</main>
    </div>}
  </DataProvider>;
}
