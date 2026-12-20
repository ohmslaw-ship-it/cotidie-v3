import { useState } from 'react'
import { Button } from './index'

const size = 100
export function usePages<T extends { id: string }>(rows: T[], selected?: string, filter = '') {
  const [current, change] = useState({
    requested: 0,
    selected: undefined as string | undefined,
    filter,
  })
  const set = (requested: number) => change({ requested, selected, filter })
  const total = Math.ceil(rows.length / size)
  const page = Math.max(0, Math.min(current.requested, total - 1))
  if (current.filter !== filter || selected !== current.selected) {
    const index = selected ? rows.findIndex((n) => n.id === selected) : -1
    set(current.filter !== filter ? 0 : index >= 0 ? Math.floor(index / size) : page)
  }
  return {
    page,
    rows: rows.slice(page * size, (page + 1) * size),
    controls: total > 1 && (
      <div className="flex items-center justify-between">
        <Button disabled={!page} onClick={() => set(page - 1)}>
          Previous
        </Button>
        <small role="status">
          {page + 1} / {total}
        </small>
        <Button disabled={page + 1 >= total} onClick={() => set(page + 1)}>
          Next
        </Button>
      </div>
    ),
  }
}
