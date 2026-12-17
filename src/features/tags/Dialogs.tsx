import { useMemo, useState, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui'
import type { Note } from '../../repositories/notes'
import {
  colors,
  displayName,
  findName,
  nameError,
  type Change,
  type Group,
  type Tag,
  type Color,
} from './tags'
import { TagMark } from './TagMark'
import { Pages, pageSize, Query } from './Controls'

export type Action =
  | 'Edit tag'
  | 'Rename tag'
  | 'Change color'
  | 'Delete tag'
  | 'Merge tags'
  | 'Restore tag'
  | 'Tag actions'
export type DialogState =
  | { title: 'New tag' }
  | { title: Action; group: Group }
  | { title: 'Assign tags'; notes: Note[] }
  | { title: 'Document actions'; note: Note }
type Props = {
  dialog: DialogState
  tags: Tag[]
  close: () => void
  show: (d: DialogState) => void
  open: (n: Note) => void
  save: (change: Change) => Promise<void>
}
export function Palette({ color, set }: { color: Color; set: (c: Color) => void }) {
  return (
    <fieldset className="tag-palette">
      <legend>Tag color</legend>
      {colors.map((c) => (
        <button
          type="button"
          data-tone={c}
          key={c}
          aria-label={c}
          title={c}
          aria-pressed={c === color}
          onClick={() => set(c)}
        >
          {c === color && <Check />}
        </button>
      ))}
    </fieldset>
  )
}
export function Dialog({ dialog, tags, close, show, open, save }: Props) {
  const group = 'group' in dialog ? dialog.group : undefined
  const tag = group?.tag
  const title = dialog.title
  const [name, setName] = useState(tag?.name ?? '')
  const [description, describe] = useState(tag?.description ?? '')
  const [color, setColor] = useState<Color>(tag?.color ?? 'sage')
  const [target, choose] = useState('')
  const [error, report] = useState('')
  const [pending, wait] = useState(false)
  const [mode, setMode] = useState<'add' | 'remove'>('add')
  const [ids, pick] = useState<string[]>([])
  const [query, search] = useState('')
  const [page, go] = useState(0)
  const [creating, create] = useState(false)
  const active = useMemo(
    () => tags.filter((t) => !t.deleted).sort((a, b) => a.name.localeCompare(b.name)),
    [tags],
  )
  const destination = active.find((t) => t.id === target)
  const destinationDocs = new Set(destination?.documents)
  const docs = dialog.title === 'Assign tags' ? dialog.notes : []
  const filtered = useMemo(
    () => active.filter((t) => t.name.toLowerCase().includes(query.trim().toLowerCase())),
    [active, query],
  )
  const edit =
    title === 'New tag' ||
    title === 'Edit tag' ||
    title === 'Rename tag' ||
    title === 'Change color' ||
    creating
  const clean = displayName(name)
  const duplicate = findName(tags, clean)
  function cancel() {
    if (creating) {
      create(false)
      report('')
    } else close()
  }
  async function submit() {
    if (pending || menu) return
    let change: Change
    if (edit) {
      const issue =
        nameError(clean) ??
        (duplicate && duplicate.id !== tag?.id
          ? duplicate.deleted
            ? 'Restore this name from Deleted tags first.'
            : 'That tag already exists.'
          : undefined)
      if (issue) {
        report(issue)
        return
      }
      change = {
        action: tag ? 'edit' : 'create',
        id: tag?.id ?? crypto.randomUUID(),
        name: clean,
        description: description.trim(),
        color,
      }
    } else if (tag?.deleted && findName(active, tag.name)) {
      report('This name is in use. Open Archive → Deleted Tags to restore under a different name.')
      return
    } else if (title === 'Assign tags') {
      change = { action: mode, ids, documents: docs.map((n) => [n.id, n.revision]) }
    } else if (tag && title === 'Merge tags') change = { action: 'merge', id: tag.id, target }
    else if (tag) change = { action: tag.deleted ? 'restore' : 'delete', id: tag.id }
    else return
    wait(true)
    try {
      await save(change)
      if (creating && change.action === 'create') {
        pick([...ids, change.id])
        setName('')
        describe('')
        setColor('sage')
        search('')
        go(0)
        create(false)
        report('')
      } else close()
    } catch (e) {
      report(typeof e === 'string' ? e : 'Could not save changes. Check local storage and retry.')
    } finally {
      wait(false)
    }
  }
  let body: ReactNode
  const menu = title === 'Tag actions' || title === 'Document actions'
  if (title === 'Document actions' && 'note' in dialog) {
    const n = dialog.note
    body = (
      <>
        <Button
          onClick={() => {
            close()
            open(n)
          }}
        >
          Open document
        </Button>
        <Button onClick={() => show({ title: 'Assign tags', notes: [n] })}>
          Assign or remove tags
        </Button>
      </>
    )
  } else if (title === 'Tag actions' && group) {
    const actions: Action[] = group.tag.deleted
      ? ['Restore tag']
      : ['Edit tag', 'Rename tag', 'Change color', 'Merge tags', 'Delete tag']
    body = (
      <>
        <b>{group.tag.name}</b>
        {actions.map((action) => (
          <Button key={action} onClick={() => show({ title: action, group })}>
            {action}
          </Button>
        ))}
      </>
    )
  } else if (edit) {
    body = (
      <>
        {title !== 'Change color' && (
          <label>
            Tag name
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={256}
            />
          </label>
        )}
        {(creating || title === 'New tag' || title === 'Edit tag') && (
          <label>
            Description (optional)
            <textarea
              rows={3}
              maxLength={500}
              value={description}
              onChange={(e) => describe(e.target.value)}
            />
          </label>
        )}
        {title !== 'Rename tag' && <Palette color={color} set={setColor} />}
        {creating && (
          <small>Creates a reusable tag immediately. Confirm assignment separately.</small>
        )}
      </>
    )
  } else if (title === 'Assign tags') {
    body = (
      <>
        <b>{docs.length} selected</b>
        <div className="tag-line">
          {(['add', 'remove'] as const).map((m) => (
            <Button
              key={m}
              aria-pressed={mode === m}
              onClick={() => {
                setMode(m)
                pick([])
              }}
            >
              {m === 'add' ? 'Add tags' : 'Remove tags'}
            </Button>
          ))}
          {mode === 'add' && (
            <Button
              onClick={() => {
                create(true)
                report('')
              }}
            >
              New tag
            </Button>
          )}
        </div>
        <small>Other tags stay in place. Counts show current assignments.</small>
        <Query
          label="Find tags"
          value={query}
          change={(v) => {
            search(v)
            go(0)
          }}
        />
        <div className="assign-list">
          {filtered.slice(page * pageSize, (page + 1) * pageSize).map((t) => (
            <label key={t.id}>
              <input
                type="checkbox"
                checked={ids.includes(t.id)}
                onChange={(e) =>
                  pick(e.target.checked ? [...ids, t.id] : ids.filter((id) => id !== t.id))
                }
              />
              <TagMark name={t.name} />
              {t.name}
              <small>
                {docs.filter((n) => n.tags.includes(t.name)).length}/{docs.length}
              </small>
            </label>
          ))}
          {!filtered.length && <small>No matching tags.</small>}
        </div>
        <Pages total={filtered.length} page={page} go={go} />
        <small aria-live="polite">
          {ids.length
            ? active
                .filter((t) => ids.includes(t.id))
                .map((t) => t.name)
                .join(', ')
            : 'Choose tags to ' + mode}
        </small>
      </>
    )
  } else if (tag && group) {
    body = (
      <>
        <b>{tag.name}</b>
        <small>
          {group.totalNotes} notes · {tag.documents.length - group.totalNotes} journal entries,
          including Archive and Trash
        </small>
        {title === 'Merge tags' ? (
          <>
            <label>
              Merge into
              <select value={target} onChange={(e) => choose(e.target.value)}>
                <option value="">Select destination</option>
                {active
                  .filter((t) => t.id !== tag.id)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
              </select>
            </label>
            {active.length < 2 && <small>Create another tag before merging.</small>}
            {destination && (
              <span>
                {destination.documents.length} existing links ·{' '}
                {tag.documents.filter((id) => !destinationDocs.has(id)).length} new links
              </span>
            )}
            <span>
              This permanently removes the source tag and keeps the destination and all documents.
              Shared links appear once. A merge cannot be undone.
            </span>
          </>
        ) : tag.deleted ? (
          'Restore the tag and its original links. Existing tags stay in place.'
        ) : (
          'Remove this tag from all documents. Your writing stays intact. Restore the tag and its links from Deleted tags.'
        )}
      </>
    )
  }
  return (
    <Modal title={creating ? 'New tag' : title} busy={pending} close={cancel}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        {body}
        {error && <small role="alert">{error}</small>}
        <div className="tag-line justify-end">
          <Button onClick={cancel}>Cancel</Button>
          {!menu && (
            <Button
              type="submit"
              className={title === 'Delete tag' ? 'tag-danger' : 'tag-primary'}
              disabled={
                pending ||
                (!edit &&
                  ((title === 'Merge tags' && !target) || (title === 'Assign tags' && !ids.length)))
              }
            >
              {pending
                ? 'Saving…'
                : edit
                  ? tag
                    ? 'Save changes'
                    : 'Create tag'
                  : title === 'Assign tags'
                    ? mode === 'add'
                      ? 'Add to selected'
                      : 'Remove from selected'
                    : title}
            </Button>
          )}
        </div>
      </form>
    </Modal>
  )
}
