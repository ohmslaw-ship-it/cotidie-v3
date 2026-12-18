import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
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
class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <Failure message="An unexpected interface error occurred." />
    ) : (
      this.props.children
    )
  }
}
const root = createRoot(document.getElementById('root')!)
async function open() {
  try {
    await initializeStorage()
    const [saved] = await Promise.all([readAppearance(), settings.load()])
    const prefs = recover(saved)
    const stop = appearance.start(prefs)
    if (import.meta.hot) import.meta.hot.dispose(stop)
    root.render(<main role="status">Opening workspace…</main>)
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
    root.render(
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
    root.render(
      <Failure message={typeof error === 'string' ? error : 'Could not load workspace.'} />,
    )

    const { active, prefs } = appearance.snapshot()
    document.documentElement.dataset.theme = active
    await syncWindow(active, prefs.mode === 'system', true)
  }
}
void open()
