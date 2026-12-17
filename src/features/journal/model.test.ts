import { it, expect, vi } from 'vitest'
import { localDate, label, monthDays, shift, validDay } from '../../components/ui/dates'
import { another, historyFor, neighbors, dailyPrompt } from './model'
import { activity } from '../home/model'
import { Session } from '../notes/session'
import { asItem, repository } from '../../repositories/notes'
import { matches } from '../search/Search'

it('builds complete calendar weeks across leap days, year ends and different first weekdays', () => {
  expect(monthDays('2024-02-29', 1)[0]).toBe('2024-01-29')
  expect(monthDays('2024-02-29', 0)[0]).toBe('2024-01-28')
  expect(monthDays('2024-12-31', 1).at(-1)).toBe('2025-01-05')
  expect(shift('2024-02-29', 0, 12)).toBe('2025-02-28')
  expect(shift('2024-12-31', 1)).toBe('2025-01-01')
  expect(shift('2024-03-01', -1)).toBe('2024-02-29')
  expect(validDay('1900-02-29')).toBe(false)
  expect(validDay('2000-02-29')).toBe(true)
  expect(shift('2026-03-08', 1)).toBe('2026-03-09')
  expect(label('2024-02-29')).toBe('Feb 29, 2024')
  expect(localDate(new Date(2024, 1, 29, 0, 5))).toBe('2024-02-29')
  expect(localDate(new Date(2024, 1, 29, 23, 59))).toBe('2024-02-29')
})
it('keeps the daily prompt stable until refresh', () => {
  const first = dailyPrompt(new Date(2026, 0, 1))
  expect(dailyPrompt(new Date(2026, 0, 1, 23))).toBe(first)
  expect(another(first)).not.toBe(first)
})
it('isolates same-day edits, retries failed switches and updates active history', async () => {
  const repo = repository([])!
  const s = new Session({ items: [] }, repo)
  const date = '2024-02-29'
  const journal = { date, prompt: 'Context', dismissed: false }
  await s.run(() => s.create(false, '', '', journal))
  const a = s.snapshot().draft!.note.id
  s.edit({
    title: 'First',
    favorite: true,
    tags: ['shared'],
    journal: { ...journal, dismissed: true },
  })
  await s.run(() => s.create(false, '', '', journal))
  const b = s.snapshot().draft!.note.id
  s.edit({ title: 'Second' })
  vi.spyOn(repo, 'save').mockRejectedValueOnce(Error())
  await s.run(() => s.open(a))
  expect(s.snapshot().status).toBe('failed')
  expect(s.snapshot().draft?.note.id).toBe(b)
  await Promise.all([a, b, a].map((id) => s.run(() => s.open(id))))
  expect(s.snapshot().draft?.note.journal?.dismissed).toBe(true)
  const entries = historyFor(s.snapshot().notes)
  expect(entries).toHaveLength(2)
  expect(neighbors(entries, date, entries[0]!.id).previous?.id).toBe(entries[1]!.id)
  expect(neighbors(entries, date, entries[1]!.id).next?.id).toBe(entries[0]!.id)
  expect(matches(entries.map(asItem), 'shared')[0]?.favorite).toBe(true)
  expect(activity(entries.map(asItem), new Date()).counts.Journal).toBe(2)
  await s.run(() => s.move('archived'))
  expect(historyFor(s.snapshot().notes).map((n) => n.title)).toEqual(['Second'])
  await s.run(() => s.transition([s.snapshot().notes.find((n) => n.id === a)!], 'restore'))
  expect(historyFor(s.snapshot().notes)).toHaveLength(2)
})
