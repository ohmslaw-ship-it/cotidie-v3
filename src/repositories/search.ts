import { invoke } from '@tauri-apps/api/core'
import { native } from './settings'
import type { Note } from './notes'
export const filenames = (notes: Note[]) =>
  invoke<(string[] | null)[]>('attachment_names', {
    documents: notes.map((n) => [n.id, n.revision]),
  })
export async function checkTarget(version: number, n?: Note) {
  if (native)
    await invoke('check_target', {
      version,
      document: n ? [n.id, n.revision, n.status === 'archived'] : null,
    })
}
