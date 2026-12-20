import { localDate } from '../../components/ui/dates'
import { bounds, fold, parse, type Request, type Term } from './query'
import type { Note } from '../../repositories/notes'
import type { Tag } from '../tags/tags'

export type Source = Note | Tag
export const keyOf = (n: Source) => ('documents' in n ? 't' : 'd') + n.id
export function fields(n: Source, files?: string[]) {
  if ('documents' in n)
    return [
      ['Tag', n.name],
      ['Description', n.description],
    ] as const
  return [
    ['Title', n.title],
    ['Text', n.text],
    ['Notebook', n.notebook],
    ['Folder', n.folder],
    ['Date', n.journal?.date ?? ''],
    ['Prompt', n.journal?.prompt ?? ''],
    ...n.tags.map((t) => ['Tag', t] as const),
    ...(files ?? n.files ?? []).map((t) => ['Attachment', t] as const),
  ] as const
}
function extract(n: Source, files?: string[]) {
  const note = 'status' in n ? n : undefined
  return {
    key: keyOf(n),
    kind: note ? (note.journal ? 'journal' : 'note') : 'tag',
    created: n.created,
    modified: n.modified,
    archived: note?.status === 'archived',
    favorite: !!note?.favorite,
    notebook: note?.notebook,
    folder: note?.folder,
    day: note?.journal?.date,
    tags: note?.tags ?? [],
    files: (files ?? note?.files)?.length,
    values: fields(n, files).map(([, v]) => fold(v)),
  }
}
type RecordData = ReturnType<typeof extract>
export type Hit = { key: string; words: string[]; fuzzy: boolean }
export type Page = { hits: Hit[]; total: number; page: number }
export const empty: Page = { hits: [], total: 0, page: 0 }

function typo(term: Term) {
  return (
    !term.phrase &&
    /^[\p{L}\p{N}]{5,32}$/u.test(term.value) &&
    term.value.length === Array.from(term.value).length
  )
}
export function oneEdit(a: string, b: string) {
  if (a.length > b.length) return oneEdit(b, a)
  if (b.length - a.length > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1)
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  )
}
// One edit leaves one of two separated anchors intact. Only inspect nearby words.
function similar(text: string, q: string) {
  const size = q.length >= 7 ? 3 : 2
  for (const seed of [q.slice(0, size), q.slice(-size)]) {
    let start = 0
    let previous = ''
    let distinct = 0
    for (let tries = 0; tries < 256 && distinct < 32; tries++) {
      const pos = text.indexOf(seed, start)
      if (pos < 0) break
      let l = pos,
        r = pos + size
      while (l > 0 && pos - l <= q.length && /[\p{L}\p{N}]/u.test(text[l - 1]!)) l--
      while (r < text.length && r - l <= q.length + 1 && /[\p{L}\p{N}]/u.test(text[r]!)) r++
      start = Math.max(pos + 1, r)
      if (Math.abs(r - l - q.length) > 1) continue
      const candidate = text.slice(l, r)
      if (candidate === previous) continue
      previous = candidate
      distinct++
      if (oneEdit(q, candidate)) return candidate
    }
  }
}
function rank(d: RecordData, terms: Term[], joined: string) {
  const title = d.values[0]!
  let score = 0,
    fuzzy = false
  const words: string[] = []
  for (const term of terms) {
    const q = term.value
    let weight = title === q ? 100 : title.startsWith(q) ? 88 : title.includes(q) ? 72 : 0
    if (d.values[1]?.includes(q)) weight = Math.max(weight, term.phrase ? 68 : 40)
    for (let i = 2; i < d.values.length && weight < 80; i++) {
      const v = d.values[i]!
      if (v.includes(q))
        weight = Math.max(weight, i >= 6 && i < 6 + d.tags.length && v === q ? 80 : 48)
    }
    if (!weight) {
      if (!typo(term)) return
      let word
      for (const value of d.values) if ((word = similar(value, q))) break
      if (!word) return
      words.push(word)
      fuzzy = true
    } else words.push(q)
    score += weight
  }
  if (terms.length > 1 && title.includes(joined))
    score += (title === joined ? 100 : title.startsWith(joined) ? 60 : 30) * terms.length
  return {
    score: (fuzzy ? -10000 : 0) + score + Number(d.favorite && terms.length > 0),
    words,
    fuzzy,
  }
}

