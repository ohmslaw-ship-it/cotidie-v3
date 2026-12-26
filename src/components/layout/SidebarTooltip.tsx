import { useEffect, useState, type RefObject } from 'react'
import { usePrefs } from '../../features/settings/store'

// One tooltip beside the sidebar, outside the scrolling navigation.
export function SidebarTooltip({
  side,
  collapsed,
}: {
  side: RefObject<HTMLElement | null>
  collapsed: boolean
}) {
  const { keys, scale } = usePrefs()
  const [tip, setTip] = useState<{ text: string; top: number }>()
  useEffect(() => {
    const root = side.current!
    let timer: number | undefined
    function hide() {
      window.clearTimeout(timer)
      setTip(undefined)
    }
    function reveal(event: Event) {
      const target = (event.target as Element).closest<HTMLElement>(
        collapsed ? '.side-toggle,.nav-item' : '.side-toggle',
      )
      if (!target || target.closest('[inert]')) return
      hide()
      const draw = () => {
        const rect = target.getBoundingClientRect()
        const shortcut = target.matches('.side-toggle')
          ? keys.sidebar
          : target.matches('.side-search')
            ? keys.search
            : ''
        const text = target.ariaLabel + (shortcut ? ' · ' + shortcut : '')
        setTip({ text, top: ((rect.top + rect.height / 2) * 100) / scale })
      }
      if (event.type === 'focusin') draw()
      else timer = window.setTimeout(draw, 300)
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') hide()
    }
    const controller = new AbortController()
    const { signal } = controller
    root.addEventListener('pointerover', reveal, { signal })
    root.addEventListener('focusin', reveal, { signal })
    for (const type of ['pointerout', 'focusout', 'click', 'scroll'])
      root.addEventListener(type, hide, { signal, capture: true })
    window.addEventListener('keydown', escape, { signal })
    window.addEventListener('resize', hide, { signal })
    window.addEventListener('blur', hide, { signal })
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [side, collapsed, keys, scale])
  return (
    tip && (
      <span className="side-tip" role="tooltip" style={{ top: tip.top }}>
        {tip.text}
      </span>
    )
  )
}
