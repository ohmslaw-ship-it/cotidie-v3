import { useMemo, useState } from 'react'
import { PanelLeftOpen, FilePenLine } from 'lucide-react'
import { IconButton } from '../../components/ui'
import type { Session } from './session'
import { Collection } from './Collection'
import { NoteEditor } from './NoteEditor'

export function Notes({
  session,
  archive,
  create,
  focus,
  toggle,
}: {
  session: Session
  archive: boolean
  create: (book?: string, folder?: string, copy?: boolean) => void
  focus: boolean
  toggle: () => void
}) {
  const [trash, setTrash] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const mode = archive ? (trash ? 'trash' : 'archived') : 'active'
  const { notes, draft, busy } = session.snapshot()
  const collection = useMemo(
    () => notes.filter((n) => n.status === mode && (archive || !n.journal)),
    [notes, mode, archive],
  )
  const selected =
    draft?.note.status === mode && (archive || !draft.note.journal) ? draft.note : undefined
  const hidden = (collapsed || focus) && !!selected
  return (
    <div className={hidden ? 'writing hide-list' : 'writing'} aria-busy={busy}>
      <Collection
        key={mode}
        notes={collection}
        mode={mode}
        selected={selected?.id}
        open={(id) => session.run(() => session.open(id))}
        create={create}
        collapse={() => setCollapsed(true)}
        switchMode={() => {
          session.clear()
          setTrash(!trash)
        }}
      />
      <section
        key={selected?.id ?? 'empty'}
        className="document card"
        aria-label={selected?.journal ? 'Archived journal entry' : 'Note editor'}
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
            <h2>
              {collection.length
                ? archive
                  ? 'Select an item'
                  : 'Select a note'
                : archive
                  ? 'Nothing here yet'
                  : 'Start a note'}
            </h2>
            <p>
              {archive
                ? 'Choose an item to preview or restore.'
                : 'Choose a note or press Ctrl + N to start writing.'}
            </p>
          </div>
        )}
      </section>
    </div>
  )
}
