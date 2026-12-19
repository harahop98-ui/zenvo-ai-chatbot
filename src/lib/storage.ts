export type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
  via: 'text' | 'voice'
  ts: number
  error?: boolean
}

export type BackgroundSetting = { kind: 'preset'; id: string } | { kind: 'image'; id: string }

export type Settings = {
  voiceId: string // VoiceDef.id, '' = auto
  speed: number
  background: BackgroundSetting
  dim: number // 0..0.9 overlay darkness over backgrounds
  listenLang: string // speech recognition language
  autoListen: boolean // hands-free loop
  favorites: string[]
}

export const DEFAULT_SETTINGS: Settings = {
  voiceId: '',
  speed: 1,
  background: { kind: 'preset', id: 'aurora' },
  dim: 0.45,
  listenLang: 'hi-IN',
  autoListen: true,
  favorites: [],
}

const SETTINGS_KEY = 'zenvo.settings.v1'
const HISTORY_KEY = 'zenvo.history.v1'

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const s = JSON.parse(raw)
    const merged = { ...DEFAULT_SETTINGS, ...s }
    if (!Array.isArray(merged.favorites)) merged.favorites = []
    if (typeof merged.speed !== 'number' || !isFinite(merged.speed)) merged.speed = 1
    merged.speed = Math.min(2, Math.max(0.5, merged.speed))
    if (!merged.background || typeof merged.background.id !== 'string') merged.background = DEFAULT_SETTINGS.background
    return merged
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s))
  } catch {}
}

export function loadHistory(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    const arr = raw ? JSON.parse(raw) : []
    if (!Array.isArray(arr)) return []
    return arr.filter(
      (m) => m && typeof m.id === 'string' && typeof m.content === 'string' && (m.role === 'user' || m.role === 'assistant'),
    )
  } catch {
    return []
  }
}

export function saveHistory(msgs: ChatMessage[]) {
  const trimmed = msgs.filter((m) => m.content.trim()).slice(-200)
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed))
  } catch {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed.slice(-40)))
    } catch {}
  }
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

/* ---------- IndexedDB image store (uploaded + AI generated backgrounds) ---------- */

export type StoredImage = { id: string; blob: Blob; source: 'upload' | 'ai'; prompt?: string; ts: number }

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('No IndexedDB'))
    const req = indexedDB.open('zenvo', 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('images', { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction('images', mode)
    const r = fn(t.objectStore('images'))
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}

export const imageStore = {
  put: (img: StoredImage) => tx('readwrite', (s) => s.put(img)),
  get: (id: string) => tx<StoredImage | undefined>('readonly', (s) => s.get(id)),
  remove: (id: string) => tx('readwrite', (s) => s.delete(id)),
  all: async () => {
    const list = await tx<StoredImage[]>('readonly', (s) => s.getAll())
    return list.sort((a, b) => b.ts - a.ts)
  },
}

/** Downscale + re-encode an image to keep storage small. */
export async function compressImage(src: Blob, maxSide = 1600): Promise<Blob> {
  const url = URL.createObjectURL(src)
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image()
      i.onload = () => res(i)
      i.onerror = () => rej(new Error('Image load failed'))
      i.src = url
    })
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.max(1, Math.round(img.naturalWidth * scale))
    const h = Math.max(1, Math.round(img.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return src
    ctx.drawImage(img, 0, 0, w, h)
    const out = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.85))
    return out ?? src
  } finally {
    URL.revokeObjectURL(url)
  }
}
