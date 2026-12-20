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
  const { draft, notes: all } = session.snapshot()
  const notes = all.filter((n) => n.status === 'active')
  const { note: n, doc } = draft!
  const [initial] = useState(() => doc.toJSON())
  const title = useRef<HTMLInputElement>(null)
  const [book, setBook] = useState(n.notebook)
  const dateDialog = useRef<HTMLDialogElement>(null)
  const location = useRef<HTMLDialogElement>(null)
  const menu = useRef<HTMLDetailsElement>(null)

  return (
    <>
      <div className="document-head">
        <button onClick={browse}>Notes</button>
        <ChevronRight />
        <span className="truncate grow">
          {[n.notebook, n.folder, displayTitle(n)].filter(Boolean).join(' / ')}
        </span>
        <SaveStatus session={session} />
        <IconButton
          label={focus ? 'Exit focus mode' : 'Focus mode'}
          icon={focus ? Minimize : Expand}
          onClick={toggle}
        />
        <Button
          aria-label="Favorite note"
          title="Favorite note"
          aria-pressed={n.favorite}
          onClick={() => session.edit({ favorite: !n.favorite })}
        >
          <Star fill={n.favorite ? 'currentColor' : 'none'} />
        </Button>

        <details
          ref={menu}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') e.currentTarget.open = false
          }}
        >
          <summary aria-label="Note actions" title="Note actions">
            <Ellipsis />
          </summary>
          <div
            className="pop"
            onClick={() => {
              menu.current!.open = false
            }}
          >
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

            <Button onClick={duplicate}>Duplicate</Button>
            <Button onClick={() => session.run(() => session.move('archived', n.id))}>
              Archive
            </Button>
            <Button
              className="danger"
              onClick={() => session.run(() => session.move('trash', n.id))}
            >
              Delete to Trash
            </Button>
          </div>
        </details>
      </div>
      <input
        ref={title}
        className="note-title"
        aria-label="Note title"
        placeholder={displayTitle(n)}
        autoFocus={!n.title}
        maxLength={400}
        value={n.title}
        onChange={(e) => session.edit({ title: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            document.querySelector<HTMLElement>('.paper .tiptap')?.focus()
          }
        }}
      />
      <Tags session={session} />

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
        focus={focus}
        track={session.track}
        content={initial}
        change={(value) => session.editBody(n.id, value)}
        editable
      />
    </>
  )
}
