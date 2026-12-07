import { useState, type FormEvent } from 'react'
import { ArrowRightLeft, FileText, Mail, Phone, Plus } from 'lucide-react'
import { request, useData } from '../data'
import type { TimelineEvent } from '../types'
import { dateLabel } from '../format'
import { Actions, changedFields, Field, Modal, useSave } from './shared'
import { DeleteDialog } from './DeleteDialog'

type Owner = 'contacts' | 'deals'
const icons = { Stage: ArrowRightLeft, Email: Mail, Call: Phone, Note: FileText }

function ActivityForm({ owner, id, event, onClose }: { owner: Owner; id: number; event?: TimelineEvent; onClose: () => void }) {
  const { state } = useData()
  const { busy, error, save, persisted } = useSave(onClose)
  const [initialTime] = useState(() => event?.occurred_at.slice(0, 16) ?? (state.today + 'T' + new Date().toTimeString().slice(0, 5)))
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const occurrence = String(form.get('occurred_at'))
    const body = { type: form.get('type'), description: String(form.get('description')).trim(), follow_up_date: form.get('follow_up_date') || null,
      occurred_at: event && occurrence === initialTime ? event.occurred_at : occurrence,
      contact_id: owner === 'contacts' ? id : null, deal_id: owner === 'deals' ? id : null }
    const changes = event ? changedFields(event, body) : body
    void save(() => request('/api/activities' + (event ? '/' + event.id : ''), event ? 'PATCH' : 'POST', changes))
  }
  return <Modal title={event ? 'Edit activity' : 'Log activity'} busy={busy} onClose={onClose}>
    <form onSubmit={submit}>
      <fieldset className="record-grid" disabled={busy || persisted}>
        <Field label="Type" wide><select name="type" defaultValue={event?.type ?? 'Note'} autoFocus>{['Note', 'Call', 'Email'].map(t => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Description" wide><textarea name="description" required defaultValue={event?.description} /></Field>
        <Field label="Occurred at"><input type="datetime-local" name="occurred_at" required defaultValue={initialTime} /></Field>
        <Field label="Follow-up date"><input type="date" name="follow_up_date" defaultValue={event?.follow_up_date ?? ''} /></Field>
      </fieldset>
      {error && <p role="alert" className="record-error">{error}</p>}
      <Actions onClose={onClose} busy={busy} label={persisted ? 'Retry refresh' : 'Save'} />
    </form>
  </Modal>
}

export function Timeline({ owner, id }: { owner: Owner; id: number }) {
  const { state } = useData()
  const events = state.events.filter(item => (owner === 'contacts' ? item.contact_id : item.deal_id) === id)
  const [editing, setEditing] = useState<TimelineEvent | 'new' | null>(null)
  const [deleting, setDeleting] = useState<TimelineEvent | null>(null)
  return <section className="panel record-history">
    <div className="record-history-head"><h2>Timeline</h2><button className="secondary" onClick={() => setEditing('new')}><Plus aria-hidden="true" size={15} /> Log activity</button></div>
    {events.length === 0 && <p className="muted">No activity yet.</p>}
    {events.length > 0 && <ul className="record-timeline" aria-label="Timeline">{events.map(item => {
      const Icon = icons[item.type]
      return <li key={item.kind + '-' + item.id}>
        <span className={'record-event-icon ' + item.kind}><Icon size={16} aria-hidden="true" /></span>
        <div className="record-event-copy">
          <div className="record-event-meta"><strong>{item.type}</strong><time dateTime={item.occurred_at}>
            {new Date(item.occurred_at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}
          </time></div>
          <p>{item.description}</p>
          {item.follow_up_date && <small>{item.done ? 'Follow-up done' : 'Follow-up'} · <span className="mono">{dateLabel(item.follow_up_date)}</span></small>}
        </div>
        {item.kind === 'activity' && <div className="record-inline-actions"><button onClick={() => setEditing(item)}>Edit</button>
          <button onClick={() => setDeleting(item)}>Delete</button></div>}
      </li>
    })}</ul>}
    {editing && <ActivityForm owner={owner} id={id} event={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    {deleting && <DeleteDialog kind="activities" record={{ id: deleting.id, name: deleting.description }} onClose={() => setDeleting(null)} />}
  </section>
}
