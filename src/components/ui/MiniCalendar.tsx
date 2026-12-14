import { useState, useRef } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from './index'
import { label, monthDays, shift, validDay } from './dates'
export function MiniCalendar({
  selected,
  today,
  activity,
  weekStart,
  select,
}: {
  selected: string
  today: string
  activity: ReadonlySet<string>
  weekStart: number
  select: (day: string) => void
}) {
  const [cursor, setCursor] = useState(selected)
  const [previous, setPrevious] = useState(selected)
  if (previous !== selected) {
    setPrevious(selected)
    setCursor(selected)
  }
  const grid = useRef<HTMLDivElement>(null)
  const days = monthDays(cursor, weekStart)
  function move(next: string, focus = false) {
    if (!validDay(next)) return
    setCursor(next)
    if (focus)
      requestAnimationFrame(() =>
        grid.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus(),
      )
  }
  return (
    <section className="mini" aria-label="Calendar">
      <header className="flex items-center justify-between">
        <Button
          aria-label="Previous month"
          disabled={!validDay(shift(cursor, 0, -1))}
          onClick={() => move(shift(cursor, 0, -1))}
        >
          <ChevronLeft />
        </Button>
        <b aria-live="polite">{label(cursor, { month: 'long', year: 'numeric' })}</b>
        <Button
          aria-label="Next month"
          disabled={!validDay(shift(cursor, 0, 1))}
          onClick={() => move(shift(cursor, 0, 1))}
        >
          <ChevronRight />
        </Button>
      </header>
      {cursor.slice(0, 7) !== today.slice(0, 7) && (
        <button
          className="return-today"
          onClick={() => {
            move(today)
            select(today)
          }}
        >
          Go to today
        </button>
      )}
      <div ref={grid} className="month-grid">
        {days.slice(0, 7).map((day) => (
          <small key={day}>{label(day, { weekday: 'short' })}</small>
        ))}
        {days.map((day, i) =>
          validDay(day) ? (
            <button
              key={day}
              tabIndex={day === cursor ? 0 : -1}
              aria-label={
                label(day, { dateStyle: 'full' }) + (activity.has(day) ? ', has entries' : '')
              }
              aria-pressed={day === selected}
              aria-current={day === today ? 'date' : undefined}
              className={day.slice(0, 7) !== cursor.slice(0, 7) ? 'outside' : ''}
              onClick={() => {
                move(day)
                select(day)
              }}
              onKeyDown={(e) => {
                const delta: Record<string, number> = {
                  ArrowLeft: -1,
                  ArrowRight: 1,
                  ArrowUp: -7,
                  ArrowDown: 7,
                  Home: -(i % 7),
                  End: 6 - (i % 7),
                }
                const n = delta[e.key]
                if (n !== undefined || e.key === 'PageUp' || e.key === 'PageDown') {
                  e.preventDefault()
                  move(
                    n !== undefined
                      ? shift(day, n)
                      : shift(day, 0, (e.key === 'PageUp' ? -1 : 1) * (e.shiftKey ? 12 : 1)),
                    true,
                  )
                }
              }}
            >
              {Number(day.slice(-2))}
              {activity.has(day) && <i />}
            </button>
          ) : (
            <span key={day} />
          ),
        )}
      </div>
    </section>
  )
}
