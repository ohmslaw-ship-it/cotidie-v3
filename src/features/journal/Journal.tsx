import { usePrefs } from '../settings/store'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, BookOpen, CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Button } from '../../components/ui'
import { MiniCalendar } from '../../components/ui/MiniCalendar'
import { label } from '../../components/ui/dates'
import { displayTitle, type Note } from '../../repositories/notes'
import type { Session } from '../notes/session'
import { historyFor, neighbors, type Entry } from './model'
import { EntryEditor } from './EntryEditor'
import { usePages } from '../../components/ui/usePages'

export default function Journal({
  session,
  notes,
  showAll,
  today,
  prompt,
  weekStart,
  changeStart,
}: {
  session: Session
  showAll: boolean
  notes: readonly Note[]
  today: string
  prompt: string
  weekStart: number
  changeStart: (start: number) => void
}) {
  const p = usePrefs()
  const { draft, busy } = session.snapshot()
  const entries = useMemo(() => historyFor(notes), [notes])
  const days = useMemo(() => new Set(entries.map((n) => n.journal.date)), [entries])
  const entry =
    draft?.note.journal && draft.note.status === 'active' ? (draft.note as Entry) : undefined
  const [emptyDay, setEmptyDay] = useState(today)
  const date = entry?.journal.date ?? emptyDay
  const [all, setAll] = useState(showAll)
  const pages = usePages(entries, entry?.id)
  const { previous, next } = neighbors(entries, date, entry?.id)
  const same = entries.filter((n) => n.journal.date === date)
  const initialized = useRef(false)
  useEffect(() => {
    if (initialized.current) return
    initialized.current = true
    const current =
      (p.remember && p.journal === 'Last opened entry'
        ? entries.find((n) => n.id === p.journalId)
        : undefined) ?? entries.find((n) => n.journal.date === today)
    if (!draft && current) void session.run(() => session.open(current.id))
  }, [session, entries, draft, today, p.remember, p.journal, p.journalId])
  function open(id: string) {
    void session.run(() => session.open(id))
  }
  function select(day: string) {
    void session.run(async () => {
      const match = historyFor(session.snapshot().notes).find((n) => n.journal.date === day)
      if (match) await session.open(match.id)
      else {
        setEmptyDay(day)
        session.clear()
      }
    })
  }
  function create() {
    void session.run(() =>
      session.create(false, '', '', {
        date,
        prompt: p.prompts && date === today ? prompt : undefined,
        dismissed: false,
      }),
    )
  }
  function remove(status: 'archived' | 'trash') {
    void session.run(async () => {
      await session.move(status, entry?.id)
      setEmptyDay(date)
      const remaining = historyFor(session.snapshot().notes).find((n) => n.journal.date === date)
      if (remaining) await session.open(remaining.id)
    })
  }
  return (
    <div className="writing journal-space" aria-busy={busy}>
      <aside className="journal-nav card" aria-label="Journal navigation">
        <Button className="new-note w-full" onClick={create} disabled={busy}>
          <Plus />
          New Journal Entry
        </Button>
        <MiniCalendar
          selected={date}
          today={today}
          select={select}
          activity={days}
          weekStart={weekStart}
        />
        <header className="flex items-center justify-between">
          <h2>{all ? 'All Entries' : 'Recent Entries'}</h2>
          {(all || entries.length > 0) && (
            <Button onClick={() => setAll(!all)}>
              {all ? 'Recent' : 'View All'} <ArrowRight />
            </Button>
          )}
        </header>
        {!entries.length && <p className="quiet">No journal entries yet.</p>}
        {all && pages.controls}
        {(all ? pages.rows : entries.slice(0, 4)).map((n) => (
          <button
            key={n.id}
            className="note-row"
            aria-current={n.id === entry?.id ? 'true' : undefined}
            onClick={() => open(n.id)}
          >
            <time dateTime={n.journal.date}>
              {label(n.journal.date, { month: 'short' })}
              <strong>{n.journal.date.slice(-2)}</strong>
            </time>
            <span className="min-w-0">
              <b className="block truncate">{displayTitle(n)}</b>
              <small className="block truncate">{n.text.slice(0, 180) || 'Empty entry'}</small>
            </span>
          </button>
        ))}
        <details className="week-choice">
          <summary>Calendar preferences</summary>
          <label>
            Week starts on{' '}
            <select
              value={p.systemWeek ? 'system' : weekStart}
              disabled={busy}
              onChange={(e) => changeStart(Number(e.target.value))}
            >
              {p.systemWeek && <option value="system">System</option>}
              {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(
                (d, i) => (
                  <option value={i} key={d}>
                    {d}
                  </option>
                ),
              )}
            </select>
          </label>
        </details>
      </aside>
      <section className="document card" key={entry?.id ?? date} aria-label="Journal editor">
        <header className="journal-date">
          <Button
            aria-label="Previous Entry"
            disabled={!previous}
            onClick={() => previous && open(previous.id)}
          >
            <ChevronLeft />
            <span>Previous Entry</span>
          </Button>
          <time dateTime={date}>
            <CalendarDays />
            {label(date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
          </time>
          <Button aria-label="Next Entry" disabled={!next} onClick={() => next && open(next.id)}>
            <span>Next Entry</span>
            <ChevronRight />
          </Button>
        </header>
        {same.length > 1 && (
          <select
            className="day-picker"
            aria-label="Entries on this date"
            value={entry?.id}
            onChange={(e) => open(e.target.value)}
          >
            {same.map((n, i) => (
              <option key={n.id} value={n.id}>
                {same.length - i} of {same.length} · {displayTitle(n)} · {n.text.slice(0, 48)}
              </option>
            ))}
          </select>
        )}
        {entry ? (
          <div inert={busy}>
            <EntryEditor
              session={session}
              entry={entry}
              today={today}
              prompt={prompt}
              remove={remove}
            />
          </div>
        ) : (
          <div className="blank">
            <BookOpen />
            <h2>{entries.length ? 'No entry for this date' : 'Your first journal entry'}</h2>
            <p>{label(date, { dateStyle: 'full' })}</p>
            <Button disabled={busy} className="new-note" onClick={create}>
              Begin writing
            </Button>
          </div>
        )}
      </section>
    </div>
  )
}
