import { Archive, BookOpen, CalendarDays, NotebookPen, House, Settings, Tags } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import type { Tab } from '../features/archive/model'
export const routes = {
  Home: House,
  Notes: NotebookPen,
  Journal: BookOpen,
  Calendar: CalendarDays,
  Tags,
  Archive,
  Settings,
}
export type Route = keyof typeof routes
export const destinations = Object.keys(routes) as Route[]
export const href = (route: Route | 'Search') => '#/' + route.toLowerCase()
export const recoveryHref = {
  Archived: href('Archive'),
  Trash: '#/archive/trash',
  'Deleted Tags': '#/archive/deleted-tags',
} satisfies Record<Tab, string>
function subscribe(listener: () => void) {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}
export function currentRoute() {
  if (Object.values(recoveryHref).includes(location.hash)) return 'Archive'
  return location.hash === href('Search')
    ? ('Search' as const)
    : (destinations.find((r) => href(r) === location.hash) ?? 'Home')
}
export function useRecoveryTab() {
  return useSyncExternalStore(subscribe, (): Tab => {
    if (location.hash === recoveryHref.Trash) return 'Trash'
    if (location.hash === recoveryHref['Deleted Tags']) return 'Deleted Tags'
    return 'Archived'
  })
}
export function useRoute() {
  return useSyncExternalStore(subscribe, currentRoute)
}
