import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './styles/base.css'
import { App } from './app/App'
import { Button } from './components/ui'
import { loadWorkspace } from './repositories/workspace'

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
root.render(<main role="status">Opening workspace…</main>)
loadWorkspace()
  .then((data) =>
    root.render(
      <StrictMode>
        <Boundary>
          <App data={data} />
        </Boundary>
      </StrictMode>,
    ),
  )
  .catch((error: unknown) =>
    root.render(
      <Failure message={typeof error === 'string' ? error : 'Could not load workspace.'} />,
    ),
  )
