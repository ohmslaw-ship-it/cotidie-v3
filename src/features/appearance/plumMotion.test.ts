import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { plumMotion } from './plumMotion'
import { plumPalettes } from './plumPalettes'

const expanded = {
  theme: 'lunar-stillness' as const,
  collapsed: false,
  narrow: false,
  room: true,
  animated: true,
  smooth: true,
  openness: plumPalettes['lunar-stillness'].openness,
}
const rail = { ...expanded, collapsed: true }

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

function setup() {
  const paint = vi.fn<(progress: number, openness: number) => void>()
  const motion = plumMotion(paint)
  return {
    paint,
    update: motion.update,
    stop: motion.stop,
    progress: () => paint.mock.lastCall![0],
    openness: () => paint.mock.lastCall![1],
  }
}

it('waits once at startup, ignores ordinary updates and stops working at full bloom', () => {
  const { update, progress } = setup()
  update(expanded)
  vi.advanceTimersByTime(549)
  expect(progress()).toBe(0)
  update(expanded)
  vi.advanceTimersByTime(566)
  expect(progress()).toBeCloseTo(0.5, 1)
  vi.advanceTimersByTime(600)
  expect(progress()).toBe(1)
  expect(vi.getTimerCount()).toBe(0)
})

it('stays dormant in a saved rail and reconciles interruptions inside the replay cooldown', () => {
  const { update, paint, progress, stop } = setup()
  update(rail)
  expect(paint).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(0)
  update(expanded)
  vi.advanceTimersByTime(300)
  expect(progress()).toBeCloseTo(0.26, 1)
  update(rail)
  expect(vi.getTimerCount()).toBe(0)
  update(expanded)
  expect(progress()).toBe(1)
  update(rail)
  vi.advanceTimersByTime(2700)
  update(expanded)
  expect(progress()).toBe(0)
  stop()
  expect(vi.getTimerCount()).toBe(0)
})

it('restores after layout changes without replaying and blooms on an explicit overlay open', () => {
  const { update, progress } = setup()
  update({ ...rail, narrow: true })
  update(expanded)
  expect(progress()).toBe(1)
  update({ ...rail, narrow: true })
  update({ ...expanded, narrow: true })
  expect(progress()).toBe(0)
  update({ ...expanded, room: false })
  update(expanded)
  expect(progress()).toBe(1)
  expect(vi.getTimerCount()).toBe(0)
})

it('interpolates openness independently and honors motion changes during growth', () => {
  const { update, progress, openness } = setup()
  update(rail)
  update(expanded)
  vi.advanceTimersByTime(320)
  const sage = { ...expanded, openness: plumPalettes['quiet-sage'].openness }
  update(sage)
  vi.advanceTimersByTime(360)
  expect(progress()).toBeCloseTo(0.6, 1)
  expect(openness()).toBeCloseTo(0.93, 2)
  update({ ...sage, smooth: false, openness: plumPalettes['soft-dawn'].openness })
  expect(openness()).toBe(0.81)
  expect(progress()).toBeLessThan(1)
  update({ ...expanded, animated: false, openness: plumPalettes['amber-dusk'].openness })
  expect(openness()).toBe(0.91)
  expect(progress()).toBe(1)
  expect(vi.getTimerCount()).toBe(0)
})

it('cancels the pending startup timer when hidden or unmounted', () => {
  const { update, paint } = setup()
  update(expanded)
  update(rail)
  expect(vi.getTimerCount()).toBe(0)
  const mounted = setup()
  mounted.update(expanded)
  mounted.stop()
  vi.advanceTimersByTime(2000)
  expect(mounted.paint).toHaveBeenCalledTimes(1)
  expect(paint).toHaveBeenCalledTimes(1)
})