// Bit-sliced Bloom filter. Each posting is one bit per slot. Hash collisions
// only admit extra candidates, which always undergo literal verification.
function hash(s: string, i: number) {
  return (s.charCodeAt(i) * 961 + s.charCodeAt(i + 1) * 31 + s.charCodeAt(i + 2)) & 2047
}
export class SearchIndex {
  private slots = new Map<string, number>()
  private rows: (RecordData | undefined)[] = []
  private free: number[] = []
  private bits = new Uint32Array(2048 * 4)
  private clear(i: number) {
    const start = (i >>> 5) * 2048
    for (let j = start; j < start + 2048; j++) this.bits[j] = this.bits[j]! & ~(1 << i)
  }
  noFiles(key: string) {
    const row = this.rows[this.slots.get(key) ?? -1]
    if (row) row.files = 0
  }
  remove(key: string) {
    const i = this.slots.get(key)
    if (i === undefined) return
    this.clear(i)
    this.slots.delete(key)
    this.rows[i] = undefined
    this.free.push(i)
  }
  put(n: Source, files?: string[]) {
    const key = keyOf(n)
    if ('status' in n ? n.status === 'trash' : n.deleted) {
      this.remove(key)
      return
    }
    this.remove(key)
    const row = extract(n, files)
    const i = this.free.pop() ?? this.rows.length
    this.slots.set(key, i)
    this.rows[i] = row
    const start = (i >>> 5) * 2048
    if (start >= this.bits.length) {
      const bigger = new Uint32Array(this.bits.length * 2)
      bigger.set(this.bits)
      this.bits = bigger
    }
    for (const v of row.values)
      for (let j = 0; j < v.length - 2; j++) {
        const k = start + hash(v, j)
        this.bits[k] = this.bits[k]! | (1 << i)
      }
  }
  search(req: Request): Page {
    const { filters: f, sort } = req,
      q = parse(req.query)
    if (q.tooLong) return empty
    const [from, to] = bounds(f, req.today)
    const type = q.type || (f.type === 'All' ? '' : f.type.toLowerCase())
    const state = q.archive ? 'Archived' : f.state
    const joined = q.terms.map((t) => t.value).join(' ')
    const masks = q.terms.flatMap((t) => {
      const value = t.value
      if (typo(t)) return value.length < 7 ? [] : [[hash(value, 0), hash(value, value.length - 3)]]
      return Array.from({ length: Math.max(0, value.length - 2) }, (_, i) => [hash(value, i)])
    })
    const found: { d: RecordData; score: number; words: string[]; fuzzy: boolean; date: number }[] =
      []
    for (let base = 0; base < this.rows.length; base += 32) {
      let candidates = -1
      const start = (base >>> 5) * 2048
      for (const [a, b] of masks) {
        candidates &= this.bits[start + a!]! | (b === undefined ? 0 : this.bits[start + b]!)
        if (!candidates) break
      }
      while (candidates) {
        const i = base + 31 - Math.clz32(candidates)
        candidates &= ~(1 << i)
        const d = this.rows[i]
        if (
          !d ||
          (type && d.kind !== type) ||
          (state !== 'Active and Archived' && d.archived !== (state === 'Archived')) ||
          ((q.favorite || f.favorite) && !d.favorite) ||
          (f.notebook && d.notebook !== f.notebook) ||
          (f.folder && d.folder !== f.folder) ||
          (f.files !== 'All' &&
            (d.files === undefined || !!d.files !== (f.files === 'With attachments')))
        )
          continue
        if (
          f.tags.length &&
          !f.tags[f.tagMode === 'All' ? 'every' : 'some']((name) => d.tags.includes(name))
        )
          continue
        if (q.tags.length && !q.tags.every((name) => d.tags.some((t) => fold(t) === name))) continue
        if (f.basis === 'Journal entry date' && !d.day) continue
        const date =
          f.basis === 'Created'
            ? d.created
            : f.basis === 'Modified'
              ? d.modified
              : Number(d.day!.replaceAll('-', ''))
        if (from || to || q.after || q.before) {
          const day = f.basis === 'Journal entry date' ? d.day! : localDate(new Date(date))
          if (
            (from && day < from) ||
            (to && day > to) ||
            (q.after && day <= q.after) ||
            (q.before && day >= q.before)
          )
            continue
        }
        const match = rank(d, q.terms, joined)
        if (match) found.push({ d, ...match, date })
      }
    }
    found.sort((a, b) => {
      const diff =
        sort === 'Alphabetical'
          ? a.d.values[0]!.localeCompare(b.d.values[0]!)
          : sort === 'Newest'
            ? b.date - a.date
            : sort === 'Oldest'
              ? a.date - b.date
              : sort === 'Relevance'
                ? b.score - a.score
                : 0
      return diff || b.d.modified - a.d.modified || a.d.key.localeCompare(b.d.key)
    })
    const page = Math.min(req.page, Math.max(0, Math.ceil(found.length / req.limit) - 1))
    return {
      page,
      total: found.length,
      hits: found
        .slice(page * req.limit, (page + 1) * req.limit)
        .map(({ d, words, fuzzy }) => ({ key: d.key, words: words.concat(q.tags), fuzzy })),
    }
  }
}
