import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { Archive as Box, Trash2, Tags } from 'lucide-react'
import { Button } from '../../components/ui'
import { recoveryHref } from '../../app/routes'
import type { Session } from '../notes/session'
import { Query, Sort, Pages, pageSize } from '../tags/Controls'
import { normalizeTag, tagNames } from '../tags/tags'
import { collection, results, tabs, type Tab, type Row } from './model'
import { Rows } from './Rows'
import { Details } from './Details'
import { Actions, Dialogs, type Request, type Run } from './Dialogs'

const icons = [Box, Trash2, Tags]
function switchTo(next: Tab) {
  location.hash = recoveryHref[next]
}
export default function Archive({
  session,
  initial,
  tab,
}: {
  session: Session
  initial?: string
  tab: Tab
}) {
  const { notes, catalog, busy } = session.snapshot()
  const counts = useMemo(
    () => [
      notes.filter((n) => n.status === 'archived').length,
      notes.filter((n) => n.status === 'trash').length,
      catalog.tags.filter((t) => t.deleted).length,
    ],
    [notes, catalog],
  )
  return (
    <div className="recovery" aria-busy={busy}>
      <h1>Archive &amp; Recovery</h1>
      <div
        role="tablist"
        aria-label="Recovery collections"
        onKeyDown={(e) => {
          const i = tabs.indexOf(tab)
          const next = (
            { ArrowLeft: (i + 2) % 3, ArrowRight: (i + 1) % 3, Home: 0, End: 2 } as Record<
              string,
              number
            >
          )[e.key]
          if (next === undefined) return
          e.preventDefault()
          switchTo(tabs[next]!)
          document.getElementById('collection-' + next)?.focus()
        }}
      >
        {tabs.map((t, i) => {
          const Icon = icons[i]!
          return (
            <Button
              role="tab"
              aria-selected={t === tab}
              tabIndex={t === tab ? 0 : -1}
              aria-controls="recovery-panel"
              id={'collection-' + i}
              key={t}
              onClick={() => switchTo(t)}
            >
              <Icon />
              {t}
              <span>{counts[i]}</span>
            </Button>
          )
        })}
      </div>
      <Collection
        initial={tab === 'Archived' ? initial : undefined}
        session={session}
        key={tab}
        tab={tab}
      />
    </div>
  )
}

