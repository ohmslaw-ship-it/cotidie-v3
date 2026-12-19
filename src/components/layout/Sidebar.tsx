import { Bookmark, Plus } from 'lucide-react'
import { destinations, href, routes, type Route } from '../../app/routes'
import type { Item } from '../../types/workspace'
import { NavItem, Button } from '../ui'
export function Sidebar({
  active,
  favorites,
  open,
  add,
}: {
  active: Route | 'Search'
  favorites: Item[]
  open: (item: Item) => void
  add: () => void
}) {
  const link = (route: Route) => (
    <NavItem
      key={route}
      icon={routes[route]}
      label={route}
      active={active === route}
      href={href(route)}
    />
  )
  return (
    <aside className="sidebar flex flex-col">
      <div className="wordmark">cotidie</div>
      <div className="side-scroll">
        <nav aria-label="Main">{destinations.filter((r) => r !== 'Settings').map(link)}</nav>
        <section className="favorites">
          <h2>Favorites</h2>
          {favorites.map((item) => (
            <Button
              key={item.id}
              title={item.title}
              aria-label={item.title}
              onClick={() => open(item)}
            >
              <Bookmark />
              <span className="truncate">{item.title}</span>
            </Button>
          ))}
          <Button aria-label="Add Favorite" title="Add Favorite" onClick={add}>
            <Plus />
            <span>Add Favorite</span>
          </Button>
        </section>
      </div>
      {link('Settings')}
    </aside>
  )
}
