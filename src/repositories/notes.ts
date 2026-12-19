import { invoke, isTauri } from '@tauri-apps/api/core'
import type { JSONContent } from '@tiptap/core'
import { previewTransition, type Transition, type Lifecycle } from './recovery'
import type { Item } from '../types/workspace'

import type { Catalog, Change, EditorTags } from '../features/tags/tags'
import { changeTags, previewChange, previewEdit } from './tags'
import { label } from '../components/ui/dates'
export type JournalMetadata = { date: string; prompt?: string | null; dismissed: boolean }
export type Note = Pick<Item, 'id' | 'created' | 'modified' | 'title' | 'tags'> & {
  files?: string[]
  lifecycle?: Lifecycle
  calendarDate?: string
  journal?: JournalMetadata
  revision: number
  favorite: boolean
  text: string
  status: 'active' | 'archived' | 'trash'
  notebook: string
  folder: string
}
export type Repository = {
  transition: Transition
  read: (note: Note) => Promise<JSONContent>
  save: (
    note: Note,
    content: JSONContent,
    update?: EditorTags,
    catalog?: Catalog,
  ) => Promise<number | [number, Catalog | null]>
  change?: (catalog: Catalog, change: Change) => Promise<Catalog>
}
export const desktop: Repository = {
  transition: ({ version }, notes, action) =>
    invoke('transition_documents', {
      version,
      documents: notes.map((n) => [n.id, n.revision]),
      action,
    }),
  read: ({ id, revision }) => invoke('read_note', { id, revision }),
  save: (note, content, update) =>
    invoke('save_note', { note: { ...note, files: undefined }, content, update }),
  change: ({ version }, change) => changeTags(version, change),
}
export async function initialize() {
  const [notes, catalog, retention] =
    await invoke<[Note[], Catalog, import('../features/archive/retention').Retention]>('list_notes')
  return { notes, catalog, retention }
}
export function repository(items: readonly Item[]): Repository | undefined {
  if (isTauri()) return desktop
  if (import.meta.env.DEV) {
    const docs = new Map<string, JSONContent>(
      items.map((i) => [
        i.id,
        {
          type: 'doc',
          content: [
            { type: 'paragraph', content: i.preview ? [{ type: 'text', text: i.preview }] : [] },
          ],
        },
      ]),
    )
    return {
      transition: previewTransition((id) => docs.delete(id)),
      async read(n) {
        const doc = docs.get(n.id)
        if (!doc) throw Error()
        return doc
      },
      async change(catalog, change) {
        return previewChange(catalog, change)
      },
      async save(n, doc, update, catalog) {
        if (n.status !== 'active' || (n.revision > 0 && !docs.has(n.id))) throw Error()
        const next = update && catalog ? previewEdit(catalog, n, update) : null
        docs.set(n.id, doc)
        return [n.revision + 1, next]
      },
    }
  }
}
export function asItem(note: Note): Item {
  return {
    id: note.id,
    title: displayTitle(note),
    date: note.journal?.date ?? note.calendarDate,
    kind: note.journal ? 'Journal' : 'Notes',
    preview: note.text.slice(0, 240),
    text: note.text,
    created: note.created,
    modified: note.modified,
    favorite: note.favorite,
    tags: note.tags,
  }
}

export function displayTitle(note: Note) {
  return note.title.trim() || (note.journal ? label(note.journal.date) : 'Untitled')
}
