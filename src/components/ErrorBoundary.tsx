import { Component, type ErrorInfo, type ReactNode } from 'react'

type Props = { children: ReactNode }
type State = { error: Error | null }

/**
 * Catches a crash anywhere in the app and shows a message with a way out,
 * instead of leaving a blank white screen.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('PetTrack crashed:', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children

    return (
      <div className="mx-auto flex h-full max-w-md flex-col justify-center bg-surface px-6">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="mt-2 text-slate-600">
          PetTrack hit a problem showing this screen. Your data is safe.
        </p>
        <p
          role="alert"
          className="mt-3 rounded-lg bg-red-50 p-3 text-sm break-words text-red-800"
        >
          {this.state.error.message || 'Unknown error'}
        </p>
        <button
          type="button"
          onClick={() => window.location.assign('/')}
          className="mt-4 min-h-12 rounded-lg bg-teal-700 px-4 font-semibold text-white"
        >
          Reload PetTrack
        </button>
      </div>
    )
  }
}
