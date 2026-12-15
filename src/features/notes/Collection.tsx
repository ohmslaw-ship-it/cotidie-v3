import { useState, useEffect, useDeferredValue, useMemo } from 'react'
import { Plus, Search, SlidersHorizontal, Star, FileText, PanelLeftClose } from 'lucide-react'
import { Button, IconButton } from '../../components/ui'
import { displayTitle, type Note } from '../../repositories/notes'
import { TagMark } from '../tags/TagMark'
import { tagNames } from '../tags/tags'
import { relative } from '../home/model'

export const unique = (values: string[]) => [...new Set(values.filter(Boolean))].sort()
export function filterNotes(
  notes: Note[],
  query: string,
  sort: string,
  favorites: boolean,
  tag: string,
  book: string,
  folder: string,
) {
  const term = query.trim().toLowerCase()
  return notes
    .filter(
      (n) =>
        (!favorites || n.favorite) &&
        (!tag || n.tags.includes(tag)) &&
        (!book || n.notebook === book) &&
        (!folder || n.folder === folder) &&
        (!term ||
          [displayTitle(n), n.journal?.date ?? '', n.text, ...n.tags, n.notebook, n.folder].some(
            (v) => v.toLowerCase().includes(term),
          )),
    )
    .sort((a, b) =>
      sort === 'title'
        ? (a.title || 'Untitled').localeCompare(b.title || 'Untitled')
        : sort === 'created'
          ? b.created - a.created
          : b.modified - a.modified,
    )
}
export function Collection({
  notes,
  selected,
  mode,
  open,
  create,
  collapse,
  switchMode,
}: {
  notes: Note[]
  selected?: string
  mode: Note['status']
  open: (id: string) => void
  create: (book: string, folder: string) => void
  collapse: () => void
  switchMode: () => void
}) {
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('updated')
  const [filters, setFilters] = useState(false)
  const [tag, setTag] = useState('')
  const [book, setBook] = useState('')
  const [folder, setFolder] = useState('')
  const [favorites, setFavorites] = useState(false)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(timer)
  }, [])
  const term = useDeferredValue(query)
  const rows = useMemo(
    () => filterNotes(notes, term, sort, favorites, tag, book, folder),
    [notes, term, sort, favorites, tag, book, folder],
  )
  const active = mode === 'active'
  return (
    <section className="collection card" aria-label="Note collection">
      <header className="flex items-center justify-between">
        <div>
          <h1>{active ? 'Notes' : mode === 'trash' ? 'Trash' : 'Archive'}</h1>
          <small>
            {notes.length}{' '}
            {active
              ? notes.length === 1
                ? 'note'
                : 'notes'
              : notes.length === 1
                ? 'item'
                : 'items'}
          </small>
        </div>
        {active ? (
          <Button className="new-note" onClick={() => create(book, folder)}>
            <Plus />
            New Note
          </Button>
        ) : (
          <Button onClick={switchMode}>{mode === 'trash' ? 'Archive' : 'Trash'}</Button>
        )}
        {selected && <IconButton label="Collapse list" icon={PanelLeftClose} onClick={collapse} />}
      </header>
      <div className="tools">
        <label>
          <Search />
          <input
            id="note-search"
            type="search"
            aria-label={active ? 'Search notes' : 'Search items'}
            placeholder={active ? 'Search notes...' : 'Search items...'}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <Button
          aria-label="Filter notes"
          title="Filter notes"
          aria-expanded={filters}
          aria-pressed={!!(favorites || tag || book || folder)}
          onClick={() => setFilters(!filters)}
        >
          <SlidersHorizontal />
        </Button>
        <select aria-label="Sort notes" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="updated">Recently Updated</option>
          <option value="created">Recently Created</option>
          <option value="title">Alphabetical</option>
        </select>
      </div>
      {filters && (
        <div className="filters">
          <label>
            <input
              type="checkbox"
              checked={favorites}
              onChange={(e) => setFavorites(e.target.checked)}
            />{' '}
            Favorites
          </label>
          <select aria-label="Tag filter" value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="">All tags</option>
            {tagNames(notes).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select
            aria-label="Notebook filter"
            value={book}
            onChange={(e) => {
              setBook(e.target.value)
              setFolder('')
            }}
          >
            <option value="">All notebooks</option>
            {unique(notes.map((n) => n.notebook)).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select
            aria-label="Folder filter"
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
          >
            <option value="">All folders</option>
            {unique(notes.filter((n) => !book || n.notebook === book).map((n) => n.folder)).map(
              (t) => (
                <option key={t}>{t}</option>
              ),
            )}
          </select>
          <Button
            onClick={() => {
              setBook('')
              setFolder('')
              setTag('')
              setFavorites(false)
              setQuery('')
            }}
          >
            Clear filters
          </Button>
        </div>
      )}
      <div
        className="rows"
        onKeyDown={(e) => {
          const row = e.target as HTMLElement
          const next =
            e.key === 'ArrowDown'
              ? row.nextElementSibling
              : e.key === 'ArrowUp'
                ? row.previousElementSibling
                : e.key === 'Home'
                  ? e.currentTarget.firstElementChild
                  : e.key === 'End'
                    ? e.currentTarget.lastElementChild
                    : null
          if (next instanceof HTMLButtonElement) {
            e.preventDefault()
            next.focus()
          }
        }}
      >
        {!rows.length && (
          <p className="quiet">
            {notes.length
              ? active
                ? 'No matching notes.'
                : 'No matching items.'
              : active
                ? 'No notes yet.'
                : mode === 'trash'
                  ? 'Trash is empty.'
                  : 'No archived items.'}
          </p>
        )}
        {rows.map((n) => (
          <button
            className="note-row"
            key={n.id}
            aria-current={n.id === selected ? 'true' : undefined}
            onClick={() => open(n.id)}
          >
            <FileText />
            <span className="min-w-0">
              <b className="block truncate">{displayTitle(n)}</b>
              <span className="preview">
                {n.journal && 'Journal · ' + n.journal.date + ' · '}
                {n.text.slice(0, 220) || (n.journal ? 'Empty entry' : 'Empty note')}
              </span>
              <span className="chips">
                {n.tags.slice(0, 2).map((t) => (
                  <span key={t}>
                    <TagMark name={t} /> {t}
                  </span>
                ))}
                {n.tags.length > 2 && '+' + (n.tags.length - 2)}
                <small>{relative(n.modified, now)}</small>
              </span>
            </span>
            <Star
              aria-label={n.favorite ? 'Favorite' : undefined}
              fill={n.favorite ? 'currentColor' : 'none'}
            />
          </button>
        ))}
      </div>
    </section>
  )
}
