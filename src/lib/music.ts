import { getSilentUrl } from './speaker'

export type Track = {
  id: string
  source: 'youtube' | 'preview'
  title: string
  artist: string
  artwork?: string
  url?: string
  link?: string
}

export type MusicStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error'

export type MusicState = {
  status: MusicStatus
  track: Track | null
  queue: Track[]
  index: number
  query: string
  /** the browser blocked autoplay; the user has to tap play */
  blocked: boolean
}

export const YT_HOST_ID = 'zenvo-yt-host'
const IDLE: MusicState = { status: 'idle', track: null, queue: [], index: -1, query: '', blocked: false }
const DUCK_VOLUME = 0.15

let ytApi: Promise<any> | null = null
function loadYouTubeApi(): Promise<any> {
  const w = window as any
  if (w.YT?.Player) return Promise.resolve(w.YT)
  if (ytApi) return ytApi
  ytApi = new Promise((resolve, reject) => {
    const prev = w.onYouTubeIframeAPIReady
    w.onYouTubeIframeAPIReady = () => {
      prev?.()
      resolve(w.YT)
    }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.async = true
    s.onerror = () => {
      ytApi = null
      reject(new Error('YouTube failed to load'))
    }
    document.head.appendChild(s)
    setTimeout(() => reject(new Error('YouTube load timeout')), 10000)
  })
  return ytApi
}

/** Plays songs found by name: full songs via YouTube (when configured), otherwise 30s previews. */
export class MusicPlayer {
  state: MusicState = IDLE
  private listeners = new Set<(s: MusicState) => void>()
  private audio: HTMLAudioElement | null = null
  private yt: any = null
  private ytReady: Promise<any> | null = null
  private ducked = false
  private req = 0
  private blockTimer: ReturnType<typeof setTimeout> | undefined

  subscribe(fn: (s: MusicState) => void) {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }

  private set(patch: Partial<MusicState>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((l) => l(this.state))
    this.updateMediaSession()
  }

  get active() {
    return this.state.status === 'playing' || this.state.status === 'loading'
  }

  private getAudio() {
    if (!this.audio) {
      const a = new Audio()
      a.preload = 'auto'
      ;(a as any).playsInline = true
      a.onended = () => {
        if (this.current()?.source === 'preview') this.next(true)
      }
      a.onerror = () => {
        if (this.current()?.source === 'preview' && this.state.status !== 'idle') this.next(true)
      }
      a.onplaying = () => this.current()?.source === 'preview' && this.set({ status: 'playing', blocked: false })
      a.onpause = () => {
        if (this.current()?.source === 'preview' && this.state.status === 'playing' && !a.ended) this.set({ status: 'paused' })
      }
      this.audio = a
    }
    return this.audio
  }

  private current() {
    return this.state.queue[this.state.index] ?? null
  }

  /** Call inside a tap so a later play() is allowed on mobile. */
  unlock() {
    try {
      const a = this.getAudio()
      if (a.paused && (this.state.status === 'idle' || this.state.status === 'error')) {
        a.src = getSilentUrl()
        a.play().catch(() => {})
      }
    } catch {}
  }

  async playQuery(query: string): Promise<Track | null> {
    const id = ++this.req
    this.haltPlayback()
    this.set({ status: 'loading', query, queue: [], index: -1, track: null, blocked: false })
    try {
      const r = await fetch(`/api/music?q=${encodeURIComponent(query)}`)
      const d = r.ok ? await r.json() : null
      if (id !== this.req) return null
      const tracks: Track[] = Array.isArray(d?.tracks) ? d.tracks : []
      if (!tracks.length) {
        this.set({ status: 'error', query })
        return null
      }
      this.set({ queue: tracks })
      this.playIndex(0)
      return tracks[0]
    } catch {
      if (id === this.req) this.set({ status: 'error' })
      return null
    }
  }

  private playIndex(i: number) {
    const t = this.state.queue[i]
    if (!t) {
      this.stop()
      return
    }
    this.haltPlayback()
    const id = ++this.req
    this.set({ index: i, track: t, status: 'loading', blocked: false })
    if (t.source === 'youtube') this.playYouTube(t, id)
    else this.playPreview(t)
  }

  private playPreview(t: Track) {
    const a = this.getAudio()
    a.src = t.url!
    a.volume = this.ducked ? DUCK_VOLUME : 1
    a.play().catch((e) => {
      if (this.current() !== t) return
      if (e?.name === 'NotAllowedError') this.set({ status: 'paused', blocked: true })
      else this.next(true)
    })
  }

