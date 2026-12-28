import type { Theme } from './model'
import type { plumBreeze } from './plumBreeze'
import { clamp, ease } from './sprig'

const startupDelay = 550
const bloomDuration = 1130
const replayCooldown = 3000
const opennessDuration = 720

type View = {
  theme: Theme
  collapsed: boolean
  narrow: boolean
  room: boolean
  animated: boolean
  smooth: boolean
  openness: number
}

// One short-lived frame request serves both tracks. Theme changes never reset
// the growth clock, even when they arrive during the startup delay.
export function plumMotion(
  paint: (progress: number, openness: number) => void,
  breeze?: ReturnType<typeof plumBreeze>,
) {
  let previous: View | undefined
  let startupBloom = false
  let progress = 1
  let lastBloom = -Infinity
  let lastFrame = 0
  let openness = 0
  let shift: { start: number; from: number; to: number } | undefined
  let delay: number | undefined
  let frame: number | undefined

  function stopBloom() {
    startupBloom = false
    clearTimeout(delay)
    if (frame !== undefined) cancelAnimationFrame(frame)
    delay = undefined
    frame = undefined
    shift = undefined
  }

  function schedule() {
    if (frame === undefined && (shift || (progress < 1 && delay === undefined)))
      frame = requestAnimationFrame(tick)
  }

  function tick(now: number) {
    frame = undefined
    if (progress < 1 && delay === undefined) {
      const elapsed = Math.min(70, Math.max(0, now - lastFrame))
      lastFrame = now
      progress = clamp(progress + elapsed / bloomDuration)
    }
    if (shift) {
      const k = clamp((now - shift.start) / opennessDuration)
      openness = shift.from + (shift.to - shift.from) * ease(k)
      if (k === 1) shift = undefined
    }
    paint(progress, openness)
    schedule()
    if (progress === 1) {
      if (!shift) breeze?.update(previous?.theme, true, startupBloom)
      startupBloom = false
    }
  }

  function begin() {
    delay = undefined
    lastFrame = lastBloom = performance.now()
    schedule()
  }

  function update(view: View) {
    const before = previous
    previous = view
    if (view.collapsed || !view.room || !view.animated) {
      stopBloom()
      breeze?.update(undefined, false)
      progress = 1
      openness = view.openness
      if (!view.collapsed && view.room) paint(progress, openness)
      return
    }

    if (!before || before.collapsed || !before.room) {
      // Returning across the responsive breakpoint or gaining space is a
      // layout restoration. An explicit rail/overlay toggle keeps its width mode.
      const expanded = before?.collapsed && before.narrow === view.narrow
      openness = view.openness
      if (!before || (expanded && performance.now() - lastBloom >= replayCooldown)) {
        progress = 0
        startupBloom = !before
        if (startupBloom) delay = window.setTimeout(begin, startupDelay)
        else begin()
      }
    } else if (!view.smooth) {
      shift = undefined
      openness = view.openness
    } else if (before.openness !== view.openness) {
      shift = { start: performance.now(), from: openness, to: view.openness }
    }
    paint(progress, openness)
    schedule()
    breeze?.update(view.theme, progress === 1 && !shift)
  }

  return {
    update,
    stop() {
      stopBloom()
      breeze?.stop()
    },
  }
}
