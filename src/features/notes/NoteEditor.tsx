import { useRef, useState } from 'react'
import {
  CheckCheck,
  ChevronRight,
  Ellipsis,
  Expand,
  Folder,
  Minimize,
  Plus,
  Star,
  X,
} from 'lucide-react'
import { isTauri } from '@tauri-apps/api/core'
import { Button, IconButton } from '../../components/ui'
import { DocumentEditor } from '../../components/editor/DocumentEditor'
import { tagNames, normalizeTag } from '../tags/tags'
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
  const { draft, status, notes } = session.snapshot()
  const { note: n, doc } = draft!
  const [initial] = useState(() => doc.toJSON())
  const title = useRef<HTMLInputElement>(null)
  const [tag, setTag] = useState<string>()
  const [book, setBook] = useState(n.notebook)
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
          {[n.notebook, n.folder, n.title || 'Untitled'].filter(Boolean).join(' / ')}
        </span>
        <span role="status" className="save">
          {status === 'failed' ? (
            <span className="save-error" role="alert">
              Unable to save <Button onClick={session.flush}>Retry</Button>
              <Button onClick={session.saveCopy}>Save as copy</Button>
            </span>
          ) : status === 'saving' ? (
            'Saving…'
          ) : isTauri() ? (
            <>
              <CheckCheck />
              All changes saved
            </>
          ) : (
            'Preview · memory only'
          )}
        </span>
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
          <summary aria-label="Note actions" title="Note actions">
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
                    setBook(n.notebook)
                    location.current?.showModal()
                  }}
                >
                  <Folder />
                  Move to…
                </Button>
              </>
            )}
            <Button onClick={duplicate}>Duplicate</Button>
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
        aria-label="Note title"
        placeholder="Untitled"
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
      <div className="tags chips">
        {n.tags.map((t) => (
          <button
            disabled={!active}
            key={t}
            aria-label={'Remove tag ' + t}
            onClick={() => session.edit({ tags: n.tags.filter((v) => v !== t) })}
          >
            # {t}
            {active && <X />}
          </button>
        ))}
        {active &&
          n.tags.length < 100 &&
          (tag === undefined ? (
            <Button onClick={() => setTag('')}>
              <Plus /> Add tag
            </Button>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const value = normalizeTag(tag)
                if (value && !n.tags.includes(value)) session.edit({ tags: [...n.tags, value] })
                setTag(undefined)
              }}
            >
              <input
                autoFocus
                list="tags"
                aria-label="Tag name"
                maxLength={60}
                placeholder="Tag name"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setTag(undefined)
                }}
              />
              <datalist id="tags">
                {tagNames(notes.filter((n) => n.status === 'active')).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </datalist>
              <Button type="submit">Add</Button>
            </form>
          ))}
      </div>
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
        change={(value) => session.edit({}, value)}
        editable={active}
      />
    </>
  )
}
