import { useState, useRef, type ReactNode } from 'react'
import { Button } from '../../components/ui'
import { registry, defaults, type Key, type Prefs } from './model'
import { settings, usePrefs } from './store'
import { Modal } from '../../components/ui/Modal'
export type Run = (task: () => Promise<void>) => void
export function Row({
  title,
  detail,
  children,
}: {
  title: string
  detail?: string
  children: ReactNode
}) {
  return (
    <label className="setting">
      <span>
        <b>{title}</b>
        {detail && <small>{detail}</small>}
      </span>
      {children}
    </label>
  )
}
export function Switch({
  value,
  change,
  disabled = false,
}: {
  value: boolean
  change: (on: boolean) => void
  disabled?: boolean
}) {
  return (
    <input
      type="checkbox"
      role="switch"
      checked={value}
      disabled={disabled}
      onChange={(e) => change(e.target.checked)}
    />
  )
}
export function Field({
  id,
  title,
  detail,
  run,
  disabled,
}: {
  id: Key
  title: string
  detail?: string
  run: Run
  disabled?: boolean
}) {
  const prefs = usePrefs()
  const spec = registry[id],
    value = prefs[id]
  const latest = useRef(0)
  function set(v: string | number | boolean) {
    const ticket = ++latest.current
    run(async () => {
      if (ticket === latest.current) await settings.update({ [id]: v } as Partial<Prefs>)
    })
  }
  if (typeof value === 'number')
    return (
      <div className="setting">
        <label>
          <b>{title}</b> · {value}
          {id === 'scale' ? '%' : ' px'}
          <input
            type="range"
            min={id === 'scale' ? 85 : 12}
            max={id === 'scale' ? 125 : 28}
            step={id === 'scale' ? 5 : 1}
            aria-label={title}
            value={value}
            onChange={(e) => set(Number(e.target.value))}
          />
        </label>
        <Button onClick={() => set(defaults[id] as number)}>Reset</Button>
      </div>
    )
  return (
    <Row title={title} detail={detail}>
      {typeof value === 'boolean' ? (
        <Switch disabled={disabled} value={value} change={set} />
      ) : 'values' in spec ? (
        <select value={String(value)} onChange={(e) => set(e.target.value)}>
          {spec.values.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      ) : (
        <input
          type="time"
          disabled={disabled}
          value={String(value)}
          onChange={(e) => {
            if (e.target.value) set(e.target.value)
          }}
        />
      )}
    </Row>
  )
}
export function Name({ run }: { run: Run }) {
  const { name } = usePrefs()
  const [draft, set] = useState(name)
  return (
    <form
      className="setting"
      onSubmit={(e) => {
        e.preventDefault()
        run(() => settings.update({ name: draft.trim() }))
      }}
    >
      <label htmlFor="display-name">
        <b>Display name</b>
        <small>Optional greeting on Home</small>
      </label>
      <div className="flex gap-2">
        <input
          id="display-name"
          aria-label="Display name"
          placeholder="No name"
          maxLength={48}
          value={draft}
          onChange={(e) => set(e.target.value)}
        />
        <Button type="submit" disabled={name === draft.trim()}>
          Apply
        </Button>
      </div>
    </form>
  )
}
export function Confirm({
  title,
  children,
  action,
  accept,
  cancel,
  typed = false,
}: {
  title: string
  children: ReactNode
  action: string
  accept: (typed: boolean) => void
  cancel: () => void
  typed?: boolean
}) {
  const [value, set] = useState('')
  return (
    <Modal title={title} close={cancel}>
      <p>{children}</p>
      {typed && (
        <label>
          Type DELETE to confirm
          <input className="field" value={value} onChange={(e) => set(e.target.value)} />
        </label>
      )}
      <div className="flex gap-2 flex-wrap">
        <Button onClick={cancel}>Cancel</Button>
        <Button
          className={typed ? 'tag-danger' : 'tag-primary'}
          disabled={typed && value !== 'DELETE'}
          onClick={() => accept(value === 'DELETE')}
        >
          {action}
        </Button>
      </div>
    </Modal>
  )
}
