import { timestamp } from '../../components/ui/dates'
import { Search, FileText, BookOpen, Ellipsis, ArrowRight } from 'lucide-react'
import type { Filter, Group } from './tags'
import { Button, IconButton } from '../../components/ui'
import { relative } from '../home/model'
import type { Note } from '../../repositories/notes'
export const kinds = ['All', 'Notes', 'Journal'] as const
export function KindIcon({ note }: { note: Note }) {
  return note.journal ? <BookOpen /> : <FileText />
}
export function Stamp({ note, now, entry = false }: { note: Note; now: Date; entry?: boolean }) {
  return (
    <small title={timestamp(note.modified)}>
      {entry && note.journal ? note.journal.date : relative(note.modified, now)}
    </small>
  )
}
export function More({ name, show }: { name: string; show: () => void }) {
  return <IconButton icon={Ellipsis} label={'Actions for ' + name} onClick={show} />
}
export function Types({
  value,
  change,
  group,
}: {
  value: Filter
  change: (kind: Filter) => void
  group?: Group
}) {
  return (
    <div className="tag-types">
      {kinds.map((k) => (
        <Button key={k} aria-pressed={value === k} onClick={() => change(k)}>
          {k}
          {group && ' (' + (k === 'All' ? group.all : group[k]).length + ')'}
        </Button>
      ))}
    </div>
  )
}
export function Query({
  label,
  value,
  change,
}: {
  label: string
  value: string
  change: (s: string) => void
}) {
  return (
    <label className="tag-search">
      <Search />
      <input
        type="search"
        aria-label={label}
        placeholder={label + '…'}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  )
}
export function Sort({
  options,
  value,
  change,
}: {
  options: string[]
  value: string
  change: (s: string) => void
}) {
  return (
    <select aria-label="Sort by" value={value} onChange={(e) => change(e.target.value)}>
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  )
}
export const pageSize = 48
export function Pages({
  total,
  page,
  go,
}: {
  total: number
  page: number
  go: (p: number) => void
}) {
  if (total <= pageSize) return null
  return (
    <div className="tag-line justify-center">
      <Button disabled={!page} onClick={() => go(page - 1)}>
        Previous
      </Button>
      <small>
        Page {page + 1} of {Math.ceil(total / pageSize)}
      </small>
      <Button disabled={(page + 1) * pageSize >= total} onClick={() => go(page + 1)}>
        Next <ArrowRight />
      </Button>
    </div>
  )
}
