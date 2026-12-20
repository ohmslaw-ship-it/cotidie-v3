import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react'
import { Session } from '../features/notes/session'
import { Boundary } from './Boundary'
import { App } from './App'
import { repository, asItem } from '../repositories/notes'
import { indexWriting } from '../features/calendar/model'
import { activity } from '../features/home/model'
import { Service } from '../features/search/service'
import { defaults } from '../features/search/query'
import { currentRoute } from './routes'

afterEach(() => {
  cleanup()
  history.replaceState(null, '', '/')
  vi.restoreAllMocks()
})
it('remounts a failed workspace on request with the same unsaved snapshot', async () => {
  const s = new Session({ items: [] })
  await s.create()
  s.edit({ title: 'Pending draft' })
  const before = s.snapshot().draft
  let fail = true
  function View() {
    if (fail) throw Error('controlled test')
    return <p>{s.snapshot().draft?.note.title}</p>
  }
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  render(
    <Boundary>
      <View />
    </Boundary>,
  )
  expect(screen.getByRole('alert')).toBeTruthy()
  fail = false
  fireEvent.click(screen.getByText('Retry workspace'))
  expect(screen.getByText('Pending draft')).toBeTruthy()
  expect(s.snapshot().draft).toBe(before)
  expect(await s.flush()).toBe(true)
  log.mockRestore()
})
it('rejects unknown destinations and coalesces repeated creation during a pending write', async () => {
  history.replaceState(null, '', '#/missing')
  expect(currentRoute()).toBe('Home')
  const repo = repository([])!
  const s = new Session({ items: [] }, repo)
  const save = vi.spyOn(repo, 'save')
  render(<App data={{ items: [] }} store={s} />)
  const create = screen.getByText('New Note')
  fireEvent.click(create)
  fireEvent.click(create)
  await screen.findByLabelText('Note title')
  expect(save).toHaveBeenCalledOnce()
  const input = screen.getByLabelText('Note title')
  fireEvent.change(input, { target: { value: 'Keep writing' } })
  save.mockRejectedValueOnce('Storage busy.')
  fireEvent.click(screen.getByRole('link', { name: 'Calendar' }))
  await screen.findByText('Retry')
  expect(screen.getByLabelText('Note title')).toBe(input)
  expect(s.snapshot().status).toBe('failed')
  fireEvent.click(screen.getByText('Retry'))
  await waitFor(() => expect(s.snapshot().status).toBe('saved'))
  expect(s.snapshot().notes[0]?.title).toBe('Keep writing')
})
it('projects a journal date move, tag merge and lifecycle changes across calendar, activity and search', async () => {
  const s = new Session({ items: [] })
  const service = new Service()
  const stop = service.start(s)
  const day = '2028-02-29'
  const search = (query: string) => {
    let total = -1
    service.query(
      { query, filters: defaults, limit: 10, page: 0, today: day, sort: 'Relevance' },
      (p) => {
        total = p!.total
      },
    )
    return total
  }
  const calendar = () =>
    indexWriting(
      s
        .snapshot()
        .notes.filter((n) => n.status === 'active')
        .map(asItem),
    )
  const creations = () =>
    activity(
      s
        .snapshot()
        .notes.filter((n) => n.status !== 'trash')
        .map(asItem),
      new Date(),
      1,
    ).counts.Journal
  try {
    await s.create(false, '', '', { date: '2027-12-31', dismissed: false })
    s.edit({
      title: 'Example',
      tags: ['Work', 'Study'],
      favorite: true,
      journal: { date: day, dismissed: false },
    })
    await s.flush()
    expect(calendar().has('2027-12-31')).toBe(false)
    expect(calendar().get(day)?.Journal).toHaveLength(1)
    const [a, b] = s.snapshot().catalog.tags
    await s.organize({ action: 'merge', id: a!.id, target: b!.id })
    expect(s.snapshot().draft!.note.tags).toEqual(['Study'])
    expect(search('type:journal is:favorite #Study 2028-02-29')).toBe(1)
    expect(search('#Work')).toBe(0)
    await s.organize({ action: 'delete', id: b!.id })
    expect(search('#Study')).toBe(0)
    await s.organize({ action: 'restore', id: b!.id })
    expect(search('#Study')).toBe(1)
    await s.move('archived')
    expect(creations()).toBe(1)
    expect(calendar().size).toBe(0)
    expect(search('in:archive #Study')).toBe(1)
    await s.transition(s.snapshot().notes, 'trash')
    expect(creations()).toBe(0)
    expect(search('in:archive #Study')).toBe(0)
    await s.transition(s.snapshot().notes, 'restore')
    expect(calendar().size).toBe(0)
    await s.transition(s.snapshot().notes, 'restore')
    expect(calendar().get(day)?.Journal).toHaveLength(1)
    await s.transition(s.snapshot().notes, 'trash')
    await s.transition(s.snapshot().notes, 'purge')
    expect(s.snapshot().catalog.tags[0]?.documents).toEqual([])
    expect(search('type:journal')).toBe(0)
  } finally {
    stop()
  }
})
