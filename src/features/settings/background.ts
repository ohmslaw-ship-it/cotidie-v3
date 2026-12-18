import { useEffect, useRef } from 'react'
import { localDate } from '../../components/ui/dates'
import { native, notifyJournal } from '../../repositories/settings'
import type { Session } from '../notes/session'
import type { Prefs } from './model'
import { settings } from './store'

export function reminderDue(p: Prefs, now: Date, last: string) {
  const delta =
    now.getHours() * 60 + now.getMinutes() - Number(p.at.slice(0, 2)) * 60 - Number(p.at.slice(3))
  return p.desktop && p.reminder && localDate(now) > last && delta >= 0 && delta < 60
}
export function useBackground(session: Session, p: Prefs, now: Date) {
  const last = useRef('')
  const cleanup = useRef('')
  const days = session.snapshot().retention
  useEffect(() => {
    if (!native) return
    if (reminderDue(p, now, last.current)) {
      last.current = localDate(now)
      void notifyJournal(last.current, p.at).catch(() =>
        session.report('Reminder unavailable. Check Windows notifications and Do not disturb.'),
      )
    }
  }, [p, now, session])
  useEffect(() => {
    const key = localDate(now) + '/' + days
    if (!native || key === cleanup.current) return
    cleanup.current = key
    if (!days) return
    void session.run(async () => {
      if (session.snapshot().retention !== days) return
      try {
        await session.retain(days, false)
      } catch {
        session.report(
          'Automatic cleanup paused. Check the clock, reopen the workspace and review Data & Recovery.',
        )
      }
    })
  }, [days, now, session])
}
export function remember(patch: Partial<Prefs>, session: Session) {
  if (native)
    void settings
      .update(patch)
      .catch(() =>
        session.report('Could not remember your workspace. Check storage and reopen the app.'),
      )
}
