import { expect, it, vi } from 'vitest'
import { Autosave } from '../../components/editor/autosave'
import { validate, serialize } from '../../components/editor/document'
import { Session } from './session'
import { filterNotes } from './Collection'
import type { JSONContent } from '@tiptap/core'
import { repository, type Repository } from '../../repositories/notes'

it('coalesces edits, drains in-flight changes and retains the newest failed write', async () => {
  vi.useFakeTimers()
  try {
    let finish!: () => void
    const write = vi.fn(async (value: number) => {
      if (value === 2)
        await new Promise<void>((resolve) => {
          finish = resolve
        })
    })
    const state = vi.fn()
    const queue = new Autosave(write, state)
    queue.change(1)
    queue.change(2)
    await vi.advanceTimersByTimeAsync(550)
    expect(write).toHaveBeenCalledTimes(1)
    queue.change(3)
    write.mockRejectedValueOnce(Error())
    const pending = queue.flush()
    finish()
    expect(await pending).toBe(false)
    expect(state).toHaveBeenLastCalledWith('failed')
    expect(await queue.flush()).toBe(true)
    await queue.flush()
    expect(write.mock.calls.flat()).toEqual([2, 3, 3])
    expect(state).toHaveBeenLastCalledWith('saved')
  } finally {
    vi.useRealTimers()
  }
})
it('isolates edits during rapid switches and blocks navigation on failure', async () => {
  const docs = new Map<string, JSONContent>()
  const repo: Repository = {
    transition: repository([])!.transition,
    read: async (n) => docs.get(n.id)!,
    save: async (n, content) => {
      docs.set(n.id, content)
      return n.revision + 1
    },
  }
  const s = new Session({ items: [] }, repo)
  await s.run(() => s.create())
  const a = s.snapshot().draft!.note.id
  s.edit({ title: 'Zebra', tags: ['work'], favorite: true, notebook: 'Desk', folder: 'A' })
  await s.run(() => s.create())
  const b = s.snapshot().draft!.note.id
  s.edit(
    { title: 'Apple' },
    validate({
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'deep search' }] }],
    }),
  )
  await Promise.all([a, b, a].map((id) => s.run(() => s.open(id))))
  const { draft, notes } = s.snapshot()
  expect(draft?.note.title).toBe('Zebra')
  expect(filterNotes(notes, 'deep', 'updated', false, '', '', '')[0]?.id).toBe(b)
  expect(filterNotes(notes, '', 'title', false, '', '', '').map((n) => n.id)).toEqual([b, a])
  expect(filterNotes(notes, '', 'created', true, 'work', 'Desk', 'A').map((n) => n.id)).toEqual([a])
  vi.spyOn(repo, 'save').mockRejectedValueOnce(Error())
  s.edit({ title: 'Unsaved' })
  await s.run(() => s.open(b))
  expect(s.snapshot().status).toBe('failed')
  expect(s.snapshot().draft?.note.title).toBe('Unsaved')
  await s.run(() => s.move('archived'))
  expect(s.snapshot().notes[0]?.status).toBe('archived')
  await expect(s.open(a)).rejects.toThrow()
  expect(s.snapshot().notes[0]?.title).toBe('Unsaved')
  await s.transition([s.snapshot().notes[0]!], 'trash')
  await s.transition([s.snapshot().notes[0]!], 'restore')
  expect(s.snapshot().notes[0]?.status).toBe('archived')
  await s.transition([s.snapshot().notes[0]!], 'restore')
  expect(s.snapshot().notes[0]?.status).toBe('active')
  await s.open(a)
  vi.mocked(repo.save).mockRejectedValueOnce(Error())
  s.edit({ title: 'Recover me' })
  expect(await s.flush()).toBe(false)
  s.saveCopy()
  await s.run(() => undefined)
  expect(s.snapshot().draft?.note.id).not.toBe(a)
  expect(s.snapshot().draft?.note.title).toBe('Recover me')
  expect(s.snapshot().notes.find((n) => n.id === a)?.title).toBe('Unsaved')
})
it('round-trips structured text and rejects unsupported or unsafe content', () => {
  const text = 'word '.repeat(30000)
  const doc = validate({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
  })
  expect(serialize(doc).text).toBe(text)
  expect(validate(serialize(doc).content).eq(doc)).toBe(true)
  expect(() => validate({ type: 'doc', content: [{ type: 'unknown' }] })).toThrow()
  expect(() =>
    validate({
      type: 'doc',
      content: [{ type: 'media', attrs: { src: 'https://example.org', name: 'image' } }],
    }),
  ).toThrow()
  expect(() =>
    validate({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'link',
              marks: [{ type: 'link', attrs: { href: 'javascript:void(0)' } }],
            },
          ],
        },
      ],
    }),
  ).toThrow()
})