  private async playYouTube(t: Track, id: number) {
    try {
      const YT = await loadYouTubeApi()
      if (id !== this.req) return
      if (!this.yt) {
        const host = document.getElementById(YT_HOST_ID)
        if (!host) throw new Error('no host')
        const el = document.createElement('div')
        host.replaceChildren(el)
        this.ytReady = new Promise((resolve, reject) => {
          this.yt = new YT.Player(el, {
            width: '100%',
            height: '100%',
            videoId: t.id,
            playerVars: { autoplay: 1, playsinline: 1, controls: 0, rel: 0, modestbranding: 1, fs: 0 },
            events: {
              onReady: () => resolve(this.yt),
              onStateChange: (e: any) => this.onYtState(e.data),
              onError: () => this.current()?.source === 'youtube' && this.next(true),
            },
          })
          setTimeout(() => reject(new Error('YouTube player timeout')), 10000)
        })
        await this.ytReady
        if (id !== this.req) return
      } else {
        await this.ytReady
        if (id !== this.req) return
        this.yt.loadVideoById(t.id)
      }
      this.yt.setVolume(this.ducked ? DUCK_VOLUME * 100 : 100)
      this.yt.playVideo()
      clearTimeout(this.blockTimer)
      this.blockTimer = setTimeout(() => {
        if (id === this.req && this.state.status === 'loading') this.set({ status: 'paused', blocked: true })
      }, 3500)
    } catch (e) {
      console.warn('youtube playback failed', e)
      if (id !== this.req) return
      // skip to the first preview track
      const i = this.state.queue.findIndex((x) => x.source === 'preview')
      if (i >= 0) this.playIndex(i)
      else this.set({ status: 'error' })
    }
  }

  private onYtState(s: number) {
    if (this.current()?.source !== 'youtube') return
    if (s === 1) this.set({ status: 'playing', blocked: false })
    else if (s === 2 && this.state.status === 'playing') this.set({ status: 'paused' })
    else if (s === 0) this.next(true)
  }

  private haltPlayback() {
    clearTimeout(this.blockTimer)
    try {
      if (this.audio && !this.audio.paused) this.audio.pause()
    } catch {}
    try {
      this.yt?.pauseVideo?.()
    } catch {}
  }

  pause() {
    const t = this.current()
    if (!t) return
    if (t.source === 'youtube') this.yt?.pauseVideo?.()
    else this.audio?.pause()
    this.set({ status: 'paused' })
  }

  resume() {
    const t = this.current()
    if (!t) return
    if (t.source === 'youtube') {
      this.yt?.playVideo?.()
      this.set({ status: 'loading' })
    } else {
      const a = this.getAudio()
      if (!a.src || a.src !== t.url) a.src = t.url!
      a.play().catch(() => this.set({ status: 'paused', blocked: true }))
    }
  }

  toggle() {
    if (this.state.status === 'playing') this.pause()
    else if (this.state.status === 'paused') this.resume()
  }

  /** auto = end of a track or an error; stops at the end of the queue */
  next(auto = false) {
    const { queue, index } = this.state
    if (!queue.length) return
    const n = index + 1
    if (n >= queue.length) {
      if (auto) this.stop()
      else this.playIndex(0)
      return
    }
    this.playIndex(n)
  }

  prev() {
    if (this.state.index > 0) this.playIndex(this.state.index - 1)
  }

  stop() {
    this.req++
    this.haltPlayback()
    try {
      if (this.audio) {
        this.audio.removeAttribute('src')
        this.audio.load()
      }
    } catch {}
    try {
      this.yt?.stopVideo?.()
    } catch {}
    this.set({ ...IDLE })
  }

  /** Lower the volume while the user or Zenvo is talking. */
  duck(on: boolean) {
    if (this.ducked === on) return
    this.ducked = on
    try {
      if (this.audio) this.audio.volume = on ? DUCK_VOLUME : 1
    } catch {}
    try {
      this.yt?.setVolume?.(on ? DUCK_VOLUME * 100 : 100)
    } catch {}
  }

  private updateMediaSession() {
    try {
      const ms = navigator.mediaSession
      if (!ms) return
      const t = this.state.track
      if (!t) {
        ms.metadata = null
        ms.playbackState = 'none'
        return
      }
      if (ms.metadata?.title !== t.title) {
        ms.metadata = new MediaMetadata({
          title: t.title,
          artist: t.artist,
          album: 'Zenvo AI',
          artwork: t.artwork ? [{ src: t.artwork, sizes: '300x300' }] : [],
        })
        ms.setActionHandler('play', () => this.resume())
        ms.setActionHandler('pause', () => this.pause())
        ms.setActionHandler('nexttrack', () => this.next())
        ms.setActionHandler('previoustrack', () => this.prev())
        ms.setActionHandler('stop', () => this.stop())
      }
      ms.playbackState = this.state.status === 'playing' ? 'playing' : 'paused'
    } catch {}
  }
}
