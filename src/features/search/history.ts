import { settings } from '../settings/store'
import type { Session } from '../notes/session'

export function recent(values: string[], value: string, limit: number) {
  return [value, ...values.filter((v) => v !== value)].slice(0, limit)
}
export function record(session: Session, raw: string) {
  const query = raw.trim()
  if (query)
    void settings
      .update((p) => (p.rememberSearch ? { searches: recent(p.searches, query, 10) } : {}))
      .catch(() => session.report('Could not save search history.'))
}
export function trackOpened(session: Session) {
  let previous: string | undefined
  let notes: ReturnType<Session['snapshot']>['notes'] | undefined
  const update = () => {
    const state = session.snapshot()
    const id = state.draft?.note.status === 'active' ? state.draft.note.id : undefined
    const changed = id && id !== previous
    if (!changed && notes === state.notes && previous === id) return
    previous = id
    notes = state.notes
    if (!settings.snapshot().remember) return
    void settings
      .update((p) => {
        if (!p.remember) return {}
        const available = p.opened.filter((key) =>
          session.snapshot().notes.some((n) => n.id === key && n.status === 'active'),
        )
        return {
          opened:
            changed && session.snapshot().notes.some((n) => n.id === id && n.status === 'active')
              ? recent(available, id, 5)
              : available,
        }
      })
      .catch(() => session.report('Could not update recent documents.'))
  }
  update()
  return session.subscribe(update)
}
