import { useMemo, useState, useRef, useEffect } from 'react'
import { Plus, Layers, LayoutGrid, PanelRight, SlidersHorizontal } from 'lucide-react'
import { Button, IconButton } from '../../components/ui'
import { asItem, type Note } from '../../repositories/notes'
import type { Session } from '../notes/session'
import type { Item } from '../../types/workspace'
import { groups, sorted, type Filter, type Change } from './tags'
import { Organization, type Collection } from './Organization'
import { Details, Counts } from './Details'
import { TagMark } from './TagMark'
import { Types, Sort, Pages, Query, pageSize, More } from './Controls'
import { Dialog, type DialogState } from './Dialogs'
export default function Tags({
  session,
  initial,
  open,
  now,
}: {
  session: Session
  initial?: string
  open: (item: Item) => void
  now: Date
}) {
  const { notes, catalog, busy } = session.snapshot()
  const [collection, browse] = useState<Collection>()
  const [selected, select] = useState(initial)
  const [dialog, show] = useState<DialogState>()
  const [scope, limit] = useState('Active')
  const [kind, filter] = useState<Filter>('All')
  const [query, search] = useState('')
  const [sort, order] = useState('Most used')
  const [page, go] = useState(() =>
    initial
      ? Math.max(
          0,
          Math.floor(
            sorted(groups(catalog.tags, notes), 'Most used', 'All', '', 'Active').findIndex(
              (g) => g.tag.id === initial,
            ) / pageSize,
          ),
        )
      : 0,
  )
  const [expanded, expand] = useState(!!initial)
  const [generation, refresh] = useState(0)
  const pane = useRef<HTMLDivElement>(null)
  const aside = useRef<HTMLElement>(null)
  useEffect(() => {
    const back = aside.current?.querySelector<HTMLButtonElement>('.panel-toggle')
    if (expanded && back?.offsetWidth) back.focus()
  }, [expanded])
  const all = useMemo(() => notes.filter((n) => n.status === 'active'), [notes])
  const index = useMemo(() => groups(catalog.tags, notes), [catalog, notes])
  const popular = useMemo(() => sorted(index, 'Most used', 'All', '', 'Active'), [index])
  const visible = useMemo(
    () => sorted(index, sort, kind, query, scope),
    [index, sort, kind, query, scope],
  )
  const current = Math.min(page, Math.max(0, Math.ceil(visible.length / pageSize) - 1))
  const cards = visible.slice(current * pageSize, (current + 1) * pageSize)
  const group = collection
    ? popular.find((g) => g.tag.id === collection.id)
    : (visible.find((g) => g.tag.id === selected) ?? cards[0])
  const launch = (n: Note) => open(asItem(n))
  function visit(id: string, kind: Filter = 'All') {
    browse({ id, kind })
    expand(false)
    pane.current?.scrollTo?.(0, 0)
    if (id !== 'all' && id !== 'untagged') select(id)
  }
  function reset() {
    go(0)
    select(undefined)
    expand(false)
  }
  function reveal(id: string) {
    limit('Active')
    search('')
    filter('All')
    select(id)
    expand(true)
    const { catalog, notes } = session.snapshot()
    const rows = sorted(groups(catalog.tags, notes), sort, 'All', '', 'Active')
    go(Math.max(0, Math.floor(rows.findIndex((g) => g.tag.id === id) / pageSize)))
  }
  async function save(change: Change) {
    let error: unknown
    let done = false
    await session.run(async () => {
      try {
        await session.organize(change)
        done = true
      } catch (e) {
        error = e
      }
    })
    if (!done) throw error
    if (dialog?.title === 'Assign tags') {
      if (change.action !== 'create') refresh((v) => v + 1)
      return
    }
    if (change.action === 'delete') {
      reset()
      if (collection) visit('all')
    } else if ('id' in change) {
      const id = change.action === 'merge' ? change.target : change.id
      reveal(id)
      if (collection) visit(id)
    }
  }
  return (
    <div className={'organizer' + (expanded ? ' show-details' : '')} aria-busy={busy}>
      <div className="tag-pane" ref={pane}>
        <header className="tag-line">
          <div className="grow">
            <h1>{collection ? 'Tags & Organization' : 'Tags'}</h1>
            <p>Organize your notes and journal entries with tags.</p>
          </div>
          <Button className="tag-primary" onClick={() => show({ title: 'New tag' })}>
            <Plus /> New Tag
          </Button>
          {collection ? (
            <Button
              onClick={() => {
                browse(undefined)
                if (group) reveal(group.tag.id)
                expand(false)
              }}
            >
              <LayoutGrid />
              Tag grid
            </Button>
          ) : (
            <Button onClick={() => visit('untagged')}>
              <Layers /> Untagged Content
            </Button>
          )}
          <span className="panel-toggle">
            <IconButton
              label={expanded ? 'Hide details' : 'Show details'}
              icon={PanelRight}
              onClick={() => expand(!expanded)}
            />
          </span>
        </header>
        {collection ? (
          <Organization
            key={collection.id + collection.kind}
            generation={generation}
            collection={collection}
            group={group}
            all={all}
            popular={popular}
            visit={visit}
            open={launch}
            show={show}
            now={now}
          />
        ) : (
          <>
            <div className="tag-line tag-tools">
              <Query
                label="Search tags"
                value={query}
                change={(v) => {
                  reset()
                  search(v)
                }}
              />
              <label className="tag-filter" title="Filter tags">
                <SlidersHorizontal />
                <select
                  aria-label="Filter tags"
                  value={scope}
                  onChange={(e) => {
                    reset()
                    limit(e.target.value)
                    filter('All')
                    search('')
                  }}
                >
                  <option value="Active">All tags</option>
                  <option value="Unused">No active items</option>
                  <option value="Deleted">Deleted tags</option>
                </select>
              </label>
              <Sort
                options={[
                  'Most used',
                  'Alphabetical',
                  'Recently used',
                  'Recently created',
                  'Least used',
                ]}
                value={sort}
                change={(s) => {
                  reset()
                  order(s)
                }}
              />
              {scope !== 'Unused' && (
                <Types
                  value={kind}
                  change={(k) => {
                    reset()
                    filter(k)
                  }}
                />
              )}
            </div>
            <div className="tag-line justify-between">
              <small role="status">
                {visible.length}{' '}
                {scope === 'Deleted' ? 'deleted ' : scope === 'Unused' ? 'unused ' : ''}tags ·{' '}
                {scope === 'Deleted'
                  ? 'Original links to active items'
                  : 'Counts include all active items'}
                {sort === 'Recently used' ? ' · Latest linked document update' : ''}
              </small>
              <Button onClick={() => visit('all')}>All Content</Button>
            </div>
            <section
              className="tag-grid"
              aria-label="Tag grid"
              onKeyDown={(e) => {
                const el = e.target as HTMLElement
                if (!el.matches('.tag-select')) return
                const nodes = Array.from(
                  e.currentTarget.querySelectorAll<HTMLButtonElement>('.tag-select'),
                )
                const columns = getComputedStyle(e.currentTarget).gridTemplateColumns.split(
                  ' ',
                ).length
                const i = nodes.indexOf(el as HTMLButtonElement)
                const to = (
                  {
                    ArrowDown: i + columns,
                    ArrowUp: i - columns,
                    ArrowLeft: i - 1,
                    ArrowRight: i + 1,
                    Home: 0,
                    End: nodes.length - 1,
                  } as Record<string, number>
                )[e.key]
                if (to !== undefined) {
                  e.preventDefault()
                  nodes[to]?.focus()
                }
              }}
            >
              {cards.map((g) => (
                <div key={g.tag.id} className="tag-card">
                  <button
                    className="tag-select"
                    aria-pressed={group === g}
                    title={g.tag.name}
                    onClick={() => {
                      select(g.tag.id)
                      expand(true)
                    }}
                  >
                    <TagMark name={g.tag.name} large />
                    <span className="min-w-0">
                      <b className="block truncate">{g.tag.name}</b>
                      <small>{g.all.length} items</small>
                    </span>
                    <Counts group={g} />
                  </button>
                  <More
                    name={g.tag.name}
                    show={() => {
                      select(g.tag.id)
                      show({ title: 'Tag actions', group: g })
                    }}
                  />
                </div>
              ))}
            </section>
            {!cards.length && (
              <p className="card">
                {!index.length
                  ? 'No tags yet. Create a tag to organize your writing.'
                  : scope === 'Deleted' && !query
                    ? 'No deleted tags.'
                    : 'No matching tags. Try another search or filter.'}
              </p>
            )}
            <Pages
              total={visible.length}
              page={current}
              go={(p) => {
                reset()
                go(p)
                pane.current?.scrollTo?.(0, 0)
              }}
            />
          </>
        )}
      </div>
      <aside ref={aside} className="card tag-details" aria-label="Tag details">
        <Button
          className="panel-toggle"
          onClick={() => {
            expand(false)
            requestAnimationFrame(() =>
              pane.current
                ?.querySelector<HTMLButtonElement>(
                  '.tag-select[aria-pressed=true],.tag-shortcuts [aria-pressed=true],header .panel-toggle button',
                )
                ?.focus(),
            )
          }}
        >
          Back to workspace
        </Button>
        {group ? (
          <Details
            key={group.tag.id}
            group={group}
            act={(title) => show({ title, group })}
            visit={(k) => visit(group.tag.id, k)}
            open={launch}
            now={now}
            organization={!!collection}
            recolor={(color) => {
              const { id, name, description } = group.tag
              void session.run(() =>
                session.organize({ action: 'edit', id, name, description, color }),
              )
            }}
          />
        ) : (
          <>
            <h2>{collection ? 'Collections' : 'Tag details'}</h2>
            <p>
              {collection
                ? 'Choose a tag to view related writing and manage its details.'
                : 'Select a tag to see its details.'}
            </p>
            {collection &&
              popular.slice(0, 10).map((g) => (
                <button key={g.tag.id} className="related" onClick={() => visit(g.tag.id)}>
                  <TagMark name={g.tag.name} />
                  <span className="grow truncate">{g.tag.name}</span>
                  <small>{g.all.length}</small>
                </button>
              ))}
          </>
        )}
      </aside>
      {dialog && (
        <Dialog
          key={dialog.title}
          tags={catalog.tags}
          dialog={dialog}
          close={() => show(undefined)}
          show={show}
          open={launch}
          save={save}
        />
      )}
    </div>
  )
}
