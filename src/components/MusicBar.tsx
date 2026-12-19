import { ExternalLink, Loader2, Music2, Pause, Play, SkipForward, X } from 'lucide-react'
import { YT_HOST_ID, type MusicState } from '@/lib/music'

type Props = {
  state: MusicState
  onToggle: () => void
  onNext: () => void
  onStop: () => void
}

/** Always mounted so the YouTube player keeps its iframe; hidden while nothing is playing. */
export function MusicBar({ state, onToggle, onNext, onStop }: Props) {
  const { status, track, queue, index } = state
  const visible = status !== 'idle' && status !== 'error'
  const yt = track?.source === 'youtube'
  const fullLink = track
    ? yt
      ? track.link
      : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${track.title} ${track.artist}`)}`
    : undefined

  return (
    <div className={visible ? 'mx-auto mb-2 w-full max-w-3xl px-3 sm:px-5 fade-in' : 'hidden'} aria-hidden={!visible}>
      <div className="glass-strong flex items-center gap-3 rounded-[22px] p-2 pr-2.5 shadow-[0_8px_30px_-12px_rgba(255,61,190,.45)]">
        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-2xl bg-white/10" style={yt ? { width: 86 } : undefined}>
          <div id={YT_HOST_ID} className={yt ? 'absolute inset-0 [&_iframe]:h-full [&_iframe]:w-full' : 'hidden'} />
          {!yt &&
            (track?.artwork ? (
              <img src={track.artwork} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="grid h-full w-full place-items-center">
                <Music2 className="h-5 w-5 text-white/60" />
              </div>
            ))}
          {status === 'playing' && !yt && (
            <span className="wave absolute inset-x-0 bottom-1 flex h-4 items-center justify-center">
              <span /><span /><span /><span />
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="truncate text-[14px] font-semibold leading-tight">
            {track ? track.title : status === 'loading' ? `Searching “${state.query}”…` : ''}
          </div>
          <div className="truncate text-[12px] text-white/55">
            {track ? (
              <>
                {track.artist}
                {!yt && <span className="ml-1.5 rounded-full bg-white/10 px-1.5 py-px text-[10px] text-white/60">30s preview</span>}
                {queue.length > 1 && <span className="ml-1.5 text-white/35">{index + 1}/{queue.length}</span>}
              </>
            ) : (
              'Music'
            )}
          </div>
          {state.blocked && <div className="text-[11px] text-[#ff8ad8]">Tap ▶ to start the music</div>}
        </div>

        {fullLink && (
          <a
            href={fullLink}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open full song"
            title={yt ? 'Open on YouTube' : 'Full song on YouTube'}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white/70 transition hover:bg-white/10 active:scale-90"
          >
            <ExternalLink className="h-[18px] w-[18px]" />
          </a>
        )}
        <button
          onClick={onToggle}
          disabled={status === 'loading' && !state.blocked}
          aria-label={status === 'playing' ? 'Pause music' : 'Play music'}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-black transition active:scale-90 disabled:opacity-60"
        >
          {status === 'loading' && !state.blocked ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : status === 'playing' ? (
            <Pause className="h-5 w-5 fill-current" />
          ) : (
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          )}
        </button>
        {queue.length > 1 && (
          <button onClick={onNext} aria-label="Next song" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white/80 transition hover:bg-white/10 active:scale-90">
            <SkipForward className="h-5 w-5" />
          </button>
        )}
        <button onClick={onStop} aria-label="Stop music" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white/60 transition hover:bg-white/10 active:scale-90">
          <X className="h-5 w-5" />
        </button>
      </div>
    </div>
  )
}
