import { useEffect, useState } from 'react'
import { ApiError, request } from '../data'
import type { DeletionImpact, Kind } from '../types'
import { Actions, errorText, href, Modal, singular, useSave } from './shared'

type Named = { id: number; name: string }
export function DeleteDialog({ kind, record, onClose, onDeleted }: {
  kind: Kind | 'activities'; record: Named; onClose: () => void; onDeleted?: () => void
}) {
  const [impact, setImpact] = useState<DeletionImpact>()
  const [loadError, setLoadError] = useState('')
  const [reviewChanged, setReviewChanged] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const { busy, error, save, persisted } = useSave(() => { onDeleted?.(); onClose() })
  const path = '/api/' + kind + '/' + record.id
  useEffect(() => {
    let active = true
    request<DeletionImpact>(path + '/deletion')
      .then(data => { if (active) setImpact(data) })
      .catch(reason => { if (active) setLoadError(errorText(reason)) })
    return () => { active = false }
  }, [path, attempt])
  function finalCheck(reason: unknown) {
    if (reason instanceof ApiError && reason.status === 404) {
      setImpact(undefined)
      setLoadError(reason.message)
      return true
    }
    if (!reason || typeof reason !== 'object' || !('detail' in reason)) return false
    const changed = reason.detail as DeletionImpact | null
    if (!changed || typeof changed.blocked !== 'boolean') return false
    setReviewChanged(true)
    setImpact(changed)
    return true
  }
  function links(records: Named[], target: Kind) {
    return <ul className="record-link-list">{records.map(row => <li key={row.id}><a href={href(target, row.id)} onClick={onClose}>{row.name}</a></li>)}</ul>
  }
  const name = impact?.record.name ?? record.name
  const title = impact?.blocked ? 'Linked records' : 'Delete ' + name
  return <Modal title={title} onClose={onClose} busy={busy}>
    <form onSubmit={e => { e.preventDefault(); if (impact && !impact.blocked) void save(() => request(path, 'DELETE', impact), finalCheck) }}>
      {reviewChanged && !impact?.blocked && <p role="status">The deletion details changed. Review them before confirming.</p>}
      {impact?.blocked && <p>To delete <strong>{name}</strong>, first reassign or remove these linked records.</p>}
      {impact && !impact.blocked && <p>Delete this {singular[kind]}? {kind === 'organizations'
        ? 'It has no linked contacts or deals.'
        : 'This removes ' + impact.timeline_count + ' timeline ' + (impact.timeline_count === 1 ? 'entry' : 'entries') + ' and ' +
          impact.follow_up_count + ' ' + (impact.follow_up_count === 1 ? 'follow-up.' : 'follow-ups.')}</p>}
      {impact && kind === 'deals' && <p className="record-impact-note">Its pipeline card and reporting values will be removed.</p>}
      {impact?.organization && <p className="record-impact-note">This {singular[kind]} will be removed from the linked records on{' '}
        <a href={href('organizations', impact.organization.id)} onClick={onClose}>{impact.organization.name}</a>
        {impact.main_contact && <> and <a href={href('contacts', impact.main_contact.id)} onClick={onClose}>{impact.main_contact.name}</a></>}.
      </p>}
      {impact && impact.contacts.length > 0 && <><h3>Linked contacts</h3>{links(impact.contacts, 'contacts')}</>}
      {impact && impact.deals.length > 0 && <><h3>{kind === 'contacts' ? 'Deals that will lose their main contact' : 'Linked deals'}</h3>{links(impact.deals, 'deals')}</>}
      {!impact && !loadError && <p role="status">Checking linked records…</p>}
      {(error || loadError) && <p className="record-error" role="alert">{error || loadError}</p>}
      {impact && !impact.blocked ? <Actions busy={busy} onClose={onClose} label={persisted ? 'Retry refresh' : 'Delete'} danger />
        : <div className="record-actions">
          {loadError && <button type="button" className="secondary" onClick={() => { setLoadError(''); setAttempt(i => i + 1) }}>Retry</button>}
          <button type="button" className="secondary" onClick={onClose}>Cancel</button>
        </div>}
    </form>
  </Modal>
}
