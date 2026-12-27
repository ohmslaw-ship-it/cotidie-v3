import { StrictMode, type ReactNode } from 'react'
import { WindowControls } from './components/layout/WindowControls'
import { initCaption } from './repositories/caption'
import { Boundary } from './app/Boundary'
import { startupMessage } from './app/startup'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/inter/wght-italic.css'
import '@fontsource-variable/newsreader'
import '@fontsource-variable/newsreader/wght-italic.css'
import '@fontsource-variable/source-serif-4'
import '@fontsource-variable/source-serif-4/wght-italic.css'
import './styles/base.css'
import { settings } from './features/settings/store'
import { href } from './app/routes'
import { Session } from './features/notes/session'
import { App } from './app/App'
import { Button } from './components/ui'
import { initializeStorage, loadWorkspace } from './repositories/workspace'

import { readAppearance, syncWindow } from './repositories/appearance'
import { appearance } from './features/appearance/engine'
import { recover } from './features/appearance/model'

function Failure({ message }: { message: string }) {
  return (
    <main role="alert">
      <h1>Unable to open cotidie</h1>
      <p>{message}</p>
      <Button onClick={() => location.reload()}>Retry</Button>
    </main>
  )
}
const root = createRoot(document.getElementById('root')!)
async function open() {
  let integrated = false
  function render(content: ReactNode) {
    root.render(
      <>
        {content}
        {integrated && <WindowControls />}
      </>,
    )
  }
  try {
    integrated = await initCaption()
    if (integrated) document.documentElement.dataset.caption = ''
    await initializeStorage()
    const [saved] = await Promise.all([readAppearance(), settings.load()])
    const prefs = recover(saved)
    const stop = appearance.start(prefs)
    if (import.meta.hot) import.meta.hot.dispose(stop)
    render(<main role="status">Unlocking writing and checking tag links…</main>)
    await syncWindow(appearance.snapshot().active, prefs.mode === 'system', true)
    const data = await loadWorkspace()
    const session = new Session(data)
    const p = settings.snapshot()
    const route = p.startup === 'Last used workspace' ? p.last : p.startup
    if (!location.hash) {
      history.replaceState(null, '', href(route))
      if (
        route === 'Notes' &&
        p.remember &&
        data.notes?.some((n) => n.id === p.noteId && n.status === 'active' && !n.journal)
      )
        await session.run(() => session.open(p.noteId))
    }
    render(
      <StrictMode>
        <Boundary>
          <App
            store={session}
            data={{
              items: [],
              sample: data.sample,
              name: data.name,
              preferences: data.preferences,
            }}
          />
        </Boundary>
      </StrictMode>,
    )
  } catch (error) {
    render(<Failure message={startupMessage(error)} />)

    const { active, prefs } = appearance.snapshot()
    document.documentElement.dataset.theme = active
    await syncWindow(active, prefs.mode === 'system', true)
  }
}
void open()
