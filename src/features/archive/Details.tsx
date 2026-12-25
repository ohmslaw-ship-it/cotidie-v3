import { ArrowLeft, PanelRight, Star, Tag } from 'lucide-react'
import { Button } from '../../components/ui'
import { KindIcon } from '../tags/Controls'
import { TagMark } from '../tags/TagMark'
import { links, stamp, type Row } from './model'
import { useMemo, type ReactNode } from 'react'

export function SymbolFor({ row }: { row: Row }) {
  return row.note ? (
    <KindIcon note={row.note} />
  ) : (
    <span className="tag-mark" data-tone={row.tag.color}>
      <Tag />
    </span>
  )
}
export function Chips({ names }: { names: string[] }) {
  return (
    <span className="recovery-tags">
      {names.map((name) => (
        <span key={name}>
          <TagMark name={name} />
          {name}
        </span>
      ))}
    </span>
  )
}
export function Details({
  row,
  back,
  children,
}: {
  row?: Row
  back: () => void
  children: ReactNode
}) {
  const words = useMemo(() => {
    if (!row?.note) return 0
    const tokens = /\S+/gu
    let count = 0
    while (tokens.test(row.text)) count++
    return count
  }, [row])
  if (!row)
    return (
      <aside className="tag-details card recovery-empty">
        <PanelRight />
        <h2>Item details</h2>
        <p>Select a title to preview it here.</p>
      </aside>
    )
  const { note, tag } = row
  const archived = note?.status === 'archived'
  return (
    <aside className="tag-details card" aria-label="Item details">
      <Button className="panel-toggle" onClick={back}>
        <ArrowLeft /> Back to list
      </Button>
      <div className="tag-line">
        <SymbolFor row={row} />
        {row.kind}
        {note?.favorite && <Star aria-label="Favorite" fill="currentColor" />}
      </div>
      <h2>{row.title}</h2>
      {note && <Chips names={note.tags} />}
      <dl>
        {note?.journal && (
          <>
            <dt>Entry date</dt>
            <dd>{note.journal.date}</dd>
          </>
        )}
        {note && (
          <>
            <dt>Created</dt>
            <dd>{stamp(note.created)}</dd>
            <dt>Modified</dt>
            <dd>{stamp(note.modified)}</dd>
          </>
        )}
        <dt>{archived ? 'Archived' : 'Deleted'}</dt>
        <dd>{stamp(row.time)}</dd>
        {note ? (
          <>
            <dt>Words</dt>
            <dd>{words}</dd>
            <dt>Restores to</dt>
            <dd>{note.lifecycle?.fromArchive ? 'Archive' : note.journal ? 'Journal' : 'Notes'}</dd>
          </>
        ) : (
          <>
            <dt>Color</dt>
            <dd>{tag.color}</dd>
            <dt>Recoverable</dt>
            <dd>{links(tag)}</dd>
          </>
        )}
      </dl>
      <div className="recovery-actions">{children}</div>
      {tag && (
        <p>
          Restoring this tag reconnects its remaining documents, including those in Archive and
          Trash.
        </p>
      )}
      <section>
        <b>{tag ? 'Description' : 'Preview'}</b>
        <p className={note?.journal ? 'journal-reading' : undefined}>
          {row.text.slice(0, 10000) || (tag ? 'No description.' : 'No text to preview.')}
          {row.text.length > 10000 ? '…' : ''}
        </p>
      </section>
    </aside>
  )
}
