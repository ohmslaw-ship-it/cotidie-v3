import { displayTitle, type Note } from '../../repositories/notes'
import type { Tag } from '../tags/tags'

export const tabs = ['Archived', 'Trash', 'Deleted Tags'] as const
export type Tab = (typeof tabs)[number]
export type Row = {
  id: string
  title: string
  text: string
  time?: number | null
  kind: 'Note' | 'Journal entry' | 'Tag'
} & ({ note: Note; tag?: never } | { tag: Tag; note?: never })

export function collection(tab: Tab, notes: Note[], tags: Tag[]): Row[] {
  if (tab === 'Deleted Tags') {
    const valid = new Set(notes.map((n) => n.id))
    return tags
      .filter((t) => t.deleted)
      .map((tag) => ({
        tag: { ...tag, documents: [...new Set(tag.documents.filter((id) => valid.has(id)))] },
        kind: 'Tag',
        title: tag.name,
        id: tag.id,
        time: tag.modified,
        text: tag.description,
      }))
  }
  const archived = tab === 'Archived'
  return notes
    .filter((n) => n.status === (archived ? 'archived' : 'trash'))
    .map((note) => ({
      note,
      kind: note.journal ? 'Journal entry' : 'Note',
      title: displayTitle(note),
      id: note.id,
      time: archived ? note.lifecycle?.archivedAt : note.lifecycle?.deletedAt,
      text: note.text,
    }))
}
export function results(rows: Row[], query: string, kind: string, tag: string, sort: string) {
  const term = query.trim().toLowerCase()
  return rows
    .filter(
      (r) =>
        (!kind || r.kind === kind) &&
        (!tag || r.note?.tags.includes(tag)) &&
        (!term ||
          [r.title, r.note?.journal?.date, ...(r.note?.tags ?? []), r.text].some((s) =>
            s?.toLowerCase().includes(term),
          )),
    )
    .sort((a, b) => {
      const modified = (r: Row) => r.note?.modified ?? r.tag!.modified
      if (sort === 'Recently modified') return modified(b) - modified(a)
      if (sort === 'Title' || sort === 'Name') return a.title.localeCompare(b.title)
      if (!a.time || !b.time) return Number(!!b.time) - Number(!!a.time)
      return sort.startsWith('Oldest') ? a.time - b.time : b.time - a.time
    })
}
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
export const stamp = (time?: number | null) => (time ? dateFormat.format(time) : 'Date unavailable')
export const links = (tag: Tag) =>
  tag.documents.length + (tag.documents.length === 1 ? ' linked document' : ' linked documents')
