import { useRef, useState, type FormEvent } from 'react'
import { request, useData } from '../data'
import { PROBABILITY, STAGES, type Deal, type Kind, type Stage } from '../types'
import { Actions, changedFields, Field, Modal, singular, statuses, useSave } from './shared'

export function RecordForm({ kind, recordId, initialStage, onClose, onSaved }: {
  kind: Kind; recordId?: number; initialStage?: Stage; onClose: () => void; onSaved?: () => void
}) {
  const { state } = useData()
  // Keep the opening values as the baseline even if a focus refresh loads another tab's edits.
  const [original] = useState(() => state[kind].find(item => item.id === recordId))
  const edited = useRef(new Set<string>())
  const org = original && 'industry' in original ? original : undefined
  const contact = original && 'status' in original ? original : undefined
  const deal = original && 'stage' in original ? original : undefined
  const { save, error, busy, persisted } = useSave(() => { onSaved?.(); onClose() })
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (key: string) => String(form.get(key) ?? '').trim()
    const id = (key: string) => value(key) ? Number(value(key)) : null
    const name = value('name')
    let body: Record<string, unknown>
    if (kind === 'organizations') {
      body = { name, website: value('website'), industry: value('industry'), notes: value('notes') }
    } else if (kind === 'contacts') {
      body = { name, organization_id: id('organization_id'), status: value('status'), phone: value('phone'),
        job_title: value('job_title'), email: value('email') }
    } else {
      const stage = (value('stage') || deal?.stage) as Stage
      body = { name, stage, organization_id: id('organization_id'), main_contact_id: id('main_contact_id'),
        probability: value('probability') === '' ? PROBABILITY[stage] : Number(value('probability')),
        value_cents: Math.round(Number(value('value')) * 100), expected_close_date: value('expected_close_date') }
    }
    const changes = original ? changedFields(original, body, edited.current) : body
    void save(() => request('/api/' + kind + (recordId ? '/' + recordId : ''), recordId ? 'PATCH' : 'POST', changes))
  }
  return <Modal title={(recordId ? 'Edit ' : 'Add ') + singular[kind]} onClose={onClose} busy={busy}>
    <form onSubmit={submit} onChange={event => {
      const field = event.target.name
      edited.current.add(field === 'value' ? 'value_cents' : field)
    }}>
      <fieldset className="record-grid" disabled={busy || persisted}>
        <Field label="Name" wide><input name="name" required pattern={'.*\\S.*'} autoFocus defaultValue={original?.name} /></Field>
        {kind === 'organizations' && <>
          <Field label="Website"><input name="website" defaultValue={org?.website} /></Field>
          <Field label="Industry"><input name="industry" defaultValue={org?.industry} /></Field>
          <Field label="Notes" wide><textarea name="notes" defaultValue={org?.notes} /></Field>
        </>}
        {kind === 'contacts' && <>
          <Field label="Status"><select name="status" defaultValue={contact?.status ?? 'Lead'}>{statuses.map(s => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Organization"><select name="organization_id" defaultValue={contact?.organization_id ?? ''}>
            <option value="">No organization</option>{state.organizations.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select></Field>
          <Field label="Job title" wide><input name="job_title" defaultValue={contact?.job_title} /></Field>
          <Field label="Email"><input name="email" type="email" defaultValue={contact?.email} /></Field>
          <Field label="Phone"><input name="phone" type="tel" defaultValue={contact?.phone} /></Field>
        </>}
        {kind === 'deals' && <DealFields deal={deal} initialStage={initialStage} />}
      </fieldset>
      {error && <p className="record-error" role="alert">{error}</p>}
      <Actions onClose={onClose} busy={busy} label={persisted ? 'Retry refresh' : 'Save'} />
    </form>
  </Modal>
}

function DealFields({ deal, initialStage }: { deal?: Deal; initialStage?: Stage }) {
  const { state } = useData()
  const [stage, setStage] = useState<Stage>(deal?.stage ?? initialStage ?? 'New')
  const [probability, setProbability] = useState(String(deal?.probability ?? PROBABILITY[stage]))
  const fixed = stage === 'Won' || stage === 'Lost' || Boolean(deal && stage !== deal.stage)
  function changeStage(next: Stage) {
    setStage(next)
    setProbability(String(deal && next === deal.stage ? deal.probability : PROBABILITY[next]))
  }
  return <>
    <Field label="Organization"><select name="organization_id" required defaultValue={deal?.organization_id ?? ''}>
      <option value="">Select organization</option>{state.organizations.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select></Field>
    <Field label="Main contact"><select name="main_contact_id" defaultValue={deal?.main_contact_id ?? ''}>
      <option value="">No main contact</option>{state.contacts.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select></Field>
    <Field label="Stage"><select name="stage" value={stage} disabled={deal?.stage === 'Won'} onChange={e => changeStage(e.target.value as Stage)}>
      {STAGES.map(s => <option key={s}>{s}</option>)}
    </select></Field>
    <Field label="Probability (%)"><input name="probability" type="number" min="0" max="100" step="1" required value={probability}
      disabled={fixed} onChange={e => setProbability(e.target.value)} /></Field>
    <Field label="Value (USD)"><input name="value" type="number" min="0" step="0.01" required defaultValue={deal && (deal.value_cents / 100).toFixed(2)} /></Field>
    <Field label="Expected close date"><input name="expected_close_date" type="date" required defaultValue={deal?.expected_close_date} /></Field>
    {deal?.actual_close_date && <Field label="Actual close date"><input type="date" readOnly value={deal.actual_close_date} /></Field>}
  </>
}
