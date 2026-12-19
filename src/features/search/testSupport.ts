import type { Note } from '../../repositories/notes'
import { SearchIndex, keyOf } from './index'
import { defaults } from './query'
export function matches(notes: Note[], query: string) {
  const index = new SearchIndex()
  for (const n of notes) index.put(n)
  return index
    .search({
      query,
      filters: defaults,
      sort: 'Relevance',
      today: '2026-12-01',
      limit: 100,
      page: 0,
    })
    .hits.map((hit) => notes.find((n) => keyOf(n) === hit.key)!)
}
