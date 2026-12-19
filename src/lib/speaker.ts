import type { VoiceDef } from './voices'

/** Strip Markdown, URLs and emoji so the voice reads clean sentences. */
export function cleanForSpeech(t: string): string {
  return t
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[*_#>|~]+/g, ' ')
    .replace(/^\s*[-•]\s+/gm, '')
    .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Splits a streaming text into speakable sentences. */
export class SentenceSplitter {
  private buf = ''
  private inCode = false

  push(text: string): string[] {
    this.buf += text
    const out: string[] = []
    let from = 0
    for (;;) {
      const rest = this.buf.slice(from)
      const m = rest.match(/[.!?।॥]+["'”’)\]]*\s|\n+/)
      if (!m || m.index === undefined) break
      const end = from + m.index + m[0].length
      const seg = this.buf.slice(0, end)
      // avoid tiny fragments like "1." — keep accumulating
      if (cleanForSpeech(seg).length < 14 && !/\n/.test(m[0])) {
        from = end
        continue
      }
      this.buf = this.buf.slice(end)
      from = 0
      const s = this.filter(seg)
      if (s) out.push(s)
    }
    if (this.buf.length > 260) {
      const cut = Math.max(this.buf.lastIndexOf(', ', 220), this.buf.lastIndexOf(' ', 220))
      if (cut > 40) {
        const s = this.filter(this.buf.slice(0, cut + 1))
        this.buf = this.buf.slice(cut + 1)
        if (s) out.push(s)
      }
    }
    return out
  }

  flush(): string[] {
    const s = this.filter(this.buf)
    this.buf = ''
    return s ? [s] : []
  }

  private filter(seg: string): string {
    // drop fenced code blocks entirely, even across segments
    const fences = (seg.match(/```/g) || []).length
    let text = seg
    if (this.inCode) {
      const i = seg.indexOf('```')
      if (i === -1) return ''
      text = seg.slice(i + 3)
    }
    if (fences % 2 === 1) this.inCode = !this.inCode
    if (this.inCode) text = text.slice(0, text.lastIndexOf('```') === -1 ? text.length : text.lastIndexOf('```'))
    return cleanForSpeech(text)
  }
}

let silentUrl: string | null = null

function silentWavUrl(): string {
  if (silentUrl) return silentUrl
  const rate = 8000
  const samples = 800
  const buf = new ArrayBuffer(44 + samples * 2)
  const v = new DataView(buf)
  const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  w(0, 'RIFF'); v.setUint32(4, 36 + samples * 2, true); w(8, 'WAVE'); w(12, 'fmt ')
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true)
  w(36, 'data'); v.setUint32(40, samples * 2, true)
  silentUrl = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }))
  return silentUrl
}

export const getSilentUrl = () => silentWavUrl()

let sharedAudio: HTMLAudioElement | null = null

function getAudio(): HTMLAudioElement {
  if (!sharedAudio) {
    sharedAudio = new Audio()
    sharedAudio.preload = 'auto'
    ;(sharedAudio as any).playsInline = true
  }
  return sharedAudio
}

/** Must be called synchronously inside a user tap so mobile browsers allow later playback. */
export function unlockAudio() {
  try {
    const a = getAudio()
    if (a.paused) {
      a.src = silentWavUrl()
      a.play().catch(() => {})
    }
  } catch {}
  try {
    if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(' ')
      u.volume = 0
      window.speechSynthesis.speak(u)
    }
  } catch {}
}

function pickBrowserVoice(text: string, voice?: VoiceDef): SpeechSynthesisVoice | null {
  try {
    const all = window.speechSynthesis.getVoices()
    if (voice?.provider === 'browser') {
      const v = all.find((x) => x.voiceURI === voice.voiceId)
      if (v) return v
    }
    const hindi = /[\u0900-\u097F]/.test(text)
    const pref = hindi ? ['hi-in', 'hi'] : ['en-in', 'en-gb', 'en-us', 'en']
    for (const p of pref) {
      const v = all.find((x) => x.lang.toLowerCase().replace('_', '-').startsWith(p))
      if (v) return v
    }
    return all[0] ?? null
  } catch {
    return null
  }
}

export type SpeakResult = 'done' | 'stopped'

/** Plays a queue of sentences with low latency (prefetches the next clip while speaking). */
export class Speaker {
  private session = 0
  private segments: string[] = []
  private idx = 0
  private inputDone = false
  private wake: (() => void) | null = null
  private cancelPlayback: (() => void) | null = null
  private fetches = new Map<number, { ac: AbortController; p: Promise<string | null> }>()
  private voice: VoiceDef | undefined
  private speed = 1
  private started = false
  private warned = false
  private onStart?: () => void
  onFallback?: () => void

  begin(voice: VoiceDef | undefined, speed: number, onStart?: () => void): Promise<SpeakResult> {
    this.stop()
    const sess = ++this.session
    this.segments = []
    this.idx = 0
    this.inputDone = false
    this.voice = voice
    this.speed = speed
    this.started = false
    this.onStart = onStart
    return this.run(sess)
  }

  push(text: string) {
    const t = text.trim()
    if (!t) return
    this.segments.push(t)
    this.wake?.()
  }

  end() {
    this.inputDone = true
    this.wake?.()
  }

