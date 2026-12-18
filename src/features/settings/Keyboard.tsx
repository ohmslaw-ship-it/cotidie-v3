import { useState } from 'react'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui'
import { settings, usePrefs } from './store'
import {
  fixedCommands,
  actions,
  allowed,
  chord,
  commands,
  shortcuts,
  type Command,
} from './shortcuts'
import type { Run } from './Controls'
export function Keyboard({ run }: { run: Run }) {
  const { keys } = usePrefs()
  const [query, search] = useState('')
  const [record, set] = useState<Command>()
  const [error, warn] = useState('')
  const [pending, show] = useState('')
  const filtered = actions.filter((a) =>
    [...commands[a], keys[a]].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  )
  const fixed = fixedCommands.filter((row) =>
    row.join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  )
  function propose(id: Command, key: string) {
    set(id)
    show(key)
    const conflict = actions.find((a) => a !== id && key && keys[a] === key)
    warn(
      conflict
        ? 'Already assigned to ' +
            commands[conflict][0] +
            '. Choose another combination or cancel and clear that binding first.'
        : '',
    )
  }
  function save(id: Command, key: string) {
    run(() => settings.update({ keys: { ...settings.snapshot().keys, [id]: key } }))
    set(undefined)
  }
  return (
    <>
      <input
        type="search"
        className="field"
        aria-label="Search shortcuts"
        placeholder="Search by action, scope or binding"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <section className="card options">
        {filtered.map((a) => (
          <div key={a} className="setting">
            <span>
              <b>{commands[a][0]}</b>
              <small>
                {commands[a][2]} · {commands[a][3]} · Default {shortcuts[a]}
              </small>
            </span>
            <div className="key-actions">
              <Button
                aria-label={'Record ' + commands[a][0]}
                aria-description={'Current binding ' + (keys[a] || 'None')}
                onClick={() => propose(a, '')}
              >
                {keys[a] || 'Assign'}
              </Button>
              <Button
                aria-label={'Clear ' + commands[a][0]}
                onClick={() => save(a, '')}
                disabled={!keys[a]}
              >
                Clear
              </Button>
              <Button
                aria-label={'Restore ' + commands[a][0]}
                onClick={() => propose(a, shortcuts[a])}
                disabled={keys[a] === shortcuts[a]}
              >
                Restore
              </Button>
            </div>
          </div>
        ))}
        {fixed.map(([name, key, group, scope]) => (
          <div key={name} className="setting">
            <span>
              <b>{name}</b>
              <small>
                {group} · {scope} · Default {key}
              </small>
            </span>
            <span className="text-right">{key} · Fixed</span>
          </div>
        ))}
        {!filtered.length && !fixed.length && <p>No shortcuts match.</p>}
      </section>
      <p>
        These shortcuts work inside cotidie. Escape closes dialogs and exits focus mode. Editor
        shortcuts such as Ctrl+B for bold stay available in text fields.
      </p>
      {record && (
        <Modal title={'Change ' + commands[record][0]} close={() => set(undefined)}>
          <p>
            Press a shortcut here. Try Ctrl+M or Ctrl+F2 through Ctrl+F12. Editing and system keys
            are reserved.
          </p>
          <input
            className="field"
            aria-label="Record shortcut"
            readOnly
            value={pending}
            placeholder="Press a combination"
            onKeyDown={(e) => {
              if (
                ['Tab', 'Escape', 'Control', 'Shift', 'Alt', 'Meta'].includes(e.key) ||
                e.nativeEvent.isComposing
              )
                return
              e.preventDefault()
              e.stopPropagation()
              const key = chord(e.nativeEvent)
              if (
                !allowed(key) ||
                (key === 'Ctrl+B' && record !== 'sidebar' && keys.sidebar !== 'Ctrl+B')
              ) {
                show('')
                warn('Reserved or unsupported. Try a different combination.')
                return
              }
              propose(record, key)
            }}
          />
          {error && <p role="alert">{error}</p>}
          <Button onClick={() => set(undefined)}>Cancel</Button>{' '}
          <Button disabled={!pending || !!error} onClick={() => save(record, pending)}>
            Assign
          </Button>
        </Modal>
      )}
    </>
  )
}
