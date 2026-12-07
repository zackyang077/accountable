import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RecordsPage, RecordForm } from './index'
import type { AppState } from '../types'

const api = vi.hoisted(() => ({ request: vi.fn(), refresh: vi.fn() }))
vi.mock('../data', async (load) => ({
  ...(await load<typeof import('../data')>()),
  request: api.request,
  useData: () => ({ state, refresh: api.refresh }),
}))

const shared = {
  today: '2026-12-07',
  organizations: [
    { id: 1, name: 'Aster Works', website: 'aster.example', industry: 'Design', notes: 'Met in June' },
    { id: 2, name: 'Birch Works', website: '', industry: 'Transport', notes: '' },
  ],
  contacts: [
    { id: 1, name: 'Zoë Kim', status: 'Lead', organization_id: 1, job_title: 'Buyer', email: '', phone: '312-555-0112' },
    { id: 2, name: 'Ada Ray', status: 'Customer', organization_id: 1, job_title: 'Principal', email: 'ada@aster.example', phone: '' },
    { id: 3, name: 'Bo Kerr', status: 'Lead', organization_id: 2, job_title: '', email: '', phone: '' },
  ],
  deals: [
    { id: 9, name: 'Print run', organization_id: 1, main_contact_id: 1, stage: 'Qualified', value_cents: 200, probability: 41, expected_close_date: '2026-01-12', actual_close_date: null, position: 0, late: true },
    { id: 10, name: 'Site survey', organization_id: 2, main_contact_id: null, stage: 'Won', value_cents: 10000, probability: 100, expected_close_date: '2025-11-28', actual_close_date: '2025-12-01', position: 0, late: false },
  ],
  events: [],
}
const state = shared as unknown as AppState
const impact = {
  record: { id: 1, name: 'Aster Works' }, revision: 'a', organization: null, main_contact: null,
  blocked: false, contacts: [], deals: [], timeline_count: 0, follow_up_count: 0,
}
const orgBlockers = { ...impact, blocked: true, contacts: shared.contacts.slice(0, 2), deals: shared.deals.slice(0, 1) }
const labelValues = (column: number) => screen.getAllByRole('row').slice(1).map(row => within(row).getAllByRole('cell')[column].textContent)
const heading = (name: string) => within(screen.getByRole('columnheader', { name })).getByRole('button')

beforeEach(() => {
  vi.clearAllMocks()
  api.refresh.mockResolvedValue(undefined)
  api.request.mockReset()
})
afterEach(cleanup)

describe('record tables', () => {
  it('matches displayed company, phone and job title case-insensitively and combines status with search', async () => {
    const user = userEvent.setup()
    render(<RecordsPage kind="contacts" />)
    const search = screen.getByRole('searchbox', { name: 'Search contacts' })
    await user.type(search, 'AsTeR')
    expect(labelValues(0).sort()).toEqual(['Ada Ray', 'Zoë Kim'])
    await user.selectOptions(screen.getByLabelText('Status'), 'Lead')
    expect(labelValues(0)).toEqual(['Zoë Kim'])
    fireEvent.change(search, { target: { value: '555-0112' } })
    expect(labelValues(0)).toEqual(['Zoë Kim'])
    fireEvent.change(search, { target: { value: 'BuYeR' } })
    expect(labelValues(0)).toEqual(['Zoë Kim'])
    fireEvent.change(search, { target: { value: 'nonexistent' } })
    expect(screen.queryByRole('link', { name: 'Zoë Kim' })).toBeNull()
    expect(screen.getByText(/no contacts/i)).toBeTruthy()
  })

  it('finds deals by main contact and sorts names, numeric USD values and dates in both directions', async () => {
    const user = userEvent.setup()
    render(<RecordsPage kind="deals" />)
    const search = screen.getByRole('searchbox', { name: 'Search deals' })
    await user.type(search, 'KIm')
    expect(labelValues(0)).toEqual(['Print run'])
    await user.clear(search)
    for (const [label, first, second] of [
      ['Name', 'Print run', 'Site survey'],
      ['Value (USD)', 'Print run', 'Site survey'],
      ['Expected close date', 'Site survey', 'Print run'],
    ]) {
      await user.click(heading(label))
      expect(labelValues(0)).toEqual([first, second])
      await user.click(heading(label))
      expect(labelValues(0)).toEqual([second, first])
    }
    expect(screen.getAllByText('Late')).toHaveLength(1)
  })
})

