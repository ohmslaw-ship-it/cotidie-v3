import { useMemo, useState } from 'react'
import { PanelLeftOpen, FilePenLine } from 'lucide-react'
import { IconButton } from '../../components/ui'
import type { Session } from './session'
import { Collection } from './Collection'
import { NoteEditor } from './NoteEditor'

export function Notes({
  session,
  create,
  focus,
  toggle,
  notebookRequest,
}: {
  session: Session
  create: (book?: string, folder?: string, copy?: boolean) => void
  focus: boolean
  toggle: () => void
  notebookRequest?: () => void
}) {
  const [collapsed, setCollapsed] = useState(false)
  const { notes, draft, busy } = session.snapshot()
  const collection = useMemo(
    () => notes.filter((n) => n.status === 'active' && !n.journal),
    [notes],
  )
  const selected = draft?.note.status === 'active' && !draft.note.journal ? draft.note : undefined
  const hidden = !notebookRequest && (collapsed || focus) && !!selected
  return (
    <div className={hidden ? 'writing hide-list' : 'writing'} aria-busy={busy}>
      <Collection
        notes={collection}
        notebookRequest={
          notebookRequest &&
          (() => {
            setCollapsed(false)
            notebookRequest()
          })
        }
        selected={selected?.id}
        open={(id) => session.run(() => session.open(id))}
        create={create}
        collapse={() => setCollapsed(true)}
      />
      <section
        key={selected?.id ?? 'empty'}
        className="document card"
        aria-label="Note editor"
        inert={busy}
      >
        {hidden && !focus && (
          <IconButton label="Show list" icon={PanelLeftOpen} onClick={() => setCollapsed(false)} />
        )}
        {selected ? (
          <NoteEditor
            key={selected.id}
            session={session}
            focus={focus}
            toggle={toggle}
            duplicate={() => create('', '', true)}
            browse={() => {
              if (focus) toggle()
              setCollapsed(false)
              requestAnimationFrame(() => document.getElementById('note-search')?.focus())
            }}
          />
        ) : (
          <div className="blank">
            <FilePenLine />
            <h2>{collection.length ? 'Select a note' : 'Start a note'}</h2>
            <p>Choose a note or create one to start writing.</p>
          </div>
        )}
      </section>
    </div>
  )
}
