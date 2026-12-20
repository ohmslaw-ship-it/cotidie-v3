import { Archive, BookOpen, Calendar, FileText, House, Settings, Tag } from 'lucide-react'
import { useSyncExternalStore } from 'react'
export const routes = {
  Home: House,
  Notes: FileText,
  Journal: BookOpen,
  Calendar,
  Tags: Tag,
  Archive,
  Settings,
}
export type Route = keyof typeof routes
export const destinations = Object.keys(routes) as Route[]
export const href = (route: Route | 'Search') => '#/' + route.toLowerCase()
function subscribe(listener: () => void) {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}
export function currentRoute() {
  return location.hash === href('Search')
    ? ('Search' as const)
    : (destinations.find((r) => href(r) === location.hash) ?? 'Home')
}
export function useRoute() {
  return useSyncExternalStore(subscribe, currentRoute)
}
