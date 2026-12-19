import { shift, validDay } from '../../components/ui/dates'
export const fold = (value: string) =>
  value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/ς/g, 'σ')
    .replace(/ß/g, 'ss')
export type Term = { value: string; phrase: boolean }
export const sorts = ['Relevance', 'Newest', 'Oldest', 'Recently modified', 'Alphabetical'] as const
export type Sort = (typeof sorts)[number]
export const options = {
  type: ['All', 'Note', 'Journal', 'Tag'],
  state: ['Active', 'Archived', 'Active and Archived'],
  basis: ['Modified', 'Created', 'Journal entry date'],
  range: ['Any time', 'Today', 'Last 7 days', 'Last 30 days', 'Custom'],
  files: ['All', 'With attachments', 'Without attachments'],
  tagMode: ['All', 'Any'],
} as const
export type Filters = { [K in keyof typeof options]: (typeof options)[K][number] } & {
  favorite: boolean
  tags: string[]
  notebook: string
  folder: string
  from: string
  to: string
}
export const defaults: Filters = {
  type: 'All',
  state: 'Active',
  range: 'Any time',
  basis: 'Modified',
  from: '',
  to: '',
  files: 'All',
  favorite: false,
  notebook: '',
  folder: '',
  tags: [],
  tagMode: 'All',
}
export type Request = {
  query: string
  filters: Filters
  sort: Sort
  page: number
  limit: number
  today: string
}
export function parse(raw: string) {
  const terms: Term[] = [],
    tags: string[] = [],
    errors: string[] = [],
    operators: { text: string; start: number }[] = []
  let type = '',
    before = '',
    after = '',
    favorite = false,
    archive = false
  if (raw.length > 256) errors.push('Use at most 256 characters.')
  const input = raw.slice(0, 256)
  for (let i = 0; i < input.length;) {
    if (/\s/u.test(input[i]!)) {
      i++
      continue
    }
    const start = i
    let quoted = false
    while (i < input.length && (quoted || !/\s/u.test(input[i]!))) {
      if (input[i] === '"') quoted = !quoted
      i++
    }
    const text = input.slice(start, i)
    if (quoted) errors.push('Close the quotation mark.')
    const op = /^([a-z]+:|#)/i.exec(text)?.[0].toLowerCase() ?? ''
    const literal = text.slice(op.length)
    const phrase = literal.startsWith('"')
    const value = fold(literal.replaceAll('"', '').trim())
    if (!value) {
      errors.push(op ? 'Add a value after ' + op : 'Enter text between quotes.')
      continue
    }
    if (!op) {
      terms.push({ value, phrase })
      continue
    }
    if (op === 'tag:' || op === '#') tags.push(value)
    else if (op === 'in:' && value === 'archive') archive = true
    else if (op === 'is:' && value === 'favorite') favorite = true
    else if (op === 'type:' && ['note', 'journal', 'tag'].includes(value)) {
      if (type && type !== value) errors.push('The last type filter takes precedence.')
      type = value
    } else if ((op === 'before:' || op === 'after:') && validDay(value)) {
      if (op === 'before:') before = !before || value < before ? value : before
      else after = value > after ? value : after
    } else {
      errors.push(
        op === 'before:' || op === 'after:'
          ? 'Use a valid YYYY-MM-DD date.'
          : 'Unrecognized filter. Searching it as text.',
      )
      terms.push({ value: fold(text.replaceAll('"', '')), phrase: true })
      continue
    }
    operators.push({ text, start })
  }
  if (terms.length > 16) errors.push('Use at most 16 search terms.')
  return {
    terms: terms.slice(0, 16),
    tags,
    errors: [...new Set(errors)],
    operators,
    type,
    before,
    after,
    favorite,
    archive,
    tooLong: terms.length > 16 || raw.length > 256,
  }
}
export type Parsed = ReturnType<typeof parse>
export function bounds(f: Filters, today: string) {
  if (f.range === 'Custom') return [f.from, f.to] as const
  if (f.range === 'Any time') return ['', ''] as const
  return [
    shift(today, f.range === 'Today' ? 0 : f.range === 'Last 7 days' ? -6 : -29),
    today,
  ] as const
}
