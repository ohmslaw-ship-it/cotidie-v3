import { useState } from 'react'
import { ArrowRight, BookOpen, FileText, Palette as Paint, Pencil, Trash2 } from 'lucide-react'
import { Button, IconButton } from '../../components/ui'
import { displayTitle, type Note } from '../../repositories/notes'
import { TagMark } from './TagMark'
import { More, Types, Stamp, KindIcon } from './Controls'
import { Palette, type Action } from './Dialogs'
import type { Filter, Group, Color } from './tags'
export function Counts({ group: g }: { group: Group }) {
  return (
    <small className="tag-counts">
      <FileText />
      {g.Notes.length} notes <span>·</span>
      <BookOpen />
      {g.Journal.length} journal
    </small>
  )
}
export function Details({
  group: g,
  open,
  now,
  act,
  visit,
  organization,
  recolor,
}: {
  group: Group
  open: (n: Note) => void
  now: Date
  act: (a: Action) => void
  visit: (kind: Filter) => void
  organization: boolean
  recolor: (color: Color) => void
}) {
  const [kind, set] = useState<Filter>('All')
  const { tag } = g
  return (
    <>
      <div className="tag-line items-start">
        <TagMark name={tag.name} large />
        <div className="grow min-w-0">
          <h2>{tag.name}</h2>
          <small>{g.all.length} active items</small>
        </div>
        <More name="selected tag" show={() => act('Tag actions')} />
      </div>
      <Counts group={g} />
      {tag.description && <p>{tag.description}</p>}
      {tag.deleted ? (
        <Button onClick={() => act('Restore tag')}>Restore tag</Button>
      ) : (
        <>
          {organization && <Palette color={tag.color} set={recolor} />}
          <div className="tag-line manage-tag">
            <Button onClick={() => act('Edit tag')}>
              <Pencil />
              Edit Tag
            </Button>
            {organization ? (
              <Button onClick={() => act('Merge tags')}>Merge tags</Button>
            ) : (
              <Button onClick={() => act('Change color')}>
                <Paint />
                Change Color
              </Button>
            )}
            <IconButton label="Delete tag" icon={Trash2} onClick={() => act('Delete tag')} />
          </div>
          <Types value={kind} change={set} group={g} />
          {!g.all.length && <p>No active documents with this tag.</p>}
          {!!g.all.length &&
            (['Notes', 'Journal'] as const).map((k) => {
              if (kind !== 'All' && kind !== k) return null
              const Icon = k === 'Notes' ? FileText : BookOpen
              return (
                <section key={k}>
                  <div className="tag-line">
                    <Icon />
                    <b className="grow">{k === 'Notes' ? k : 'Journal Entries'}</b>
                    {!!g[k].length && (
                      <Button aria-label={'View all tagged ' + k} onClick={() => visit(k)}>
                        View All <ArrowRight />
                      </Button>
                    )}
                  </div>
                  {g[k].length === 0 && g.all.length > 0 && <small>No matching documents.</small>}
                  {[...g[k]]
                    .sort((a, b) => b.modified - a.modified)
                    .slice(0, 3)
                    .map((n) => (
                      <button className="related" key={n.id} onClick={() => open(n)}>
                        <KindIcon note={n} />
                        <span className="grow min-w-0">
                          <span className="block truncate">{displayTitle(n)}</span>
                          {organization && (
                            <small className="block truncate">{n.text.slice(0, 120)}</small>
                          )}
                        </span>
                        <Stamp note={n} now={now} entry />
                      </button>
                    ))}
                </section>
              )
            })}
          <Button className="w-full" onClick={() => visit('All')}>
            View All Tagged Content <ArrowRight />
          </Button>
        </>
      )}
    </>
  )
}
