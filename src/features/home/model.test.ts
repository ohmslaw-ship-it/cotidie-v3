import { expect, it } from 'vitest'
import { activity, greeting, recent, relative } from './model'
import type { Item } from '../../types/workspace'
const now = new Date(2026, 11, 14, 18)
const note: Item = {
  kind: 'Notes',
  id: 'a',
  title: 'a',
  preview: '',
  tags: [],
  created: +now,
  modified: +now,
}
it('changes greetings with local time and omits missing names', () => {
  expect(greeting(now)).toBe('Good evening.')
  expect(greeting(new Date(2026, 0, 1, 8), 'Sam')).toBe('Good morning, Sam.')
  expect(greeting(new Date(2026, 0, 1, 12))).toBe('Good afternoon.')
})
it('counts creations only within the local Monday week through now', () => {
  const result = activity(
    [
      note,
      { ...note, kind: 'Journal' },
      { ...note, created: +new Date(2026, 11, 13, 23) },
      { ...note, created: +now + 1 },
    ],
    now,
  )
  expect(result.counts).toEqual({ Notes: 1, Journal: 1 })
  expect(result.days.map((d) => d.total)).toEqual([2, 0, 0, 0, 0, 0, 0])
})
it('orders modifications independently of creation without mutating records', () => {
  const items = [{ ...note, id: 'b', modified: 0 }, note]
  expect(recent(items, 'Notes')[0]?.id).toBe('a')
  expect(items[0]?.id).toBe('b')
  expect(relative(+new Date(2026, 11, 13, 23), now)).toBe('Yesterday')
})
