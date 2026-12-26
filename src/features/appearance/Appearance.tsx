import { useState, useSyncExternalStore } from 'react'
import { isTauri } from '@tauri-apps/api/core'
import { Check, Clock3, Monitor, Moon, RotateCcw } from 'lucide-react'
import { Button } from '../../components/ui'
import { appearance } from './engine'
import { defaults, order, themes, time, validSchedule, type Preferences } from './model'

const modes = [
  ['adaptive', 'Adaptive Atmosphere', 'Change with your local time.', Clock3],
  ['fixed', 'Fixed Theme', 'Keep one atmosphere all day.', Moon],
  [
    'system',
    'Follow System',
    'Quiet Sage in light mode and Lunar Stillness in dark mode.',
    Monitor,
  ],
] as const

function parseTime(value: string) {
  return value ? Number(value.slice(0, 2)) * 60 + Number(value.slice(3)) : NaN
}
function Schedule({ starts }: { starts: Preferences['starts'] }) {
  const [draft, setDraft] = useState(() => starts.map(time))
  const minutes = draft.map(parseTime)
  const valid = validSchedule(minutes)
  function update(values: string[]) {
    setDraft(values)
    const times = values.map(parseTime)
    if (validSchedule(times)) appearance.change({ starts: times })
  }
  return (
    <section className="card schedule">
      <div className="schedule-heading">
        <h2>Daily schedule</h2>
        <Button onClick={() => update(defaults.starts.map(time))}>
          <RotateCcw />
          Reset schedule
        </Button>
      </div>
      <div className="periods">
        {order.map((id, i) => {
          const end = (i + 1) % order.length
          return (
            <label key={id}>
              <b>{themes[id].name}</b>
              <input
                type="time"
                aria-label={themes[id].name + ' start'}
                required
                value={draft[i]}
                aria-invalid={!valid}
                onChange={(e) =>
                  update(draft.map((v, index) => (index === i ? e.target.value : v)))
                }
              />
              <small>
                {valid
                  ? 'Until ' + draft[end] + (minutes[end]! < minutes[i]! ? ' tomorrow' : '')
                  : '—'}
              </small>
            </label>
          )
        })}
      </div>
      {!valid && (
        <p role="alert">
          Use four different times in the order shown, crossing midnight once. Your last valid
          schedule is still active.
        </p>
      )}
    </section>
  )
}

export function Appearance() {
  const { prefs, active, reduced, error } = useSyncExternalStore(
    appearance.subscribe,
    appearance.snapshot,
  )
  const next = (order.indexOf(active) + 1) % order.length
  return (
    <section className="appearance" aria-labelledby="appearance-title">
      <header>
        <h1 id="appearance-title">Appearance</h1>
        <p role="status">
          {themes[active].name} is active
          {prefs.mode === 'adaptive'
            ? ' · ' + themes[order[next]!].name + ' at ' + time(prefs.starts[next]!)
            : ''}
        </p>
      </header>
      {error && (
        <p role="alert">
          Couldn’t save appearance. <Button onClick={() => appearance.change({})}>Retry</Button>
        </p>
      )}
      <fieldset className="modes">
        <legend className="sr-only">Appearance mode</legend>
        {modes.map(([mode, name, description, Icon]) => (
          <label key={mode}>
            <Icon />
            <span>
              <b>{name}</b>
              <small>{description}</small>
            </span>
            <input
              type="radio"
              name="mode"
              value={mode}
              checked={prefs.mode === mode}
              onChange={() => appearance.change({ mode })}
            />
          </label>
        ))}
      </fieldset>
      <section>
        <h2>Themes</h2>
        <p>Choose a landscape to switch to Fixed Theme.</p>
        <div className="previews">
          {order.map((id) => (
            <button
              key={id}
              data-theme={id}
              aria-pressed={prefs.mode === 'fixed' && prefs.fixed === id}
              aria-current={active === id ? 'true' : undefined}
              onClick={() => appearance.change({ mode: 'fixed', fixed: id })}
            >
              <img src={themes[id].image} alt="" />
              <span>
                <b>{themes[id].name}</b>
                <i aria-hidden="true" />
                {active === id && <Check aria-label="Active" />}
              </span>
            </button>
          ))}
        </div>
      </section>
      {prefs.mode === 'adaptive' && <Schedule starts={prefs.starts} />}
      <section className="card options">
        <label>
          <span>
            <b>Smooth theme transitions</b>
            {reduced && <small>Paused while reduced motion is on.</small>}
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={prefs.smooth}
            onChange={(e) => appearance.change({ smooth: e.target.checked })}
          />
        </label>
        <label>
          <b>Show landscape across workspaces</b>
          <input
            type="checkbox"
            role="switch"
            checked={prefs.artwork}
            onChange={(e) => appearance.change({ artwork: e.target.checked })}
          />
        </label>
      </section>
      {!isTauri() && <small>Browser preview · Changes last until you reload.</small>}
    </section>
  )
}
