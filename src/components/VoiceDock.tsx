import { Keyboard, Mic, MicOff, Square, X } from 'lucide-react'

export type VState = 'off' | 'idle' | 'listening' | 'thinking' | 'speaking'

const LABELS: Record<Exclude<VState, 'off'>, { hi: string; en: string; color: string }> = {
  listening: { hi: 'सुन रहा हूँ…', en: 'Listening', color: '#2af5ff' },
  thinking: { hi: 'सोच रहा हूँ…', en: 'Thinking', color: '#a466ff' },
  speaking: { hi: 'बोल रहा हूँ…', en: 'Speaking', color: '#ff3dbe' },
  idle: { hi: 'माइक बंद है', en: 'Mic muted · tap orb to talk', color: '#8a8aa8' },
}

type Props = {
  state: Exclude<VState, 'off'>
  muted: boolean
  interim: string
  voiceName: string
  onOrb: () => void
  onToggleMute: () => void
  onInterrupt: () => void
  onClose: () => void
}

export function VoiceDock({ state, muted, interim, voiceName, onOrb, onToggleMute, onInterrupt, onClose }: Props) {
  const l = LABELS[state]
  const canInterrupt = state === 'speaking' || state === 'thinking'
  return (
    <div className="mx-auto w-full max-w-3xl px-3 sm:px-5 fade-in">
      <div className="glass-strong relative overflow-hidden rounded-[32px] px-5 pb-5 pt-6 shadow-[0_-10px_60px_-20px_rgba(164,102,255,.5)]">
        <div className="pointer-events-none absolute inset-x-0 -top-20 h-40 bg-[radial-gradient(ellipse_at_center,rgba(42,245,255,.18),transparent_70%)]" />

        <div className="relative flex flex-col items-center">
          <button
            onClick={onOrb}
            aria-label={state === 'listening' ? 'Done speaking' : state === 'idle' ? 'Start listening' : 'Interrupt and talk'}
            className="relative grid h-36 w-36 place-items-center rounded-full outline-none"
          >
            <div className="orb h-28 w-28" data-state={state} />
            {state === 'idle' && <MicOff className="absolute h-8 w-8 text-white/80" />}
          </button>

          <div className="mt-4 flex items-center gap-2" aria-live="polite">
            <span className="h-2 w-2 rounded-full" style={{ background: l.color, boxShadow: `0 0 10px ${l.color}` }} />
            <span className="font-hindi text-base font-semibold">{l.hi}</span>
            <span className="text-sm text-white/50">{l.en}</span>
            {state === 'speaking' && (
              <span className="wave ml-1 flex h-6 items-center">
                <span /><span /><span /><span /><span />
              </span>
            )}
          </div>

          <p className="mt-2 line-clamp-2 min-h-[2.6em] max-w-md px-2 text-center text-[15px] text-white/80">
            {state === 'listening'
              ? interim || <span className="text-white/40">Boliye… speak now</span>
              : state === 'speaking'
                ? <span className="text-white/45">Tap the orb to interrupt · Voice: {voiceName}</span>
                : state === 'thinking'
                  ? <span className="text-white/45">{interim || 'Ek second…'}</span>
                  : <span className="text-white/40">Tap the orb or unmute to talk again</span>}
          </p>

          <div className="mt-4 flex w-full items-center justify-between">
            <button onClick={onClose} aria-label="Switch to keyboard" className="grid h-12 w-12 place-items-center rounded-full bg-white/8 text-white/80 transition hover:bg-white/15 active:scale-90">
              <Keyboard className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3">
              <button
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
                className={`flex h-12 items-center gap-2 rounded-full px-5 text-sm font-semibold transition active:scale-95 ${
                  muted ? 'bg-[#ff3dbe]/20 text-[#ff8ad8] ring-1 ring-[#ff3dbe]/50' : 'bg-white/10 text-white hover:bg-white/15'
                }`}
              >
                {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                {muted ? 'Unmute' : 'Mute'}
              </button>
              {canInterrupt && (
                <button onClick={onInterrupt} aria-label="Stop AI" className="grid h-12 w-12 place-items-center rounded-full bg-white text-black transition active:scale-90">
                  <Square className="h-4 w-4 fill-current" />
                </button>
              )}
            </div>

            <button onClick={onClose} aria-label="End voice mode" className="grid h-12 w-12 place-items-center rounded-full bg-[#ff3dbe]/15 text-[#ff8ad8] transition hover:bg-[#ff3dbe]/25 active:scale-90">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
