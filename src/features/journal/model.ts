import type { JournalMetadata, Note } from '../../repositories/notes'
import { dayNumber, prompts } from '../home/model'
export type Entry = Note & { journal: JournalMetadata }
export function historyFor(notes: readonly Note[]) {
  return notes
    .filter((n): n is Entry => !!n.journal && n.status === 'active')
    .sort(
      (a, b) =>
        b.journal.date.localeCompare(a.journal.date) ||
        b.created - a.created ||
        a.id.localeCompare(b.id),
    )
}
export function neighbors(entries: Entry[], date: string, id?: string) {
  const index = entries.findIndex((n) => n.id === id)
  if (index >= 0) return { previous: entries[index + 1], next: entries[index - 1] }
  return {
    previous: entries.find((n) => n.journal.date < date),
    next: entries.findLast((n) => n.journal.date > date),
  }
}
export function dailyPrompt(now: Date, override?: number) {
  return prompts[override ?? dayNumber(now) % prompts.length] ?? prompts[0]!
}
export function another(prompt: string) {
  return prompts[(prompts.indexOf(prompt) + 1) % prompts.length]!
}
