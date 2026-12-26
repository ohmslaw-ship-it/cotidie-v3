import { saveAppearance, syncWindow } from '../../repositories/appearance'
import { defaults, duration, resolve, themes, type Preferences, type Theme } from './model'

type Snapshot = {
  prefs: Preferences
  active: Theme
  previous?: Theme
  reduced: boolean
  error: boolean
}
export function createAppearance() {
  let state: Snapshot = {
    prefs: defaults,
    active: resolve(defaults, new Date(), false),
    reduced: false,
    error: false,
  }
  const clocks = new Set<(now: Date) => void>()
  const listeners = new Set<() => void>()
  const publish = (patch: Partial<Snapshot>) => {
    state = { ...state, ...patch }
    listeners.forEach((listener) => listener())
  }
  let writes = Promise.resolve()
  let refresh: (manual?: boolean) => void = () => {}
  let desired = defaults
  function change(patch: Partial<Preferences>) {
    const prefs = { ...desired, ...patch }
    if (!state.error && JSON.stringify(desired) === JSON.stringify(prefs)) return
    desired = prefs
    writes = writes
      .then(async () => {
        await saveAppearance(prefs)
        publish({ prefs, error: false })
        refresh(true)
      })
      .catch(() => {
        if (desired === prefs) publish({ error: true })
      })
  }
  function start(prefs: Preferences) {
    desired = prefs
    const system = matchMedia('(prefers-color-scheme: dark)')
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const root = document.documentElement
    const reduce = () =>
      root.dataset.motion === 'Reduce motion' ||
      (root.dataset.motion !== 'Allow motion' && reduced.matches)
    const active = resolve(prefs, new Date(), system.matches)
    root.dataset.theme = active
    publish({ prefs, active, reduced: reduce() })
    let timer: number,
      end: number,
      generation = 0
    let follow = prefs.mode === 'system'
    let queued: 'manual' | 'automatic' | undefined
    function finish() {
      clearTimeout(end)
      queued = undefined
      delete root.dataset.shift
      root.style.removeProperty('--shift')
      if (state.previous) publish({ previous: undefined })
    }
    refresh = async (manual = false) => {
      const id = ++generation
      const { prefs, active } = state
      if (reduce() !== state.reduced) publish({ reduced: reduce() })
      if (!prefs.smooth || reduce() || (!prefs.artwork && state.previous)) finish()
      const next = resolve(prefs, new Date(), system.matches)
      const systemChanged = follow !== (prefs.mode === 'system')
      if (next !== active) {
        const ms = duration(prefs, next, reduce(), manual)
        // Finish the current blend before resolving the latest preference.
        // Repeated clicks never build a queue of full-resolution scenes.
        if (state.previous) {
          queued = manual ? 'manual' : 'automatic'
          return
        }
        const artwork = prefs.artwork && document.querySelector('.landscapes')
        if (artwork) {
          const image = new Image()
          image.src = themes[next].image
          await image.decode().catch(() => undefined)
          if (id !== generation) return
        }
        finish()
        root.dataset.shift =
          next === 'lunar-stillness' || active === 'lunar-stillness' ? 'night' : 'day'
        root.style.setProperty('--shift', ms + 'ms')
        end = window.setTimeout(() => {
          const retry = queued
          finish()
          if (retry) refresh(retry === 'manual')
        }, ms + 50)
        root.dataset.theme = next
        publish({ active: next, previous: artwork && ms ? active : undefined })
      }
      if (next !== active || systemChanged) {
        follow = prefs.mode === 'system'
        void syncWindow(next, follow)?.catch(() => undefined)
      }
    }
    // All boundaries have minute precision. Recompute from local civil time on
    // every tick, including after sleep, timezone changes and repeated DST hours.
    let lastMinute = ''
    const tick = () => {
      clearTimeout(timer)
      refresh()
      const now = new Date()
      const minute =
        Math.floor(now.getTime() / 60000) +
        '/' +
        now.getTimezoneOffset() +
        '/' +
        Intl.DateTimeFormat().resolvedOptions().timeZone
      if (minute !== lastMinute) clocks.forEach((update) => update(now))
      lastMinute = minute
      timer = window.setTimeout(tick, 60000 - (Date.now() % 60000))
    }
    const events: [EventTarget, string][] = [
      [window, 'focus'],
      [window, 'motionchange'],
      [window, 'pageshow'],
      [document, 'resume'],
      [document, 'visibilitychange'],
      [system, 'change'],
      [reduced, 'change'],
    ]
    for (const [target, event] of events) target.addEventListener(event, tick)
    tick()
    return () => {
      generation++
      clearTimeout(timer)
      finish()
      for (const [target, event] of events) target.removeEventListener(event, tick)
      refresh = () => {}
    }
  }
  return {
    start,
    change,
    subscribeClock: (update: (now: Date) => void) => {
      clocks.add(update)
      return () => {
        clocks.delete(update)
      }
    },
    flush: () => writes,
    snapshot: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
export const appearance = createAppearance()
