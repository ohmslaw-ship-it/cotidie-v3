import { invoke } from '@tauri-apps/api/core'
import type { Retention } from '../features/archive/retention'
import type { Note } from './notes'
import type { Catalog } from '../features/tags/tags'

export type Lifecycle = {
  bodyRevision: number
  archivedAt: number | null
  deletedAt: number | null
  fromArchive: boolean
}
export type Action = 'archive' | 'trash' | 'restore' | 'purge'
type Patch = Pick<Note, 'id' | 'status' | 'revision' | 'lifecycle'>
export type Transition = (
  catalog: Catalog,
  notes: Note[],
  action: Action,
) => Promise<[Patch[], Catalog | null]>

// Browser development mirrors the native transition without creating a second body.
export function previewTransition(remove: (id: string) => void): Transition {
  return async (catalog, notes, action) => {
    const ids = new Set(notes.map((n) => n.id))
    if (!ids.size || ids.size !== notes.length || ids.size > 48) throw Error()
    if (action === 'purge') {
      if (notes.some((n) => n.status !== 'trash')) throw Error()
      const tags = catalog.tags.map((t) => ({
        ...t,
        documents: t.documents.filter((id) => !ids.has(id)),
      }))
      ids.forEach(remove)
      return [[], { version: catalog.version + 1, tags }]
    }
    const now = Date.now()
    return [
      notes.map(({ id, status, revision, lifecycle }) => {
        if (
          (action === 'archive' && status !== 'active') ||
          (action === 'trash' && status === 'trash') ||
          (action === 'restore' && status === 'active')
        )
          throw Error()
        const next =
          action === 'archive' || (action === 'restore' && lifecycle?.fromArchive)
            ? 'archived'
            : action === 'trash'
              ? 'trash'
              : 'active'
        return {
          id,
          status: next,
          revision: revision + 1,
          lifecycle: {
            bodyRevision: lifecycle?.bodyRevision ?? revision,
            archivedAt:
              action === 'archive'
                ? now
                : next === 'active'
                  ? null
                  : (lifecycle?.archivedAt ?? null),
            deletedAt: action === 'trash' ? now : null,
            fromArchive: action === 'trash' && status === 'archived',
          },
        }
      }),
      null,
    ]
  }
}

export function retention(
  days: Retention,
  expected: Retention,
  confirmed: boolean,
  typed: boolean,
  version: number,
  notes: Note[],
) {
  return invoke<Catalog | null>('retention', {
    request: {
      days,
      expected,
      confirmed,
      typed,
      version,
      documents: notes.map((n) => [n.id, n.revision, n.lifecycle?.deletedAt]),
    },
  })
}
