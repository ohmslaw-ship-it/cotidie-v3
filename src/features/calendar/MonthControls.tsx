import { useRef, type ReactNode } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '../../components/ui'
import { label, shift, validDay } from '../../components/ui/dates'

export type Selection = { selected: string; select: (day: string) => void; today: string }

export function Step({
  selected,
  select,
  unit,
  children,
}: { children?: ReactNode; unit: 'day' | 'month' } & Omit<Selection, 'today'>) {
  function step(n: 1 | -1) {
    const next = unit === 'month' ? shift(selected, 0, n) : shift(selected, n)
    const name = (n < 0 ? 'Previous ' : 'Next ') + unit
    return (
      <Button
        key={n}
        aria-label={name}
        title={name}
        disabled={!validDay(next)}
        onClick={() => select(next)}
      >
        {n < 0 ? <ChevronLeft /> : <ChevronRight />}
      </Button>
    )
  }
  return (
    <>
      {step(-1)}
      {children}
      {step(1)}
    </>
  )
}

export function MonthControls({ selected, select, today }: Selection) {
  const dialog = useRef<HTMLDialogElement>(null)
  const month = selected.slice(0, 7)
  const caption = label(selected, { month: 'long', year: 'numeric' })
  return (
    <div className="month-controls">
      <Step selected={selected} select={select} unit="month">
        <Button
          className="choose-month"
          aria-haspopup="dialog"
          aria-label={'Choose month and year, ' + caption}
          onClick={() => {
            dialog.current?.querySelector('form')?.reset()
            dialog.current?.showModal()
          }}
        >
          <span aria-live="polite">{caption}</span>
          <ChevronDown />
        </Button>
      </Step>
      <Button className="go-today" onClick={() => select(today)}>
        Today
      </Button>
      <dialog ref={dialog} aria-labelledby="choose-title">
        <form
          key={month}
          onSubmit={(e) => {
            e.preventDefault()
            const data = new FormData(e.currentTarget)
            const target =
              String(data.get('year')).padStart(4, '0') + '-' + String(data.get('month'))
            const first = target + '-01'
            if (!validDay(first)) return
            const last = shift(shift(first, 0, 1), -1)
            const candidate = target + selected.slice(7)
            select(candidate > last ? last : candidate)
            dialog.current?.close()
          }}
        >
          <h2 id="choose-title">Go to month</h2>
          <div className="flex gap-4 my-5">
            <label>
              Month
              <select name="month" defaultValue={month.slice(5)}>
                {Array.from({ length: 12 }, (_, i) => {
                  const value = String(i + 1).padStart(2, '0')
                  return (
                    <option value={value} key={value}>
                      {label('2000-' + value + '-01', { month: 'long' })}
                    </option>
                  )
                })}
              </select>
            </label>
            <label>
              Year
              <input
                name="year"
                type="number"
                required
                min="1"
                max="9999"
                defaultValue={Number(month.slice(0, 4))}
              />
            </label>
          </div>
          <div className="flex gap-2 justify-end">
            <Button onClick={() => dialog.current?.close()}>Cancel</Button>
            <Button className="new-note" type="submit">
              Go
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  )
}
