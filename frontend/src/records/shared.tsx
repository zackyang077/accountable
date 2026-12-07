import { cloneElement, useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useData } from '../data'
import type { Kind } from '../types'

export const singular = { organizations: 'organization', contacts: 'contact', deals: 'deal', activities: 'activity' }
export const titles = { organizations: 'Organizations', contacts: 'Contacts', deals: 'Deals' }
export const statuses = ['Lead', 'Qualified', 'Customer'] as const
export const href = (kind: Kind, id?: number) => '#/' + kind + (id === undefined ? '' : '/' + id)

export function changedFields(original: object, submitted: Record<string, unknown>, edited: Iterable<string> = Object.keys(submitted)) {
  const before = new Map(Object.entries(original))
  const changes: Record<string, unknown> = {}
  for (const field of edited) {
    if (field in submitted && submitted[field] !== before.get(field)) changes[field] = submitted[field]
  }
  return changes
}

export function Modal({ title, onClose, children, busy = false }: {
  title: string; onClose: () => void; children: ReactNode; busy?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const label = useId()
  useEffect(() => {
    const dialog = ref.current!
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.open = true
    return () => { if (typeof dialog.close === 'function') dialog.close() }
  }, [])
  return <dialog ref={ref} aria-labelledby={label} className="record-modal"
    onCancel={event => { event.preventDefault(); if (!busy) onClose() }}>
    <div className="record-modal-head">
      <h2 id={label}>{title}</h2>
      <button className="record-close" type="button" aria-label="Close" onClick={onClose} disabled={busy}><X size={18} /></button>
    </div>
    {children}
  </dialog>
}

export function useSave(onClose: () => void) {
  const { refresh } = useData()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)
  const persisted = useRef(false)
  async function save(write: () => Promise<unknown>, onFailure?: (reason: unknown) => boolean) {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setError('')
    try {
      if (!persisted.current) {
        await write()
        persisted.current = true
      }
      await refresh()
      onClose()
    } catch (reason) {
      if (!onFailure?.(reason)) {
        setError(persisted.current ? 'Changes saved. Retry to refresh this view.' : errorText(reason))
      }
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }
  return { error, busy, save, persisted: persisted.current }
}

export const errorText = (reason: unknown) => reason instanceof Error ? reason.message : 'Unable to save changes. Please try again.'

export function Actions({ onClose, busy, label = 'Save', danger = false }: {
  onClose: () => void; busy: boolean; label?: string; danger?: boolean
}) {
  return <div className="record-actions">
    <button type="button" className="secondary" disabled={busy} onClick={onClose}>Cancel</button>
    <button type="submit" className={danger ? 'danger' : 'primary'} disabled={busy}>{busy ? 'Saving…' : label}</button>
  </div>
}

export function Field({ label, wide = false, children }: {
  label: string; wide?: boolean; children: ReactElement<{ id?: string }>
}) {
  const id = useId()
  return <div className={'record-field' + (wide ? ' record-wide' : '')}>
    <label htmlFor={id}>{label}</label>{cloneElement(children, { id })}
  </div>
}