function Collection({ session, tab, initial }: { session: Session; tab: Tab; initial?: string }) {
  const { notes, catalog, busy } = session.snapshot()
  const archived = tab === 'Archived',
    tags = tab === 'Deleted Tags'
  const [query, search] = useState('')
  const term = useDeferredValue(query)
  const [kind, filter] = useState('')
  const [tag, choose] = useState('')
  const event = archived ? 'archived' : 'deleted'
  const options = [
    'Recently ' + event,
    'Oldest ' + event,
    ...(tags ? ['Name'] : ['Recently modified', 'Title']),
  ]
  const [sort, order] = useState(options[0]!)
  const [current, select] = useState<string | undefined>(initial)
  const [selected, check] = useState<string[]>([])
  const [request, show] = useState<Request>()
  const [notice, report] = useState('')
  const pane = useRef<HTMLDivElement>(null)
  const rows = useMemo(() => collection(tab, notes, catalog.tags), [tab, notes, catalog])
  const names = useMemo(
    () => (tags ? [] : tagNames(rows.flatMap((r) => (r.note ? [r.note] : [])))),
    [rows, tags],
  )
  const filtered = useMemo(
    () => results(rows, term, kind, tag, sort),
    [rows, term, kind, tag, sort],
  )
  const [page, go] = useState(() =>
    initial ? Math.max(0, Math.floor(filtered.findIndex((r) => r.id === initial) / pageSize)) : 0,
  )
  const index = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1))
  const visible = filtered.slice(index * pageSize, (index + 1) * pageSize)
  const checked = visible.filter((r) => selected.includes(r.id))
  const item = visible.find((r) => r.id === current)
  const Empty = icons[tabs.indexOf(tab)]!

  function reset(page = 0) {
    check([])
    select(undefined)
    show(undefined)
    report('')
    go(page)
  }
  function preview(r: Row) {
    select(r.id)
    requestAnimationFrame(() =>
      document.querySelector<HTMLButtonElement>('.recovery .panel-toggle')?.focus(),
    )
  }
  function back() {
    select(undefined)
    requestAnimationFrame(() =>
      pane.current
        ?.querySelector<HTMLButtonElement>('.recovery-row button[data-id="' + current + '"]')
        ?.focus(),
    )
  }
  const run: Run = (batch, action, name) => {
    if (session.snapshot().busy || !batch.length) return
    report('')
    void session.run(async () => {
      try {
        if (tags)
          await session.organize({
            action: action === 'restore' ? 'recover' : 'purge',
            ids: batch.map((r) => r.id),
            name,
          })
        else
          await session.transition(
            batch.map((r) => r.note!),
            action,
          )
        reset(index)
        if (
          tag &&
          !session
            .snapshot()
            .notes.some(
              (n) => n.status === (archived ? 'archived' : 'trash') && n.tags.includes(tag),
            )
        )
          choose('')
        const returned =
          action === 'restore' && tab === 'Trash'
            ? batch.filter((r) => r.note?.lifecycle?.fromArchive).length
            : 0
        report(
          (action === 'restore'
            ? 'Restored '
            : action === 'trash'
              ? 'Moved to Trash · '
              : 'Permanently deleted ') +
            batch.length +
            (batch.length === 1 ? ' item.' : ' items.') +
            (returned ? ' Returned to Archive · ' + returned : ''),
        )
        requestAnimationFrame(() => pane.current?.querySelector('input')?.focus())
      } catch (error) {
        show(undefined)
        session.report(
          typeof error === 'string'
            ? error
            : 'The change could not be saved. Check storage and try again.',
        )
      }
    })
  }
  const ask: Run = (batch, action) => {
    if (action === 'purge') {
      show({ action, rows: batch })
      return
    }
    if (tags) {
      const active = new Set(
        catalog.tags.filter((t) => !t.deleted).map((t) => normalizeTag(t.name)),
      )
      for (const r of batch) {
        const key = normalizeTag(r.title)
        if (active.has(key)) {
          if (batch.length === 1) show({ action: 'rename', rows: batch })
          else {
            show(undefined)
            session.report(
              'A tag name conflicts. Restore the affected tags individually to choose new names.',
            )
          }
          return
        }
        active.add(key)
      }
    }
    run(batch, action)
  }
  return (
    <div
      role="tabpanel"
      id="recovery-panel"
      aria-labelledby={'collection-' + tabs.indexOf(tab)}
      className={'organizer' + (item ? ' show-details' : '')}
    >
      <div className="tag-pane" ref={pane}>
        <div className="tag-line">
          <Query
            label={'Search ' + tab.toLowerCase()}
            value={query}
            change={(s) => {
              reset()
              search(s)
            }}
          />
          {!tags && (
            <>
              <select
                aria-label="Content type"
                value={kind}
                onChange={(e) => {
                  reset()
                  filter(e.target.value)
                }}
              >
                <option value="">All Types</option>
                <option value="Note">Notes</option>
                <option value="Journal entry">Journal</option>
              </select>
              <select
                aria-label="Associated tag"
                value={tag}
                onChange={(e) => {
                  reset()
                  choose(e.target.value)
                }}
              >
                <option value="">All tags</option>
                {names.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </>
          )}
          <Sort
            value={sort}
            options={options}
            change={(s) => {
              reset()
              order(s)
            }}
          />
        </div>
        <div inert={busy || query !== term}>
          <div className="tag-line recovery-bulk">
            <label>
              <input
                type="checkbox"
                disabled={!visible.length}
                checked={!!checked.length && checked.length === visible.length}
                ref={(el) => {
                  if (el) el.indeterminate = !!checked.length && checked.length !== visible.length
                }}
                onChange={(e) => check(e.target.checked ? visible.map((r) => r.id) : [])}
              />{' '}
              Select all on page
            </label>
            <small role="status" className="grow">
              {checked.length
                ? checked.length + ' selected'
                : notice ||
                  filtered.length + ' of ' + rows.length + ' ' + (tags ? 'tags' : 'documents')}
            </small>
            {!!checked.length && (
              <>
                <Button onClick={() => check([])}>Clear selection</Button>
                <Actions rows={checked} archived={archived} run={ask} />
              </>
            )}
          </div>
          {!visible.length ? (
            <div className="recovery-empty card">
              <Empty />
              <h2>
                {rows.length
                  ? 'No matching results'
                  : archived
                    ? 'No archived documents'
                    : tags
                      ? 'No deleted tags'
                      : 'Trash is empty'}
              </h2>
              <p>
                {rows.length
                  ? 'Try a different search or filter.'
                  : archived
                    ? 'Archive notes and journal entries to keep them here.'
                    : tags
                      ? 'Tags you delete can be restored here.'
                      : 'Deleted notes and journal entries will appear here.'}
              </p>
            </div>
          ) : (
            <Rows
              visible={visible}
              item={item}
              tab={tab}
              selected={selected}
              check={check}
              preview={preview}
              menu={(r) => show({ action: 'menu', rows: [r] })}
            />
          )}
          <Pages
            total={filtered.length}
            page={index}
            go={(p) => {
              reset(p)
              pane.current?.scrollTo?.(0, 0)
            }}
          />
        </div>
      </div>
      <Details key={item?.id} row={item} back={back}>
        {item && <Actions archived={archived} rows={[item]} run={ask} />}
      </Details>
      {request && (
        <Dialogs
          key={request.action}
          request={request}
          tags={catalog.tags}
          all={rows.length}
          busy={busy}
          run={run}
          ask={ask}
          close={() => show(undefined)}
          preview={preview}
        />
      )}
    </div>
  )
}
