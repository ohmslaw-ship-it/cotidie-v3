import dawn from '../../assets/landscapes/soft-dawn.webp'
import sage from '../../assets/landscapes/quiet-sage.webp'
import dusk from '../../assets/landscapes/amber-dusk.webp'
import lunar from '../../assets/landscapes/lunar-stillness.webp'

export const order = ['soft-dawn', 'quiet-sage', 'amber-dusk', 'lunar-stillness'] as const
export type Theme = (typeof order)[number]
export const themes = {
  'soft-dawn': { name: 'Soft Dawn', image: dawn },
  'quiet-sage': { name: 'Quiet Sage', image: sage },
  'amber-dusk': { name: 'Amber Dusk', image: dusk },
  'lunar-stillness': { name: 'Lunar Stillness', image: lunar },
}
export type Preferences = {
  mode: 'adaptive' | 'fixed' | 'system'
  fixed: Theme
  starts: readonly number[]
  smooth: boolean
  artwork: boolean
}
export const defaults: Preferences = {
  mode: 'adaptive',
  fixed: 'quiet-sage',
  starts: [300, 600, 900, 1140],
  smooth: true,
  artwork: true,
}

export function validSchedule(times: unknown): times is number[] {
  if (
    !Array.isArray(times) ||
    times.length !== order.length ||
    new Set(times).size !== order.length
  )
    return false
  // Exactly one wrap, including the last-to-first pair, preserves cyclic order.
  return (
    times.every((t) => Number.isInteger(t) && t >= 0 && t < 1440) &&
    times.filter((t, i) => t > times[(i + 1) % times.length]).length === 1
  )
}
export function recover(raw: unknown): Preferences {
  if (!raw || typeof raw !== 'object') return defaults
  const p = raw as Partial<Preferences>
  return {
    mode: p.mode === 'system' || p.mode === 'fixed' ? p.mode : defaults.mode,
    fixed: p.fixed && order.includes(p.fixed) ? p.fixed : defaults.fixed,
    starts: validSchedule(p.starts) ? p.starts : defaults.starts,
    smooth: typeof p.smooth === 'boolean' ? p.smooth : defaults.smooth,
    artwork: typeof p.artwork === 'boolean' ? p.artwork : defaults.artwork,
  }
}
export function time(minutes: number) {
  return [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, '0')).join(':')
}
export function resolve(p: Preferences, now: Date, dark: boolean): Theme {
  if (p.mode === 'fixed') return p.fixed
  if (p.mode === 'system') return dark ? 'lunar-stillness' : 'quiet-sage'
  const minute = now.getHours() * 60 + now.getMinutes()
  const elapsed = p.starts.map((start) => (minute - start + 1440) % 1440)
  return order[elapsed.indexOf(Math.min(...elapsed))]!
}
export function duration(p: Preferences, next: Theme, reduced: boolean, manual: boolean) {
  if (!p.smooth || reduced) return 0
  return manual ? 320 : next === 'lunar-stillness' ? 1900 : 1450
}
