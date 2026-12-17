import { useSyncExternalStore } from 'react'
import { appearance } from '../appearance/engine'
import { order, themes } from '../appearance/model'

export function Landscape() {
  const { prefs, active } = useSyncExternalStore(appearance.subscribe, appearance.snapshot)
  if (!prefs.artwork) return null
  return (
    <div className="landscapes" aria-hidden="true">
      {order.map((id) => (
        <img
          key={id}
          alt=""
          data-scene={id}
          data-visible={active === id}
          fetchPriority={active === id ? 'high' : 'low'}
          src={themes[id].image}
        />
      ))}
    </div>
  )
}
