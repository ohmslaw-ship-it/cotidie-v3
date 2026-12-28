import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { climates, interval, plumBreeze } from './plumBreeze'
import { plumMotion } from './plumMotion'

const sage = {
  theme: 'quiet-sage' as const,
  animated: true,
  smooth: true,
  room: true,
  narrow: false,
  collapsed: false,
  openness: 1,
}
const advance = (ms: number) => vi.advanceTimersByTime(ms)
const bend = vi.fn<(phase: number, power: number) => void>()
let motion: ReturnType<typeof plumMotion>

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
  vi.spyOn(Math, 'random').mockReturnValue(0)
  motion = plumMotion(vi.fn(), plumBreeze(bend))
  motion.update(sage)
})
afterEach(() => {
  motion.stop()
  document.body.replaceChildren()
  bend.mockClear()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

it.each([
  ['soft-dawn', 0.858, 2, 4200, 45, 65],
  ['quiet-sage', 1.15, 1.7, 3600, 35, 50],
  ['amber-dusk', 0.968, 2, 4000, 40, 60],
  ['lunar-stillness', 0.58, 2.5, 4800, 55, 75],
] as const)('uses the approved %s climate', (theme, base, multiplier, duration, min, max) => {
  expect(climates[theme]).toEqual({ base, multiplier, duration, min, max })
  expect(interval(theme, 0)).toBe(min * 1000)
  expect(interval(theme, 0.5)).toBe((min + max) * 500)
  expect(interval(theme, 1)).toBe(max * 1000)
})

it('waits for bloom, keeps one interval across ordinary updates and redraws it after settling', () => {
  advance(36000)
  motion.update(sage)
  advance(650)
  expect(bend).not.toHaveBeenCalled()
  advance(100)
  expect(bend).toHaveBeenLastCalledWith(expect.any(Number), 1.15 * 1.7)
  vi.mocked(Math.random).mockReturnValue(0.8)
  advance(3650)
  expect(bend).toHaveBeenLastCalledWith(0, 0)
  bend.mockClear()
  advance(46000)
  expect(bend).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(1)
  advance(1100)
  expect(bend).toHaveBeenCalled()
  motion.stop()
  expect(bend).toHaveBeenLastCalledWith(0, 0)
  expect(vi.getTimerCount()).toBe(0)
})

it.each(['input', 'textarea', 'div'])(
  'eases out for editing in %s and waits through composition and eight quiet seconds',
  (tag) => {
    const field = document.body.appendChild(document.createElement(tag))
    if (tag === 'div') Object.defineProperty(field, 'isContentEditable', { value: true })
    const emit = (name: string) => field.dispatchEvent(new Event(name, { bubbles: true }))
    advance(38000)
    emit('beforeinput')
    advance(90)
    expect(bend.mock.lastCall![1]).toBeGreaterThan(0)
    expect(bend.mock.lastCall![1]).toBeLessThan(1.15 * 1.7)
    emit('input')
    advance(120)
    expect(bend).toHaveBeenLastCalledWith(0, 0)
    bend.mockClear()
    emit('compositionstart')
    advance(60000)
    emit('compositionend')
    advance(7500)
    emit('input')
    advance(42999)
    expect(bend).not.toHaveBeenCalled()
    advance(30)
    expect(bend).toHaveBeenCalled()
  },
)

it('settles the old movement during openness interpolation and then uses Lunar timing', () => {
  advance(38000)
  motion.update({ ...sage, theme: 'lunar-stillness', openness: 0.86 })
  advance(100)
  expect(bend.mock.lastCall![1]).toBeLessThan(1.15 * 1.7)
  advance(120)
  expect(bend).toHaveBeenLastCalledWith(0, 0)
  bend.mockClear()
  advance(55400)
  expect(bend).not.toHaveBeenCalled()
  advance(160)
  expect(bend).toHaveBeenLastCalledWith(expect.any(Number), 0.58 * 2.5)
})

it.each([{ collapsed: true }, { animated: false }, { room: false }])(
  'cancels and restores immediately for %o',
  (patch) => {
    advance(38000)
    motion.update({ ...sage, ...patch })
    expect(bend).toHaveBeenLastCalledWith(0, 0)
    expect(vi.getTimerCount()).toBe(0)
    motion.update(sage)
    motion.update({ ...sage, collapsed: true })
    motion.update(sage)
    advance(34000)
    expect(bend).toHaveBeenLastCalledWith(0, 0)
    advance(2300)
    expect(bend.mock.lastCall![1]).toBe(1.15 * 1.7)
  },
)

it('restarts a full wait after focus, visibility and dialog interruptions', async () => {
  advance(38000)
  window.dispatchEvent(new Event('blur'))
  expect(bend).toHaveBeenLastCalledWith(0, 0)
  expect(vi.getTimerCount()).toBe(0)
  window.dispatchEvent(new Event('focus'))
  advance(34000)
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  document.dispatchEvent(new Event('visibilitychange'))
  expect(vi.getTimerCount()).toBe(0)
  hidden.mockReturnValue(false)
  document.dispatchEvent(new Event('visibilitychange'))
  advance(34000)
  const dialog = document.body.appendChild(document.createElement('dialog'))
  dialog.open = true
  dialog.dispatchEvent(new Event('toggle'))
  expect(vi.getTimerCount()).toBe(0)
  dialog.remove()
  await Promise.resolve()
  advance(34999)
  expect(bend).toHaveBeenLastCalledWith(0, 0)
  advance(50)
  expect(bend.mock.lastCall![1]).toBe(1.15 * 1.7)
})

it('discards an overdue timer after sleep instead of catching up', () => {
  advance(2000)
  vi.setSystemTime(Date.now() + 120000)
  advance(35000)
  expect(bend).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(1)
  advance(35000)
  expect(bend.mock.lastCall![1]).toBe(1.15 * 1.7)
})
