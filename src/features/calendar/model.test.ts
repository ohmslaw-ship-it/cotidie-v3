import { it, expect } from 'vitest'
import { monthDays, civil, shift } from '../../components/ui/dates'
import { indexWriting, totals } from './model'
import type { Item } from '../../types/workspace'

it('generates complete consecutive weeks for each start across month lengths', () => {
  const lengths = new Set<number>()
  for (const year of [2021, 2024, 2026]) {
    for (let month = 1; month <= 12; month++) {
      const key = year + '-' + String(month).padStart(2, '0')
      for (let start = 0; start < 7; start++) {
        const days = monthDays(key + '-01', start)
        lengths.add(days.length)
        expect(civil(days[0]!).getUTCDay()).toBe(start)
        expect(days.filter((d) => d.startsWith(key))).toHaveLength(
          new Date(year, month, 0).getDate(),
        )
        expect(days.every((d, i) => d === shift(days[0]!, i))).toBe(true)
      }
    }
  }
  expect([...lengths].sort()).toEqual([28, 35, 42])
})

const note: Item = {
  id: 'n',
  kind: 'Notes',
  date: '2024-02-29',
  modified: +new Date(2024, 1, 2, 0, 1),
  created: +new Date(2024, 0, 1),
  preview: '',
  title: '',
  tags: [],
}
const days = monthDays('2024-02-01', 1)
it('counts two placements once, keeps journal dates independent and excludes spillover', () => {
  const index = indexWriting([
    note,
    { ...note, id: 'j', kind: 'Journal' },
    { ...note, id: 'j2', kind: 'Journal' },
    { ...note, id: 'j3', kind: 'Journal', date: '2024-03-01' },
  ])
  expect(index.get('2024-02-02')?.Journal).toHaveLength(0)
  expect(index.has('2024-01-01')).toBe(false)
  expect(totals(index, days, '2024-02')).toEqual({ writing: 2, entries: 2, notes: 1 })
  const moved = indexWriting([{ ...note, modified: +new Date(2024, 1, 29) }])
  expect(moved.has('2024-02-02')).toBe(false)
  expect(moved.get('2024-02-29')?.Notes).toHaveLength(1)
})
it('groups a large collection without duplicating assigned notes in totals', () => {
  const index = indexWriting(Array.from({ length: 50000 }, (_, i) => ({ ...note, id: String(i) })))
  expect(totals(index, days, '2024-02')).toEqual({ writing: 2, notes: 50000, entries: 0 })
})
