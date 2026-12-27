import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Moon,
  NotebookTabs,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Star,
  Sun,
  Trash2,
} from 'lucide-react'
import { href, recoveryHref, routes, type Route } from '../../app/routes'
import { usePrefs } from '../../features/settings/store'
import { WildPlum } from '../../features/appearance/WildPlum'
import type { Item } from '../../types/workspace'
import { NavItem } from '../ui'
import type { useSidebar } from './useSidebar'
import { SidebarTooltip } from './SidebarTooltip'
import { captionDrag } from './WindowControls'

function Fold({ hidden, children }: { hidden: boolean; children: ReactNode }) {
  return (
    <div className="side-fold" inert={hidden} aria-hidden={hidden}>
      <div>{children}</div>
    </div>
  )
}

function Group({
  name,
  add,
  children,
  rail = false,
}: {
  name: string
  add?: () => void
  children: ReactNode
  rail?: boolean
}) {
  const [expanded, toggle] = useState(true)
  const id = 'sidebar-' + name
  return (
    <div className="side-group">
      <Fold hidden={rail}>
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
      </Fold>
      <Fold hidden={!expanded && !rail}>
        <div id={id}>{children}</div>
      </Fold>
    </div>
  )
}

type PinnedProps = {
  favorites: Item[]
  open: (item: Item) => void
  add: () => void
}
function FavoriteList({ favorites, open }: Omit<PinnedProps, 'add'>) {
  const [requested, go] = useState(0)
  const first = useRef<HTMLButtonElement>(null)
  const size = 6
  const pages = Math.ceil(favorites.length / size)
  const page = Math.max(0, Math.min(requested, pages - 1))
  useLayoutEffect(() => {
    if (first.current?.closest('.side-popup')) first.current.focus({ preventScroll: true })
  }, [page])
  return (
    <>
      {!pages && <p className="side-empty">No favorites yet</p>}
      {favorites.slice(page * size, (page + 1) * size).map((item, index) => (
        <button
          ref={index === 0 ? first : undefined}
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
    </>
  )
}

type Props = PinnedProps & {
  layout: ReturnType<typeof useSidebar>
  active: Route | 'Search'
  trash: boolean
  favoriteSearch: boolean
  search: () => void
  browseFavorites: () => void
  notebooks: () => void
  appearance: () => void
}
export function Sidebar({
  layout,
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
  const { keys, scale } = usePrefs()
  const { collapsed, overlay, toggle, blocked, show } = layout
  const side = useRef<HTMLElement>(null)
  const control = useRef<HTMLButtonElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const [anchor, setAnchor] = useState<number>()
  const showing = anchor !== undefined
  const label = collapsed ? 'Expand sidebar' : 'Collapse sidebar'
  const Toggle = collapsed ? PanelLeftOpen : PanelLeftClose

  function center(button: HTMLElement) {
    const rect = button.getBoundingClientRect()
    return ((rect.top + rect.height / 2) * 100) / scale
  }
  useLayoutEffect(() => {
    if (overlay) control.current?.focus()
    if (
      side.current?.contains(document.activeElement) &&
      document.activeElement?.closest('[inert]')
    )
      control.current?.focus()
  }, [overlay, collapsed])
  useLayoutEffect(() => {
    const panel = popup.current
    if (panel && anchor !== undefined && side.current) {
      const bottom = side.current.clientHeight - panel.offsetHeight - 8
      panel.style.top = Math.max(8, Math.min(anchor - 32, bottom)) + 'px'
      if (!panel.contains(document.activeElement))
        panel.querySelector('button')?.focus({ preventScroll: true })
    }
  }, [anchor, favorites.length])

  useEffect(() => {
    if (!showing && !overlay) return
    const close = () => {
      setAnchor(undefined)
      show(false)
    }
    function outside(event: Event) {
      const target = event.target as Node
      if (
        overlay
          ? side.current?.contains(target)
          : popup.current?.contains(target) || trigger.current?.contains(target)
      )
        return
      close()
    }
    function escape(event: KeyboardEvent) {
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        document.querySelector('dialog[open]')
      )
        return
      event.preventDefault()
      close()
      if (showing) trigger.current?.focus()
      else control.current?.focus()
    }
    const controller = new AbortController()
    const { signal } = controller
    document.addEventListener('keydown', escape, { signal })
    document.addEventListener('pointerdown', outside, { capture: true, signal })
    document.addEventListener('focusin', outside, { signal })
    window.addEventListener('hashchange', close, { signal })
    window.addEventListener('blur', close, { signal })
    if (showing) window.addEventListener('resize', close, { signal })
    return () => controller.abort()
  }, [showing, overlay, show])
  if (showing && (!collapsed || blocked)) setAnchor(undefined)

  function select(action: () => void) {
    setAnchor(undefined)
    if (showing) trigger.current?.focus()
    show(false)
    action()
  }
  const link = (route: Route) => (
    <NavItem
      key={route}
      icon={routes[route]}
      label={route}
      active={active === route && !(route === 'Archive' && trash)}
      href={href(route)}
      title={collapsed ? undefined : route}
    />
  )
  return (
    <aside
      className="sidebar"
      ref={side}
      onClick={(e) => {
        if (overlay && (e.target as Element).closest('.nav-item,.side-appearance')) show(false)
      }}
    >
      <header {...captionDrag}>
        <div className="wordmark">cotidie</div>
        <button
          ref={control}
          className="side-toggle"
          aria-label={label}
          aria-expanded={!collapsed}
          disabled={blocked}
          onMouseDown={(e) => {
            if (document.activeElement?.closest('input,textarea,[contenteditable]'))
              e.preventDefault()
          }}
          onClick={toggle}
        >
          <Toggle />
        </button>
      </header>
      <button
        className="nav-item side-search"
        title={collapsed ? undefined : keys.search ? 'Search · ' + keys.search : 'Search'}
        aria-label="Global search"
        aria-haspopup="dialog"
        aria-current={active === 'Search' && !favoriteSearch ? 'page' : undefined}
        onClick={search}
      >
        <Search />
        <span>Search</span>
        {keys.search && <kbd>{keys.search.replaceAll('+', ' ')}</kbd>}
      </button>
      <nav
        className="side-scroll"
        aria-label="Main"
        onScroll={() => {
          if (showing && trigger.current && center(trigger.current) !== anchor) setAnchor(undefined)
        }}
      >
        {link('Home')}
        {link('Notes')}
        {link('Journal')}
        {link('Calendar')}
        <Group name="Library" rail={collapsed}>
          {link('Tags')}
          <button
            className="nav-item side-notebooks"
            title={collapsed ? undefined : 'Notebooks'}
            aria-label="Notebooks"
            onClick={notebooks}
          >
            <NotebookTabs />
            <span>Notebooks</span>
          </button>
          <button
            className="nav-item side-favorites"
            ref={trigger}
            title={collapsed ? undefined : 'Favorites'}
            aria-haspopup={collapsed ? 'dialog' : undefined}
            aria-expanded={collapsed ? showing : undefined}
            aria-label="Favorites"
            aria-current={active === 'Search' && favoriteSearch ? 'page' : undefined}
            onClick={(e) => {
              if (!collapsed) return browseFavorites()
              setAnchor(showing ? undefined : center(e.currentTarget))
            }}
          >
            <Star />
            <span>Favorites</span>
          </button>
        </Group>
        <Fold hidden={collapsed}>
          <Group name="Pinned" add={add}>
            <FavoriteList favorites={favorites} open={open} />
          </Group>
        </Fold>
        <div className="side-group">
          {link('Archive')}
          <NavItem
            icon={Trash2}
            label="Trash"
            active={active === 'Archive' && trash}
            href={recoveryHref.Trash}
            title={collapsed ? undefined : 'Trash'}
          />
        </div>
      </nav>
      <WildPlum collapsed={collapsed} narrow={layout.narrow} />
      <footer>
        {link('Settings')}
        <button
          className="side-appearance"
          inert={collapsed}
          aria-hidden={collapsed}
          title="Appearance settings"
          aria-label="Appearance settings"
          onClick={appearance}
        >
          <Sun />
          <Moon />
        </button>
      </footer>
      {showing && (
        <div
          className="side-popup"
          ref={popup}
          role="dialog"
          aria-label="Favorites"
          onKeyDown={(e) => {
            if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return
            e.preventDefault()
            const buttons = Array.from(
              e.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled'),
            )
            const index = buttons.indexOf(e.target as HTMLButtonElement)
            const next =
              e.key === 'Home'
                ? 0
                : e.key === 'End'
                  ? buttons.length - 1
                  : (index + (e.key === 'ArrowUp' ? -1 : 1) + buttons.length) % buttons.length
            buttons[next]?.focus()
          }}
        >
          <h2>Favorites</h2>
          <FavoriteList favorites={favorites} open={(item) => select(() => open(item))} />
          <button className="side-view-all" onClick={() => select(browseFavorites)}>
            View all favorites
          </button>
        </div>
      )}
      {!showing && !blocked && <SidebarTooltip key={label} side={side} collapsed={collapsed} />}
    </aside>
  )
}
