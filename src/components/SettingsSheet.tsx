import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Check, Download, ImagePlus, Info, Loader2, Pause, Play, Search, Sparkles, Star, Trash2, Upload, X,
} from 'lucide-react'
import type { BackgroundSetting, Settings, StoredImage } from '@/lib/storage'
import { compressImage, imageStore, uid } from '@/lib/storage'
import type { VoiceDef } from '@/lib/voices'
import { PRESETS, presetThumb } from '@/lib/backgrounds'
import { Logo } from './Logo'

export type Tab = 'voice' | 'background' | 'general'

type Props = {
  tab: Tab
  setTab: (t: Tab) => void
  onClose: () => void
  settings: Settings
  update: (patch: Partial<Settings>) => void
  voices: VoiceDef[]
  activeVoiceId: string
  providers: { elevenlabs: boolean; openai: boolean }
  previewingId: string | null
  onPreview: (v: VoiceDef) => void
  onClearChat: () => void
  toast: (t: string, kind?: 'info' | 'error' | 'success') => void
  installPrompt: (() => void) | null
  imagesVersion: number
  bumpImages: () => void
}

export function SettingsSheet(p: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && p.onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [p.onClose])

  const tabs: Array<[Tab, string, string]> = [
    ['voice', 'Voice', 'आवाज़'],
    ['background', 'Background', 'बैकग्राउंड'],
    ['general', 'Settings', 'सेटिंग्स'],
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end" role="dialog" aria-modal="true" aria-label="Settings">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm fade-in" onClick={p.onClose} />
      <div className="sheet-in glass-strong relative flex h-[90dvh] w-full flex-col rounded-t-[28px] md:h-full md:w-[440px] md:rounded-none md:rounded-l-[28px]">
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-white/20 md:hidden" />
        <div className="flex items-center justify-between px-5 pb-2 pt-3">
          <h2 className="text-lg font-bold">Customize <span className="neon-text">Zenvo</span></h2>
          <button onClick={p.onClose} aria-label="Close settings" className="grid h-10 w-10 place-items-center rounded-full bg-white/8 hover:bg-white/15">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mx-5 grid grid-cols-3 gap-1 rounded-2xl bg-white/5 p-1">
          {tabs.map(([id, en, hi]) => (
            <button
              key={id}
              onClick={() => p.setTab(id)}
              className={`rounded-xl px-2 py-2 text-center transition ${p.tab === id ? 'bg-white text-black shadow-[0_0_18px_rgba(42,245,255,.35)]' : 'text-white/70 hover:text-white'}`}
            >
              <div className="text-[13px] font-semibold leading-tight">{en}</div>
              <div className="font-hindi text-[11px] leading-tight opacity-70">{hi}</div>
            </button>
          ))}
        </div>
        <div className="mt-3 min-h-0 flex-1 overflow-y-auto px-5 pb-[calc(20px+var(--safe-bottom))]">
          {p.tab === 'voice' && <VoicePanel {...p} />}
          {p.tab === 'background' && <BackgroundPanel {...p} />}
          {p.tab === 'general' && <GeneralPanel {...p} />}
        </div>
      </div>
    </div>
  )
}

/* ---------------- Voice ---------------- */

type Filter = 'all' | 'fav' | 'female' | 'male' | 'elevenlabs' | 'openai' | 'browser'

