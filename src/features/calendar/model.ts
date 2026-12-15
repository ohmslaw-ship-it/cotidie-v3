import { localDate } from '../../components/ui/dates'
import type { Item } from '../../types/workspace'

export type Writing = Record<Item['kind'], Item[]>
export const emptyDay: Writing = { Journal: [], Notes: [] }

// The shell publishes active, committed summaries. Retain references only.
export function indexWriting(items: readonly Item[]) {
  const index = new Map<string, Writing>()
  for (const item of items) {
    const modified = localDate(new Date(item.modified))
    const keys =
      item.kind === 'Journal'
        ? [item.date]
        : item.date && item.date !== modified
          ? [modified, item.date]
          : [modified]
    for (const key of keys) {
      if (!key) continue
      let day = index.get(key)
      if (!day) {
        day = { Journal: [], Notes: [] }
        index.set(key, day)
      }
      day[item.kind].push(item)
    }
  }
  return index
}

export function totals(
  index: ReadonlyMap<string, Writing>,
  days: readonly string[],
  month: string,
) {
  let writing = 0,
    entries = 0
  const ids = new Set<string>()
  for (const day of days) {
    if (!day.startsWith(month)) continue
    const group = index.get(day)
    if (group) {
      writing++
      entries += group.Journal.length
      for (const note of group.Notes) ids.add(note.id)
    }
  }
  return { writing, entries, notes: ids.size }
}
export function count(n: number, word: string, plural = word + 's') {
  return n + ' ' + (n === 1 ? word : plural)
}
export function describe(group: Writing) {
  return (
    count(group.Journal.length, 'journal entry', 'journal entries') +
    ', ' +
    count(group.Notes.length, 'note')
  )
}
