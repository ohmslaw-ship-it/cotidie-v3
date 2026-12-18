import { ArrowRight, BookOpen, FileText } from 'lucide-react'
import { label, timestamp } from '../../components/ui/dates'
import { href } from '../../app/routes'
import { Button, Card, Heading } from '../../components/ui'
import type { Item } from '../../types/workspace'
import { recent, relative } from './model'

export function Highlights({
  kind,
  items,
  viewAll,
  now,
  open,
}: {
  kind: Item['kind']
  items: readonly Item[]
  viewAll?: () => void
  now: Date
  open: (item: Item) => void
}) {
  const notes = kind === 'Notes'
  const rows = recent(items, kind)
  return (
    <Card className={'highlights ' + (notes ? 'notes' : 'journal')}>
      <Heading icon={notes ? FileText : BookOpen} title={notes ? 'Recent Notes' : 'Journal'}>
        <a onClick={viewAll} href={href(kind)} aria-label={'View all ' + kind}>
          View All <ArrowRight />
        </a>
      </Heading>
      {!rows.length && (
        <p className="empty">{notes ? 'No recent notes yet.' : 'No journal entries yet.'}</p>
      )}
      {rows.map((item) => {
        const date = new Date(item.created)
        return (
          <Button className="entry" key={item.id} onClick={() => open(item)}>
            {notes ? (
              <FileText />
            ) : (
              <time dateTime={item.date ?? date.toISOString()}>
                {item.date
                  ? label(item.date, { month: 'short' })
                  : date.toLocaleString('en-US', { month: 'short' })}
                <strong>{item.date ? Number(item.date.slice(-2)) : date.getDate()}</strong>
              </time>
            )}
            <span className="min-w-0">
              <b className="block truncate">{item.title}</b>
              <span className="preview">{item.preview}</span>
            </span>
            {notes && (
              <small title={timestamp(item.modified)}>{relative(item.modified, now)}</small>
            )}
          </Button>
        )
      })}
    </Card>
  )
}
