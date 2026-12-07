import { useMemo, useState, type CSSProperties } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, Plus, Search } from 'lucide-react'
import { flexRender, getCoreRowModel, getFilteredRowModel, getSortedRowModel, useReactTable, type ColumnDef, type SortingState } from '@tanstack/react-table'
import { useData } from '../data'
import { dateLabel, money } from '../format'
import type { AppState, Kind } from '../types'
import { href, singular, statuses, titles } from './shared'

type Cell = { value: string | number; label?: string; url?: string; late?: boolean; mono?: boolean; badge?: boolean }
type GridRow = { id: number; cells: Record<string, Cell> }
const headings = {
  organizations: ['Name', 'Website', 'Industry'],
  contacts: ['Name', 'Status', 'Organization', 'Job title', 'Email', 'Phone'],
  deals: ['Name', 'Organization', 'Main contact', 'Stage', 'Value (USD)', 'Probability', 'Expected close date'],
}
const tones: Record<string, string> = {
  Lead: '#06d6a0', Customer: '#f78c6b', New: '#06d6a0', Qualified: '#ffc145', Proposal: '#f78c6b',
  Negotiation: '#118ab2', Won: '#ef476f', Lost: '#073b4c',
}

export function Badge({ value }: { value: string }) {
  return <span className="record-pill" style={{ '--record-tone': tones[value] } as CSSProperties}><i aria-hidden="true" />{value}</span>
}

function gridRows(kind: Kind, state: AppState): GridRow[] {
  const named = (item: { id: number; name: string }, target: Kind): Cell => ({ value: item.name, url: href(target, item.id) })
  if (kind === 'organizations') return state.organizations.map(org => ({
    id: org.id, cells: { Name: named(org, kind), Website: { value: org.website }, Industry: { value: org.industry } },
  }))
  const orgs = new Map(state.organizations.map(org => [org.id, named(org, 'organizations')]))
  const missing = { value: '' }
  if (kind === 'contacts') return state.contacts.map(person => ({
    id: person.id, cells: {
      Name: named(person, kind), Status: { value: person.status, badge: true }, Organization: orgs.get(person.organization_id ?? -1) ?? missing,
      'Job title': { value: person.job_title }, Email: { value: person.email }, Phone: { value: person.phone, mono: true },
    },
  }))
  const contacts = new Map(state.contacts.map(person => [person.id, named(person, 'contacts')]))
  return state.deals.map(deal => ({
    id: deal.id, cells: {
      Name: named(deal, kind), Organization: orgs.get(deal.organization_id) ?? missing, 'Main contact': contacts.get(deal.main_contact_id ?? -1) ?? missing,
      Stage: { value: deal.stage, badge: true }, 'Value (USD)': { value: deal.value_cents, label: money(deal.value_cents), mono: true },
      Probability: { value: deal.probability, label: deal.probability + '%', mono: true },
      'Expected close date': { value: deal.expected_close_date, label: dateLabel(deal.expected_close_date), late: deal.late, mono: true },
    },
  }))
}

function CellView({ cell }: { cell: Cell }) {
  const label = cell.label ?? cell.value
  if (cell.url) return <a href={cell.url}>{label}</a>
  if (cell.badge) return <Badge value={String(label)} />
  return <span className={cell.late ? 'record-date' : undefined}>
    <span className={cell.mono ? 'mono' : undefined}>{label === '' ? '—' : label}</span>
    {cell.late && <span className="late">Late</span>}
  </span>
}

export function RecordTable({ kind, onEdit, onDelete, onAdd }: {
  kind: Kind; onEdit: (id: number) => void; onDelete: (id: number) => void; onAdd: () => void
}) {
  const { state } = useData()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [sorting, setSorting] = useState<SortingState>([])
  const rows = useMemo(() => gridRows(kind, state), [kind, state])
  const data = useMemo(() => status && kind === 'contacts' ? rows.filter(row => row.cells.Status.value === status) : rows, [rows, kind, status])
  const columns = useMemo<ColumnDef<GridRow>[]>(() => headings[kind].map(key => ({
    id: key, header: key, accessorFn: row => row.cells[key].value, cell: info => <CellView cell={info.row.original.cells[key]} />,
    sortDescFirst: false, sortingFn: key === 'Value (USD)' || key === 'Probability' ? 'basic' : 'text',
  })), [kind])
  const table = useReactTable({
    data, columns, state: { globalFilter: search, sorting }, onSortingChange: setSorting, enableSortingRemoval: false,
    getCoreRowModel: getCoreRowModel(), getFilteredRowModel: getFilteredRowModel(), getSortedRowModel: getSortedRowModel(),
    getRowId: row => String(row.id), getColumnCanGlobalFilter: () => true,
    globalFilterFn: (row, columnId, query: string) => {
      const cell = row.original.cells[columnId]
      const text = [cell.label ?? cell.value, cell.late ? 'Late' : '', columnId === 'Expected close date' ? cell.value : ''].join(' ')
      return text.toLowerCase().includes(query.trim().toLowerCase())
    },
  })
  const matches = table.getRowModel().rows
  return <>
    <header className="page-header"><h1>{titles[kind]}</h1><button className="primary" onClick={onAdd}><Plus aria-hidden="true" size={16} /> Add {singular[kind]}</button></header>
    <section className="panel record-list-panel" aria-label={titles[kind] + ' records'}>
      <div className="record-tools">
        <label className="record-search"><Search size={17} aria-hidden="true" /><input type="search" aria-label={'Search ' + kind}
          placeholder={'Search ' + kind} value={search} onChange={e => setSearch(e.target.value)} /></label>
        {kind === 'contacts' && <div className="record-filter"><label htmlFor="record-status-filter">Status</label><select id="record-status-filter" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">All statuses</option>{statuses.map(s => <option key={s}>{s}</option>)}</select></div>}
        <span className="record-result-count">{matches.length}{matches.length < rows.length && ' of ' + rows.length} {rows.length === 1 ? singular[kind] : kind}</span>
      </div>
      <div className="record-table-scroll">
        <table className="record-table" aria-label={titles[kind]}>
          <thead><tr>{table.getHeaderGroups()[0].headers.map(h => {
            const sorted = h.column.getIsSorted()
            const Icon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown
            return <th scope="col" key={h.id} aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'}>
              <button onClick={h.column.getToggleSortingHandler()}>{flexRender(h.column.columnDef.header, h.getContext())}<Icon aria-hidden="true" size={12} /></button>
            </th>
          })}<th scope="col">Actions</th></tr></thead>
          <tbody>{matches.map(row => <tr key={row.id}>{row.getVisibleCells().map(cell =>
            <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}
            <td><div className="record-inline-actions"><button onClick={() => onEdit(row.original.id)}>Edit</button>
              <button onClick={() => onDelete(row.original.id)}>Delete</button></div></td>
          </tr>)}</tbody>
        </table>
      </div>
      {matches.length === 0 && <p className="record-empty">{rows.length === 0 ? 'No ' + kind + ' yet.' : 'No ' + kind + ' match your filters.'}</p>}
    </section>
  </>
}
