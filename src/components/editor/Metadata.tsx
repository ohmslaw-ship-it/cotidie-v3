import { useState } from 'react'
import { Plus, X, CheckCheck } from 'lucide-react'
import { isTauri } from '@tauri-apps/api/core'
import { Button } from '../ui'
import { TagMark } from '../../features/tags/TagMark'
import { displayName, findName, nameError, normalizeTag } from '../../features/tags/tags'
import type { Session } from '../../features/notes/session'
export function SaveStatus({ session }: { session: Session }) {
  const { status, advice, importing } = session.snapshot()
  return (
    <span role="status" className="save">
      {status === 'failed' ? (
        <span className="save-error" role="alert">
          Unable to save. Your draft is still open. {advice ?? 'Check storage and retry.'}
          <Button onClick={() => void session.flush()}>Retry</Button>
          <Button onClick={session.saveCopy}>Save as copy</Button>
        </span>
      ) : importing ? (
        'Inserting file…'
      ) : status === 'unsaved' ? (
        'Unsaved changes'
      ) : status === 'retrying' ? (
        'Retrying…'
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
  const { draft, catalog } = session.snapshot()
  const n = draft!.note
  const active = n.status === 'active'
  const [error, setError] = useState('')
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
          <TagMark name={t} />
          {t}
          {active && <X />}
        </button>
      ))}
      {active &&
        n.tags.length < 100 &&
        (tag === undefined ? (
          <Button
            onClick={() => {
              setError('')
              setTag('')
            }}
          >
            <Plus /> Add tag
          </Button>
        ) : (
          <form
            className="tag-entry"
            onKeyDown={(e) => {
              if (e.key === 'Escape') setTag(undefined)
            }}
            onSubmit={(e) => {
              e.preventDefault()
              const name = displayName(tag)
              const existing = findName(catalog.tags, name)
              const value = existing?.name ?? name
              const issue = existing?.deleted
                ? 'Restore this tag in Tags first.'
                : n.tags.some((t) => normalizeTag(t) === normalizeTag(value))
                  ? 'Already assigned.'
                  : nameError(value)
              if (issue) {
                setError(issue)
                return
              }
              session.edit({ tags: [...n.tags, value] })
              setTag(undefined)
            }}
          >
            <input
              autoFocus
              autoComplete="off"
              aria-label="Tag name"
              maxLength={256}
              placeholder="Tag name"
              value={tag}
              onChange={(e) => {
                setTag(e.target.value)
                setError('')
              }}
            />
            <Button type="submit">Add</Button>
            <Button onClick={() => setTag(undefined)}>Cancel</Button>
            <div className="suggested-tags" role="group" aria-label="Matching tags">
              {catalog.tags
                .filter(
                  (t) =>
                    !t.deleted &&
                    !n.tags.includes(t.name) &&
                    t.name.toLowerCase().includes(normalizeTag(tag)),
                )
                .slice(0, 8)
                .map((t) => t.name)
                .map((t) => (
                  <Button
                    key={t}
                    onClick={() => {
                      session.edit({ tags: [...n.tags, t] })
                      setTag(undefined)
                    }}
                  >
                    <TagMark name={t} />
                    <span className="truncate">{t}</span>
                  </Button>
                ))}
            </div>
            {error && <small role="alert">{error}</small>}
          </form>
        ))}
    </div>
  )
}
