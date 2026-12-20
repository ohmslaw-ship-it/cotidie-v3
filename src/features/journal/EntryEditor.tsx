import { usePrefs } from '../settings/store'
import { useRef, useState } from 'react'
import { Ellipsis, Quote, RefreshCw, X } from 'lucide-react'
import { Button, IconButton } from '../../components/ui'
import { label, validDay } from '../../components/ui/dates'
import { DocumentEditor } from '../../components/editor/DocumentEditor'
import { Tags, SaveStatus } from '../../components/editor/Metadata'
import type { Session } from '../notes/session'
import { another, type Entry } from './model'

export function EntryEditor({
  session,
  entry,
  today,
  prompt,
  remove,
}: {
  session: Session
  entry: Entry
  today: string
  prompt: string
  remove: (status: 'archived' | 'trash') => void
}) {
  const [initial] = useState(() => session.snapshot().draft!.doc.toJSON())
  const [tags, setTags] = useState(false)
  const menu = useRef<HTMLDetailsElement>(null)
  const dateDialog = useRef<HTMLDialogElement>(null)
  const confirm = useRef<HTMLDialogElement>(null)
  const j = entry.journal
  const { prompts } = usePrefs()
  const show = prompts && j.prompt && !j.dismissed
  return (
    <>
      <div className="document-head">
        <input
          className="note-title"
          aria-label="Entry title"
          spellCheck={false}
          maxLength={400}
          value={entry.title}
          placeholder={label(j.date)}
          onChange={(e) => session.edit({ title: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault()
              document.querySelector<HTMLElement>('.paper .tiptap')?.focus()
            }
          }}
        />
        <SaveStatus session={session} />
        <details
          ref={menu}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.currentTarget.open = false
              e.currentTarget.querySelector('summary')?.focus()
            }
          }}
        >
          <summary aria-label="Entry actions" title="Entry actions">
            <Ellipsis />
          </summary>
          <div
            className="pop"
            onClick={() => {
              menu.current!.open = false
            }}
          >
            <Button
              onClick={() => {
                dateDialog.current?.querySelector('form')?.reset()
                dateDialog.current?.showModal()
              }}
            >
              Edit entry date
            </Button>
            <Button onClick={() => session.edit({ favorite: !entry.favorite })}>
              {entry.favorite ? 'Unfavorite' : 'Favorite'}
            </Button>
            <Button onClick={() => setTags(!tags)}>{tags ? 'Hide tags' : 'Manage tags'}</Button>
            {prompts && !show && (
              <Button
                onClick={() =>
                  session.edit({ journal: { ...j, prompt: j.prompt ?? prompt, dismissed: false } })
                }
              >
                {j.prompt ? 'Restore prompt' : 'Add prompt'}
              </Button>
            )}
            <Button onClick={() => session.run(() => session.create(true))}>Duplicate</Button>
            <Button onClick={() => remove('archived')}>Archive</Button>
            <Button className="danger" onClick={() => confirm.current?.showModal()}>
              Delete to Trash
            </Button>
          </div>
        </details>
      </div>
      <dialog ref={dateDialog} aria-label="Edit entry date">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const date = String(new FormData(e.currentTarget).get('date'))
            if (validDay(date)) {
              session.edit({ journal: { ...j, date } })
              void session.flush()
              dateDialog.current?.close()
            }
          }}
        >
          <label>
            Entry date
            <input
              className="field"
              required
              type="date"
              name="date"
              min="0001-01-01"
              max="9999-12-31"
              defaultValue={j.date}
            />
          </label>
          <Button type="submit">Apply</Button>
          <Button onClick={() => dateDialog.current?.close()}>Cancel</Button>
        </form>
      </dialog>
      <dialog ref={confirm} aria-label="Delete entry">
        <h2>Move this entry to Trash?</h2>
        <p>You can restore it from Archive.</p>
        <Button
          className="danger"
          onClick={() => {
            confirm.current?.close()
            remove('trash')
          }}
        >
          Move to Trash
        </Button>
        <Button onClick={() => confirm.current?.close()}>Cancel</Button>
      </dialog>
      {tags && <Tags session={session} />}
      {show && (
        <section className="reflection">
          <Quote />
          <div>
            <h2>{j.date === today ? 'Today’s Prompt' : 'Reflection Prompt'}</h2>
            <p aria-live="polite">{j.prompt}</p>
          </div>
          <IconButton
            label="Refresh prompt"
            icon={RefreshCw}
            onClick={() => session.edit({ journal: { ...j, prompt: another(j.prompt!) } })}
          />
          <IconButton
            label="Dismiss prompt"
            icon={X}
            onClick={() => session.edit({ journal: { ...j, dismissed: true } })}
          />
        </section>
      )}
      <DocumentEditor
        track={session.track}
        content={initial}
        editable
        change={(value) => session.editBody(entry.id, value)}
      />
    </>
  )
}
