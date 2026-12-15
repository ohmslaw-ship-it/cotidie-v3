import { useMemo, useState, useDeferredValue } from 'react'
import { Layers, Tags } from 'lucide-react'
import { Button } from '../../components/ui'
import { displayTitle, type Note } from '../../repositories/notes'
import type { Filter, Group } from './tags'
import type { DialogState } from './Dialogs'
import { TagMark } from './TagMark'
import { Query, Types, Sort, More, Pages, pageSize, Stamp, KindIcon } from './Controls'

export type Collection = { id: string; kind: Filter }
type Props = {
  generation: number
  all: Note[]
  popular: Group[]
  group?: Group
  collection: Collection
  visit: (id: string) => void
  now: Date
  open: (n: Note) => void
  show: (d: DialogState) => void
}
export function documents(notes: Note[], kind: Filter, query: string, sort: string) {
  const term = query.trim().toLowerCase()
  return notes
    .filter(
      (n) =>
        n.status === 'active' &&
        (kind === 'All' || !!n.journal === (kind === 'Journal')) &&
        (!term ||
          [displayTitle(n), n.journal?.date ?? '', ...n.tags, n.text].some((s) =>
            s.toLowerCase().includes(term),
          )),
    )
    .sort((a, b) =>
      sort === 'Title'
        ? displayTitle(a).localeCompare(displayTitle(b))
        : sort === 'Recently created'
          ? b.created - a.created
          : b.modified - a.modified,
    )
}
export function Organization({
  generation,
  all,
  popular,
  group,
  collection,
  visit,
  now,
  open,
  show,
}: Props) {
  const { id } = collection
  const [query, search] = useState('')
  const term = useDeferredValue(query)
  const [kind, filter] = useState<Filter>(collection.kind)
  const [sort, order] = useState('Recently updated')
  const [page, go] = useState(0)
  const [selection, update] = useState({ generation, ids: [] as string[] })
  const selected = selection.generation === generation ? selection.ids : []
  const pick = (ids: string[]) => update({ generation, ids })
  const untagged = useMemo(() => all.filter((n) => !n.tags.length), [all])
  const source = group?.all ?? (id === 'untagged' ? untagged : all)
  const results = useMemo(() => documents(source, kind, term, sort), [source, kind, term, sort])
  const current = Math.min(page, Math.max(0, Math.ceil(results.length / pageSize) - 1))
  const rows = results.slice(current * pageSize, (current + 1) * pageSize)
  const chosen = rows.filter((n) => selected.includes(n.id))
  function reset(p = 0) {
    pick([])
    go(p)
  }
  const shortcuts = popular.filter((g) => g.all.length).slice(0, 8)
  if (group && !shortcuts.includes(group)) shortcuts.unshift(group)
  const heading = group?.tag.name ?? (id === 'untagged' ? 'Untagged Content' : 'All Content')
  return (
    <>
      <nav aria-label="Collections" className="tag-shortcuts">
        {[
          { key: 'all', name: 'All Content', count: all.length, icon: <Layers /> },
          { key: 'untagged', name: 'Untagged', count: untagged.length, icon: <Tags /> },
          ...shortcuts.map((g) => ({
            key: g.tag.id,
            name: g.tag.name,
            count: g.all.length,
            icon: <TagMark name={g.tag.name} />,
          })),
        ].map((c) => (
          <button
            key={c.key}
            aria-pressed={c.key === id}
            onClick={() => visit(c.key)}
            title={c.name}
          >
            {c.icon}
            <b className="truncate">{c.name}</b>
            <small>{c.count} items</small>
          </button>
        ))}
      </nav>
      <section className="card tag-table">
        <div className="tag-line">
          <div className="grow min-w-0">
            <h2>
              {heading} <small>{source.length} items</small>
            </h2>
            <small>
              {id === 'untagged' ? 'Notes and journal entries without tags. ' : ''}Selection applies
              to this page only.
            </small>
          </div>
          <Button
            className="tag-primary"
            disabled={!chosen.length || term !== query}
            onClick={() => show({ title: 'Assign tags', notes: chosen })}
          >
            <Tags />
            Assign Tags
          </Button>
        </div>
        <div className="tag-line">
          <Query
            label="Search collection"
            value={query}
            change={(v) => {
              reset()
              search(v)
            }}
          />
          <Types
            value={kind}
            change={(v) => {
              reset()
              filter(v)
            }}
          />
          <Sort
            options={['Recently updated', 'Recently created', 'Title']}
            value={sort}
            change={(v) => {
              reset()
              order(v)
            }}
          />
        </div>
        <div className="tag-line">
          <label>
            <input
              type="checkbox"
              disabled={!rows.length || term !== query}
              ref={(el) => {
                if (el) el.indeterminate = !!chosen.length && chosen.length < rows.length
              }}
              checked={!!rows.length && chosen.length === rows.length}
              onChange={(e) => pick(e.target.checked ? rows.map((n) => n.id) : [])}
            />{' '}
            Select all on page
          </label>
          <small role="status">
            {chosen.length} selected · {results.length} results
          </small>
        </div>
        <table aria-label={heading} inert={term !== query}>
          <thead>
            <tr>
              <th aria-label="Selection" />
              <th>Title</th>
              <th>Type</th>
              <th>Last updated</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {rows.map((n) => {
              const title = displayTitle(n)
              return (
                <tr key={n.id} aria-selected={selected.includes(n.id)} onClick={() => open(n)}>
                  <td onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      aria-label={'Select ' + title}
                      checked={selected.includes(n.id)}
                      onChange={(e) =>
                        pick(
                          e.target.checked
                            ? [...selected, n.id]
                            : selected.filter((d) => d !== n.id),
                        )
                      }
                    />
                  </td>
                  <td>
                    <button title={title} className="tag-line">
                      <KindIcon note={n} />
                      <span className="truncate">{title}</span>
                    </button>
                    {!!n.tags.length && (
                      <small className="block truncate" title={n.tags.join(', ')}>
                        {n.tags.slice(0, 2).map((t) => (
                          <span key={t}>
                            <TagMark name={t} /> {t}{' '}
                          </span>
                        ))}
                        {n.tags.length > 2 && '+' + (n.tags.length - 2)}
                      </small>
                    )}
                  </td>
                  <td>
                    <small>{n.journal ? 'Journal' : 'Note'}</small>
                  </td>
                  <td>
                    <Stamp note={n} now={now} />
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <More name={title} show={() => show({ title: 'Document actions', note: n })} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!rows.length && (
          <p>
            {source.length
              ? 'No matching documents.'
              : id === 'untagged'
                ? 'No untagged content.'
                : 'No active documents in this collection.'}
          </p>
        )}
        <Pages total={results.length} page={current} go={reset} />
      </section>
    </>
  )
}
