import { useState } from 'react'
import { Plus, X, CheckCheck } from 'lucide-react'
import { isTauri } from '@tauri-apps/api/core'
import { Button } from '../ui'
import { tagNames, normalizeTag } from '../../features/tags/tags'
import type { Session } from '../../features/notes/session'
export function SaveStatus({ session }: { session: Session }) {
  const { status } = session.snapshot()
  return (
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
  )
}
export function Tags({ session }: { session: Session }) {
  const { draft, notes } = session.snapshot()
  const n = draft!.note
  const active = n.status === 'active'
  const [tag, setTag] = useState<string>()
  return (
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
  )
}
