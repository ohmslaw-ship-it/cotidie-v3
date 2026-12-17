import { invoke } from '@tauri-apps/api/core'
import { newTag, type Catalog, type Change, type EditorTags } from '../features/tags/tags'
import type { Note } from './notes'
export function changeTags(version: number, change: Change) {
  return invoke<Catalog>('change_tags', { version, change })
}
// Browser development only. Return immutable snapshots like the native commands.
export function previewChange(catalog: Catalog, change: Change): Catalog {
  let tags = structuredClone(catalog.tags)
  const time = Date.now()
  if ('documents' in change) {
    const docs = new Set(change.documents.map(([id]) => id))
    for (const t of tags)
      if (change.ids.includes(t.id)) {
        t.documents = t.documents.filter((d) => !docs.has(d))
        if (change.action === 'add') t.documents.push(...docs)
        t.modified = time
      }
  } else if ('ids' in change) {
    const selected = new Set(change.ids)
    if (
      !selected.size ||
      selected.size !== change.ids.length ||
      selected.size > 48 ||
      tags.filter((t) => selected.has(t.id) && t.deleted).length !== selected.size
    )
      throw Error()
    if (change.action === 'purge') tags = tags.filter((t) => !selected.has(t.id))
    else
      for (const t of tags)
        if (selected.has(t.id)) {
          t.deleted = false
          t.modified = time
          if (change.name) t.name = change.name
        }
  } else {
    const tag = tags.find((t) => t.id === change.id)
    if (change.action === 'create' || change.action === 'edit') {
      const { name, color, description } = change
      const value = {
        ...(tag ?? newTag(change.id, name)),
        name,
        color,
        description,
        modified: time,
      }
      if (tag) Object.assign(tag, value)
      else tags.push(value)
    } else if (tag) {
      if (change.action === 'merge') {
        const target = tags.find((t) => t.id === change.target)!
        target.documents = [...new Set([...target.documents, ...tag.documents])]
        target.modified = time
        tags = tags.filter((t) => t !== tag)
      } else {
        tag.deleted = change.action === 'delete'
        tag.modified = time
      }
    }
  }
  const active = tags.filter((t) => !t.deleted)
  if (new Set(active.map((t) => t.name.toLowerCase())).size !== active.length)
    throw 'Choose another name for this tag.'
  const counts = new Map<string, number>()
  for (const t of tags)
    if (!t.deleted)
      for (const id of t.documents) {
        const count = (counts.get(id) ?? 0) + 1
        if (count > 100) throw 'A document can have at most 100 active tags. Remove a tag first.'
        counts.set(id, count)
      }
  return { version: catalog.version + 1, tags }
}
export function previewEdit(catalog: Catalog, note: Note, update: EditorTags) {
  const tags = [...catalog.tags, ...update.additions.map(([id, name]) => newTag(id, name))].map(
    (t) => {
      const include = note.tags.includes(t.name)
      if (t.deleted || include === t.documents.includes(note.id)) return t
      return {
        ...t,
        modified: Date.now(),
        documents: include ? [...t.documents, note.id] : t.documents.filter((id) => id !== note.id),
      }
    },
  )
  return { version: catalog.version + 1, tags }
}
