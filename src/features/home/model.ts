import type { Item } from '../../types/workspace'
export const prompts = [
  'What’s one thing you’re proud of from today?',
  'What gave you a moment of calm today?',
  'What would you like to carry into tomorrow?',
  'Who made a difference in your day?',
  'What surprised you today?',
  'What did you learn about yourself?',
  'Which small detail do you want to remember?',
]
export function greeting(now: Date, name?: string) {
  const hour = now.getHours()
  return (
    'Good ' +
    (hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening') +
    (name ? ', ' + name : '') +
    '.'
  )
}
export function recent(items: readonly Item[], kind: Item['kind']) {
  return items
    .filter((i) => i.kind === kind)
    .sort((a, b) => b.modified - a.modified)
    .slice(0, kind === 'Notes' ? 3 : 2)
}
export function dayNumber(date: Date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
}
export function relative(timestamp: number, now: Date) {
  const days = dayNumber(now) - dayNumber(new Date(timestamp))
  const minutes = Math.floor((now.getTime() - timestamp) / 60000)
  if (days > 0) return days === 1 ? 'Yesterday' : days + 'd ago'
  return minutes < 1
    ? 'Just now'
    : minutes < 60
      ? minutes + 'm ago'
      : Math.floor(minutes / 60) + 'h ago'
}
export function activity(items: readonly Pick<Item, 'kind' | 'created'>[], now: Date, start = 1) {
  const weekBeginning = dayNumber(now) - ((now.getDay() + 7 - start) % 7)
  const counts = { Notes: 0, Journal: 0 }
  const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const days = [...labels.slice(start), ...labels.slice(0, start)].map((label) => ({
    label,
    total: 0,
  }))
  for (const item of items) {
    const day = days[dayNumber(new Date(item.created)) - weekBeginning]
    if (day && item.created <= now.getTime()) {
      day.total++
      counts[item.kind]++
    }
  }
  return { counts, days }
}
