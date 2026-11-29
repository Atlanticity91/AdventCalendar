import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

/**
 * The last line of defence, above the whole app.
 *
 * Without it, any render or effect error unmounts the entire tree and leaves the
 * flat night-blue background — indistinguishable from "nothing loaded", and with
 * no clue what went wrong. A broken sound effect did exactly that at the
 * countdown reveal (see lib/audio.ts), so the fix is twofold: stop audio from
 * throwing, and make sure nothing else can ever silently produce a blank page.
 */
export class AppBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('The calendar crashed.', error, info)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    return (
      <div className="boot boot-error">
        <div className="boot-card">
          <p className="boot-title">The calendar could not be drawn.</p>
          <p className="boot-detail">{error.message || String(error)}</p>
          <button type="button" className="boot-reload" onClick={() => window.location.reload()}>
            Reload
          </button>
          <p className="boot-detail">
            Reloading usually helps. If it keeps happening, the details above are the clue.
          </p>
        </div>
      </div>
    )
  }
}
