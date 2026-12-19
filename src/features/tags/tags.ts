import type { Note } from '../../repositories/notes'
export const colors = [
  'sage',
  'olive',
  'sand',
  'amber',
  'rose',
  'lavender',
  'slate',
  'teal',
  'gray',
] as const
export type Color = (typeof colors)[number]
export type Fields = { name: string; description: string; color: Color }
export type Tag = Fields & {
  id: string
  created: number
  modified: number
  deleted: boolean
  documents: string[]
}
export type Catalog = { version: number; tags: Tag[] }
export type Change =
  | ({ action: 'create' | 'edit'; id: string } & Fields)
  | { action: 'delete' | 'restore'; id: string }
  | { action: 'recover' | 'purge'; ids: string[]; name?: string }
  | { action: 'merge'; id: string; target: string }
  | { action: 'add' | 'remove'; documents: [string, number][]; ids: string[] }
export type EditorTags = { version: number; additions: [string, string][] }

export function tagNames(records: readonly { tags: string[] }[]) {
  return [...new Set(records.flatMap((n) => n.tags))].sort((a, b) => a.localeCompare(b))
}
export function displayName(raw: string) {
  return raw.trim().replace(/^#+/, '').trim()
}
export function normalizeTag(raw: string) {
  return displayName(raw).toLowerCase()
}
export function nameError(name: string) {
  if (!name || name.startsWith('#')) return 'Enter a tag name.'
  if (name.length > 60) return 'Use at most 60 characters.'
  if (/\p{Cc}/u.test(name)) return 'Remove control characters.'
}
export function findName(tags: Tag[], name: string) {
  const key = normalizeTag(name)
  return tags.find((t) => normalizeTag(t.name) === key)
}
export function editorUpdate(
  catalog: Catalog,
  note: Note,
  previous?: Note,
): EditorTags | undefined {
  const before = previous?.tags ?? []
  if (before.length === note.tags.length && before.every((t, i) => note.tags[i] === t)) return
  const existing = new Set(catalog.tags.map((t) => t.name))
  return {
    version: catalog.version,
    additions: note.tags
      .filter((name) => !existing.has(name))
      .map((name) => [crypto.randomUUID(), name]),
  }
}
export function project(notes: Note[], catalog: Catalog) {
  const names = new Map<string, string[]>()
  for (const tag of catalog.tags)
    if (!tag.deleted)
      for (const id of tag.documents) {
        const tags = names.get(id) ?? []
        tags.push(tag.name)
        names.set(id, tags)
      }
  return notes.map((n) => {
    const tags = names.get(n.id) ?? []
    return tags.length === n.tags.length && tags.every((t, i) => t === n.tags[i])
      ? n
      : { ...n, tags }
  })
}
export function newTag(id: string, name: string): Tag {
  const time = Date.now()
  return {
    id,
    name,
    color: 'sage',
    description: '',
    created: time,
    modified: time,
    deleted: false,
    documents: [],
  }
}
export function fromItems(items: readonly { id: string; tags: string[] }[]): Catalog {
  const map = new Map<string, Tag>()
  for (const item of items)
    for (const name of item.tags) {
      const key = normalizeTag(name)
      const tag = map.get(key) ?? newTag(crypto.randomUUID(), name)
      tag.documents.push(item.id)
      map.set(key, tag)
    }
  return { version: 0, tags: [...map.values()] }
}
export type Filter = 'All' | 'Notes' | 'Journal'
export type Group = {
  tag: Tag
  Notes: Note[]
  Journal: Note[]
  all: Note[]
  totalNotes: number
  recent: number
}
export function groups(tags: Tag[], notes: Note[]) {
  const byId = new Map(notes.map((n) => [n.id, n]))
  return tags.map((tag) => {
    const all: Note[] = [],
      Notes: Note[] = [],
      Journal: Note[] = []
    let totalNotes = 0,
      recent = 0
    for (const id of tag.documents) {
      const n = byId.get(id)
      if (!n) continue
      if (!n.journal) totalNotes++
      if (n.status !== 'active') continue
      all.push(n)
      if (n.journal) Journal.push(n)
      else Notes.push(n)
      recent = Math.max(recent, n.modified)
    }
    return { tag, Notes, Journal, all, totalNotes, recent }
  })
}
export function sorted(
  groups: Group[],
  sort: string,
  filter: Filter,
  query: string,
  scope: string,
) {
  const key = query.toLowerCase().trim()
  const count = (g: Group) => (filter === 'All' ? g.all.length : g[filter].length)
  return groups
    .filter(
      (g) =>
        g.tag.deleted === (scope === 'Deleted') &&
        (scope !== 'Unused' || !g.all.length) &&
        (filter === 'All' || count(g)) &&
        [g.tag.name, g.tag.description].some((s) => s.toLowerCase().includes(key)),
    )
    .sort((a, b) => {
      const diff =
        sort === 'Most used'
          ? count(b) - count(a)
          : sort === 'Least used'
            ? count(a) - count(b)
            : sort === 'Recently created'
              ? b.tag.created - a.tag.created
              : sort === 'Recently used'
                ? b.recent - a.recent
                : 0
      return diff || a.tag.name.localeCompare(b.tag.name)
    })
}
