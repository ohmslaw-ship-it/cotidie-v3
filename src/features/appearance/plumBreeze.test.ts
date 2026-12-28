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
  ['soft-dawn', 0.858, 2, 4200, 20, 35],
  ['quiet-sage', 1.15, 1.7, 3600, 15, 25],
  ['amber-dusk', 0.968, 2, 4000, 20, 30],
  ['lunar-stillness', 0.58, 2.5, 4800, 25, 40],
] as const)('uses the approved %s climate', (theme, base, multiplier, duration, min, max) => {
  expect(climates[theme]).toEqual({ base, multiplier, duration, min, max })
  expect(interval(theme, 0)).toBe(min * 1000)
  expect(interval(theme, 0.5)).toBe((min + max) * 500)
  expect(interval(theme, 1)).toBe(max * 1000)
})

it.each([0, 0.5, 1])('samples the startup wait after bloom at %s', (sample) => {
  vi.mocked(Math.random).mockReturnValue(sample)
  const delay = 6000 + sample * 4000
  expect(interval('startup', sample)).toBe(delay)
  advance(1650 + delay)
  expect(bend).not.toHaveBeenCalled()
  advance(100)
  expect(bend).toHaveBeenCalled()
})

it('discards the introductory wait on blur and waits a full interval after recovery', () => {
  advance(7500)
  window.dispatchEvent(new Event('blur'))
  expect(vi.getTimerCount()).toBe(0)
  advance(60000)
  window.dispatchEvent(new Event('focus'))
  advance(14999)
  expect(bend).not.toHaveBeenCalled()
  advance(30)
  expect(bend).toHaveBeenCalled()
})

it('requires eight quiet seconds and a regular wait after typing during the introduction', () => {
  advance(5000)
  const input = document.body.appendChild(document.createElement('input'))
  input.dispatchEvent(new Event('input', { bubbles: true }))
  advance(22999)
  expect(bend).not.toHaveBeenCalled()
  advance(30)
  expect(bend).toHaveBeenCalled()
})

it('replaces the introductory wait with the new theme interval', () => {
  advance(5000)
  motion.update({ ...sage, theme: 'amber-dusk', smooth: false })
  advance(19999)
  expect(bend).not.toHaveBeenCalled()
  advance(30)
  expect(bend.mock.lastCall![1]).toBe(0.968 * 2)
})

it('skips the introduction when reduced motion interrupts startup bloom', () => {
  advance(800)
  motion.update({ ...sage, animated: false })
  expect(vi.getTimerCount()).toBe(0)
  advance(30000)
  motion.update(sage)
  advance(14999)
  expect(bend).not.toHaveBeenCalled()
  advance(30)
  expect(bend).toHaveBeenCalled()
})

it('waits for bloom, keeps one interval across ordinary updates and redraws it after settling', () => {
  advance(7000)
  motion.update(sage)
  advance(650)
  expect(bend).not.toHaveBeenCalled()
  advance(100)
  expect(bend).toHaveBeenLastCalledWith(expect.any(Number), 1.15 * 1.7)
  vi.mocked(Math.random).mockReturnValue(0.8)
  advance(3650)
  expect(bend).toHaveBeenLastCalledWith(0, 0)
  bend.mockClear()
  advance(22000)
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
    advance(9000)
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
    advance(22999)
    expect(bend).not.toHaveBeenCalled()
    advance(30)
    expect(bend).toHaveBeenCalled()
  },
)

it('settles the old movement during openness interpolation and then uses Lunar timing', () => {
  advance(9000)
  motion.update({ ...sage, theme: 'lunar-stillness', openness: 0.86 })
  advance(100)
  expect(bend.mock.lastCall![1]).toBeLessThan(1.15 * 1.7)
  advance(120)
  expect(bend).toHaveBeenLastCalledWith(0, 0)
  bend.mockClear()
  advance(25400)
  expect(bend).not.toHaveBeenCalled()
  advance(160)
  expect(bend).toHaveBeenLastCalledWith(expect.any(Number), 0.58 * 2.5)
})

it.each([{ collapsed: true }, { animated: false }, { room: false }])(
  'cancels and restores immediately for %o',
  (patch) => {
    advance(9000)
    motion.update({ ...sage, ...patch })
    expect(bend).toHaveBeenLastCalledWith(0, 0)
    expect(vi.getTimerCount()).toBe(0)
    motion.update(sage)
    motion.update({ ...sage, collapsed: true })
    motion.update(sage)
    advance(14000)
    expect(bend).toHaveBeenLastCalledWith(0, 0)
    advance(2300)
    expect(bend.mock.lastCall![1]).toBe(1.15 * 1.7)
  },
)

it('restarts a full wait after focus, visibility and dialog interruptions', async () => {
  advance(9000)
  window.dispatchEvent(new Event('blur'))
  expect(bend).toHaveBeenLastCalledWith(0, 0)
  expect(vi.getTimerCount()).toBe(0)
  window.dispatchEvent(new Event('focus'))
  advance(14000)
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  document.dispatchEvent(new Event('visibilitychange'))
  expect(vi.getTimerCount()).toBe(0)
  hidden.mockReturnValue(false)
  document.dispatchEvent(new Event('visibilitychange'))
  advance(14000)
  const dialog = document.body.appendChild(document.createElement('dialog'))
  dialog.open = true
  dialog.dispatchEvent(new Event('toggle'))
  expect(vi.getTimerCount()).toBe(0)
  dialog.remove()
  await Promise.resolve()
  advance(14999)
  expect(bend).toHaveBeenLastCalledWith(0, 0)
  advance(50)
  expect(bend.mock.lastCall![1]).toBe(1.15 * 1.7)
})

it('discards an overdue timer after sleep instead of catching up', () => {
  advance(2000)
  vi.setSystemTime(Date.now() + 120000)
  advance(6000)
  expect(bend).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(1)
  advance(15000)
  expect(bend.mock.lastCall![1]).toBe(1.15 * 1.7)
})
