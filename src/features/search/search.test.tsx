import { it, expect, afterEach, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../../app/App'
import { Session } from '../notes/session'
import { settings } from '../settings/store'
import { shortcuts } from '../settings/shortcuts'
import { normalize, resetValues } from '../settings/model'
import { validate, serialize } from '../../components/editor/document'
import { newTag } from '../tags/tags'
import type { Note } from '../../repositories/notes'
import { repository } from '../../repositories/notes'
import { SearchIndex, type Source } from './index'
import { fold, parse, defaults, type Request } from './query'
import { Marked } from './Result'
import { ranges, windowAround } from './excerpt'
import { record, trackOpened } from './history'
import { Service } from './service'
const time = new Date(2026, 11, 19, 12).getTime()
const note: Note = {
  title: 'Café',
  id: 'a',
  text: 'A quiet morning in Paris',
  created: time - 86400000,
  modified: time,
  status: 'active',
  tags: ['Personal Growth', 'Study'],
  favorite: true,
  notebook: 'Paris',
  folder: 'Travel',
  files: ['sample.pdf'],
  revision: 1,
}
const request: Request = {
  query: '',
  today: '2026-12-19',
  sort: 'Relevance',
  page: 0,
  limit: 24,
  filters: defaults,
}
function setup(...rows: Source[]) {
  const index = new SearchIndex()
  rows.forEach((n) => index.put(n))
  return (
    query: string,
    filters: Partial<Request['filters']> = {},
    sort: Request['sort'] = 'Relevance',
  ) =>
    index
      .search({ ...request, query, sort, filters: { ...defaults, ...filters } })
      .hits.map((h) => h.key)
}
afterEach(async () => {
  cleanup()
  history.replaceState(null, '', '/')
  await settings.update(resetValues())
  vi.restoreAllMocks()
})
it('extracts continuous inline text and block boundaries without attributes or media bytes', () => {
  const text = (text: string) => ({ type: 'text', text })
  const p = { type: 'paragraph', content: [text('café')] }
  const { text: body } = serialize(
    validate({
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1 },
          content: [text('Hel'), { ...text('lo'), marks: [{ type: 'bold' }] }],
        },
        { type: 'blockquote', content: [p] },
        { type: 'bulletList', content: [{ type: 'listItem', content: [p] }] },
        { type: 'codeBlock', content: [text('const a = 1')] },
        { type: 'media', attrs: { name: 'demo.png', src: 'data:image/png;base64,QQ==' } },
      ],
    }),
  )
  expect(body).toContain('Hello\ncafé\ncafé\nconst a = 1')
  expect(body).not.toMatch(/demo|QQ==|heading/)
  expect(() => validate({ type: 'doc', content: [{ type: 'unknown' }] })).toThrow()
  expect(serialize(validate({ type: 'doc', content: [{ type: 'paragraph' }] })).text).toBe('')
})
it('parses quoted and repeated operators and reports incomplete or malformed input', () => {
  expect(
    parse(
      'type:note type:journal #Life tag:"Personal growth"  "café day" after:2024-02-29 after:2026-02-01',
    ),
  ).toMatchObject({
    type: 'journal',
    tags: ['life', 'personal growth'],
    terms: [{ value: 'cafe day', phrase: true }],
    after: '2026-02-01',
  })
  for (const value of [
    'before:2026-02-29',
    'after:today',
    'type:',
    'unknown:value',
    'tag:"almost',
    '"',
    'x'.repeat(257),
  ])
    expect(parse(value).errors.length).toBeGreaterThan(0)
  expect(parse('x:y').terms[0]?.value).toBe('x:y')
  expect(fold('Straße Σς é é')).toBe('strasse σσ e e')
})
it('ranks titles ahead of tags, body text and typos regardless of length and recency', () => {
  const rows = [
    'productivity',
    'Productivity tips',
    'My productivity guide',
    'Things',
    'Book',
    'Prodcutivity',
  ].map((title, i) => ({
    ...note,
    id: String(i),
    title,
    modified: time + i,
    favorite: i > 0,
    tags: i === 3 ? ['Productivity'] : [],
    text: i === 4 ? 'Productivity '.repeat(40000) : '',
  }))
  const search = setup(...rows)
  expect(search('productivity')).toEqual(['d0', 'd1', 'd3', 'd2', 'd4', 'd5'])
  expect(search('prodcutivity')[0]).toBe('d5')
  expect(search('produc')).toContain('d4')
  expect(search('prx')).toEqual([])
  expect(search('"productivity"')).not.toContain('d5')
  expect(search('productivity guide')).toEqual(['d2'])
  expect(setup({ ...note, id: 'z' }, note)('cafe')).toEqual(['da', 'dz'])
})
it('combines cross-field terms, phrases, files and organization without widening stale filters', () => {
  const search = setup(note, { ...note, id: 'b', files: [], tags: [], favorite: false })
  expect(
    search('cafe "quiet morning" sample.pdf Study', {
      notebook: 'Paris',
      folder: 'Travel',
      tags: ['Study'],
      files: 'With attachments',
      favorite: true,
    }),
  ).toEqual(['da'])
  expect(search('tag:"personal growth" #study is:favorite')).toEqual(['da'])
  expect(search('cafe', { tags: ['Study', 'Unavailable'] })).toEqual([])
  expect(search('', { tagMode: 'Any', tags: ['Study', 'Unavailable'] })).toEqual(['da'])
  expect(search('', { folder: 'Gone' })).toEqual([])
  expect(search('', { files: 'Without attachments' })).toEqual(['db'])
  expect(search('"morning quiet"')).toEqual([])
})
it('keeps civil dates separate and respects inclusive visual and exclusive operator bounds', () => {
  const search = setup(note, {
    ...note,
    id: 'j',
    journal: { date: '2030-01-01', prompt: 'How was today?', dismissed: true },
    modified: time - 3000,
  })
  expect(
    search('type:journal "how was" 2030-01-01 after:2029-12-31', { basis: 'Journal entry date' }),
  ).toEqual(['dj'])
  expect(search('before:2030-01-01', { basis: 'Journal entry date' })).toEqual([])
  expect(search('after:2026-12-18', { basis: 'Created' })).toEqual([])
  expect(search('', { range: 'Today', basis: 'Created' })).toEqual([])
  for (const range of ['Today', 'Last 7 days', 'Last 30 days', 'Custom'] as const)
    expect(search('', { range, from: '2026-12-19', to: '2026-12-19' }, 'Oldest')).toEqual([
      'dj',
      'da',
    ])
  expect(search('', {}, 'Recently modified')).toEqual(['da', 'dj'])
  expect(search('', {}, 'Newest')).toEqual(['da', 'dj'])
})
it('excludes deleted tags and trash and requires explicit Archive inclusion', () => {
  const search = setup(
    note,
    { ...note, id: 't', status: 'trash' },
    { ...note, id: 'r', status: 'archived' },
    { ...newTag('1', 'Work'), description: 'projects' },
    { ...newTag('2', 'Gone'), deleted: true },
  )
  expect(search('type:tag projects')).toEqual(['t1'])
  expect(search('in:archive')).toEqual(['dr'])
  expect(search('', { state: 'Active and Archived', type: 'Note' })).toEqual(['da', 'dr'])
  expect(search('').sort()).toEqual(['da', 't1'])
})
it('maps normalized hits back to safe text across combining marks and emoji', () => {
  const text = '🌻 <img onerror=x> café Café Straße'
  const hits = ranges(text, ['cafe', 'strasse'])
  expect(hits.map(([a, b]) => text.slice(a, b))).toEqual(['café', 'Café', 'Straße'])
  const { container } = render(<Marked text={text} hits={hits} />)
  expect(container.querySelector('img')).toBeNull()
  expect(container.querySelectorAll('mark')).toHaveLength(3)
  const long = 'x'.repeat(40000) + 'Café'
  const { start, end } = windowAround(long, ranges(long, ['cafe']), 0, 150)
  expect(long.slice(start, end)).toContain('Café')
})
it('tracks only authoritative Session changes through failures, restore, purge and disposal', async () => {
  const repo = repository([])!
  const session = new Session({ items: [] }, repo)
  const service = new Service()
  const dispose = service.start(session)
  const count = (query: string) => {
    let count = -1
    service.query({ ...request, query }, (p) => {
      count = p!.total
    })
    return count
  }
  await session.run(() => session.create())
  expect(count('')).toBe(1)
  session.edit({ title: 'Saved', tags: ['Workshop'] })
  vi.spyOn(repo, 'save').mockRejectedValueOnce(Error())
  await session.flush()
  expect(count('Saved')).toBe(0)
  await session.flush()
  expect(count('Saved #Workshop')).toBe(1)
  const stale = session.snapshot().notes[0]!
  await session.move('archived')
  expect(count('Saved')).toBe(0)
  await expect(session.transition([stale], 'trash')).rejects.toThrow()
  expect(count('in:archive Saved')).toBe(1)
  for (const action of ['trash', 'restore', 'restore', 'trash', 'purge'] as const) {
    await session.transition(session.snapshot().notes, action)
    expect(count('Saved')).toBe(session.snapshot().notes[0]?.status === 'active' ? 1 : 0)
  }
  expect(count('in:archive')).toBe(0)
  dispose()
  expect(service.sources.size).toBe(0)
})
it('retains old custom keys and bounds histories, disabling and resetting them separately', async () => {
  const old = { ...shortcuts, search: 'Ctrl+M' } as Partial<typeof shortcuts>
  delete old.find
  expect(normalize({ keys: old }).keys).toEqual({ ...shortcuts, search: 'Ctrl+M' })
  const session = new Session({ items: [] })
  const stop = trackOpened(session)
  for (let i = 0; i < 12; i++) record(session, 'query ' + i)
  record(session, 'query 5')
  for (let i = 0; i < 6; i++) await session.create()
  await settings.flush()
  expect(settings.snapshot().opened).toHaveLength(5)
  expect(settings.snapshot().searches).toHaveLength(10)
  expect(settings.snapshot().searches[0]).toBe('query 5')
  await session.move('archived')
  await settings.flush()
  expect(settings.snapshot().opened).toHaveLength(4)
  await settings.update({ remember: false, rememberSearch: false })
  record(session, 'new')
  await session.create()
  await settings.flush()
  expect(settings.snapshot()).toMatchObject({ opened: [], searches: [] })
  await settings.update(resetValues('General'))
  expect(settings.snapshot()).toMatchObject({
    remember: true,
    rememberSearch: true,
    opened: [],
    searches: [],
  })
  expect(session.snapshot().notes).toHaveLength(7)
  stop()
})
it('updates only committed fields and excludes purged retention candidates', async () => {
  const session = new Session({ items: [] })
  const s = new Service()
  const stop = s.start(session)
  const search = (query: string) => {
    let total = -1
    s.query({ ...request, query }, (p) => {
      total = p!.total
    })
    return total
  }
  await session.create()
  session.edit(
    { title: 'Before', tags: ['Draft'] },
    validate({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'line '.repeat(9000) + 'fountain' }] },
        { type: 'media', attrs: { name: 'ocean.jpg', src: 'data:image/jpeg;base64,QQ==' } },
      ],
    }),
  )
  await session.flush()
  expect(search('fountain ocean.jpg #draft')).toBe(1)
  session.edit(
    { title: 'After', favorite: true, notebook: 'Plans' },
    validate({ type: 'doc', content: [{ type: 'paragraph' }] }),
  )
  await session.flush()
  expect(search('fountain')).toBe(0)
  expect(search('ocean.jpg')).toBe(0)
  expect(search('Before')).toBe(0)
  const tag = session.snapshot().catalog.tags[0]!
  await session.organize({
    action: 'edit',
    id: tag.id,
    name: 'Revised',
    description: '',
    color: 'sage',
  })
  expect(search('After #revised Plans is:favorite')).toBe(1)
  await session.organize({ action: 'delete', id: tag.id })
  expect(search('Revised')).toBe(0)
  await session.move('trash')
  const trash = session.snapshot().notes
  await session.retain(30, true, true, trash)
  expect(session.snapshot().notes).toHaveLength(0)
  expect(search('After')).toBe(0)
  stop()
})
it('finds a late near match behind repetitive anchors while preserving literal matching', () => {
  const query = setup({ ...note, text: 'prostuvvity '.repeat(120) + 'prodcutivity' })
  expect(query('productivity')).toEqual(['da'])
  expect(query('"productivity"')).toEqual([])
  expect(query('"prodcutivity"')).toEqual(['da'])
})
it('rebuilds once from current sources and falls back when the second worker goes silent', async () => {
  vi.useFakeTimers()
  const workers: Stub[] = []
  class Stub {
    onmessage?: (e: { data: unknown }) => void
    onerror?: () => void
    constructor() {
      workers.push(this)
    }
    postMessage = vi.fn()
    terminate = vi.fn()
  }
  vi.stubGlobal('Worker', Stub)
  const session = new Session({ items: [], notes: [note] })
  const s = new Service()
  const stop = s.start(session)
  try {
    const stale = vi.fn()
    s.query(request, stale)
    await session.transition([note], 'trash')
    workers[0]!.onerror!()
    expect(workers).toHaveLength(2)
    expect(workers[0]!.terminate).toHaveBeenCalledOnce()
    workers[0]!.onmessage!({ data: { ticket: 1, result: { total: 1 } } })
    workers[0]!.onerror!()
    expect(stale).not.toHaveBeenCalled()
    const callback = vi.fn()
    s.query(request, callback)
    vi.advanceTimersByTime(8001)
    expect(workers).toHaveLength(2)
    expect(s.snapshot().degraded).toBe(true)
    s.query({ ...request, query: 'type:note' }, callback)
    expect(callback.mock.lastCall?.[0]?.total).toBe(0)
    await session.transition(session.snapshot().notes, 'restore')
    s.query({ ...request, query: 'type:note' }, callback)
    expect(callback.mock.lastCall?.[0]?.total).toBe(1)
  } finally {
    stop()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  }
})
it('handles startup and message dispatch failure without throwing into Session', async () => {
  let attempts = 0
  vi.stubGlobal(
    'Worker',
    class {
      constructor() {
        if (++attempts === 1) throw Error()
      }
      postMessage() {
        throw Error()
      }
      terminate() {}
    },
  )
  try {
    const s = new Service()
    const session = new Session({ items: [] })
    const stop = s.start(session)
    await session.create()
    session.edit({ title: 'Preserved' })
    expect(await session.flush()).toBe(true)
    const done = vi.fn()
    s.query({ ...request, query: 'Preserved' }, done)
    expect(done.mock.lastCall?.[0]?.total).toBe(1)
    expect(attempts).toBe(2)
    stop()
  } finally {
    vi.unstubAllGlobals()
  }
})
it('discards superseded worker replies and stops a disposed index', () => {
  const terminate = vi.fn()
  let reply: (ticket: number) => void = () => {}
  class Stub {
    onmessage?: (e: { data: unknown }) => void
    constructor() {
      reply = (ticket) =>
        this.onmessage?.({ data: { ticket, result: { hits: [], total: 0, page: 0 } } })
    }
    postMessage() {}
    terminate = terminate
  }
  vi.stubGlobal('Worker', Stub)
  try {
    const s = new Service()
    const stop = s.start(new Session({ items: [], notes: [note] }))
    const old = vi.fn(),
      latest = vi.fn()
    s.query(request, old)()
    s.query({ ...request, query: 'new' }, latest)
    reply(2)
    reply(1)
    expect(old).not.toHaveBeenCalled()
    expect(latest).toHaveBeenCalledOnce()
    stop()
    expect(terminate).toHaveBeenCalledOnce()
  } finally {
    vi.unstubAllGlobals()
  }
})
it('keeps available results during partial construction and isolates a malformed record', async () => {
  const s = new Service()
  const notes = Array.from({ length: 270 }, (_, i) => ({ ...note, id: String(i) }))
  notes[2]!.text = null as unknown as string
  const stop = s.start(
    new Session({
      items: [],
      notes,
    }),
  )
  expect(s.snapshot()).toMatchObject({ partial: true, failed: true })
  await waitFor(() => expect(s.snapshot().partial).toBe(false))
  const done = vi.fn()
  s.query({ ...request, query: 'type:note' }, done)
  expect(done.mock.calls[0]![0].total).toBe(269)
  s.rejected(notes[1]!, 0, 'Storage busy.')
  expect(s.sources.has('d1')).toBe(true)
  s.unavailable(notes[1]!, 0)
  s.query({ ...request, query: 'type:note' }, done)
  expect(done.mock.calls[1]![0].total).toBe(268)
  stop()
})
it('opens full search without editing, reuses history and removes a single query', async () => {
  const user = userEvent.setup()
  render(<App data={{ items: [], notes: [note] }} />)
  await user.keyboard('{Control>}k{/Control}cafe')
  await user.click(screen.getByText('View all results'))
  await screen.findByText('Open Document')
  expect(screen.queryByLabelText('Writing area')).toBeNull()
  expect(location.hash).toBe('#/search')
  await user.keyboard('{Control>}k{/Control}')
  await user.click(screen.getByLabelText('Remove cafe'))
  await waitFor(() => expect(screen.queryByLabelText('Remove cafe')).toBeNull())
})
