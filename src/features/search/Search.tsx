import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react'
import { Button, IconButton, Input } from '../../components/ui'
import type { Session } from '../notes/session'
import { settings, usePrefs } from '../settings/store'
import { Service, useResults } from './service'
import { parse, defaults, sorts, type Filters, type Sort } from './query'
import { FiltersPanel, Indicators } from './Filters'
import { record } from './history'
import { Open, Result, title } from './Result'
import type { Source } from './index'

export type Context = {
  query: string
  filters: Filters
  sort: Sort
  page: number
  selected?: string
}
export const initialContext: Context = { query: '', filters: defaults, sort: 'Relevance', page: 0 }
type Props = {
  session: Session
  service: Service
  today: string
  zone: string
  open: (n: Source, query: string) => void
}
function Status({
  data,
  errors,
  emptyLibrary,
}: {
  data: ReturnType<typeof useResults>
  errors: string[]
  emptyLibrary: boolean
}) {
  const { loading, partial, failed, total } = data
  return (
    <>
      {!!errors.length && <small>{errors.join(' ')}</small>}
      <small role="status">
        {loading
          ? 'Searching…'
          : total
            ? total + (total === 1 ? ' result' : ' results')
            : partial || failed
              ? ''
              : emptyLibrary
                ? 'Your library is empty.'
                : 'No matching items. Try another query or remove a filter.'}
        {partial ? ' · Indexing… Results may be incomplete.' : ''}
        {data.degraded ? ' · Search recovered locally and may be slower.' : ''}
        {failed ? ' · Some items could not be searched. Reopen the workspace to retry.' : ''}
      </small>
    </>
  )
}
const inputProps = { autoComplete: 'off', spellCheck: false, maxLength: 256 }
export function Quick({
  session,
  service,
  today,
  zone,
  open,
  close,
  all,
  back,
}: { back?: () => void; close: () => void; all: (query: string) => void } & Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [query, change] = useState('')
  const [index, select] = useState(0)
  const enter = useRef(false)
  const p = usePrefs()
  const request = useMemo(
    () => ({ ...initialContext, query, today, zone, limit: 8 }),
    [query, today, zone],
  )
  const data = useResults(service, request, !!query.trim())
  const parsed = parse(query)
  const recent = p.opened.flatMap((id) => {
    const n = service.sources.get('d' + id)
    return n && 'status' in n && n.status === 'active' ? [n] : []
  })
  const typing = !!query.trim()
  const hits = typing
    ? data.hits
    : recent.map((n) => ({ key: 'd' + n.id, words: [], fuzzy: false }))
  const active = Math.min(index, Math.max(hits.length - 1, 0))
  function pick(i: number) {
    const n = service.sources.get(hits[i]!.key)
    if (n) open(n, query)
  }
  useLayoutEffect(() => {
    const el = dialog.current!
    const previous = document.activeElement
    if (el.showModal) el.showModal()
    else el.open = true
    input.current?.focus()
    return () => {
      el.close?.()
      if (previous instanceof HTMLElement) previous.focus()
    }
  }, [])
  useEffect(() => {
    dialog.current?.querySelector('#match-' + active)?.scrollIntoView?.({ block: 'nearest' })
  }, [active, typing])
  useEffect(() => {
    if (enter.current && !data.loading) {
      enter.current = false
      if (hits[active]) pick(active)
      else all(query)
    }
  })
  function search(q: string) {
    enter.current = false
    change(q)
    select(0)
    input.current?.focus()
  }
  function forget(value?: string) {
    void settings
      .update((p) => ({ searches: value ? p.searches.filter((s) => s !== value) : [] }))
      .catch(() => session.report('Could not clear search history.'))
  }
  return (
    <dialog
      ref={dialog}
      className="quick-search"
      aria-label="Quick Search"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
          e.preventDefault()
          e.stopPropagation()
          close()
        }
      }}
    >
      <div className="search-line">
        <Search />
        <Input
          {...inputProps}
          ref={input}
          placeholder="Search notes, journals, tags..."
          role="combobox"
          aria-label="Global search"
          aria-controls="results"
          aria-expanded={true}
          aria-activedescendant={hits[active] ? 'match-' + active : undefined}
          value={query}
          onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Enter') {
              e.preventDefault()
              if (typing && data.loading) enter.current = true
              else if (hits[active]) pick(active)
              else all(query)
            }
            if (hits.length && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
              e.preventDefault()
              select((active + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length)
            }
          }}
        />
        <IconButton icon={X} label="Close search" onClick={close} />
      </div>
      <div className="quick-list">
        {typing ? (
          <Status data={data} errors={parsed.errors} emptyLibrary={!service.sources.size} />
        ) : (
          <>
            {back && <Button onClick={back}>Return to previous results</Button>}
            {p.searches.length > 0 && (
              <>
                <div className="search-line">
                  <h2>Recent searches</h2>
                  <Button onClick={() => forget()}>Clear history</Button>
                </div>
                {p.searches.map((value) => (
                  <div className="search-line history-row" key={value}>
                    <Button onClick={() => search(value)}>
                      <span className="truncate">{value}</span>
                    </Button>
                    <IconButton icon={X} label={'Remove ' + value} onClick={() => forget(value)} />
                  </div>
                ))}
              </>
            )}
            {recent.length ? (
              <h2>Recently opened</h2>
            ) : (
              <small>
                {!service.sources.size && !data.partial
                  ? 'Your library is empty.'
                  : 'Search by title, text or tag. Try #personal or type:journal.'}
              </small>
            )}
            {data.partial && <small> Indexing saved writing…</small>}
            {data.failed && (
              <small> Some items could not be searched. Reopen the workspace to retry.</small>
            )}
          </>
        )}
        <div id="results" role="listbox" aria-label="Search results">
          {hits.map((hit, i) => (
            <button
              type="button"
              tabIndex={-1}
              className="search-hit"
              role="option"
              id={'match-' + i}
              key={hit.key}
              aria-selected={i === active}
              onClick={() => pick(i)}
            >
              <Result service={service} hit={hit} />
            </button>
          ))}
        </div>
      </div>
      <Button className="view-all" onClick={() => all(query)}>
        View all results <ChevronRight />
      </Button>
    </dialog>
  )
}
export function Full({
  service,
  session,
  today,
  zone,
  open,
  memoryRef,
}: Props & { memoryRef: { get: () => Context; set: (next: Context) => void } }) {
  const [state, update] = useState(memoryRef.get)
  const { query, filters, sort, page, selected } = state
  const [expanded, toggle] = useState(false)
  const { catalog } = session.snapshot()
  const tagNames = useMemo(
    () => new Map(catalog.tags.filter((t) => !t.deleted).map((t) => [t.id, t.name])),
    [catalog],
  )
  const request = useMemo(
    () => ({
      query,
      filters: { ...filters, tags: filters.tags.map((id) => tagNames.get(id) ?? '') },
      sort,
      page,
      today,
      zone,
      limit: 24,
    }),
    [query, filters, sort, page, today, tagNames, zone],
  )
  const data = useResults(service, request)
  const parsed = parse(query)
  const hit = selected ? data.hits.find((h) => h.key === selected) : data.hits[0]
  const n = hit && service.sources.get(hit.key)
  function set(patch: Partial<Context>) {
    update((s) => ({ ...s, page: 0, selected: undefined, ...patch }))
  }
  useLayoutEffect(() => {
    memoryRef.set(state)
  }, [memoryRef, state])
  const props = { filters, set: (filters: Filters) => set({ filters }) }
  const search = (query: string) => set({ query })
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (list.current) list.current.scrollTop = 0
  }, [request])
  return (
    <div className="full-search">
      <header className="search-line">
        <h1>Search</h1>
        <Input
          autoFocus
          {...inputProps}
          aria-label="Search library"
          placeholder='Try "quiet morning", tag:travel or in:archive'
          value={query}
          onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) record(session, query)
          }}
        />
        <Button aria-expanded={expanded} onClick={() => toggle(!expanded)}>
          <SlidersHorizontal />
          Filters
        </Button>
        <select
          aria-label="Sort results"
          value={sort}
          onChange={(e) => set({ sort: e.target.value as Sort })}
        >
          {sorts.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </header>
      {expanded && (
        <small>
          Use type:note, type:journal, type:tag, #travel, tag:"study group", is:favorite,
          in:archive, before:2026-12-01 or after:2026-01-01. Type and location operators override
          the corresponding filters. Dates in the filter panel include both endpoints.
        </small>
      )}
      {expanded && <FiltersPanel {...props} session={session} />}
      <Indicators tagNames={tagNames} {...props} query={query} parsed={parsed} search={search} />
      <Status data={data} errors={parsed.errors} emptyLibrary={!service.sources.size} />
      <div className={'search-panes' + (selected && n ? ' reading' : '')}>
        <section className="card" aria-label="Results">
          <div ref={list} className="search-rows">
            {data.hits.map((row) => (
              <button
                key={row.key}
                className="search-hit"
                aria-pressed={row === hit}
                onClick={() => {
                  update({ ...state, selected: row.key })
                  requestAnimationFrame(() =>
                    document.querySelector<HTMLElement>('.search-preview .tag-primary')?.focus(),
                  )
                }}
              >
                <Result hit={row} service={service} />
              </button>
            ))}
          </div>
          {data.total > 24 && (
            <div className="search-line">
              <Button disabled={!data.page} onClick={() => set({ page: data.page - 1 })}>
                Previous
              </Button>
              {data.page + 1} / {Math.ceil(data.total / 24)}
              <Button
                disabled={(data.page + 1) * 24 >= data.total}
                onClick={() => set({ page: data.page + 1 })}
              >
                Next
              </Button>
            </div>
          )}
        </section>
        {n && hit && (
          <section className="card search-preview" aria-label={'Preview ' + title(n)}>
            <div className="search-line">
              <Button
                className="back-results"
                onClick={() => {
                  update({ ...state, selected: undefined })
                  requestAnimationFrame(() =>
                    list.current?.querySelector<HTMLElement>('[aria-pressed=true]')?.focus(),
                  )
                }}
              >
                Back to results
              </Button>
              <Open source={n} open={() => open(n, query)} />
            </div>
            <Result key={hit.key} hit={hit} service={service} preview />
          </section>
        )}
      </div>
    </div>
  )
}