describe('record forms', () => {
  it('defaults to Lead, saves with just name and phone, and retains inputs after an API failure', async () => {
    const user = userEvent.setup()
    const close = vi.fn()
    api.request.mockRejectedValueOnce(new Error('Save failed')).mockResolvedValueOnce({ id: 33 })
    render(<RecordForm kind="contacts" onClose={close} />)
    expect((screen.getByLabelText('Status') as HTMLSelectElement).value).toBe('Lead')
    await user.type(screen.getByLabelText('Name'), 'Lee Singh')
    await user.type(screen.getByLabelText('Phone'), '312-555-0122')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Save failed')
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Lee Singh')
    expect((screen.getByLabelText('Phone') as HTMLInputElement).value).toBe('312-555-0122')
    expect(close).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(api.request).toHaveBeenLastCalledWith('/api/contacts', 'POST', expect.objectContaining({
      name: 'Lee Singh', phone: '312-555-0122', organization_id: null, status: 'Lead',
    }))
    expect(close).toHaveBeenCalledOnce()
  })

  it('uses the chosen column default and requires the organization, date and valid USD value', async () => {
    const user = userEvent.setup()
    render(<RecordForm kind="deals" initialStage="Negotiation" onClose={vi.fn()} />)
    const value = screen.getByLabelText('Value (USD)') as HTMLInputElement
    const date = screen.getByLabelText('Expected close date') as HTMLInputElement
    const org = screen.getByLabelText('Organization') as HTMLSelectElement
    expect((screen.getByLabelText('Stage') as HTMLSelectElement).value).toBe('Negotiation')
    expect((screen.getByLabelText('Probability (%)') as HTMLInputElement).value).toBe('75')
    expect(org.required && date.required && value.required).toBe(true)
    await user.type(screen.getByLabelText('Name'), 'Design update')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(api.request).not.toHaveBeenCalled()
    await user.selectOptions(org, '1')
    fireEvent.change(date, { target: { value: '2027-01-07' } })
    fireEvent.change(value, { target: { value: '-1' } })
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(api.request).not.toHaveBeenCalled()
    fireEvent.change(value, { target: { value: '21.95' } })
    await user.selectOptions(screen.getByLabelText('Stage'), 'Qualified')
    expect((screen.getByLabelText('Probability (%)') as HTMLInputElement).value).toBe('25')
    api.request.mockResolvedValueOnce({ id: 40 })
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(api.request).toHaveBeenLastCalledWith('/api/deals', 'POST', expect.objectContaining({
      organization_id: 1, main_contact_id: null, value_cents: 2195, stage: 'Qualified', probability: 25,
    }))
  })

  it('keeps an existing override on edits and locks a won deal to its stage and probability', () => {
    const view = render(<RecordForm kind="deals" recordId={9} onClose={vi.fn()} />)
    expect((screen.getByLabelText('Probability (%)') as HTMLInputElement).value).toBe('41')
    view.unmount()
    render(<RecordForm kind="deals" recordId={10} onClose={vi.fn()} />)
    expect((screen.getByLabelText('Stage') as HTMLSelectElement).disabled).toBe(true)
    const probability = screen.getByLabelText('Probability (%)') as HTMLInputElement
    expect(probability.value).toBe('100')
    expect(probability.disabled || probability.readOnly).toBe(true)
  })

  it('does not clear a reassigned main contact when the old option disappears during a rename', async () => {
    const user = userEvent.setup()
    const contacts = state.contacts
    const deals = state.deals
    const props = { kind: 'deals' as const, recordId: 9, onClose: vi.fn() }
    const view = render(<RecordForm {...props} />)
    try {
      await user.clear(screen.getByLabelText('Name'))
      await user.type(screen.getByLabelText('Name'), 'Updated print run')
      state.contacts = contacts.filter(person => person.id !== 1)
      state.deals = deals.map(deal => deal.id === 9 ? { ...deal, main_contact_id: 2 } : deal)
      view.rerender(<RecordForm {...props} />)
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(api.request).toHaveBeenCalledWith('/api/deals/9', 'PATCH', { name: 'Updated print run' })
    } finally {
      state.contacts = contacts
      state.deals = deals
    }
  })
})

