import { describe, it, expect, vi, afterEach } from 'vitest'
import { defaults, duration, order, recover, resolve, time, validSchedule } from './model'
import { createAppearance } from './engine'
import { saveAppearance } from '../../repositories/appearance'
import { greeting } from '../home/model'

vi.mock('../../repositories/appearance', () => ({ saveAppearance: vi.fn(), syncWindow: vi.fn() }))
const at = (hour: number, minute = 0) => new Date(2026, 5, 16, hour, minute)
const [dawn, sage, dusk, night] = order

describe('local schedule', () => {
  it.each([
    [0, 0, night],
    [4, 59, night],
    [5, 0, dawn],
    [9, 59, dawn],
    [10, 0, sage],
    [14, 59, sage],
    [15, 0, dusk],
    [18, 59, dusk],
    [19, 0, night],
    [23, 59, night],
  ] as const)('at %i:%i', (hour, minute, id) => {
    expect(resolve(defaults, at(hour, minute), true)).toBe(id)
  })
  it('accepts a single wrap at any point in the cycle', () => {
    const starts = [320, 590, 990, 10]
    expect(validSchedule(starts)).toBe(true)
    expect(time(10)).toBe('00:10')
    expect(resolve({ ...defaults, starts }, at(0, 9), false)).toBe(dusk)
    expect(resolve({ ...defaults, starts }, at(0, 10), false)).toBe(night)
    for (const invalid of [
      [],
      [320, 320, 990, 1000],
      [600, 300, 900, 1200],
      [1, 2, 3, 1440],
      [-1, 2, 3, 4],
      [0, 2.1, 3, 4],
      [null, 2, 3, 4],
    ])
      expect(validSchedule(invalid)).toBe(false)
  })
  it('recovers bad fields independently without rewriting stored values', () => {
    expect(recover(null)).toEqual(defaults)
    expect(
      recover({ mode: 'fixed', fixed: night, starts: [1, 2], smooth: 'no', artwork: false }),
    ).toEqual({ ...defaults, mode: 'fixed', fixed: night, artwork: false })
    expect(recover({ mode: 'unknown', fixed: 'blue' })).toEqual(defaults)
  })
  it('keeps greeting and local date independent of fixed or system visuals', () => {
    for (const dark of [true, false]) {
      expect(resolve({ ...defaults, mode: 'system' }, at(8), dark)).toBe(dark ? night : sage)
      expect(resolve({ ...defaults, mode: 'fixed', fixed: night }, at(8), dark)).toBe(night)
      expect(greeting(at(8), 'Om')).toBe('Good morning, Om.')
      expect(resolve({ ...defaults, mode: 'fixed', fixed: dawn }, at(22), dark)).toBe(dawn)
      expect(greeting(at(22))).toBe('Good evening.')
    }
  })
  it('honors motion controls and lengthens scheduled nightfall only', () => {
    expect(duration(defaults, night, true, false)).toBe(0)
    expect(duration({ ...defaults, smooth: false }, dusk, false, true)).toBe(0)
    expect(duration(defaults, night, false, false)).toBeGreaterThan(
      duration(defaults, dusk, false, false),
    )
    expect(duration(defaults, night, false, true)).toBeLessThan(500)
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  vi.clearAllMocks()
})
function setup() {
  vi.useFakeTimers()
  vi.setSystemTime(at(4, 59))
  const media = () => Object.assign(new EventTarget(), { matches: false })
  const system = media(),
    motion = media()
  vi.stubGlobal('matchMedia', (q: string) => (q.includes('motion') ? motion : system))
  const engine = createAppearance()
  const stop = engine.start(defaults)
  return { engine, system, motion, stop }
}
it('refreshes at the boundary and on resume, listens to system mode only and cleans up', async () => {
  const { engine, system, motion, stop } = setup()
  const active = () => engine.snapshot().active
  expect(active()).toBe(night)
  vi.advanceTimersByTime(60000)
  expect(active()).toBe(dawn)
  vi.setSystemTime(at(16))
  window.dispatchEvent(new Event('focus'))
  expect(active()).toBe(dusk)
  expect(saveAppearance).not.toHaveBeenCalled()
  engine.change({ mode: 'fixed', fixed: dawn })
  await engine.flush()
  system.matches = true
  system.dispatchEvent(new Event('change'))
  expect(active()).toBe(dawn)
  engine.change({ mode: 'system' })
  await engine.flush()
  expect(active()).toBe(night)
  motion.matches = true
  motion.dispatchEvent(new Event('change'))
  system.matches = false
  system.dispatchEvent(new Event('change'))
  expect(active()).toBe(sage)
  expect(document.documentElement.style.getPropertyValue('--shift')).toBe('0ms')
  stop()
  system.matches = true
  system.dispatchEvent(new Event('change'))
  window.dispatchEvent(new Event('focus'))
  document.dispatchEvent(new Event('visibilitychange'))
  expect(active()).toBe(sage)
  expect(vi.getTimerCount()).toBe(0)
})
it('keeps the current scene until decode and ignores superseded loads, even with motion off', async () => {
  const { engine, motion, stop } = setup()
  const host = document.createElement('div')
  host.className = 'landscapes'
  document.body.append(host)
  const pending: (() => void)[] = []
  vi.stubGlobal(
    'Image',
    class {
      decode() {
        return new Promise<void>((resolve) => pending.push(resolve))
      }
    },
  )
  try {
    motion.matches = true
    motion.dispatchEvent(new Event('change'))
    engine.change({ mode: 'fixed', fixed: dawn })
    await engine.flush()
    engine.change({ fixed: dusk })
    await engine.flush()
    expect(engine.snapshot().active).toBe(night)
    expect(pending).toHaveLength(2)
    pending[1]!()
    await vi.advanceTimersByTimeAsync(0)
    expect(engine.snapshot().active).toBe(dusk)
    pending[0]!()
    await vi.advanceTimersByTimeAsync(0)
    expect(engine.snapshot().active).toBe(dusk)
    expect(document.documentElement.style.getPropertyValue('--shift')).toBe('0ms')
  } finally {
    host.remove()
    stop()
  }
})
it('finishes each fade over a single base and coalesces rapid choices', async () => {
  const { engine, stop } = setup()
  const host = document.createElement('div')
  host.className = 'landscapes'
  document.body.append(host)
  const decode = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal(
    'Image',
    class {
      decode = decode
    },
  )
  try {
    for (const fixed of [dawn, sage, night, dusk]) {
      engine.change({ mode: 'fixed', fixed })
      await engine.flush()
      await vi.advanceTimersByTimeAsync(0)
    }
    expect(engine.snapshot()).toMatchObject({ active: dawn, previous: night })
    expect(decode).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(400)
    expect(engine.snapshot()).toMatchObject({ active: dusk, previous: dawn })
    expect(decode).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(400)
    expect(engine.snapshot().previous).toBeUndefined()
  } finally {
    host.remove()
    stop()
  }
})
it('keeps a single minute timer through repeated sleep, midnight and clock reversals', () => {
  const { engine, stop } = setup()
  const times: Date[] = []
  const off = engine.subscribeClock((d) => times.push(d))
  for (let i = 0; i < 400; i++) {
    vi.setSystemTime(new Date(2026, 0, i % 2 ? 1 : 2, i % 24, 0))
    document.dispatchEvent(new Event('resume'))
    expect(vi.getTimerCount()).toBeLessThanOrEqual(2)
  }
  expect(times).toHaveLength(400)
  off()
  stop()
  expect(vi.getTimerCount()).toBe(0)
})
it('serializes preference writes, preserves a custom schedule and exposes failure for retry', async () => {
  const { engine, stop } = setup()
  const starts = [270, 600, 900, 1160]
  engine.change({ starts })
  await engine.flush()
  expect(engine.snapshot().active).toBe(dawn)
  engine.change({ mode: 'fixed', fixed: night, artwork: false })
  engine.change({ mode: 'fixed', fixed: night, artwork: false })
  await engine.flush()
  expect(saveAppearance).toHaveBeenCalledTimes(2)
  expect(recover(vi.mocked(saveAppearance).mock.lastCall?.[0])).toEqual({
    ...defaults,
    mode: 'fixed',
    fixed: night,
    artwork: false,
    starts,
  })
  vi.mocked(saveAppearance).mockRejectedValueOnce(Error())
  engine.change({ mode: 'adaptive' })
  await engine.flush()
  expect(engine.snapshot().error).toBe(true)
  engine.change({})
  await engine.flush()
  expect(engine.snapshot().error).toBe(false)
  stop()
})
