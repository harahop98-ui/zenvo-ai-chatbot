import { memo, useEffect, useRef, useState } from 'react'
import { Streamdown } from 'streamdown'
import { Check, Copy, Mic, Square, Volume2 } from 'lucide-react'
import type { ChatMessage } from '@/lib/storage'
import { Logo } from './Logo'

const SUGGESTIONS = [
  'मुझे एक मज़ेदार fact बताओ 🤯',
  'Tumhe kisne banaya?',
  'Aaj ke liye ek motivation quote do',
  'Write a short poem about the monsoon',
]

type Props = {
  messages: ChatMessage[]
  busy: boolean
  replayingId: string | null
  onSuggestion: (t: string) => void
  onReplay: (m: ChatMessage) => void
  bottomPad: number
}

export function MessageList({ messages, busy, replayingId, onSuggestion, onReplay, bottomPad }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const stick = useRef(true)

  useEffect(() => {
    const el = ref.current
    if (el && stick.current) el.scrollTo({ top: el.scrollHeight, behavior: busy ? 'auto' : 'smooth' })
  }, [messages, busy, bottomPad])

  const onScroll = () => {
    const el = ref.current
    if (!el) return
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120
  }

  if (!messages.length) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 text-center fade-in" style={{ paddingBottom: bottomPad }}>
        <div className="relative mb-6">
          <div className="absolute -inset-6 rounded-full bg-[radial-gradient(circle,rgba(42,245,255,.35),rgba(164,102,255,.15)_50%,transparent_72%)] blur-xl" />
          <Logo className="relative h-20 w-20" />
        </div>
        <h2 className="text-[1.65rem] font-bold leading-tight tracking-tight">
          नमस्ते! मैं <span className="neon-text">Zenvo</span> हूँ
        </h2>
        <p className="mt-2 max-w-xs text-sm text-white/60 font-hindi text-[15px]">
          Type karo ya mic dabao — main Hindi aur English dono samajhta hoon.
        </p>
        <div className="mt-7 grid w-full max-w-md gap-2.5">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => onSuggestion(s)}
              className="glass rounded-2xl px-4 py-3 text-left text-sm text-white/85 transition hover:border-[#2af5ff]/50 hover:bg-white/5 active:scale-[0.98]"
            >
              {s}
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div ref={ref} onScroll={onScroll} className="flex-1 overflow-y-auto overscroll-contain">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-3 pt-4 sm:px-5" style={{ paddingBottom: bottomPad + 12 }}>
        {messages.map((m, i) => (
          <Bubble
            key={m.id}
            m={m}
            streaming={busy && i === messages.length - 1 && m.role === 'assistant'}
            replaying={replayingId === m.id}
            onReplay={onReplay}
          />
        ))}
      </div>
    </div>
  )
}

const Bubble = memo(function Bubble({
  m,
  streaming,
  replaying,
  onReplay,
}: {
  m: ChatMessage
  streaming: boolean
  replaying: boolean
  onReplay: (m: ChatMessage) => void
}) {
  const [copied, setCopied] = useState(false)
  const isUser = m.role === 'user'

  if (isUser) {
    return (
      <div className="msg-in flex justify-end">
        <div className="bubble-user max-w-[85%] whitespace-pre-wrap break-words rounded-3xl rounded-br-lg px-4 py-2.5 text-[15px] leading-relaxed">
          {m.via === 'voice' && <Mic className="mr-1.5 -mt-0.5 inline h-3.5 w-3.5 text-[#2af5ff]" />}
          {m.content}
        </div>
      </div>
    )
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(m.content)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {}
  }

  return (
    <div className="msg-in flex items-end gap-2">
      <Logo className="mb-1 h-7 w-7 shrink-0" />
      <div className="min-w-0 max-w-[88%]">
        <div className={`bubble-ai rounded-3xl rounded-bl-lg px-4 py-3 ${m.error ? 'border-[#ff3dbe]/40' : ''}`}>
          {m.content ? (
            <div className="md">
              <Streamdown>{m.content}</Streamdown>
            </div>
          ) : (
            <div className="flex h-6 items-center gap-1.5 px-1">
              <span className="typing-dot" />
              <span className="typing-dot" />
              <span className="typing-dot" />
            </div>
          )}
        </div>
        {!streaming && m.content && (
          <div className="mt-1 flex gap-1 pl-2 text-white/45">
            <button onClick={copy} className="rounded-full p-1.5 hover:bg-white/10 hover:text-white" aria-label="Copy">
              {copied ? <Check className="h-3.5 w-3.5 text-[#c6ff3d]" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
            <button onClick={() => onReplay(m)} className="rounded-full p-1.5 hover:bg-white/10 hover:text-white" aria-label={replaying ? 'Stop' : 'Listen'}>
              {replaying ? <Square className="h-3.5 w-3.5 text-[#ff3dbe]" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
            {m.via === 'voice' && <span className="self-center pl-1 text-[10px] uppercase tracking-widest">voice</span>}
          </div>
        )}
      </div>
    </div>
  )
})
