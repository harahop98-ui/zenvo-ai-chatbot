import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Mic, Square } from 'lucide-react'

type Props = {
  busy: boolean
  onSend: (text: string) => void
  onStop: () => void
  onMic: () => void
}

export function Composer({ busy, onSend, onStop, onMic }: Props) {
  const [text, setText] = useState('')
  const ta = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const el = ta.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 160) + 'px'
  }, [text])

  const submit = () => {
    const t = text.trim()
    if (!t) return
    onSend(t)
    setText('')
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-3 sm:px-5">
      <div className="glass-strong neon-border flex items-end gap-2 rounded-[28px] p-1.5 pl-4 shadow-[0_10px_40px_-12px_rgba(42,245,255,.35)]">
        <textarea
          ref={ta}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              if (!busy) submit()
            }
          }}
          placeholder="Message Zenvo… कुछ भी पूछो"
          className="max-h-40 min-h-[44px] flex-1 resize-none bg-transparent py-2.5 text-[16px] leading-6 text-white placeholder:text-white/35 outline-none"
          enterKeyHint="send"
          aria-label="Message"
        />
        {busy ? (
          <button onClick={onStop} aria-label="Stop" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10 text-white transition active:scale-90">
            <Square className="h-4 w-4 fill-current" />
          </button>
        ) : text.trim() ? (
          <button onClick={submit} aria-label="Send" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#2af5ff] to-[#a466ff] text-black shadow-[0_0_20px_rgba(42,245,255,.5)] transition active:scale-90">
            <ArrowUp className="h-5 w-5" strokeWidth={2.6} />
          </button>
        ) : (
          <button onClick={onMic} aria-label="Start voice mode" className="group relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#ff3dbe] via-[#a466ff] to-[#2af5ff] text-white shadow-[0_0_22px_rgba(164,102,255,.6)] transition active:scale-90">
            <span className="absolute inset-0 rounded-full bg-[#a466ff] opacity-40 blur-md transition group-hover:opacity-70" />
            <Mic className="relative h-5 w-5" strokeWidth={2.4} />
          </button>
        )}
      </div>
      <p className="mt-2 text-center text-[10.5px] text-white/35">
        Zenvo AI can make mistakes · Made by <span className="text-white/60">Harsh OP</span> ki team
      </p>
    </div>
  )
}
