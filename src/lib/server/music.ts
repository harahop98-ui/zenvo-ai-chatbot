// Music search. Works with no keys (Apple iTunes catalog, 30-second previews).
// Optional YOUTUBE_API_KEY enables full songs through the embedded YouTube player.

export type Track = {
  id: string
  source: 'youtube' | 'preview'
  title: string
  artist: string
  artwork?: string
  url?: string // preview audio URL
  link?: string // page to open the full song
}

const clean = (s: string) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')

async function searchYouTube(q: string, key: string, signal: AbortSignal): Promise<Track[]> {
  const u = new URL('https://www.googleapis.com/youtube/v3/search')
  u.search = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    videoEmbeddable: 'true',
    videoCategoryId: '10',
    maxResults: '6',
    q,
    key,
  }).toString()
  const r = await fetch(u, { signal })
  if (!r.ok) {
    console.error('youtube search failed', r.status)
    return []
  }
  const d: any = await r.json()
  return (Array.isArray(d?.items) ? d.items : [])
    .filter((it: any) => typeof it?.id?.videoId === 'string')
    .map((it: any) => ({
      id: it.id.videoId,
      source: 'youtube' as const,
      title: clean(String(it.snippet?.title ?? 'Song')).slice(0, 120),
      artist: clean(String(it.snippet?.channelTitle ?? '')).slice(0, 80),
      artwork: it.snippet?.thumbnails?.medium?.url || it.snippet?.thumbnails?.default?.url,
      link: `https://www.youtube.com/watch?v=${it.id.videoId}`,
    }))
}

async function searchItunes(q: string, signal: AbortSignal): Promise<Track[]> {
  const u = new URL('https://itunes.apple.com/search')
  u.search = new URLSearchParams({ term: q, media: 'music', entity: 'song', limit: '10', country: 'IN' }).toString()
  const r = await fetch(u, { signal })
  if (!r.ok) {
    console.error('itunes search failed', r.status)
    return []
  }
  const d: any = await r.json()
  return (Array.isArray(d?.results) ? d.results : [])
    .filter((t: any) => typeof t?.previewUrl === 'string' && /^https:\/\//.test(t.previewUrl))
    .map((t: any) => ({
      id: String(t.trackId),
      source: 'preview' as const,
      title: String(t.trackName ?? 'Song').slice(0, 120),
      artist: String(t.artistName ?? '').slice(0, 80),
      artwork: typeof t.artworkUrl100 === 'string' ? t.artworkUrl100.replace('100x100', '300x300') : undefined,
      url: t.previewUrl,
      link: typeof t.trackViewUrl === 'string' ? t.trackViewUrl : undefined,
    }))
}

export async function handleMusic(request: Request): Promise<Response> {
  const q = (new URL(request.url).searchParams.get('q') || '').replace(/\s+/g, ' ').trim().slice(0, 120)
  if (!q) return Response.json({ error: 'Song name missing' }, { status: 400 })
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(8000)])
  const key = process.env.YOUTUBE_API_KEY?.trim()
  const [yt, it] = await Promise.all([
    key ? searchYouTube(q, key, signal).catch(() => []) : Promise.resolve([] as Track[]),
    searchItunes(q, signal).catch(() => [] as Track[]),
  ])
  return Response.json(
    { query: q, tracks: [...yt, ...it] },
    { headers: { 'Cache-Control': 'public, max-age=600' } },
  )
}
