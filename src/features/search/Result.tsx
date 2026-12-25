import { useMemo, useState } from 'react'
import { Star, Paperclip, Tag, FileText, BookOpen, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button, IconButton } from '../../components/ui'
import { label, timestamp } from '../../components/ui/dates'
import { displayTitle } from '../../repositories/notes'
import { fields, type Hit, type Source } from './index'
import type { Service } from './service'
import { ranges, windowAround, type Range } from './excerpt'

export function Marked({
  text,
  hits,
  current = -1,
  size = 180,
}: {
  text: string
  hits: Range[]
  current?: number
  size?: number
}) {
  const { start, end } = windowAround(text, hits, current < 0 ? 0 : current, size)
  let pos = start
  const content = []
  for (const [i, [from, to]] of hits.entries()) {
    if (from < pos || to > end || to <= from) continue
    content.push(
      text.slice(pos, from),
      <mark key={from} aria-current={i === current || undefined}>
        {text.slice(from, to)}
      </mark>,
    )
    pos = to
  }
  return (
    <>
      {start > 0 ? '…' : ''}
      {content}
      {text.slice(pos, end)}
      {end < text.length ? '…' : ''}
    </>
  )
}
export function title(n: Source) {
  return 'status' in n ? displayTitle(n) : n.name
}
function Info({ n, service }: { n: Source; service: Service }) {
  if ('documents' in n)
    return (
      <small>
        <Tag />
        Tag ·{' '}
        {
          n.documents.filter(
            (id) => (service.sources.get('d' + id) as { status?: string })?.status === 'active',
          ).length
        }{' '}
        active · {timestamp(n.modified)}
      </small>
    )
  return (
    <small>
      {n.journal ? (
        <>
          <BookOpen />
          Journal · {label(n.journal.date)}
        </>
      ) : (
        <>
          <FileText />
          Note · {timestamp(n.modified)}
        </>
      )}
      {n.status === 'archived' && <b>Archived</b>}
      {n.favorite && <Star aria-label="Favorite" />}
      {!!service.getFiles(n)?.length && <Paperclip aria-label="Attachments" />}
      {!!n.tags.length && (
        <span className="truncate">
          {n.tags
            .slice(0, 3)
            .map((t) => '#' + t)
            .join(' ')}
        </span>
      )}
    </small>
  )
}

export function Result({
  service,
  hit,
  preview = false,
}: {
  service: Service
  hit: Hit
  preview?: boolean
}) {
  const n = service.sources.get(hit.key)
  const [index, set] = useState(0)
  const files = n && 'status' in n ? service.getFiles(n) : undefined
  const parts = useMemo(
    () =>
      n
        ? fields(n, files).map(([field, text]) => ({
            field,
            text,
            hits: ranges(text, hit.words, preview ? 1000 : 12),
          }))
        : [],
    [n, files, hit, preview],
  )
  if (!n) return null
  const body = parts[1]!
  const matches = parts.slice(2).filter((part) => part.hits.length)
  const excerpt = body.hits.length ? body : (matches[0] ?? (!hit.words.length ? body : undefined))
  const current = Math.min(index, body.hits.length - 1)
  const heading = title(n)
  return (
    <>
      <strong>
        <Marked
          text={heading}
          hits={parts[0]!.text === heading ? parts[0]!.hits : ranges(heading, hit.words)}
          size={preview ? 500 : 100}
        />
      </strong>
      <Info n={n} service={service} />
      {!preview && !excerpt && parts[0]!.hits.length > 0 && (
        <small>{'status' in n ? 'Title match' : 'Tag name match'}</small>
      )}
      {hit.fuzzy && <small>Similar spelling</small>}
      {!preview ? (
        excerpt?.text && (
          <span className="excerpt">
            {excerpt !== body && excerpt.field + ' · '}
            <Marked {...excerpt} size={145} />
          </span>
        )
      ) : (
        <>
          {matches.slice(0, 10).map((m, i) => (
            <p key={i}>
              {m.field} · <Marked {...m} />
            </p>
          ))}
          {body.hits.length > 0 && (
            <div className="search-line">
              <IconButton
                icon={ChevronLeft}
                label="Previous occurrence"
                onClick={() => set((current + body.hits.length - 1) % body.hits.length)}
              />
              <span role="status">
                {current + 1} of {body.hits.length}
                {body.hits.length === 1000 ? '+' : ''} in text
              </span>
              <IconButton
                icon={ChevronRight}
                label="Next occurrence"
                onClick={() => set((current + 1) % body.hits.length)}
              />
            </div>
          )}
          <div
            key={current}
            className={'status' in n && n.journal ? 'search-body journal-reading' : 'search-body'}
            ref={(el) => {
              if (el) {
                const mark = el.querySelector<HTMLElement>('mark[aria-current]')
                if (mark) el.scrollTop = mark.offsetTop - el.clientHeight / 3
              }
            }}
            tabIndex={0}
          >
            <Marked {...body} current={current} size={5000} />
          </div>
        </>
      )}
    </>
  )
}
export function Open({ source, open }: { source: Source; open: () => void }) {
  return (
    <Button className="tag-primary" onClick={open}>
      {'documents' in source
        ? 'Open Tag'
        : source.status === 'archived'
          ? 'View in Archive'
          : 'Open Document'}
    </Button>
  )
}