describe('deletion review', () => {
  it('names and links every blocking record and allows cancellation without deleting', async () => {
    const user = userEvent.setup()
    api.request.mockResolvedValueOnce(orgBlockers)
    render(<RecordsPage kind="organizations" />)
    await user.click(within(screen.getByRole('row', { name: /Aster Works/ })).getByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('dialog', { name: 'Linked records' })
    for (const [name, url] of [['Zoë Kim', '#/contacts/1'], ['Ada Ray', '#/contacts/2'], ['Print run', '#/deals/9']]) {
      expect(within(dialog).getByRole('link', { name }).getAttribute('href')).toBe(url)
    }
    expect(within(dialog).queryByRole('button', { name: 'Delete' })).toBeNull()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(api.request.mock.calls.map(call => call[0])).toEqual(['/api/organizations/1/deletion'])
  })

  it('discloses timeline and follow-up impact and the deals losing their main contact', async () => {
    const user = userEvent.setup()
    api.request.mockResolvedValueOnce({
      ...impact, record: shared.contacts[0], timeline_count: 3, follow_up_count: 2, deals: [shared.deals[0]],
      organization: { id: 2, name: 'Current company' },
    })
    render(<RecordsPage kind="contacts" />)
    await user.click(within(screen.getByRole('row', { name: /Zoë Kim/ })).getByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete Zoë Kim' })
    expect(await within(dialog).findByRole('link', { name: 'Print run' })).toBeTruthy()
    expect(within(dialog).getByRole('link', { name: 'Current company' }).getAttribute('href')).toBe('#/organizations/2')
    expect(dialog.textContent).toMatch(/3 timeline entries/)
    expect(dialog.textContent).toMatch(/2 follow-ups/)
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(api.request).toHaveBeenCalledTimes(1)
  })
})

describe('deletion after a relationship changes', () => {
  it('shows newly linked records returned by the final check without performing another delete', async () => {
    const user = userEvent.setup()
    const conflict = Object.assign(new Error('Organization has linked records'), { detail: orgBlockers })
    api.request.mockResolvedValueOnce(impact).mockRejectedValueOnce(conflict)
    render(<RecordsPage kind="organizations" />)
    await user.click(within(screen.getByRole('row', { name: /Aster Works/ })).getByRole('button', { name: 'Delete' }))
    const prompt = await screen.findByRole('dialog', { name: 'Delete Aster Works' })
    await user.click(await within(prompt).findByRole('button', { name: 'Delete' }))
    const blocked = await screen.findByRole('dialog', { name: 'Linked records' })
    expect(within(blocked).getByRole('link', { name: 'Print run' }).getAttribute('href')).toBe('#/deals/9')
    expect(within(blocked).queryByRole('button', { name: 'Delete' })).toBeNull()
    expect(api.request.mock.calls.filter(([,method]) => method === 'DELETE')).toHaveLength(1)
  })
})

it('shows stage events read-only and keeps the original occurrence time when editing a note', async () => {
  const user = userEvent.setup()
  const oldEvents = state.events
  state.events = [
    { id: 91, kind: 'activity', type: 'Note', description: 'Review the proofs', occurred_at: '2026-12-06T13:35:27', contact_id: null, deal_id: 9, follow_up_date: '2026-12-08', done: false },
    { id: 92, kind: 'stage', type: 'Stage', description: 'Moved from New to Qualified', occurred_at: '2026-12-06T08:00:00', contact_id: null, deal_id: 9, follow_up_date: null, done: false },
  ]
  try {
    api.request.mockResolvedValueOnce({ id: 91 })
    render(<RecordsPage kind="deals" id={9} />)
    const log = screen.getByRole('list', { name: 'Timeline' })
    const entries = within(log).getAllByRole('listitem')
    expect(entries[0].textContent).toContain('Review the proofs')
    expect(within(entries[1]).queryByRole('button')).toBeNull()
    await user.click(within(entries[0]).getByRole('button', { name: 'Edit' }))
    const form = screen.getByRole('dialog', { name: 'Edit activity' })
    await user.clear(within(form).getByLabelText('Follow-up date'))
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    expect(api.request).toHaveBeenLastCalledWith('/api/activities/91', 'PATCH', { follow_up_date: null })
  } finally {
    state.events = oldEvents
  }
})
