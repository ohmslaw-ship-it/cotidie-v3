import type { Note } from '../../repositories/notes'

export const retentionDays = [0, 30, 60, 90] as const
export type Retention = (typeof retentionDays)[number]

// For the Settings impact preview only. A candidate never authorizes a purge.
export function candidates(notes: readonly Note[], days: Retention, now: number) {
  if (!days || !retentionDays.includes(days) || !Number.isSafeInteger(now)) return []
  const cutoff = now - days * 86400000
  return notes.filter((n) => {
    const deleted = n.lifecycle?.deletedAt
    return (
      n.status === 'trash' &&
      !!deleted &&
      Number.isSafeInteger(deleted) &&
      deleted > 0 &&
      deleted <= cutoff
    )
  })
}
