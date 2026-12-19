import { useState } from 'react'

/** Shows /logo.png (replaceable by the owner) with an SVG fallback. */
export function Logo({ className = '' }: { className?: string }) {
  const [src, setSrc] = useState('/logo.png')
  return (
    <img
      src={src}
      onError={() => src !== '/logo.svg' && setSrc('/logo.svg')}
      alt="Harsh OP logo"
      className={`rounded-full object-cover bg-black ring-1 ring-white/20 ${className}`}
      draggable={false}
    />
  )
}
