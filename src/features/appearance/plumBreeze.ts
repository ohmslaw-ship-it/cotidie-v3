import { clamp, ease } from './sprig'
import type { Theme } from './model'

export const climates = {
  'soft-dawn': { base: 0.858, multiplier: 2, duration: 4200, min: 20, max: 35 },
  'quiet-sage': { base: 1.15, multiplier: 1.7, duration: 3600, min: 15, max: 25 },
  'amber-dusk': { base: 0.968, multiplier: 2, duration: 4000, min: 20, max: 30 },
  'lunar-stillness': { base: 0.58, multiplier: 2.5, duration: 4800, min: 25, max: 40 },
} satisfies Record<Theme, object>

const startupInterval = { min: 6, max: 10 }

export function interval(theme: Theme | 'startup', sample = Math.random()) {
  const { min, max } = theme === 'startup' ? startupInterval : climates[theme]
  return 1000 * (min + sample * (max - min))
}

export function plumBreeze(bend: (phase: number, power: number) => void) {
  let theme: Theme | undefined
  let ready = false
  let focused = document.hasFocus()
  let modal = !!document.querySelector('dialog[open]')
  let composing = false
  let quietAfter = 0
  let timer: number | undefined
  let frame: number | undefined
  let start = 0
  let power = 0
  let duration = 0
  let settling: number | undefined

  function cancelMovement() {
    if (frame !== undefined) {
      cancelAnimationFrame(frame)
      frame = undefined
      bend(0, 0)
    }
    settling = undefined
  }

  // A single timeout covers either writing inactivity or the next breeze.
  // A running frame hands scheduling back here after restoring the SVG.
  function plan(startup = false) {
    clearTimeout(timer)
    timer = undefined
    if (!theme || !focused || document.hidden || modal) {
      cancelMovement()
      return
    }
    if (frame !== undefined || !ready || composing) return
    const wait = quietAfter - performance.now()
    if (wait > 0) {
      timer = window.setTimeout(plan, wait)
      return
    }
    const delay = interval(startup ? 'startup' : theme)
    const due = Date.now() + delay
    timer = window.setTimeout(() => {
      timer = undefined
      // Discard a stale wake-up after sleep, even without a visibility event.
      if (!theme || Date.now() - due > 1000 || document.hidden) return plan()
      const climate = climates[theme]
      duration = climate.duration
      power = climate.base * climate.multiplier
      start = performance.now()
      frame = requestAnimationFrame(tick)
    }, delay)
  }

  function tick(now: number) {
    const phase = clamp((now - start) / duration)
    const fade = settling === undefined ? 0 : ease(clamp((now - settling) / 180))
    if (phase === 1 || fade === 1) {
      frame = settling = undefined
      bend(0, 0)
      plan()
      return
    }
    bend(phase, power * (1 - fade))
    frame = requestAnimationFrame(tick)
  }

  function settle(startup = false) {
    if (frame !== undefined) settling ??= performance.now()
    plan(startup)
  }

  function update(next: Theme | undefined, stationary: boolean, startup = false) {
    if (theme === next && ready === stationary) return
    theme = next
    ready = stationary
    settle(startup)
  }

  function writing(event: Event) {
    const target = event.target
    if (
      !(target instanceof HTMLElement) ||
      !(target.isContentEditable || target.matches('input:read-write, textarea:read-write'))
    )
      return
    if (event.type === 'compositionstart') composing = true
    if (event.type === 'compositionend') composing = false
    quietAfter = performance.now() + 8000
    settle()
  }

  function visibility(event: Event) {
    focused = event.type !== 'blur' && document.hasFocus()
    if (!focused || document.hidden) composing = false
    plan()
  }

  // Dialogs can unmount directly without dispatching close. Watch removals
  // only while blocked, never the editor subtree during normal writing.
  const observer = new MutationObserver(dialogs)
  function dialogs() {
    const next = !!document.querySelector('dialog[open]')
    if (next === modal) return
    modal = next
    if (modal) watchDialogs()
    else observer.disconnect()
    plan()
  }
  function watchDialogs() {
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['open'],
    })
  }
  if (modal) watchDialogs()
  const events = new AbortController()
  const options = { capture: true, signal: events.signal }
  for (const type of ['beforeinput', 'input', 'compositionstart', 'compositionend'])
    document.addEventListener(type, writing, options)
  document.addEventListener(
    'focusout',
    () => {
      if (composing) {
        composing = false
        plan()
      }
    },
    options,
  )
  document.addEventListener('toggle', dialogs, options)
  document.addEventListener('focusin', dialogs, options)
  document.addEventListener('visibilitychange', visibility, options)
  window.addEventListener('focus', visibility, { signal: events.signal })
  window.addEventListener('blur', visibility, { signal: events.signal })
  return {
    update,
    stop() {
      events.abort()
      observer.disconnect()
      clearTimeout(timer)
      cancelMovement()
    },
  }
}
