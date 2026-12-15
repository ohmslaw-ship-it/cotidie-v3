import { localDate, validDay } from '../../components/ui/dates'
import { useRef, useState } from 'react'
import { ChevronRight, Ellipsis, Expand, Folder, Minimize, Star } from 'lucide-react'
import { Tags, SaveStatus } from '../../components/editor/Metadata'
import { displayTitle } from '../../repositories/notes'
import { Button, IconButton } from '../../components/ui'
import { DocumentEditor } from '../../components/editor/DocumentEditor'
import { unique } from './Collection'
import type { Session } from './session'

export function NoteEditor({
  session,
  focus,
  toggle,
  browse,
  duplicate,
}: {
  session: Session
  focus: boolean
  toggle: () => void
  browse: () => void
  duplicate: () => void
}) {
  const { draft, notes } = session.snapshot()
  const { note: n, doc } = draft!
  const [initial] = useState(() => doc.toJSON())
  const title = useRef<HTMLInputElement>(null)
  const [book, setBook] = useState(n.notebook)
  const dateDialog = useRef<HTMLDialogElement>(null)
  const location = useRef<HTMLDialogElement>(null)
  const menu = useRef<HTMLDetailsElement>(null)
  const active = n.status === 'active'
  return (
    <>
      <div className="document-head">
        <button onClick={browse}>
          {active ? 'Notes' : n.status === 'trash' ? 'Trash' : 'Archive'}
        </button>
        <ChevronRight />
        <span className="truncate grow">
          {[n.notebook, n.folder, n.journal ? 'Journal · ' + n.journal.date : displayTitle(n)]
            .filter(Boolean)
            .join(' / ')}
        </span>
        <SaveStatus session={session} />
        <IconButton
          label={focus ? 'Exit focus mode' : 'Focus mode'}
          icon={focus ? Minimize : Expand}
          onClick={toggle}
        />
        {active && (
          <Button
            aria-label="Favorite note"
            title="Favorite note"
            aria-pressed={n.favorite}
            onClick={() => session.edit({ favorite: !n.favorite })}
          >
            <Star fill={n.favorite ? 'currentColor' : 'none'} />
          </Button>
        )}
        <details
          ref={menu}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') e.currentTarget.open = false
          }}
        >
          <summary
            aria-label={n.journal ? 'Entry actions' : 'Note actions'}
            title={n.journal ? 'Entry actions' : 'Note actions'}
          >
            <Ellipsis />
          </summary>
          <div
            className="pop"
            onClick={() => {
              menu.current!.open = false
            }}
          >
            {active && (
              <>
                <Button onClick={() => title.current?.select()}>Rename</Button>
                <Button
                  onClick={() => {
                    dateDialog.current?.querySelector('form')?.reset()
                    dateDialog.current?.showModal()
                  }}
                >
                  Calendar date…
                </Button>
                <Button
                  onClick={() => {
                    setBook(n.notebook)
                    location.current?.showModal()
                  }}
                >
                  <Folder />
                  Move to…
                </Button>
              </>
            )}
            {!n.journal && <Button onClick={duplicate}>Duplicate</Button>}
            <Button onClick={() => session.run(() => session.move(active ? 'archived' : 'active'))}>
              {active ? 'Archive' : 'Restore'}
            </Button>
            {n.status !== 'trash' && (
              <Button className="danger" onClick={() => session.run(() => session.move('trash'))}>
                Delete to Trash
              </Button>
            )}
          </div>
        </details>
      </div>
      <input
        ref={title}
        className="note-title"
        aria-label={n.journal ? 'Entry title' : 'Note title'}
        placeholder={displayTitle(n)}
        readOnly={!active}
        autoFocus={active && !n.title}
        maxLength={400}
        value={n.title}
        onChange={(e) => session.edit({ title: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            document.querySelector<HTMLElement>('.paper .tiptap')?.focus()
          }
        }}
      />
      <Tags session={session} />
      {n.journal?.prompt && !n.journal.dismissed && (
        <section className="reflection">
          <div>
            <h2>Reflection Prompt</h2>
            <p>{n.journal.prompt}</p>
          </div>
        </section>
      )}
      {active && (
        <dialog ref={dateDialog} aria-label="Set calendar date">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const date = String(new FormData(e.currentTarget).get('date'))
              if (validDay(date)) {
                session.edit({ calendarDate: date })
                dateDialog.current?.close()
              }
            }}
          >
            <label>
              Calendar date
              <input
                type="date"
                className="field"
                name="date"
                required
                min="0001-01-01"
                max="9999-12-31"
                defaultValue={n.calendarDate ?? localDate(new Date(n.modified))}
              />
            </label>
            <p>This note will appear on the assigned date and its last modification day.</p>
            <div className="flex gap-2 flex-wrap">
              <Button type="submit">Apply</Button>
              {n.calendarDate && (
                <Button
                  onClick={() => {
                    session.edit({ calendarDate: undefined })
                    dateDialog.current?.close()
                  }}
                >
                  Clear date
                </Button>
              )}
              <Button onClick={() => dateDialog.current?.close()}>Cancel</Button>
            </div>
          </form>
        </dialog>
      )}
      <dialog ref={location} aria-label="Move note">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const folder = String(new FormData(e.currentTarget).get('folder') ?? '').trim()
            session.edit({ notebook: book.trim(), folder: book.trim() ? folder : '' })
            location.current?.close()
          }}
        >
          <h2>Move note</h2>
          <label>
            Notebook
            <input
              className="field"
              placeholder="None"
              list="books"
              maxLength={100}
              value={book}
              onChange={(e) => setBook(e.target.value)}
            />
          </label>
          <datalist id="books">
            {unique(notes.map((n) => n.notebook)).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </datalist>
          <label>
            Folder
            <input
              key={book}
              className="field"
              name="folder"
              list="folders"
              maxLength={100}
              defaultValue={book === n.notebook ? n.folder : ''}
              disabled={!book.trim()}
            />
          </label>
          <datalist id="folders">
            {unique(notes.filter((n) => n.notebook === book).map((n) => n.folder)).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </datalist>
          <Button type="submit">Move</Button>
          <Button onClick={() => location.current?.close()}>Cancel</Button>
        </form>
      </dialog>
      <DocumentEditor
        track={session.track}
        content={initial}
        change={(value) => session.editBody(n.id, value)}
        editable={active}
      />
    </>
  )
}
