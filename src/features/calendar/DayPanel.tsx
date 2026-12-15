import { useMemo, useState } from 'react'
import { BookOpen, FileText, Plus } from 'lucide-react'
import { Button, Heading } from '../../components/ui'
import { label } from '../../components/ui/dates'
import type { Item } from '../../types/workspace'
import { Step, type Selection } from './MonthControls'
import { count, type Writing } from './model'

export type Actions = {
  open: (item: Item) => void
  createEntry: () => void
  createNote: () => void
  busy: boolean
}
const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })
const stamp = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' })

function Cards({
  day,
  items,
  open,
  kind,
  busy,
}: { day: string; items: Item[]; kind: Item['kind'] } & Pick<Actions, 'open' | 'busy'>) {
  const [limit, setLimit] = useState(30)
  const sorted = useMemo(
    () =>
      [...items].sort(
        (a, b) =>
          (kind === 'Notes' ? b.modified - a.modified : b.created - a.created) ||
          a.id.localeCompare(b.id),
      ),
    [items, kind],
  )
  if (!items.length)
    return <p>No {kind === 'Notes' ? 'notes' : 'journal entries'} for this date.</p>
  return (
    <>
      {sorted.slice(0, limit).map((item) => (
        <button className="day-card" key={item.id} disabled={busy} onClick={() => open(item)}>
          <b className="truncate" title={item.title}>
            {item.title}
          </b>
          <time
            title={
              (kind === 'Notes' ? 'Last modified ' : 'Created ') +
              stamp.format(kind === 'Notes' ? item.modified : item.created)
            }
            dateTime={new Date(kind === 'Notes' ? item.modified : item.created).toISOString()}
          >
            {kind === 'Notes' && item.date === day
              ? 'Assigned'
              : time.format(kind === 'Notes' ? item.modified : item.created)}
          </time>
          <span>{item.preview.trim() || (kind === 'Notes' ? 'Empty note' : 'Empty entry')}</span>
        </button>
      ))}
      {items.length > limit && (
        <Button onClick={() => setLimit(limit + 30)}>
          Show more {kind === 'Notes' ? 'notes' : 'entries'}
        </Button>
      )}
    </>
  )
}

export function DayPanel({
  selected,
  select,
  today,
  group,
  open,
  createEntry,
  createNote,
  busy,
}: Selection & Actions & { group: Writing }) {
  const hint = selected !== today ? 'New notes also appear on their last edit day.' : 'Add note'
  return (
    <aside className="day-panel card" aria-label="Selected date">
      <header className="flex justify-between">
        <div aria-live="polite">
          <h2>
            {label(selected, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
          </h2>
          <small>
            {count(group.Journal.length, 'entry', 'entries')}
            {' • '}
            {count(group.Notes.length, 'note')}
          </small>
        </div>
        <div>
          <Step selected={selected} select={select} unit="day" />
        </div>
      </header>
      <div className="day-content" key={selected}>
        <section>
          <Heading icon={BookOpen} title="Journal Entries">
            <Button
              disabled={busy}
              aria-label="Add journal entry"
              title="Add journal entry"
              onClick={createEntry}
            >
              <Plus />
            </Button>
          </Heading>
          <Cards day={selected} kind="Journal" items={group.Journal} busy={busy} open={open} />
        </section>
        <section>
          <Heading icon={FileText} title="Notes">
            <Button disabled={busy} aria-label="Add note" title={hint} onClick={createNote}>
              <Plus />
            </Button>
          </Heading>
          <Cards day={selected} kind="Notes" items={group.Notes} busy={busy} open={open} />
        </section>
      </div>
      <footer>
        <Button className="new-note" disabled={busy} onClick={createEntry}>
          <BookOpen />
          <Plus />
          New Journal Entry
        </Button>
        <Button disabled={busy} title={hint} onClick={createNote}>
          <FileText />
          <Plus />
          New Note
        </Button>
        {selected !== today && <small>{hint}</small>}
      </footer>
    </aside>
  )
}
