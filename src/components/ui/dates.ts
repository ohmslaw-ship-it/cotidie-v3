import { settings } from '../../features/settings/store'
export function localDate(now = new Date()) {
  return [
    String(now.getFullYear()).padStart(4, '0'),
    ...[now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')),
  ].join('-')
}
// Only the local clock supplies today. Civil date arithmetic is independent of time zones.
export const civil = (key: string) => new Date(key + 'T00:00:00Z')
export function label(key: string, options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }) {
  if (options.dateStyle || options.day) {
    const [y, m, d] = key.split('-')
    switch (settings.snapshot().date) {
      case 'DD/MM/YYYY':
        return [d, m, y].join('/')
      case 'MM/DD/YYYY':
        return [m, d, y].join('/')
      case 'YYYY-MM-DD':
        return key
      case 'Long date':
        return civil(key).toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' })
    }
  }
  return civil(key).toLocaleDateString(
    options.dateStyle || options.day ? navigator.language : 'en-US',
    { ...options, timeZone: 'UTC' },
  )
}
export function clock(value: number) {
  const t = settings.snapshot().time
  return new Date(value).toLocaleTimeString(navigator.language, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: t === 'System' ? undefined : t === '12-hour',
  })
}
export function timestamp(value: number) {
  return label(localDate(new Date(value))) + ' · ' + clock(value)
}
export function weekNumber(first: string) {
  const fourth = civil(shift(first, 3))
  const year = new Date(fourth)
  year.setUTCMonth(0, 1)
  return Math.floor((+fourth - +year) / 604800000) + 1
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
