import { Component, type ReactNode } from 'react'

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false }
  static getDerivedStateFromError() {
    return { error: true }
  }
  componentDidCatch(err: unknown) {
    console.error('Zenvo crashed', err)
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-4 p-8 text-center">
        <div className="text-5xl">⚡</div>
        <h2 className="text-xl font-semibold">कुछ गड़बड़ हो गई — Something went wrong</h2>
        <p className="max-w-sm text-sm text-white/60">Please reload the app. If it keeps happening, reset the saved app data.</p>
        <div className="flex gap-3">
          <button className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black" onClick={() => location.reload()}>
            Reload
          </button>
          <button
            className="rounded-full border border-white/20 px-5 py-2.5 text-sm"
            onClick={() => {
              try {
                Object.keys(localStorage)
                  .filter((k) => k.startsWith('zenvo.'))
                  .forEach((k) => localStorage.removeItem(k))
              } catch {}
              location.reload()
            }}
          >
            Reset data
          </button>
        </div>
      </div>
    )
  }
}
