import { useState } from 'react'
import { Eye, RotateCcw, Trash2 } from 'lucide-react'
import { Button } from '../../components/ui'
import { Modal } from '../../components/ui/Modal'
import { displayName, findName, nameError, type Tag } from '../tags/tags'
import type { Row } from './model'

type Operation = 'restore' | 'trash' | 'purge'
export type Request = { rows: Row[]; action: Operation | 'menu' | 'rename' }
export type Run = (rows: Row[], action: Operation, name?: string) => void

export function Actions({ rows, run, archived }: { rows: Row[]; run: Run; archived: boolean }) {
  return (
    <>
      <Button className="tag-primary" onClick={() => run(rows, 'restore')}>
        <RotateCcw />
        Restore
      </Button>
      <Button className="danger" onClick={() => run(rows, archived ? 'trash' : 'purge')}>
        <Trash2 />
        {archived ? 'Move to Trash' : 'Delete Permanently'}
      </Button>
    </>
  )
}

export function Dialogs({
  request,
  run,
  ask,
  preview,
  close,
  busy,
  tags,
  all,
}: {
  request: Request
  run: Run
  ask: Run
  preview: (r: Row) => void
  close: () => void
  busy: boolean
  tags: Tag[]
  all: number
}) {
  const { rows, action } = request
  const first = rows[0]!
  const [value, set] = useState('')
  if (action === 'menu')
    return (
      <Modal title="Item actions" close={close} busy={busy}>
        <p>{first.title}</p>
        <div className="flex flex-col gap-2">
          <Button
            onClick={() => {
              close()
              preview(first)
            }}
          >
            <Eye />
            Preview
          </Button>
          <Actions rows={rows} run={ask} archived={first.note?.status === 'archived'} />
        </div>
      </Modal>
    )
  if (action === 'rename') {
    const clean = displayName(value)
    const error =
      nameError(clean) ?? (findName(tags, clean) ? 'This name is already in use.' : undefined)
    return (
      <Modal title="Resolve tag conflict" close={close} busy={busy}>
        <p>
          Another tag uses “{first.title}”. Restore this tag under a new name to keep both tags and
          their links separate.
        </p>
        <label>
          New tag name
          <input maxLength={60} value={value} onChange={(e) => set(e.target.value)} />
        </label>
        {value && error && <p role="alert">{error}</p>}
        <div className="tag-line justify-end mt-4">
          <Button onClick={close}>Cancel</Button>
          <Button
            className="tag-primary"
            disabled={!!error}
            onClick={() => run(rows, 'restore', clean)}
          >
            Restore as new name
          </Button>
        </div>
      </Modal>
    )
  }
  const strong = rows.length >= 10 || (!first.tag && rows.length === all)
  return (
    <Modal title="Delete permanently?" close={close} busy={busy}>
      <p>
        <b>
          {rows.length === 1
            ? first.kind + ' “' + first.title + '”'
            : rows.length + (first.tag ? ' selected tags' : ' selected documents')}
        </b>
      </p>
      <p>
        {first.tag
          ? 'Linked documents will be kept. '
          : 'The writing and its embedded files will be removed. '}
        Recovery through cotidie will no longer be possible.
      </p>
      {strong && (
        <label>
          Type DELETE to confirm
          <input autoComplete="off" value={value} onChange={(e) => set(e.target.value)} />
        </label>
      )}
      <div className="tag-line justify-end mt-4">
        <Button onClick={close}>Cancel</Button>
        <Button
          disabled={strong && value !== 'DELETE'}
          className="tag-danger"
          onClick={() => run(rows, 'purge')}
        >
          <Trash2 />
          Delete Permanently
        </Button>
      </div>
    </Modal>
  )
}
