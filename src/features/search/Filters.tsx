import { useMemo } from 'react'
import { Button } from '../../components/ui'
import { options, defaults, type Filters, type Parsed } from './query'
import type { Session } from '../notes/session'

const labels = {
  type: 'Content',
  state: 'Location',
  basis: 'Date basis',
  range: 'Date range',
  files: 'Attachments',
  tagMode: 'Match tags',
  notebook: 'Notebook',
  folder: 'Folder',
  from: 'From',
  to: 'Through',
  favorite: 'Favorites only',
  tags: 'Tags',
}
type Props = { filters: Filters; set: (next: Filters) => void }
export function Indicators({
  filters: f,
  set,
  parsed,
  query,
  search,
  tagNames,
}: Props & {
  tagNames: Map<string, string>
  parsed: Parsed
  query: string
  search: (s: string) => void
}) {
  const keys = (Object.keys(f) as (keyof Filters)[]).filter(
    (k) => k !== 'tags' && f[k] !== defaults[k],
  )
  if (!keys.length && !f.tags.length && !parsed.operators.length) return null
  function remove(start?: number) {
    let next = query
    for (const op of [...parsed.operators].reverse())
      if (start === undefined || op.start === start)
        next = next.slice(0, op.start) + next.slice(op.start + op.text.length)
    search(next.trim())
  }
  return (
    <div className="search-line indicators">
      {parsed.operators.map((op) => (
        <Button key={op.start} onClick={() => remove(op.start)}>
          {op.text} ×
        </Button>
      ))}
      {keys.map((k) => (
        <Button
          key={k}
          onClick={() =>
            set({ ...f, [k]: defaults[k], ...(k === 'range' ? { from: '', to: '' } : {}) })
          }
        >
          {labels[k]} {String(f[k] === true ? '' : f[k])} ×
        </Button>
      ))}
      {f.tags.map((name) => (
        <Button key={name} onClick={() => set({ ...f, tags: f.tags.filter((t) => t !== name) })}>
          #{tagNames.get(name) ?? 'Unavailable tag'} ×
        </Button>
      ))}
      <Button
        onClick={() => {
          set(defaults)
          remove()
        }}
      >
        Clear all filters
      </Button>
    </div>
  )
}
export function FiltersPanel({ session, filters: f, set }: Props & { session: Session }) {
  const { notes, catalog } = session.snapshot()
  const names = useMemo(() => {
    const eligible = notes.filter((n) => n.status !== 'trash' && !n.journal)
    const list = (values: string[]) =>
      [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b))
    return {
      notebook: list(eligible.map((n) => n.notebook)),
      folder: list(
        eligible.filter((n) => !f.notebook || n.notebook === f.notebook).map((n) => n.folder),
      ),
      tags: catalog.tags.filter((t) => !t.deleted).sort((a, b) => a.name.localeCompare(b.name)),
    }
  }, [notes, catalog, f.notebook])
  return (
    <section className="filter-grid" aria-label="Advanced filters">
      {(Object.keys(options) as (keyof typeof options)[]).map((k) => (
        <label key={k}>
          {labels[k]}
          <select
            value={f[k]}
            onChange={(e) =>
              set({ ...f, [k]: e.target.value, ...(k === 'range' ? { from: '', to: '' } : {}) })
            }
          >
            {options[k].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      ))}
      {f.range === 'Custom' &&
        (['from', 'to'] as const).map((k) => (
          <label key={k}>
            {labels[k]}
            <input
              type="date"
              min="0001-01-01"
              max="9999-12-31"
              value={f[k]}
              onChange={(e) => set({ ...f, [k]: e.target.value })}
            />
          </label>
        ))}
      {(['notebook', 'folder'] as const).map((k) => (
        <label key={k}>
          {labels[k]}
          <select value={f[k]} onChange={(e) => set({ ...f, [k]: e.target.value })}>
            <option value="">All</option>
            {f[k] && !names[k].includes(f[k]) && <option value={f[k]}>Unavailable</option>}
            {names[k].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      ))}
      <label>
        Add tag
        <select
          value=""
          onChange={(e) => {
            if (e.target.value) set({ ...f, tags: [...f.tags, e.target.value] })
          }}
        >
          <option value="">Choose…</option>
          {names.tags
            .filter((t) => !f.tags.includes(t.id))
            .map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          checked={f.favorite}
          onChange={() => set({ ...f, favorite: !f.favorite })}
        />{' '}
        Favorites only
      </label>
    </section>
  )
}
