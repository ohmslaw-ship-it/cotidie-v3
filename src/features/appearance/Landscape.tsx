import { useSyncExternalStore } from 'react'
import type { Route } from '../../app/routes'
import { appearance } from './engine'
import { themes } from './model'

export function Landscape({ route }: { route: Route | 'Search' }) {
  const { prefs, active, previous } = useSyncExternalStore(
    appearance.subscribe,
    appearance.snapshot,
  )
  if (!prefs.artwork) return null
  const level = route === 'Home' ? 'immersive' : route === 'Journal' ? 'moderate' : 'subtle'
  return (
    <div className="landscapes" data-level={level} aria-hidden="true">
      {(previous ? [previous, active] : [active]).map((theme) => (
        <div className="scenery" key={theme}>
          <img
            alt=""
            data-scene={theme}
            data-visible={theme === active}
            src={themes[theme].image}
            onError={(event) => {
              event.currentTarget.hidden = true
            }}
          />
        </div>
      ))}
    </div>
  )
}
