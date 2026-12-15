export function localDate(now = new Date()) {
  return [
    String(now.getFullYear()).padStart(4, '0'),
    ...[now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')),
  ].join('-')
}
// Only the local clock supplies today. Civil date arithmetic is independent of time zones.
export const civil = (key: string) => new Date(key + 'T00:00:00Z')
export function label(key: string, options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }) {
  return civil(key).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' })
}
export function shift(key: string, days: number, months = 0) {
  const d = civil(key)
  if (months) {
    const day = d.getUTCDate()
    d.setUTCMonth(d.getUTCMonth() + months + 1, 0)
    d.setUTCDate(Math.min(day, d.getUTCDate()))
  }
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().split('T')[0]!
}
export function monthDays(key: string, start: number) {
  const first = key.slice(0, 7) + '-01'
  const offset = (civil(first).getUTCDay() - start + 7) % 7
  const count = civil(shift(shift(first, 0, 1), -1)).getUTCDate()
  return Array.from({ length: Math.ceil((offset + count) / 7) * 7 }, (_, i) =>
    shift(first, i - offset),
  )
}
export const validDay = (key: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(key) &&
  key >= '0001-01-01' &&
  Number.isFinite(+civil(key)) &&
  shift(key, 0) === key

export function navigateDay(
  day: string,
  i: number,
  e: Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'preventDefault'>,
) {
  if (e.altKey || e.ctrlKey || e.metaKey) return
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

    return n !== undefined
      ? shift(day, n)
      : shift(day, 0, (e.key === 'PageUp' ? -1 : 1) * (e.shiftKey ? 12 : 1))
  }
}
