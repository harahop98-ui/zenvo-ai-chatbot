export type Preset = { id: string; name: string; css: string; image?: string }

const cdn = (file: string, w: number) => `/.netlify/images?url=/img/${file}&w=${w}&fm=webp&q=78`

export const PRESETS: Preset[] = [
  { id: 'aurora', name: 'Aurora', image: 'aurora.jpg', css: '' },
  { id: 'city', name: 'Neon City', image: 'city.jpg', css: '' },
  { id: 'nebula', name: 'Nebula', image: 'nebula.jpg', css: '' },
  { id: 'waves', name: 'Glass Waves', image: 'waves.jpg', css: '' },
  {
    id: 'midnight',
    name: 'Midnight',
    css: 'radial-gradient(120% 80% at 50% 0%, #1a1240 0%, #07060f 55%, #000 100%)',
  },
  {
    id: 'cyber',
    name: 'Cyber Glow',
    css: 'radial-gradient(60% 50% at 15% 20%, rgba(0,255,213,.35), transparent 70%), radial-gradient(55% 45% at 85% 75%, rgba(255,0,170,.35), transparent 70%), #05050a',
  },
  {
    id: 'lime',
    name: 'Volt',
    css: 'radial-gradient(70% 55% at 80% 10%, rgba(190,255,0,.25), transparent 70%), radial-gradient(60% 60% at 10% 90%, rgba(0,140,255,.3), transparent 70%), #030407',
  },
  { id: 'black', name: 'Pure Black', css: '#000' },
]

export function presetStyle(p: Preset, width = 1080): string {
  if (p.image) {
    const w = typeof window !== 'undefined' && window.innerWidth > 900 ? 1920 : width
    return `url("${cdn(p.image, w)}") center / cover no-repeat, #05050a`
  }
  return p.css
}

export function presetThumb(p: Preset): string {
  return p.image ? `url("${cdn(p.image, 240)}") center / cover no-repeat` : p.css
}
