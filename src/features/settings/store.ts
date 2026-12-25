import { useSyncExternalStore } from 'react'
import { defaults, normalize, registry, type Key, type Prefs } from './model'
import { readProfile, writeProfile } from '../../repositories/settings'
export function present(p: Prefs) {
  const root = document.documentElement
  root.dataset.density = p.density
  const changed = root.dataset.motion !== p.motion
  root.dataset.motion = p.motion
  const tokens = {
    'ui-scale': String(p.scale / 100),
    'writing-font': {
      Automatic: '',
      'Sans-serif': 'var(--font-sans)',
      Serif: 'Georgia, serif',
      Monospace: 'Consolas, monospace',
    }[p.font],
    'writing-size': p.size + 'px',
    'writing-line': { Compact: '1.35', Normal: '1.55', Relaxed: '1.9' }[p.line],
    'writing-space': { Compact: '.25em', Normal: '.75em', Relaxed: '1.2em' }[p.paragraph],
    'writing-width': {
      Narrow: '620px',
      Comfortable: '1050px',
      Wide: '1360px',
      'Full width': 'none',
    }[p.width],
  }
  for (const [key, value] of Object.entries(tokens)) root.style.setProperty('--' + key, value)
  if (changed) window.dispatchEvent(new Event('motionchange'))
}
export function createStore(write = writeProfile) {
  let prefs = defaults,
    revision = 0,
    tray = false
  const listeners = new Set<() => void>()
  let pending = Promise.resolve()
  function publish(values: Prefs) {
    prefs = values
    present(values)
    listeners.forEach((f) => f())
  }
  function update(change: Partial<Prefs> | ((current: Prefs) => Partial<Prefs>), week?: number) {
    const next = pending.then(async () => {
      const patch = typeof change === 'function' ? change(prefs) : change
      const values = { ...prefs, ...patch }
      for (const key of Object.keys(patch) as Key[])
        if (!registry[key].valid(values[key])) throw Error()
      if (!values.remember) {
        values.noteId = values.journalId = ''
        values.opened = []
      }
      if (!values.rememberSearch) values.searches = []
      if (week === undefined && JSON.stringify(values) === JSON.stringify(prefs)) return
      revision = await write(revision, values, week)
      publish(values)
    })
    pending = next.catch(() => {})
    return next
  }
  return {
    async load(read = readProfile) {
      const row = await read()
      revision = row.revision
      tray = row.tray
      publish(normalize(row.values))
    },
    update,
    flush: () => pending,
    snapshot: () => prefs,
    hasTray: () => tray,
    subscribe: (f: () => void) => {
      listeners.add(f)
      return () => {
        listeners.delete(f)
      }
    },
  }
}
export const settings = createStore()
export const usePrefs = () => useSyncExternalStore(settings.subscribe, settings.snapshot)
