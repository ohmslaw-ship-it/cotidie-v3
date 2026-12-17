import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../../app/App'
import { Session } from '../notes/session'
import { newTag } from '../tags/tags'
import { repository, type Note } from '../../repositories/notes'
import { candidates } from './retention'
import { collection, results } from './model'

afterEach(() => {
  cleanup()
  history.replaceState(null, '', '/')
  vi.restoreAllMocks()
})

function documentFor(id: string, status: Note['status'] = 'trash'): Note {
  const time = Date.now() - 100
  return {
    id,
    status,
    revision: 2,
    modified: time,
    created: time,
    title: 'Title ' + id,
    notebook: '',
    folder: '',
    favorite: true,
    tags: [],
    text: 'Find ' + id,
    lifecycle: {
      archivedAt: null,
      deletedAt: status === 'trash' ? time : null,
      bodyRevision: 1,
      fromArchive: false,
    },
  }
}
function setup(notes: Note[], tags: ReturnType<typeof newTag>[] = []) {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  const store = new Session({ items: [], notes, catalog: { tags, version: 1 } })
  render(<App data={{ items: [] }} store={store} />)
  return { user: userEvent.setup(), store }
}
it('computes retention from reliable Trash dates only and defaults to never', () => {
  const trash = documentFor('eligible')
  const deleted = trash.lifecycle!.deletedAt!
  const records = [
    trash,
    documentFor('active', 'active'),
    documentFor('archived', 'archived'),
    { ...trash, lifecycle: undefined },
  ]
  expect(candidates(records, 0, deleted + 365 * 86400000)).toEqual([])
  for (const days of [30, 60, 90] as const) {
    const boundary = deleted + days * 86400000
    expect(candidates(records, days, deleted - 1)).toEqual([])
    expect(candidates(records, days, boundary - 1)).toEqual([])
    expect(candidates(records, days, boundary)).toEqual([trash])
  }
})
it('searches inactive writing by text, kind and tag, keeping undated legacy items last', () => {
  const n = documentFor('Beta')
  const a = {
    ...documentFor('Alpha'),
    lifecycle: undefined,
    tags: ['Work'],
    journal: { date: '2024-02-29', dismissed: true },
  }
  const rows = collection('Trash', [a, n, documentFor('active', 'active')], [])
  expect(
    results(rows, 'find', 'Journal entry', 'Work', 'Recently deleted').map((r) => r.id),
  ).toEqual(['Alpha'])
  expect(results(rows, '', '', '', 'Oldest deleted').map((r) => r.id)).toEqual(['Beta', 'Alpha'])
  expect(results(rows, '', '', '', 'Title').map((r) => r.id)).toEqual(['Alpha', 'Beta'])
})
it('retains a failed draft and serializes duplicate requests after retry', async () => {
  const repo = repository([])!
  const store = new Session({ items: [] }, repo)
  await store.create()
  const spy = vi.spyOn(repo, 'transition')
  vi.spyOn(repo, 'save').mockRejectedValueOnce(Error())
  store.edit({ title: 'Pending' })
  await store.run(() => store.move('trash'))
  expect(spy).not.toHaveBeenCalled()
  expect(store.snapshot().draft?.note.title).toBe('Pending')
  await Promise.all([1, 2].map(() => store.run(() => store.move('trash'))))
  expect(spy).toHaveBeenCalledTimes(1)
  expect(store.snapshot().draft).toBeUndefined()
  expect(store.snapshot().notes[0]).toMatchObject({ title: 'Pending', status: 'trash' })
})
it('keeps preview independent and restricts confirmed permanent deletion to checked visible rows', async () => {
  const { user, store } = setup(Array.from({ length: 50 }, (_, i) => documentFor(String(i))))
  await user.click(screen.getByRole('link', { name: 'Archive' }))
  await user.click(await screen.findByRole('tab', { name: /Trash/ }))
  await user.click(screen.getByLabelText('Select all on page'))
  expect(screen.getByText('48 selected')).toBeTruthy()
  await user.click(screen.getByText('Delete Permanently'))
  expect(
    (screen.getByRole('dialog').querySelector('.tag-danger') as HTMLButtonElement).disabled,
  ).toBe(true)
  await user.click(screen.getByText('Cancel'))
  await user.click(screen.getByText('Next'))
  expect(screen.queryByText('48 selected')).toBeNull()
  await user.type(screen.getByLabelText('Search trash'), 'Title 4')
  const boxes = screen.getAllByLabelText(/^Select Title/) as HTMLInputElement[]
  await user.click(screen.getByText(boxes[0]!.getAttribute('aria-label')!.slice(7)))
  expect(boxes[0]!.checked).toBe(false)
  await user.click(boxes[1]!)
  await user.click(
    within(document.querySelector<HTMLElement>('.recovery-bulk')!).getByText('Delete Permanently'),
  )
  const confirm = screen.getByRole('dialog')
  const title = boxes[1]!.getAttribute('aria-label')!.slice(7)
  expect(confirm.textContent).toContain('“' + title + '”')
  await user.click(within(confirm).getByText('Delete Permanently'))
  expect(store.snapshot().notes).toHaveLength(49)
  expect(store.snapshot().notes.some((n) => n.title === title)).toBe(false)
}, 15000)
it('resolves a recreated name explicitly and restores distinct links without merging', async () => {
  const original = {
    ...newTag('old', 'Design'),
    deleted: true,
    documents: ['A'],
    description: 'Original',
  }
  const active = { ...newTag('new', 'DESIGN'), documents: ['B'] }
  const { user, store } = setup(
    [documentFor('A'), documentFor('B', 'archived')],
    [original, active],
  )
  await user.click(screen.getByRole('link', { name: 'Archive' }))
  await user.click(await screen.findByRole('tab', { name: /Deleted Tags/ }))
  await user.click(screen.getByText('Design'))
  await user.click(screen.getByText('Restore'))
  await user.type(screen.getByLabelText('New tag name'), 'Sketches')
  await user.click(screen.getByText('Restore as new name'))
  expect(store.snapshot().notes.map((n) => n.tags)).toEqual([['Sketches'], ['DESIGN']])
  expect(store.snapshot().catalog.tags[0]).toMatchObject({
    id: 'old',
    description: 'Original',
    deleted: false,
  })
})
it('keeps weekly archive activity but hides inactive favorites and search hits until restoration', async () => {
  const { user } = setup([documentFor('hidden', 'archived'), documentFor('gone')])
  expect(document.querySelector('.week strong')?.textContent).toBe('1')
  expect(screen.queryByText('Title hidden')).toBeNull()
  await user.keyboard('{Control>}k{/Control}Find')
  expect(screen.queryByRole('option')).toBeNull()
  await user.keyboard('{Escape}')
  await user.click(screen.getByRole('link', { name: 'Archive' }))
  await user.click(await screen.findByText('Title hidden'))
  await user.click(screen.getByText('Restore'))
  expect(await screen.findByText('Title hidden')).toBeTruthy()
  await user.keyboard('{Control>}k{/Control}Find')
  expect(within(screen.getByRole('listbox')).getByRole('option').textContent).toContain(
    'Title hidden',
  )
})
