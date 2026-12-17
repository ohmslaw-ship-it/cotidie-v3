import { More } from '../tags/Controls'
import { Chips, SymbolFor } from './Details'
import { links, stamp, type Row, type Tab } from './model'

export function Rows({
  visible,
  tab,
  item,
  selected,
  check,
  preview,
  menu,
}: {
  visible: Row[]
  tab: Tab
  item?: Row
  selected: string[]
  check: (ids: string[]) => void
  preview: (row: Row) => void
  menu: (row: Row) => void
}) {
  const tags = tab === 'Deleted Tags'
  const archived = tab === 'Archived'
  return (
    <div className="card recovery-list">
      {visible.map((r) => (
        <div className="recovery-row" key={r.id} data-current={r === item}>
          <input
            type="checkbox"
            aria-label={'Select ' + r.title}
            checked={selected.includes(r.id)}
            onChange={(e) =>
              check(e.target.checked ? [...selected, r.id] : selected.filter((id) => id !== r.id))
            }
          />
          <button
            className="recovery-preview"
            aria-pressed={item === r}
            data-id={r.id}
            onClick={() => preview(r)}
          >
            <SymbolFor row={r} />
            <span className="min-w-0">
              <b className="block truncate">{r.title}</b>
              <span className="preview block truncate">
                {r.text.slice(0, 240) || (tags ? 'No description' : 'No text to preview')}
              </span>
              <span className="tag-line">
                <small>{r.tag ? links(r.tag) : r.kind}</small>
                {r.note && (
                  <>
                    <Chips names={r.note.tags.slice(0, 2)} />
                    {r.note.tags.length > 2 && <small>+{r.note.tags.length - 2}</small>}
                  </>
                )}
              </span>
            </span>
            <small>
              {archived ? 'Archived' : 'Deleted'} {stamp(r.time)}
              {tab === 'Trash' && <span className="block">Created {stamp(r.note!.created)}</span>}
            </small>
          </button>
          <More name={r.title} show={() => menu(r)} />
        </div>
      ))}
    </div>
  )
}