function VoicePanel({ settings, update, voices, activeVoiceId, providers, previewingId, onPreview }: Props) {
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const favs = settings.favorites

  const list = useMemo(() => {
    const ql = q.trim().toLowerCase()
    return voices
      .filter((v) => {
        if (filter === 'fav') return favs.includes(v.id)
        if (filter === 'female' || filter === 'male') return v.gender === filter
        if (filter === 'elevenlabs' || filter === 'openai' || filter === 'browser') return v.provider === filter
        return true
      })
      .filter((v) => !ql || `${v.name} ${v.desc}`.toLowerCase().includes(ql))
      .sort((a, b) => Number(favs.includes(b.id)) - Number(favs.includes(a.id)))
  }, [voices, q, filter, favs])

  const toggleFav = (id: string) =>
    update({ favorites: favs.includes(id) ? favs.filter((f) => f !== id) : [...favs, id] })

  const chips: Array<[Filter, string]> = [
    ['all', `All ${voices.length}`],
    ['fav', `★ ${favs.length}`],
    ['female', 'Female'],
    ['male', 'Male'],
    ...(providers.elevenlabs ? ([['elevenlabs', 'ElevenLabs']] as Array<[Filter, string]>) : []),
    ...(providers.openai ? ([['openai', 'OpenAI']] as Array<[Filter, string]>) : []),
    ['browser', 'Device'],
  ]

  return (
    <div className="space-y-4">
      <SpeedControl settings={settings} update={update} />

      {!providers.elevenlabs && !providers.openai && (
        <div className="flex gap-3 rounded-2xl border border-[#a466ff]/30 bg-[#a466ff]/10 p-3 text-[13px] text-white/80">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#a466ff]" />
          <p>
            Abhi device voices chal rahi hain. 50+ premium natural voices ke liye project env vars mein{' '}
            <code className="rounded bg-black/40 px-1">ELEVENLABS_API_KEY</code> ya{' '}
            <code className="rounded bg-black/40 px-1">OPENAI_TTS_API_KEY</code> add karein.
          </p>
        </div>
      )}

      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search voices… आवाज़ खोजें"
          className="w-full rounded-2xl border border-white/10 bg-white/5 py-3 pl-10 pr-3 text-[15px] outline-none placeholder:text-white/35 focus:border-[#2af5ff]/60"
        />
      </div>

      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
        {chips.map(([id, label]) => (
          <button
            key={id}
            onClick={() => setFilter(id)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] transition ${filter === id ? 'bg-[#2af5ff] text-black font-semibold' : 'bg-white/8 text-white/75 hover:bg-white/15'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <ul className="space-y-2">
        {list.map((v) => {
          const active = v.id === activeVoiceId
          const fav = favs.includes(v.id)
          const playing = previewingId === v.id
          return (
            <li
              key={v.id}
              className={`flex items-center gap-3 rounded-2xl border p-2.5 pl-3 transition ${active ? 'border-[#2af5ff]/70 bg-[#2af5ff]/10 shadow-[0_0_24px_-8px_rgba(42,245,255,.7)]' : 'border-white/8 bg-white/[0.03] hover:bg-white/[0.06]'}`}
            >
              <button
                onClick={() => onPreview(v)}
                aria-label={playing ? `Stop preview ${v.name}` : `Preview ${v.name}`}
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition active:scale-90 ${playing ? 'bg-[#ff3dbe] text-white' : 'bg-white/10 text-white hover:bg-white/20'}`}
              >
                {playing ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
              </button>
              <button className="min-w-0 flex-1 text-left" onClick={() => update({ voiceId: v.id })}>
                <div className="flex items-center gap-2">
                  <span className="truncate text-[15px] font-semibold">{v.name}</span>
                  <ProviderBadge p={v.provider} />
                </div>
                <div className="truncate text-[12px] text-white/50">{v.desc}</div>
              </button>
              <button onClick={() => toggleFav(v.id)} aria-label={fav ? 'Remove favorite' : 'Add favorite'} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10">
                <Star className={`h-4.5 w-4.5 ${fav ? 'fill-[#c6ff3d] text-[#c6ff3d]' : 'text-white/40'}`} />
              </button>
              <button
                onClick={() => update({ voiceId: v.id })}
                aria-label={`Use ${v.name}`}
                className={`grid h-8 w-8 place-items-center rounded-full border transition ${active ? 'border-[#2af5ff] bg-[#2af5ff] text-black' : 'border-white/20 text-transparent hover:border-white/50'}`}
              >
                <Check className="h-4 w-4" strokeWidth={3} />
              </button>
            </li>
          )
        })}
        {!list.length && (
          <li className="py-10 text-center text-sm text-white/45">
            {filter === 'fav' ? 'Koi favorite nahi — star dabakar add karein.' : 'No voices found.'}
          </li>
        )}
      </ul>
    </div>
  )
}

function ProviderBadge({ p }: { p: VoiceDef['provider'] }) {
  const map = {
    elevenlabs: ['EL', 'bg-[#c6ff3d]/15 text-[#c6ff3d]'],
    openai: ['AI', 'bg-[#2af5ff]/15 text-[#2af5ff]'],
    browser: ['Device', 'bg-white/10 text-white/60'],
  } as const
  const [t, c] = map[p]
  return <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${c}`}>{t}</span>
}

function SpeedControl({ settings, update }: Pick<Props, 'settings' | 'update'>) {
  return (
    <div className="rounded-2xl border border-white/8 bg-white/[0.03] p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm font-semibold">Speed <span className="font-hindi font-normal text-white/50">· रफ़्तार</span></span>
        <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-sm font-semibold tabular-nums">{settings.speed.toFixed(1)}×</span>
      </div>
      <input
        type="range"
        min={0.5}
        max={2}
        step={0.1}
        value={settings.speed}
        onChange={(e) => update({ speed: Number(e.target.value) })}
        className="neon-range w-full"
        aria-label="Voice speed"
      />
      <div className="mt-1.5 flex justify-between text-[11px] text-white/40">
        <span>0.5× slow</span>
        <span>1×</span>
        <span>2× fast</span>
      </div>
    </div>
  )
}

/* ---------------- Background ---------------- */

const IDEAS = ['Neon Tokyo rain at night', 'Himalaya sunrise, misty', 'Galaxy over the Taj Mahal', 'Cyberpunk lotus glowing', 'Rainy window, Mumbai lights']

function BackgroundPanel({ settings, update, toast, imagesVersion, bumpImages }: Props) {
  const [images, setImages] = useState<Array<StoredImage & { url: string }>>([])
  const [prompt, setPrompt] = useState('')
  const [generating, setGenerating] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    let alive = true
    let urls: string[] = []
    imageStore
      .all()
      .then((list) => {
        if (!alive) return
        const withUrls = list.map((i) => ({ ...i, url: URL.createObjectURL(i.blob) }))
        urls = withUrls.map((i) => i.url)
        setImages(withUrls)
      })
      .catch(() => {})
    return () => {
      alive = false
      urls.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [imagesVersion])

  useEffect(() => () => abortRef.current?.abort(), [])

  const setBg = (b: BackgroundSetting) => update({ background: b })
  const isActive = (b: BackgroundSetting) => settings.background.kind === b.kind && settings.background.id === b.id

  const saveBlob = async (blob: Blob, source: 'upload' | 'ai', p?: string) => {
    const small = await compressImage(blob)
    const id = uid()
    await imageStore.put({ id, blob: small, source, prompt: p, ts: Date.now() })
    bumpImages()
    setBg({ kind: 'image', id })
  }

  const onFile = async (f: File | undefined) => {
    if (!f) return
    if (!f.type.startsWith('image/')) return toast('Please choose an image file', 'error')
    if (f.size > 25 * 1024 * 1024) return toast('Image too large (max 25 MB)', 'error')
    try {
      await saveBlob(f, 'upload')
      toast('Background set ✓', 'success')
    } catch {
      toast('Photo save nahi ho paayi. Try another image.', 'error')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const generate = async () => {
    const pr = prompt.trim()
    if (pr.length < 3) return toast('Background describe karein (kam se kam 3 letters)', 'error')
    setGenerating(true)
    const ac = new AbortController()
    abortRef.current = ac
    try {
      const res = await fetch('/api/background', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: pr }),
        signal: ac.signal,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || typeof data.image !== 'string') throw new Error(data.error || 'Generation failed')
      const blob = await (await fetch(data.image)).blob()
      await saveBlob(blob, 'ai', pr)
      toast('AI background ready ✨', 'success')
    } catch (e: any) {
      if (e?.name !== 'AbortError') toast(e?.message || 'Generation failed. Please try again.', 'error')
    } finally {
      setGenerating(false)
    }
  }

  const remove = async (id: string) => {
    try {
      await imageStore.remove(id)
      if (settings.background.kind === 'image' && settings.background.id === id) setBg({ kind: 'preset', id: 'aurora' })
      bumpImages()
    } catch {}
  }

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-[#a466ff]/30 bg-gradient-to-br from-[#a466ff]/15 via-transparent to-[#2af5ff]/10 p-4">
        <h3 className="flex items-center gap-2 text-[15px] font-bold">
          <Sparkles className="h-4 w-4 text-[#c6ff3d]" /> AI Background Generator
        </h3>
        <p className="mt-1 font-hindi text-[13px] text-white/60">Shabdon mein batao, AI aapke liye wallpaper banayega.</p>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value.slice(0, 500))}
          rows={2}
          placeholder="e.g. पहाड़ों पर बारिश, neon purple sky…"
          className="mt-3 w-full resize-none rounded-2xl border border-white/10 bg-black/40 p-3 text-[15px] outline-none placeholder:text-white/35 focus:border-[#a466ff]/70"
        />
        <div className="-mx-1 mt-2 flex flex-wrap gap-1.5">
          {IDEAS.map((i) => (
            <button key={i} onClick={() => setPrompt(i)} className="rounded-full bg-white/8 px-2.5 py-1 text-[12px] text-white/70 hover:bg-white/15">
              {i}
            </button>
          ))}
        </div>
        <button
          onClick={generate}
          disabled={generating}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2af5ff] via-[#a466ff] to-[#ff3dbe] py-3 text-[15px] font-bold text-black transition active:scale-[0.98] disabled:opacity-70"
        >
          {generating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Ban raha hai… (~20s)
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" /> Generate background
            </>
          )}
        </button>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Presets</h3>
          <button
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[13px] font-semibold hover:bg-white/15"
          >
            <Upload className="h-3.5 w-3.5" /> Upload photo
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
        <div className="grid grid-cols-4 gap-2">
          {PRESETS.map((pr) => {
            const b = { kind: 'preset', id: pr.id } as const
            return (
              <Thumb key={pr.id} active={isActive(b)} onClick={() => setBg(b)} label={pr.name} style={{ background: presetThumb(pr) }} />
            )
          })}
        </div>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-semibold">My backgrounds <span className="font-hindi font-normal text-white/45">· मेरे</span></h3>
        {images.length ? (
          <div className="grid grid-cols-4 gap-2">
            {images.map((img) => {
              const b = { kind: 'image', id: img.id } as const
              return (
                <div key={img.id} className="relative">
                  <Thumb active={isActive(b)} onClick={() => setBg(b)} label={img.source === 'ai' ? 'AI' : 'Photo'} style={{ background: `url("${img.url}") center / cover` }} />
                  <button onClick={() => remove(img.id)} aria-label="Delete background" className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full bg-black/80 text-white/80 ring-1 ring-white/20 hover:text-[#ff3dbe]">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              )
            })}
          </div>
        ) : (
          <button onClick={() => fileRef.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 py-6 text-sm text-white/50 hover:border-white/30">
            <ImagePlus className="h-4 w-4" /> Apni photo upload karein ya AI se banayein
          </button>
        )}
        <p className="mt-2 text-[11px] text-white/35">Photos are stored only on this device.</p>
      </section>

      <section className="rounded-2xl border border-white/8 bg-white/[0.03] p-4">
        <div className="mb-3 flex items-center justify-between text-sm">
          <span className="font-semibold">Darken <span className="font-hindi font-normal text-white/50">· readability</span></span>
          <span className="tabular-nums text-white/60">{Math.round(settings.dim * 100)}%</span>
        </div>
        <input type="range" min={0} max={0.85} step={0.05} value={settings.dim} onChange={(e) => update({ dim: Number(e.target.value) })} className="neon-range w-full" aria-label="Background darkness" />
      </section>
    </div>
  )
}

function Thumb({ active, onClick, label, style }: { active: boolean; onClick: () => void; label: string; style: React.CSSProperties }) {
  return (
    <button
      onClick={onClick}
      className={`relative aspect-[9/14] w-full overflow-hidden rounded-xl ring-2 transition active:scale-95 ${active ? 'ring-[#2af5ff] shadow-[0_0_18px_rgba(42,245,255,.6)]' : 'ring-white/10 hover:ring-white/30'}`}
      style={style}
      aria-label={label}
    >
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-1.5 pb-1 pt-4 text-left text-[10px] font-semibold">{label}</span>
      {active && (
        <span className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-[#2af5ff] text-black">
          <Check className="h-3 w-3" strokeWidth={3} />
        </span>
      )}
    </button>
  )
}

/* ---------------- General ---------------- */

const LANGS: Array<[string, string]> = [
  ['hi-IN', 'हिन्दी (Hindi)'],
  ['en-IN', 'English (India) / Hinglish'],
  ['en-US', 'English (US)'],
  ['en-GB', 'English (UK)'],
  ['mr-IN', 'मराठी (Marathi)'],
  ['bn-IN', 'বাংলা (Bengali)'],
  ['ta-IN', 'தமிழ் (Tamil)'],
  ['te-IN', 'తెలుగు (Telugu)'],
  ['gu-IN', 'ગુજરાતી (Gujarati)'],
  ['pa-IN', 'ਪੰਜਾਬੀ (Punjabi)'],
  ['ur-IN', 'اردو (Urdu)'],
]

function GeneralPanel({ settings, update, onClearChat, installPrompt }: Props) {
  const [confirm, setConfirm] = useState(false)
  return (
    <div className="space-y-4">
      <SpeedControl settings={settings} update={update} />

      <div className="rounded-2xl border border-white/8 bg-white/[0.03] p-4">
        <label className="text-sm font-semibold" htmlFor="lang">
          Voice input language <span className="font-hindi font-normal text-white/50">· बोलने की भाषा</span>
        </label>
        <select
          id="lang"
          value={settings.listenLang}
          onChange={(e) => update({ listenLang: e.target.value })}
          className="mt-2 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-[15px] outline-none focus:border-[#2af5ff]/60"
        >
          {LANGS.map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
        <p className="mt-2 text-[12px] text-white/45">Zenvo replies in whatever language you speak or type — Hindi by default.</p>
      </div>

      <button
        onClick={() => update({ autoListen: !settings.autoListen })}
        className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/8 bg-white/[0.03] p-4 text-left"
        role="switch"
        aria-checked={settings.autoListen}
      >
        <div>
          <div className="text-sm font-semibold">Hands-free mode</div>
          <div className="text-[12px] text-white/50">Mic turns back on automatically after Zenvo finishes speaking.</div>
        </div>
        <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${settings.autoListen ? 'bg-[#2af5ff]' : 'bg-white/15'}`}>
          <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${settings.autoListen ? 'left-6' : 'left-1'}`} />
        </span>
      </button>

      {installPrompt && (
        <button onClick={installPrompt} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3 text-[15px] font-bold text-black">
          <Download className="h-4 w-4" /> Install Zenvo app
        </button>
      )}

      <div className="rounded-2xl border border-[#ff3dbe]/25 bg-[#ff3dbe]/5 p-4">
        {confirm ? (
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">Saari chat delete karein?</span>
            <div className="flex gap-2">
              <button onClick={() => setConfirm(false)} className="rounded-full bg-white/10 px-3.5 py-1.5 text-sm">Cancel</button>
              <button
                onClick={() => {
                  onClearChat()
                  setConfirm(false)
                }}
                className="rounded-full bg-[#ff3dbe] px-3.5 py-1.5 text-sm font-semibold text-white"
              >
                Delete
              </button>
            </div>
          </div>
        ) : (
          <button onClick={() => setConfirm(true)} className="flex w-full items-center gap-2 text-sm font-semibold text-[#ff8ad8]">
            <Trash2 className="h-4 w-4" /> Clear chat history <span className="font-hindi font-normal opacity-70">· चैट मिटाएँ</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-4 rounded-3xl border border-white/8 bg-gradient-to-br from-white/[0.06] to-transparent p-4">
        <Logo className="h-16 w-16 shrink-0" />
        <div>
          <div className="text-[15px] font-bold">Zenvo AI Chatbot</div>
          <div className="text-[13px] text-white/60">Made by <span className="font-semibold text-white">Harsh OP</span> ki team</div>
          <div className="mt-1 text-[11px] text-white/35">© {new Date().getFullYear()} Harsh OP · v1.0</div>
        </div>
      </div>
    </div>
  )
}
