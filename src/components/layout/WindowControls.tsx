import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { captionAction, captionState } from '../../repositories/caption'

// Only the header itself and its empty flex space may start a native move.
// Descendants (including disabled controls and tooltips) stay client content.
function draggable(event: MouseEvent) {
  return (
    document.documentElement.hasAttribute('data-caption') &&
    (event.target === event.currentTarget ||
      (event.target as Element).hasAttribute('data-drag-space'))
  )
}
export const captionDrag = {
  onMouseDown(event: MouseEvent) {
    if (event.button !== 0 || !draggable(event)) return
    event.preventDefault()
    // Entering the native move loop consumes mouseup. Wait for motion so
    // WebView2 can still recognize a double click at the OS click speed.
    const controller = new AbortController()
    const options = { signal: controller.signal }
    const cancel = () => controller.abort()
    window.addEventListener('mouseup', cancel, options)
    window.addEventListener('blur', cancel, options)
    window.addEventListener(
      'mousemove',
      (move) => {
        if (!(move.buttons & 1)) return cancel()
        if (Math.hypot(move.screenX - event.screenX, move.screenY - event.screenY) < 3) return
        cancel()
        void captionAction('drag')
      },
      options,
    )
  },
  onDoubleClick(event: MouseEvent) {
    if (event.button === 0 && draggable(event)) void captionAction('toggle')
  },
  onContextMenu(event: MouseEvent) {
    if (!draggable(event)) return
    event.preventDefault()
    void captionAction('menu')
  },
}

export function WindowControls() {
  const target = useRef<HTMLSpanElement>(null)
  const [maximized, setMaximized] = useState(false)
  const [active, setActive] = useState(document.hasFocus())
  useLayoutEffect(() => {
    let version = 0
    const update = () => {
      const request = ++version
      setActive(document.hasFocus())
      void captionState(!!document.querySelector(':modal')).then((value) => {
        if (version === request) setMaximized(value)
      })
    }
    // A modal makes the HTML controls inert. Suspend the native hit target too.
    const observer = new ResizeObserver(update)
    observer.observe(target.current!, {
      box: 'device-pixel-content-box',
    })
    window.addEventListener('resize', update)
    window.addEventListener('focus', update)
    window.addEventListener('blur', update)
    update()
    return () => {
      version++
      observer.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('focus', update)
      window.removeEventListener('blur', update)
    }
  }, [])
  const label = maximized ? 'Restore' : 'Maximize'
  return (
    <div className="caption" data-inactive={!active || undefined} {...captionDrag}>
      <div role="group" aria-label="Window controls" onMouseDown={(e) => e.preventDefault()}>
        <button
          type="button"
          aria-label="Minimize"
          title="Minimize"
          onClick={() => void captionAction('minimize')}
        >
          <svg aria-hidden="true" viewBox="0 0 12 12">
            <path d="M1 6.5h10" />
          </svg>
        </button>
        <button
          type="button"
          className="caption-max"
          aria-label={label}
          onClick={() => void captionAction('toggle')}
        >
          <span ref={target} className="caption-target" aria-hidden="true" />
          <svg aria-hidden="true" viewBox="0 0 12 12">
            <path d={maximized ? 'M3.5 3.5v-2h7v7h-2 M1.5 3.5h7v7h-7z' : 'M1.5 1.5h9v9h-9z'} />
          </svg>
        </button>
        <button
          type="button"
          className="caption-close"
          aria-label="Close"
          title="Close"
          onClick={() => void captionAction('close')}
        >
          <svg aria-hidden="true" viewBox="0 0 12 12">
            <path d="m1 1 10 10M11 1 1 11" />
          </svg>
        </button>
      </div>
    </div>
  )
}
