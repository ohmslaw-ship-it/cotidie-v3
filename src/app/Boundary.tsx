import { Component, type ReactNode } from 'react'
import { Button } from '../components/ui'

export class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <section className="card" role="alert">
        <h2>Could not display this workspace</h2>
        <p>Keep this window open. Retry uses your current session, including pending edits.</p>
        <Button autoFocus onClick={() => this.setState({ failed: false })}>
          Retry workspace
        </Button>
      </section>
    ) : (
      this.props.children
    )
  }
}
