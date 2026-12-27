import { StrictMode } from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { WildPlum } from './WildPlum'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

it('starts once under Strict Mode, keeps a saved rail dormant and scopes the SVG definitions', () => {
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
  expect(vi.getTimerCount()).toBe(0)
  rerender(view(false))
  for (const slot of [first, second]) {
    const wood = slot?.querySelector('linearGradient')?.id
    expect(slot?.querySelector('path')?.getAttribute('stroke')).toBe('url(#' + wood + ')')
  }
  const ids = Array.from(container.querySelectorAll('[id]'), (el) => el.id)
  expect(new Set(ids).size).toBe(10)
  expect(vi.getTimerCount()).toBe(1)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  expect(disconnect).toHaveBeenCalledTimes(4)
})
