import { StrictMode } from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { WildPlum } from './WildPlum'
import { createSprig } from './sprig'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function mockBrowser() {
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
  vi.useFakeTimers()
  const disconnect = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private notify: (entries: { contentRect: { height: number } }[]) => void) {}
      observe() {
        this.notify([{ contentRect: { height: 200 } }])
      }
      disconnect = disconnect
    },
  )
  // jsdom has no SVG path measurements. Real lengths are checked in Edge.
  const create = document.createElementNS.bind(document)
  vi.spyOn(document, 'createElementNS').mockImplementation((ns, tag) => {
    const element = create(ns, tag)
    if (tag === 'path') Object.assign(element, { getTotalLength: () => 100 })
    return element
  })
  return disconnect
}

it('starts once under Strict Mode, keeps a saved rail dormant and scopes the SVG definitions', () => {
  const disconnect = mockBrowser()
  const view = (collapsed: boolean) => (
    <StrictMode>
      <WildPlum collapsed={false} narrow={false} />
      <WildPlum collapsed={collapsed} narrow={false} />
    </StrictMode>
  )
  const { container, rerender, unmount } = render(view(true))
  const [first, second] = container.querySelectorAll('.wild-plum')
  expect(first?.getAttribute('aria-hidden')).toBe('true')
  expect(first?.querySelector('svg')?.getAttribute('focusable')).toBe('false')
  expect(first?.querySelectorAll('circle')).toHaveLength(7)
  expect(first?.querySelectorAll('ellipse')).toHaveLength(147)
  expect(second?.querySelector('path')).toBeNull()
  expect(vi.getTimerCount()).toBe(1)
  vi.advanceTimersByTime(1800)
  expect(vi.getTimerCount()).toBe(1)
  rerender(view(false))
  for (const slot of [first, second]) {
    const wood = slot?.querySelector('linearGradient')?.id
    expect(slot?.querySelector('path')?.getAttribute('stroke')).toBe('url(#' + wood + ')')
  }
  const ids = Array.from(container.querySelectorAll('[id]'), (el) => el.id)
  expect(new Set(ids).size).toBe(10)
  expect(vi.getTimerCount()).toBe(2)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  expect(disconnect).toHaveBeenCalledTimes(4)
})

it('matches the Natural studio sweep, return and secondary lift at the central Sage blossom', () => {
  mockBrowser()
  const host = document.createElementNS('http://www.w3.org/2000/svg', 'g')
  const draw = createSprig(host, 'sage')
  draw(1, 1)
  const rest = host.innerHTML
  const blossom = host.querySelector('[transform="translate(106 110) rotate(9)"]')!
  for (const [phase, x, y, angle] of [
    [0.32, 108.769682, 112.424374, 12.260934],
    [0.61, 104.897356, 109.034828, 7.343911],
    [0.78, 106.387321, 110.339032, 9.425969],
  ] as const) {
    draw.bend(phase, 1.15 * 1.7)
    const values = blossom
      .getAttribute('transform')!
      .match(/-?[\d.]+/g)!
      .map(Number)
    expect(values[0]).toBeCloseTo(x, 5)
    expect(values[1]).toBeCloseTo(y, 5)
    expect(values[2]).toBeCloseTo(angle, 5)
  }
  draw.bend(1, 1.15 * 1.7)
  expect(host.innerHTML === rest).toBe(true)
})

it('restores the exact same SVG over repeated breezes, interruptions and mode changes', () => {
  mockBrowser()
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const view = (mode: 'animated' | 'off' | 'static', collapsed = false) => (
    <StrictMode>
      <WildPlum mode={mode} collapsed={collapsed} narrow={false} />
    </StrictMode>
  )
  const { container, rerender, unmount } = render(view('animated'))
  vi.advanceTimersByTime(1800)
  const svg = container.querySelector('svg')!
  const rest = svg.innerHTML
  const root = svg.querySelector('g')
  for (let i = 0; i < 4; i++) {
    vi.advanceTimersToNextTimer()
    vi.advanceTimersByTime(2000)
    expect(svg.innerHTML === rest).toBe(false)
    expect(svg.querySelector('path')?.getAttribute('d')).toMatch(/^M-6.000 179.000 /)
    vi.advanceTimersByTime(3000)
    expect(svg.innerHTML === rest).toBe(true)
    expect(svg.querySelector('g')).toBe(root)
    expect(vi.getTimerCount()).toBe(1)
  }
  vi.advanceTimersToNextTimer()
  vi.advanceTimersByTime(1900)
  rerender(view('animated', true))
  expect(svg.innerHTML === rest).toBe(true)
  rerender(view('animated'))
  rerender(view('animated', true))
  rerender(view('animated'))
  expect(svg.innerHTML === rest).toBe(true)
  for (const mode of ['static', 'off'] as const) {
    vi.advanceTimersToNextTimer()
    vi.advanceTimersByTime(2100)
    expect(svg.innerHTML === rest).toBe(false)
    rerender(view(mode))
    expect(svg.innerHTML === rest).toBe(true)
    expect(svg.parentElement?.hasAttribute('data-visible')).toBe(mode === 'static')
    expect(vi.getTimerCount()).toBe(0)
    rerender(view('animated'))
  }
  unmount()
  window.dispatchEvent(new Event('focus'))
  expect(vi.getTimerCount()).toBe(0)
})
