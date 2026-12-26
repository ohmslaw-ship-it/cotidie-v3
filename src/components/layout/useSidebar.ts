import { useMemo, useState, useSyncExternalStore } from 'react'
import { settings, usePrefs } from '../../features/settings/store'

export function useSidebar(blocked: boolean, report: (message: string) => void) {
  const { scale, sidebarCollapsed } = usePrefs()
  const viewport = useMemo(() => {
    const query = window.matchMedia?.(`(max-width: ${(1120 * scale) / 100}px)`)
    return {
      subscribe(change: () => void) {
        query?.addEventListener('change', change)
        return () => query?.removeEventListener('change', change)
      },
      snapshot: () => query?.matches ?? false,
    }
  }, [scale])
  const narrow = useSyncExternalStore(viewport.subscribe, viewport.snapshot)
  const [overlay, show] = useState(false)
  if (overlay && (!narrow || blocked)) show(false)
  const collapsed = narrow ? !overlay : sidebarCollapsed
  function toggle() {
    if (blocked) return
    if (narrow) show((open) => !open)
    else
      void settings
        .update((current) => ({ sidebarCollapsed: !current.sidebarCollapsed }))
        .catch(() => report('Could not save the sidebar preference. Check storage and retry.'))
  }
  return { narrow, collapsed, overlay, toggle, blocked, show }
}