  speak(text: string, voice: VoiceDef | undefined, speed: number, onStart?: () => void) {
    const p = this.begin(voice, speed, onStart)
    const sp = new SentenceSplitter()
    sp.push(text).forEach((s) => this.push(s))
    sp.flush().forEach((s) => this.push(s))
    this.end()
    return p
  }

  stop() {
    this.session++
    this.wake?.()
    this.wake = null
    this.cancelPlayback?.()
    this.cancelPlayback = null
    for (const [, f] of this.fetches) {
      f.ac.abort()
      f.p.then((u) => u && URL.revokeObjectURL(u)).catch(() => {})
    }
    this.fetches.clear()
    try {
      if (sharedAudio) sharedAudio.pause()
    } catch {}
    try {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    } catch {}
  }

  private async run(sess: number): Promise<SpeakResult> {
    try {
      while (sess === this.session) {
        if (this.idx < this.segments.length) {
          const i = this.idx
          this.prefetch(i + 1)
          await this.playSegment(i, sess)
          if (sess !== this.session) break
          const f = this.fetches.get(i)
          if (f) {
            this.fetches.delete(i)
            f.p.then((u) => u && URL.revokeObjectURL(u)).catch(() => {})
          }
          this.idx++
        } else if (this.inputDone) {
          return 'done'
        } else {
          await new Promise<void>((r) => {
            const w = () => {
              if (this.wake === w) this.wake = null
              r()
            }
            this.wake = w
          })
        }
      }
    } catch (e) {
      console.warn('speaker error', e)
      if (sess === this.session) return 'done'
    }
    return 'stopped'
  }

  private remote() {
    return this.voice && this.voice.provider !== 'browser'
  }

  private prefetch(i: number) {
    if (!this.remote() || i >= this.segments.length || this.fetches.has(i)) return
    const ac = new AbortController()
    const v = this.voice!
    const p = fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: v.provider, voiceId: v.voiceId, style: v.style, text: this.segments[i] }),
      signal: ac.signal,
    })
      .then(async (r) => {
        if (!r.ok) return null
        const b = await r.blob()
        return b.size > 100 ? URL.createObjectURL(b) : null
      })
      .catch(() => null)
    this.fetches.set(i, { ac, p })
  }

  private markStart(sess: number) {
    if (sess !== this.session || this.started) return
    this.started = true
    this.onStart?.()
  }

  private async playSegment(i: number, sess: number) {
    const text = this.segments[i]
    if (this.remote()) {
      this.prefetch(i)
      const url = await this.fetches.get(i)!.p
      if (sess !== this.session) return
      if (url) {
        const ok = await this.playUrl(url, sess)
        if (ok || sess !== this.session) return
      }
      if (!this.warned) {
        this.warned = true
        this.onFallback?.()
      }
    }
    await this.speakBrowser(text, sess)
  }

  private playUrl(url: string, sess: number): Promise<boolean> {
    return new Promise((resolve) => {
      const a = getAudio()
      let settled = false
      let timer: ReturnType<typeof setTimeout> | undefined
      const finish = (ok: boolean) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        a.onended = a.onerror = a.onloadedmetadata = a.onplaying = null
        this.cancelPlayback = null
        resolve(ok)
      }
      this.cancelPlayback = () => {
        try { a.pause() } catch {}
        finish(true)
      }
      a.onended = () => finish(true)
      a.onerror = () => finish(false)
      a.onplaying = () => this.markStart(sess)
      a.onloadedmetadata = () => {
        if (isFinite(a.duration)) {
          clearTimeout(timer)
          timer = setTimeout(() => finish(true), (a.duration / this.speed) * 1000 + 2500)
        }
      }
      timer = setTimeout(() => finish(false), 30000)
      try {
        a.src = url
        a.playbackRate = this.speed
        ;(a as any).preservesPitch = true
        a.play().catch(() => finish(false))
      } catch {
        finish(false)
      }
    })
  }

  private speakBrowser(text: string, sess: number): Promise<void> {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) {
        this.markStart(sess)
        setTimeout(resolve, 400)
        return
      }
      const synth = window.speechSynthesis
      let settled = false
      const finish = () => {
        if (settled) return
        settled = true
        clearTimeout(watchdog)
        this.cancelPlayback = null
        resolve()
      }
      const watchdog = setTimeout(() => {
        try { synth.cancel() } catch {}
        finish()
      }, Math.max(5000, (text.length * 120) / this.speed + 4000))
      this.cancelPlayback = () => {
        try { synth.cancel() } catch {}
        finish()
      }
      try {
        const u = new SpeechSynthesisUtterance(text)
        const v = pickBrowserVoice(text, this.voice)
        if (v) {
          u.voice = v
          u.lang = v.lang
        } else {
          u.lang = /[\u0900-\u097F]/.test(text) ? 'hi-IN' : 'en-IN'
        }
        u.rate = Math.min(2, Math.max(0.5, this.speed))
        u.onstart = () => this.markStart(sess)
        u.onend = finish
        u.onerror = finish
        synth.resume()
        synth.speak(u)
        // Some browsers never fire onstart; treat speaking as started shortly after.
        setTimeout(() => this.markStart(sess), 600)
      } catch {
        finish()
      }
    })
  }
}
