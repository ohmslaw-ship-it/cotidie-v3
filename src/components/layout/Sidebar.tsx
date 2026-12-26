import { useState, type ReactNode } from 'react'
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Moon,
  NotebookTabs,
  Plus,
  Search,
  Star,
  Sun,
  Trash2,
} from 'lucide-react'
import { href, recoveryHref, routes, type Route } from '../../app/routes'
import { usePrefs } from '../../features/settings/store'
import type { Item } from '../../types/workspace'
import { NavItem } from '../ui'

function Group({ name, add, children }: { name: string; add?: () => void; children: ReactNode }) {
  const [expanded, toggle] = useState(true)
  const id = 'sidebar-' + name
  return (
    <div className="side-group">
      <div className="side-caption">
        <button aria-expanded={expanded} aria-controls={id} onClick={() => toggle(!expanded)}>
          {name}
          <ChevronDown />
        </button>
        {add && (
          <button aria-label="Add Favorite" title="Add Favorite" onClick={add}>
            <Plus />
          </button>
        )}
      </div>
      <div id={id} hidden={!expanded}>
        {children}
      </div>
    </div>
  )
}

type PinnedProps = {
  favorites: Item[]
  open: (item: Item) => void
  add: () => void
}
function Pinned({ favorites, open, add }: PinnedProps) {
  const [requested, go] = useState(0)
  const size = 6
  const pages = Math.ceil(favorites.length / size)
  const page = Math.max(0, Math.min(requested, pages - 1))
  return (
    <Group name="Pinned" add={add}>
      {!pages && <p className="side-empty">No favorites yet</p>}
      {favorites.slice(page * size, (page + 1) * size).map((item) => (
        <button
          className="nav-item pinned-item"
          key={item.id}
          title={item.title}
          aria-label={item.title}
          onClick={() => open(item)}
        >
          {item.kind === 'Notes' ? <FileText /> : <BookOpen />}
          <span className="truncate">{item.title}</span>
        </button>
      ))}
      {pages > 1 && (
        <div className="side-pages">
          <button disabled={!page} aria-label="Previous favorites" onClick={() => go(page - 1)}>
            <ChevronLeft />
          </button>
          <small role="status">
            {page + 1} / {pages}
          </small>
          <button
            disabled={page === pages - 1}
            aria-label="Next favorites"
            onClick={() => go(page + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </Group>
  )
}

type Props = PinnedProps & {
  active: Route | 'Search'
  trash: boolean
  favoriteSearch: boolean
  search: () => void
  browseFavorites: () => void
  notebooks: () => void
  appearance: () => void
}
export function Sidebar({
  active,
  trash,
  favoriteSearch,
  search,
  browseFavorites,
  notebooks,
  appearance,
  favorites,
  open,
  add,
}: Props) {
  const { keys } = usePrefs()
  const link = (route: Route) => (
    <NavItem
      key={route}
      icon={routes[route]}
      label={route}
      active={active === route && !(route === 'Archive' && trash)}
      href={href(route)}
    />
  )
  return (
    <aside className="sidebar">
      <header>
        <div className="wordmark">cotidie</div>
      </header>
      <button
        className="nav-item side-search"
        title={keys.search ? 'Search · ' + keys.search : 'Search'}
        aria-label="Global search"
        aria-haspopup="dialog"
        aria-current={active === 'Search' && !favoriteSearch ? 'page' : undefined}
        onClick={search}
      >
        <Search />
        <span>Search</span>
        {keys.search && <kbd>{keys.search.replaceAll('+', ' ')}</kbd>}
      </button>
      <nav className="side-scroll" aria-label="Main">
        {link('Home')}
        {link('Notes')}
        {link('Journal')}
        {link('Calendar')}
        <Group name="Library">
          {link('Tags')}
          <button
            className="nav-item side-notebooks"
            title="Notebooks"
            aria-label="Notebooks"
            onClick={notebooks}
          >
            <NotebookTabs />
            <span>Notebooks</span>
          </button>
          <button
            className="nav-item side-favorites"
            title="Favorites"
            aria-label="Favorites"
            aria-current={active === 'Search' && favoriteSearch ? 'page' : undefined}
            onClick={browseFavorites}
          >
            <Star />
            <span>Favorites</span>
          </button>
        </Group>
        <Pinned favorites={favorites} open={open} add={add} />
        <div className="side-group">
          {link('Archive')}
          <NavItem
            icon={Trash2}
            label="Trash"
            active={active === 'Archive' && trash}
            href={recoveryHref.Trash}
          />
        </div>
      </nav>
      <footer>
        {link('Settings')}
        <button
          className="side-appearance"
          title="Appearance settings"
          aria-label="Appearance settings"
          onClick={appearance}
        >
          <Sun />
          <Moon />
        </button>
      </footer>
    </aside>
  )
}
