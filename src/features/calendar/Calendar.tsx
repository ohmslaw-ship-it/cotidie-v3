import { usePrefs } from '../settings/store'
import { weekNumber } from '../../components/ui/dates'
import { useMemo, useRef, useState } from 'react'
import { Button } from '../../components/ui'
import { label, monthDays, navigateDay, validDay } from '../../components/ui/dates'
import type { Item } from '../../types/workspace'
import { DayPanel, type Actions } from './DayPanel'
import { MonthControls, type Selection } from './MonthControls'
import { count, describe, emptyDay, indexWriting, totals } from './model'

type Props = Selection & Actions & { items: readonly Item[]; weekStart: number }

export default function Calendar({ items, weekStart, ...props }: Props) {
  const p = usePrefs()
  const { selected, select, today } = props
  const [expanded, setExpanded] = useState(false)
  const grid = useRef<HTMLDivElement>(null)
  const index = useMemo(() => indexWriting(items), [items])
  const month = selected.slice(0, 7)
  const days = useMemo(() => monthDays(month + '-01', weekStart), [month, weekStart])
  const { writing, entries, notes } = useMemo(
    () => totals(index, days, month),
    [index, days, month],
  )
  return (
    <div className="calendar" data-expanded={expanded}>
      <section className="calendar-month" aria-label="Monthly writing activity">
        <header>
          <div>
            <h1>Calendar</h1>
            <p>Your writing activity, at a glance.</p>
          </div>
          <MonthControls {...props} />
        </header>
        <div
          className="calendar-grid"
          data-weeks={p.weeks}
          ref={grid}
          role="group"
          aria-label={label(selected, { month: 'long', year: 'numeric' })}
        >
          {days.slice(0, 7).map((day) => (
            <span key={'weekday' + day}>{label(day, { weekday: 'short' })}</span>
          ))}
          {days.map((day, i) => {
            if (!validDay(day)) return <div key={day} />
            const group = index.get(day) ?? emptyDay
            const description = label(day, { dateStyle: 'full' }) + ', ' + describe(group)
            return (
              <div key={day}>
                {p.weeks && i % 7 === 0 && (
                  <small className="week-number" aria-label={'Week ' + weekNumber(day)}>
                    W{weekNumber(day)}
                  </small>
                )}
                <button
                  type="button"
                  title={description}
                  aria-label={description}
                  aria-pressed={day === selected}
                  aria-current={day === today ? 'date' : undefined}
                  tabIndex={day === selected ? 0 : -1}
                  className={day.startsWith(month) ? '' : 'outside'}
                  onClick={() => select(day)}
                  onKeyDown={(e) => {
                    const next = navigateDay(day, i, e)
                    if (next && validDay(next)) {
                      select(next)
                      requestAnimationFrame(() =>
                        grid.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus(),
                      )
                    }
                  }}
                >
                  <span>{Number(day.slice(-2))}</span>
                  <span aria-hidden="true" className="day-marks">
                    {p.journalMarks && group.Journal.length > 0 && <i className="entry-mark" />}
                    {p.noteMarks && group.Notes.length > 0 && <i className="note-mark" />}
                  </span>
                </button>
              </div>
            )
          })}
        </div>
        <footer>
          <div className="legend">
            {p.journalMarks && (
              <>
                <i className="entry-mark" /> Journal Entry
              </>
            )}
            {p.noteMarks && (
              <>
                <i className="note-mark" /> Note
              </>
            )}
          </div>
          <div
            aria-label="Month totals"
            className="month-totals"
            title="Active writing in the selected month"
          >
            {writing === 0 && <strong className="sr-only">No writing this month. </strong>}
            <span>{count(writing, 'writing day')}</span>
            <span>{count(entries, 'journal entry', 'journal entries')}</span>
            <span>{count(notes, 'note')}</span>
          </div>
        </footer>
      </section>
      <Button
        className="toggle-day"
        aria-expanded={expanded}
        aria-controls="calendar-detail"
        onClick={() => setExpanded(!expanded)}
      >
        {expanded
          ? 'Back to month'
          : 'View ' + label(selected) + ' · ' + describe(index.get(selected) ?? emptyDay)}
      </Button>
      <div id="calendar-detail">
        <DayPanel {...props} group={index.get(selected) ?? emptyDay} />
      </div>
    </div>
  )
}
