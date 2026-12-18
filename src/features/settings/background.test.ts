import { expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { Session } from '../notes/session'
import { defaults } from './model'
import { useBackground } from './background'
import { notifyJournal } from '../../repositories/settings'
vi.mock('../../repositories/settings', () => ({
  native: true,
  notifyJournal: vi.fn(),
  readProfile: vi.fn(),
  writeProfile: vi.fn(),
}))

it('reports a denied reminder once and skips further attempts on the same local day', async () => {
  const session = new Session({ items: [] })
  const prefs = { ...defaults, desktop: true, reminder: true }
  vi.mocked(notifyJournal).mockRejectedValueOnce(Error())
  const { rerender, unmount } = renderHook(
    ({ minute, desktop }) =>
      useBackground(session, { ...prefs, desktop }, new Date(2026, 11, 5, 20, minute)),
    { initialProps: { minute: 0, desktop: false } },
  )
  expect(notifyJournal).not.toHaveBeenCalled()
  rerender({ minute: 1, desktop: true })
  await waitFor(() => expect(session.snapshot().error).toContain('Check Windows notifications'))
  rerender({ minute: 2, desktop: true })
  expect(notifyJournal).toHaveBeenCalledExactlyOnceWith('2026-12-05', '20:00')
  unmount()
})
