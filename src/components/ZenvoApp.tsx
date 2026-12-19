import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Settings2, SquarePen } from 'lucide-react'
import { loadHistory, loadSettings, saveHistory, saveSettings, imageStore, uid, DEFAULT_SETTINGS } from '@/lib/storage'
import type { ChatMessage, Settings } from '@/lib/storage'
import { ELEVENLABS_VOICES, OPENAI_VOICES, PREVIEW_TEXT, browserVoiceDefs } from '@/lib/voices'
import type { VoiceDef } from '@/lib/voices'
import { SentenceSplitter, Speaker, unlockAudio } from '@/lib/speaker'
import { listenOnce, recognitionSupported } from '@/lib/recognizer'
import { PRESETS, presetStyle } from '@/lib/backgrounds'
import { useEvent } from '@/lib/useEvent'
import { MessageList } from './MessageList'
import { Composer } from './Composer'
import { VoiceDock, type VState } from './VoiceDock'
import { SettingsSheet, type Tab } from './SettingsSheet'
import { Logo } from './Logo'

type Toast = { id: string; text: string; kind: 'info' | 'error' | 'success' }
const ERR_TEXT = 'माफ़ कीजिए, अभी जवाब नहीं दे पाया। Please try again.'

export default function ZenvoApp() {
  const [settings, setSettings] = useState<Settings>(() => loadSettings())
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadHistory())
  const [busy, setBusy] = useState(false)
  const [vState, setVStateRaw] = useState<VState>('off')
  const [muted, setMutedRaw] = useState(false)
  const [interim, setInterim] = useState('')
  const [sheet, setSheet] = useState<Tab | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [providers, setProviders] = useState({ elevenlabs: false, openai: false })
  const [accountVoices, setAccountVoices] = useState<VoiceDef[]>([])
  const [browserVoices, setBrowserVoices] = useState<VoiceDef[]>([])
  const [auxId, setAuxId] = useState<string | null>(null) // voice preview / message replay in progress
  const [bgImageUrl, setBgImageUrl] = useState<string | null>(null)
  const [imagesVersion, setImagesVersion] = useState(0)
  const [installEvt, setInstallEvt] = useState<any>(null)

  const messagesRef = useRef(messages)
  messagesRef.current = messages
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const vRef = useRef<VState>('off')
  const mutedRef = useRef(false)
  const listenerRef = useRef<{ stop(): void; abort(): void } | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const emptyRuns = useRef(0)
  const speaker = useMemo(() => new Speaker(), [])
  const aux = useMemo(() => new Speaker(), [])

  const setV = (s: VState) => {
    vRef.current = s
    setVStateRaw(s)
  }
  const setMuted = (m: boolean) => {
    mutedRef.current = m
    setMutedRaw(m)
  }

  const toast = useCallback((text: string, kind: Toast['kind'] = 'info') => {
    const id = uid()
    setToasts((t) => [...t.slice(-2), { id, text, kind }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 5000 : 3000)
  }, [])

  useEffect(() => {
    const onFallback = () => toast('Premium voice unavailable — device voice use ho rahi hai', 'info')
    speaker.onFallback = onFallback
    aux.onFallback = onFallback
  }, [speaker, aux, toast])

  /* ---------- persistence ---------- */
  useEffect(() => saveSettings(settings), [settings])
  useEffect(() => {
    if (!busy) saveHistory(messages)
  }, [messages, busy])

  const update = useCallback((patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })), [])

  /* ---------- voices ---------- */
  useEffect(() => {
    let alive = true
    fetch('/api/voices')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive || !d) return
        setProviders({ elevenlabs: !!d.providers?.elevenlabs, openai: !!d.providers?.openai })
        const curated = new Set(ELEVENLABS_VOICES.map((v) => v.voiceId))
        const mine: VoiceDef[] = (Array.isArray(d.elevenlabsVoices) ? d.elevenlabsVoices : [])
          .filter((v: any) => v && typeof v.id === 'string' && !curated.has(v.id))
          .map((v: any) => ({
            id: `elevenlabs:${v.id}`,
            provider: 'elevenlabs' as const,
            voiceId: v.id,
            name: String(v.name || 'Voice'),
            desc: v.desc ? `My voice · ${v.desc}` : 'My ElevenLabs voice',
            gender: v.gender === 'female' || v.gender === 'male' ? v.gender : undefined,
          }))
        setAccountVoices(mine)
      })
      .catch(() => {})
    const loadBrowser = () => setBrowserVoices(browserVoiceDefs())
    loadBrowser()
    let synth: SpeechSynthesis | null = null
    try {
      synth = 'speechSynthesis' in window ? window.speechSynthesis : null
      synth?.addEventListener('voiceschanged', loadBrowser)
    } catch {}
    const t = setTimeout(loadBrowser, 1500)
    return () => {
      alive = false
      clearTimeout(t)
      try {
        synth?.removeEventListener('voiceschanged', loadBrowser)
      } catch {}
    }
  }, [])

  const voices = useMemo(
    () => [
      ...(providers.elevenlabs ? [...accountVoices, ...ELEVENLABS_VOICES] : []),
      ...(providers.openai ? OPENAI_VOICES : []),
      ...browserVoices,
    ],
    [providers, accountVoices, browserVoices],
  )

  const activeVoice: VoiceDef | undefined = useMemo(() => {
    const chosen = voices.find((v) => v.id === settings.voiceId)
    if (chosen) return chosen
    if (providers.elevenlabs) return ELEVENLABS_VOICES[0]
    if (providers.openai) return OPENAI_VOICES.find((v) => v.id === 'openai:nova:natural')
    return browserVoices[0]
  }, [voices, settings.voiceId, providers, browserVoices])
  const activeVoiceRef = useRef(activeVoice)
  activeVoiceRef.current = activeVoice

  /* ---------- background ---------- */
  useEffect(() => {
    const b = settings.background
    if (b.kind !== 'image') {
      setBgImageUrl(null)
      return
    }
    let url: string | null = null
    let alive = true
    imageStore
      .get(b.id)
      .then((img) => {
        if (!alive) return
        if (!img) return update({ background: DEFAULT_SETTINGS.background })
        url = URL.createObjectURL(img.blob)
        setBgImageUrl(url)
      })
      .catch(() => alive && update({ background: DEFAULT_SETTINGS.background }))
    return () => {
      alive = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [settings.background, update])

  const bgCss = useMemo(() => {
    if (settings.background.kind === 'image') return bgImageUrl ? `url("${bgImageUrl}") center / cover no-repeat, #05050a` : '#05050a'
    const p = PRESETS.find((x) => x.id === settings.background.id) ?? PRESETS[0]
    return presetStyle(p)
  }, [settings.background, bgImageUrl])

  /* ---------- PWA install ---------- */
  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault()
      setInstallEvt(e)
    }
    window.addEventListener('beforeinstallprompt', h)
    return () => window.removeEventListener('beforeinstallprompt', h)
  }, [])

  /* ---------- voice loop ---------- */
  const startListening = useEvent(() => {
    listenerRef.current?.abort()
    listenerRef.current = null
    if (vRef.current === 'off') return
    if (mutedRef.current) {
      setV('idle')
      return
    }
    setInterim('')
    setV('listening')
    listenerRef.current = listenOnce(settingsRef.current.listenLang, {
      onInterim: (t) => vRef.current === 'listening' && setInterim(t),
      onFinal: (t) => {
        listenerRef.current = null
        emptyRuns.current = 0
        if (vRef.current !== 'listening') return
        sendMessage(t, 'voice')
      },
      onEmpty: () => {
        listenerRef.current = null
        if (vRef.current !== 'listening') return
        emptyRuns.current++
        if (emptyRuns.current > 8) {
          // nobody is talking for a long while — pause the mic to save battery
          emptyRuns.current = 0
          setMuted(true)
          setV('idle')
          return
        }
        setTimeout(() => vRef.current === 'listening' && !listenerRef.current && startListening(), 250)
      },
      onError: (code) => {
        listenerRef.current = null
        if (vRef.current === 'off') return
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          toast('Mic permission chahiye. Browser settings mein microphone allow karein.', 'error')
          setMuted(true)
          setV('idle')
        } else if (code === 'unsupported') {
          toast('Is browser mein voice input support nahi hai — Chrome try karein.', 'error')
          setV('off')
        } else if (code === 'audio-capture') {
          toast('Microphone nahi mila. Please check your mic.', 'error')
          setMuted(true)
          setV('idle')
        } else {
          emptyRuns.current++
          if (emptyRuns.current > 3) {
            toast(code === 'network' ? 'Voice recognition needs internet. Please check connection.' : 'Mic band ho gaya — tap to retry.', 'error')
            emptyRuns.current = 0
            setMuted(true)
            setV('idle')
            return
          }
          setTimeout(() => vRef.current === 'listening' && !listenerRef.current && startListening(), 600)
        }
      },
    })
  })

  const sendMessage = useEvent(async (raw: string, via: 'text' | 'voice') => {
    const text = raw.trim()
    if (!text) return
    // a new message interrupts whatever is going on
    abortRef.current?.abort()
    speaker.stop()
    aux.stop()
    setAuxId(null)
    listenerRef.current?.abort()
    listenerRef.current = null

    const user: ChatMessage = { id: uid(), role: 'user', content: text, via, ts: Date.now() }
    const asstId = uid()
    const history = [...messagesRef.current.filter((m) => !m.error && m.content.trim()), user]
    setMessages((m) => [...m, user, { id: asstId, role: 'assistant', content: '', via, ts: Date.now() }])
    setBusy(true)
    const ac = new AbortController()
    abortRef.current = ac

    const speak = via === 'voice' && vRef.current !== 'off'
    let done: Promise<string> | null = null
    if (speak) {
      setInterim(text)
      setV('thinking')
      done = speaker.begin(activeVoiceRef.current, settingsRef.current.speed, () => {
        if (vRef.current === 'thinking') setV('speaking')
      })
    }
    const splitter = new SentenceSplitter()
    const setAsst = (content: string, error?: boolean) =>
      setMessages((m) => m.map((x) => (x.id === asstId ? { ...x, content, error } : x)))

    let full = ''
    let failed = false
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: via,
          messages: history.slice(-30).map((m) => ({ role: m.role, content: m.content })),
        }),
        signal: ac.signal,
      })
      if (!res.ok || !res.body) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d?.error || 'Request failed')
      }
      const reader = res.body.getReader()
      const dec = new TextDecoder()
      let frame = 0
      for (;;) {
        const { done: end, value } = await reader.read()
        if (end) break
        let chunk = dec.decode(value, { stream: true })
        if (chunk.includes('\u0000ERR')) {
          chunk = chunk.replace('\u0000ERR', '')
          failed = true
        }
        full += chunk
        if (speak) splitter.push(chunk).forEach((s) => speaker.push(s))
        if (!frame) {
          frame = requestAnimationFrame(() => {
            frame = 0
            setAsst(full)
          })
        }
      }
      if (frame) cancelAnimationFrame(frame)
      full += dec.decode()
      if (failed) throw new Error('stream')
      setAsst(full || ERR_TEXT, !full)
    } catch (e: any) {
      if (ac.signal.aborted) {
        if (full) setAsst(full)
        else setMessages((m) => m.filter((x) => x.id !== asstId))
        return
      }
      console.warn('chat failed', e)
      const msg = full ? `${full}\n\n⚠️ _Connection toot gaya — please try again._` : ERR_TEXT
      setAsst(msg, true)
      if (speak && !full) speaker.push('माफ़ कीजिए, कुछ गड़बड़ हो गई। फिर से कोशिश करें।')
    } finally {
      if (abortRef.current === ac) {
        abortRef.current = null
        setBusy(false)
      }
      if (speak) {
        splitter.flush().forEach((s) => speaker.push(s))
        speaker.end()
      }
    }

    if (done) {
      const result = await done
      if (result === 'done' && (vRef.current === 'speaking' || vRef.current === 'thinking')) {
        setInterim('')
        if (settingsRef.current.autoListen && !mutedRef.current) startListening()
        else setV('idle')
      }
    }
  })

  const enterVoice = () => {
    unlockAudio() // must run inside the tap
    if (!recognitionSupported()) {
      toast('Is browser mein voice input support nahi hai. Chrome / Edge / Safari try karein.', 'error')
      return
    }
    aux.stop()
    setAuxId(null)
    emptyRuns.current = 0
    setMuted(false)
    setV('listening')
    startListening()
  }

  const interrupt = () => {
    unlockAudio()
    abortRef.current?.abort()
    speaker.stop()
    setInterim('')
    emptyRuns.current = 0
    if (mutedRef.current) setV('idle')
    else startListening()
  }

  const onOrb = () => {
    unlockAudio()
    const s = vRef.current
    if (s === 'listening') listenerRef.current?.stop() // finish now, submit what was heard
    else if (s === 'idle') {
      setMuted(false)
      emptyRuns.current = 0
      startListening()
    } else {
      setMuted(false)
      interrupt()
    }
  }

  const toggleMute = () => {
    unlockAudio()
    if (mutedRef.current) {
      setMuted(false)
      emptyRuns.current = 0
      if (vRef.current === 'idle') startListening()
    } else {
      setMuted(true)
      if (vRef.current === 'listening') {
        listenerRef.current?.abort()
        listenerRef.current = null
        setInterim('')
        setV('idle')
      }
    }
  }

  const exitVoice = () => {
    setV('off')
    listenerRef.current?.abort()
    listenerRef.current = null
    speaker.stop()
    setInterim('')
  }

  const stopGenerating = () => {
    abortRef.current?.abort()
    speaker.stop()
  }

  // Stop the mic when the app goes to background
  useEffect(() => {
    const h = () => {
      if (document.hidden && vRef.current === 'listening') {
        listenerRef.current?.abort()
        listenerRef.current = null
        setMuted(true)
        setV('idle')
      }
    }
    document.addEventListener('visibilitychange', h)
    return () => document.removeEventListener('visibilitychange', h)
  }, [])

  useEffect(
    () => () => {
      abortRef.current?.abort()
      listenerRef.current?.abort()
      speaker.stop()
      aux.stop()
    },
    [speaker, aux],
  )

  /* ---------- previews & replays ---------- */
  const playAux = async (id: string, text: string, voice: VoiceDef | undefined) => {
    unlockAudio()
    if (auxId === id) {
      aux.stop()
      setAuxId(null)
      return
    }
    if (vRef.current !== 'off') exitVoice()
    setAuxId(id)
    await aux.speak(text, voice, settingsRef.current.speed)
    setAuxId((cur) => (cur === id ? null : cur))
  }

  const onPreview = (v: VoiceDef) => playAux(v.id, PREVIEW_TEXT, v)
  const onReplay = (m: ChatMessage) => playAux(m.id, m.content, activeVoiceRef.current)

  const clearChat = () => {
    stopGenerating()
    aux.stop()
    setAuxId(null)
    setMessages([])
    saveHistory([])
    toast('Chat cleared', 'success')
  }

  const install = installEvt
    ? async () => {
        try {
          installEvt.prompt()
          await installEvt.userChoice
        } catch {}
        setInstallEvt(null)
      }
    : null

  const inVoice = vState !== 'off'
  const closeSheet = useCallback(() => setSheet(null), [])

  return (
    <div id="app-root" className="relative isolate flex flex-col overflow-hidden">
      {/* background */}
      <div className="pointer-events-none fixed inset-0 -z-10 transition-[background] duration-700" style={{ background: bgCss }} />
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{ background: `linear-gradient(180deg, rgba(5,5,10,${Math.min(0.95, settings.dim + 0.15)}) 0%, rgba(5,5,10,${settings.dim}) 35%, rgba(5,5,10,${Math.min(0.95, settings.dim + 0.25)}) 100%)` }}
      />

      {/* header */}
      <header className="relative z-10 flex items-center gap-3 px-4 pb-2 pt-[calc(10px+var(--safe-top))]">
        <Logo className="h-10 w-10 shadow-[0_0_18px_rgba(42,245,255,.35)]" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[17px] font-bold leading-tight tracking-tight">
            <span className="neon-text">Zenvo</span> AI Chatbot
          </h1>
          <div className="flex items-center gap-1.5 text-[11.5px] text-white/50">
            <span className={`h-1.5 w-1.5 rounded-full ${busy ? 'bg-[#a466ff] shadow-[0_0_6px_#a466ff]' : 'bg-[#c6ff3d] shadow-[0_0_6px_#c6ff3d]'}`} />
            {inVoice ? 'Voice mode' : busy ? 'Typing…' : 'Online'} · by Harsh OP
          </div>
        </div>
        {messages.length > 0 && !inVoice && (
          <button onClick={clearChat} aria-label="New chat" className="glass grid h-10 w-10 place-items-center rounded-full transition hover:bg-white/10 active:scale-90">
            <SquarePen className="h-[18px] w-[18px]" />
          </button>
        )}
        <button onClick={() => setSheet('voice')} aria-label="Settings" className="glass grid h-10 w-10 place-items-center rounded-full transition hover:bg-white/10 active:scale-90">
          <Settings2 className="h-[18px] w-[18px]" />
        </button>
      </header>

      <MessageList
        messages={messages}
        busy={busy}
        replayingId={auxId}
        onSuggestion={(t) => sendMessage(t, 'text')}
        onReplay={onReplay}
        bottomPad={inVoice ? 12 : 0}
      />

      <div className="relative z-10 pb-[calc(10px+var(--safe-bottom))] pt-2">
        {inVoice ? (
          <VoiceDock
            state={vState as Exclude<VState, 'off'>}
            muted={muted}
            interim={interim}
            voiceName={activeVoice?.name ?? 'Device'}
            onOrb={onOrb}
            onToggleMute={toggleMute}
            onInterrupt={interrupt}
            onClose={exitVoice}
          />
        ) : (
          <Composer busy={busy} onSend={(t) => sendMessage(t, 'text')} onStop={stopGenerating} onMic={enterVoice} />
        )}
      </div>

      {sheet && (
        <SettingsSheet
          tab={sheet}
          setTab={setSheet}
          onClose={closeSheet}
          settings={settings}
          update={update}
          voices={voices}
          activeVoiceId={activeVoice?.id ?? ''}
          providers={providers}
          previewingId={auxId}
          onPreview={onPreview}
          onClearChat={clearChat}
          toast={toast}
          installPrompt={install}
          imagesVersion={imagesVersion}
          bumpImages={() => setImagesVersion((v) => v + 1)}
        />
      )}

      {/* toasts */}
      <div className="pointer-events-none fixed inset-x-0 top-[calc(64px+var(--safe-top))] z-[60] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`msg-in glass-strong pointer-events-auto max-w-sm rounded-2xl px-4 py-2.5 text-center text-[13.5px] shadow-xl ${
              t.kind === 'error' ? 'border-[#ff3dbe]/50 text-[#ffd0ef]' : t.kind === 'success' ? 'border-[#c6ff3d]/40' : ''
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </div>
  )
}
