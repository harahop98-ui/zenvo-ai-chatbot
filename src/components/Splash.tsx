import { useEffect, useState } from 'react'

export function Splash({ hide }: { hide: boolean }) {
  const [gone, setGone] = useState(false)
  useEffect(() => {
    if (!hide) return
    const t = setTimeout(() => setGone(true), 650)
    return () => clearTimeout(t)
  }, [hide])
  if (gone) return null
  return (
    <div
      aria-hidden={hide}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#05050a] transition-opacity duration-600 ${hide ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
    >
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-1/2 h-[70vmin] w-[70vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(42,245,255,.22),rgba(164,102,255,.12)_45%,transparent_70%)] blur-2xl" />
      </div>
      <div className="relative">
        <div className="absolute -inset-3 rounded-full border-2 border-transparent border-t-[#2af5ff] border-r-[#a466ff] animate-spin [animation-duration:1.1s]" />
        <img src="/logo.png" onError={(e) => ((e.currentTarget as HTMLImageElement).src = '/logo.svg')} alt="" className="h-24 w-24 rounded-full bg-black ring-1 ring-white/20 object-cover" />
      </div>
      <h1 className="relative mt-8 text-2xl font-bold tracking-tight">
        <span className="neon-text">Zenvo</span> AI Chatbot
      </h1>
      <p className="relative mt-2 text-sm text-white/50 font-hindi">लोड हो रहा है… Loading</p>
      <p className="absolute bottom-[calc(24px+var(--safe-bottom))] text-[11px] uppercase tracking-[0.3em] text-white/35">by Harsh OP</p>
    </div>
  )
}
