import { expect, it } from 'vitest'
import { Session } from '../notes/session'
import { groups, sorted, newTag, displayName, normalizeTag, nameError, type Change } from './tags'
import { documents } from './Organization'
import { matches } from '../search/Search'
import { asItem } from '../../repositories/notes'

it('validates labels, preserves capitalization and compares without case', () => {
  expect(displayName('  ## Design  ')).toBe('Design')
  expect(normalizeTag('  #Design')).toBe(normalizeTag('design'))
  for (const v of ['', '  ', '#', 'a'.repeat(61), 'a\nb'])
    expect(nameError(displayName(v))).toBeTruthy()
  expect(nameError('Writing & Ideas')).toBeUndefined()
})

it('shares editor tags, adds and removes mixed selections, merges overlapping links and restores deleted tags', async () => {
  const s = new Session({ items: [] })
  const state = s.snapshot
  const change = (change: Change) => s.run(() => s.organize(change))
  expect(state().catalog.tags).toHaveLength(0)
  await s.create()
  const a = state().draft!.note.id
  s.edit({ title: 'Alpha', tags: ['Project', 'Work'] })
  await s.run(() => s.create(false, '', '', { date: '2026-12-10', dismissed: false }))
  s.edit({ title: 'Beta', tags: ['Work'] })
  await s.flush()
  const [project, work] = state().catalog.tags
  if (!project || !work) throw Error('Missing editor tags')
  expect(work.documents).toHaveLength(2)
  const docs = state().notes.map((n) => [n.id, n.revision] as [string, number])
  await change({ action: 'add', documents: docs, ids: [project.id, work.id] })
  expect(state().notes.map((n) => n.tags)).toEqual([
    ['Project', 'Work'],
    ['Project', 'Work'],
  ])
  await change({ action: 'remove', documents: docs, ids: [work.id] })
  expect(state().notes.every((n) => n.tags.join() === 'Project')).toBe(true)
  await change({
    action: 'edit',
    id: project.id,
    color: 'rose',
    description: 'New description',
    name: 'Studio',
  })
  expect(state().catalog.tags[0]).toMatchObject({
    color: 'rose',
    description: 'New description',
    name: 'Studio',
  })
  expect(state().draft?.note.tags).toEqual(['Studio'])
  expect(matches(state().notes.map(asItem), 'studio')).toHaveLength(2)
  expect(matches(state().notes.map(asItem), 'Project')).toHaveLength(0)
  await change({ action: 'add', documents: [docs[0]!], ids: [work.id] })
  await change({ action: 'merge', id: project.id, target: work.id })
  expect(state().catalog.tags).toHaveLength(1)
  const [g] = groups(state().catalog.tags, state().notes)
  if (!g) throw Error('Missing merged group')
  expect([g.Notes.length, g.Journal.length, g.all.length]).toEqual([1, 1, 2])
  await change({ action: 'delete', id: work.id })
  expect(state().notes.filter((n) => !n.tags.length)).toHaveLength(2)
  await change({ action: 'restore', id: work.id })
  expect(state().notes.every((n) => n.tags.join() === 'Work')).toBe(true)
  await s.open(a)
  s.edit({ tags: [] })
  await s.flush()
  expect(state().catalog.tags[0]!.documents).toHaveLength(1)
  expect(documents(state().notes, 'Journal', 'work', 'Title').map((n) => n.title)).toEqual(['Beta'])
  expect(documents(state().notes, 'All', '', 'Title').map((n) => n.title)).toEqual([
    'Alpha',
    'Beta',
  ])
  await s.move('archived')
  expect(documents(state().notes, 'Notes', '', 'Title')).toHaveLength(0)
})
it('indexes large catalogs, counts only active links and sorts by actual linked updates', () => {
  const tags = Array.from({ length: 10000 }, (_, i) => ({
    ...newTag(String(i), 'Tag ' + i),
    documents: [String(i)],
  }))
  const notes = new Session({
    items: tags.map((t, i) => ({
      id: t.id,
      created: i,
      modified: i,
      title: t.name,
      tags: [],
      preview: '',
      kind: i % 2 ? 'Journal' : 'Notes',
    })),
  }).snapshot().notes
  notes[9999]!.status = 'archived'
  notes[9998]!.status = 'trash'
  const data = groups(tags, notes)
  expect(sorted(data, 'Recently used', 'All', '', 'Active')[0]!.tag.id).toBe('9997')
  expect(sorted(data, 'Most used', 'Journal', '', 'Active')).toHaveLength(4999)
  expect(sorted(data, 'Alphabetical', 'Notes', 'tag 1000', 'Active')).toHaveLength(1)
  expect(sorted(data, 'Least used', 'All', '', 'Unused')).toHaveLength(2)
  expect(documents(notes, 'All', '', 'Recently updated')).toHaveLength(9998)
})
