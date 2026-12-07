import { useState, type ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { useData } from '../data'
import type { Contact, Deal, Kind, Organization } from '../types'
import { dateLabel, money } from '../format'
import { href, singular, titles } from './shared'
import { Badge, RecordTable } from './RecordTable'
import { Timeline } from './Timeline'
import { RecordForm } from './RecordForm'
import { DeleteDialog } from './DeleteDialog'
import './records.css'

type Named = { id: number; name: string }

function recordLink(target: Kind, record?: Named) {
  return record ? <a href={href(target, record.id)}>{record.name}</a> : '—'
}
function Related({ target, records }: { target: Kind; records: Named[] }) {
  return <section className="panel record-related"><h2>{titles[target]}</h2>
    {records.length ? <ul className="record-link-list">{records.map(item => <li key={item.id}>{recordLink(target, item)}</li>)}</ul>
      : <p className="muted">No linked {target}.</p>}
  </section>
}
function Fact({ label, children, mono = false, wide = false }: { label: string; children: ReactNode; mono?: boolean; wide?: boolean }) {
  return <div className={wide ? 'record-wide' : undefined}><dt>{label}</dt><dd className={mono ? 'mono' : undefined}>{children || '—'}</dd></div>
}
function Summary({ org, contact, deal }: { org?: Organization; contact?: Contact; deal?: Deal }) {
  const { state } = useData()
  return <section className="panel record-summary"><h2>Details</h2><dl>
    {org && <><Fact label="Website">{org.website}</Fact><Fact label="Industry">{org.industry}</Fact><Fact label="Notes" wide>{org.notes}</Fact></>}
    {contact && <>
      <Fact label="Status"><Badge value={contact.status} /></Fact>
      <Fact label="Organization">{recordLink('organizations', state.organizations.find(o => o.id === contact.organization_id))}</Fact>
      <Fact label="Job title">{contact.job_title}</Fact><Fact label="Email">{contact.email}</Fact><Fact label="Phone" mono>{contact.phone}</Fact>
    </>}
    {deal && <>
      <Fact label="Organization">{recordLink('organizations', state.organizations.find(o => o.id === deal.organization_id))}</Fact>
      <Fact label="Main contact">{recordLink('contacts', state.contacts.find(c => c.id === deal.main_contact_id))}</Fact>
      <Fact label="Stage"><Badge value={deal.stage} /></Fact><Fact label="Value" mono>{money(deal.value_cents)}</Fact>
      <Fact label="Probability" mono>{deal.probability}%</Fact><Fact label="Expected close date" mono>{dateLabel(deal.expected_close_date)} {deal.late && <span className="late">Late</span>}</Fact>
      {deal.actual_close_date && <Fact label="Actual close date" mono>{dateLabel(deal.actual_close_date)}</Fact>}
    </>}
  </dl></section>
}

export function RecordsPage({ kind, id }: { kind: Kind; id?: number }) {
  const { state } = useData()
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Named | null>(null)
  const records = state[kind]
  const record = records.find(item => item.id === id)
  const back = <a className="record-back" href={href(kind)}><ArrowLeft size={14} aria-hidden="true" /> All {kind}</a>
  let content: ReactNode
  if (id === undefined) {
    content = <RecordTable key={kind} kind={kind} onAdd={() => setEditing('new')} onEdit={setEditing}
      onDelete={selected => setDeleting(records.find(item => item.id === selected) ?? null)} />
  } else if (!record) {
    content = <>{back}<header className="page-header"><h1>Record unavailable</h1></header><p>This {singular[kind]} could not be found.</p></>
  } else {
    const org = kind === 'organizations' ? state.organizations.find(o => o.id === id) : undefined
    const contact = kind === 'contacts' ? state.contacts.find(c => c.id === id) : undefined
    const deal = kind === 'deals' ? state.deals.find(d => d.id === id) : undefined
    content = <article className="record-detail">
      <header>{back}<div className="page-header"><h1>{record.name}</h1><div className="record-heading-actions">
        <button className="secondary" onClick={() => setEditing(id)}>Edit</button><button className="secondary" onClick={() => setDeleting(record)}>Delete</button>
      </div></div></header>
      <Summary org={org} contact={contact} deal={deal} />
      {org && <div className="record-related-grid"><Related target="contacts" records={state.contacts.filter(c => c.organization_id === id)} />
        <Related target="deals" records={state.deals.filter(d => d.organization_id === id)} /></div>}
      {contact && <Related target="deals" records={state.deals.filter(d => d.main_contact_id === id)} />}
      {kind !== 'organizations' && <Timeline key={kind + id} owner={kind} id={id} />}
    </article>
  }
  return <>{content}
    {editing !== null && <RecordForm kind={kind} recordId={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    {deleting && <DeleteDialog kind={kind} record={deleting} onClose={() => setDeleting(null)} onDeleted={() => { if (id === deleting.id) window.location.hash = href(kind) }} />}
  </>
}
