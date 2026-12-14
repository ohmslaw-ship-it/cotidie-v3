import { invoke, isTauri } from '@tauri-apps/api/core'
import type { JSONContent } from '@tiptap/core'
import type { Item } from '../types/workspace'

export type Note = Pick<Item, 'id' | 'created' | 'modified' | 'title' | 'tags'> & {
  revision: number
  favorite: boolean
  text: string
  status: 'active' | 'archived' | 'trash'
  notebook: string
  folder: string
}
export type Repository = {
  read: (note: Note) => Promise<JSONContent>
  save: (note: Note, content: JSONContent) => Promise<number>
}
export const desktop: Repository = {
  read: ({ id, revision }) => invoke('read_note', { id, revision }),
  save: (note, content) => invoke('save_note', { note, content }),
}
export async function initialize() {
  await invoke('initialize_storage')
  return invoke<Note[]>('list_notes')
}
export function repository(items: readonly Item[]): Repository | undefined {
  if (isTauri()) return desktop
  if (import.meta.env.DEV) {
    const docs = new Map<string, JSONContent>(
      items.map((i) => [
        i.id,
        {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: i.preview }] }],
        },
      ]),
    )
    return {
      async read(n) {
        const doc = docs.get(n.id)
        if (!doc) throw Error()
        return doc
      },
      async save(n, doc) {
        docs.set(n.id, doc)
        return n.revision + 1
      },
    }
  }
}
export function asItem(note: Note): Item {
  return {
    id: note.id,
    title: note.title.trim() || 'Untitled',
    kind: 'Notes',
    preview: note.text.slice(0, 240),
    text: note.text,
    created: note.created,
    modified: note.modified,
    favorite: note.favorite,
    tags: note.tags,
  }
}
