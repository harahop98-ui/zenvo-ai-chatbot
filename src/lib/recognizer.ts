type Handlers = {
  onInterim: (text: string) => void
  onFinal: (text: string) => void
  onEmpty: () => void
  onError: (code: string) => void
}

export function getRecognitionCtor(): any {
  if (typeof window === 'undefined') return null
  return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null
}

export const recognitionSupported = () => Boolean(getRecognitionCtor())

/**
 * Listens for a single utterance. Ends automatically after a short silence.
 * abort() discards everything; stop() submits what was heard so far.
 */
export function listenOnce(lang: string, h: Handlers) {
  const Ctor = getRecognitionCtor()
  let aborted = false
  let errCode = ''
  let finalText = ''
  let interim = ''
  let silence: ReturnType<typeof setTimeout> | undefined
  let maxTimer: ReturnType<typeof setTimeout> | undefined
  let ended = false

  if (!Ctor) {
    setTimeout(() => h.onError('unsupported'), 0)
    return { stop() {}, abort() {} }
  }

  const rec = new Ctor()
  rec.lang = lang
  rec.interimResults = true
  rec.continuous = false
  rec.maxAlternatives = 1

  const cleanup = () => {
    clearTimeout(silence)
    clearTimeout(maxTimer)
  }

  rec.onresult = (e: any) => {
    let f = ''
    let i = ''
    for (let k = 0; k < e.results.length; k++) {
      const r = e.results[k]
      const t = r[0]?.transcript ?? ''
      if (r.isFinal) f += t
      else i += t
    }
    finalText = f
    interim = i
    if (!aborted) h.onInterim((f + ' ' + i).trim())
    clearTimeout(silence)
    silence = setTimeout(() => {
      try { rec.stop() } catch {}
    }, 1700)
  }
  rec.onerror = (e: any) => {
    errCode = e?.error || 'error'
  }
  rec.onend = () => {
    if (ended) return
    ended = true
    cleanup()
    if (aborted) return
    const text = (finalText + ' ' + interim).replace(/\s+/g, ' ').trim()
    if (text) return h.onFinal(text)
    if (errCode && errCode !== 'no-speech' && errCode !== 'aborted') return h.onError(errCode)
    h.onEmpty()
  }

  try {
    rec.start()
    maxTimer = setTimeout(() => {
      try { rec.stop() } catch {}
    }, 30000)
  } catch {
    ended = true
    setTimeout(() => !aborted && h.onError('start-failed'), 0)
  }

  return {
    stop() {
      try { rec.stop() } catch {}
    },
    abort() {
      aborted = true
      cleanup()
      try { rec.abort() } catch {}
    },
  }
}
