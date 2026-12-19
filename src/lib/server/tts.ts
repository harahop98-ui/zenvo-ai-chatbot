// Text-to-speech proxy. Keys stay on the server:
//   ELEVENLABS_API_KEY  -> ElevenLabs voices (optional ELEVENLABS_MODEL)
//   OPENAI_TTS_API_KEY  -> OpenAI TTS voices (optional OPENAI_TTS_MODEL)

const OPENAI_VOICES = new Set([
  'alloy', 'ash', 'ballad', 'coral', 'echo', 'fable', 'nova', 'onyx', 'sage', 'shimmer', 'verse',
])

export function ttsProviders() {
  return {
    elevenlabs: Boolean(process.env.ELEVENLABS_API_KEY),
    openai: Boolean(process.env.OPENAI_TTS_API_KEY),
  }
}

export async function handleTts(request: Request): Promise<Response> {
  let body: any
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Invalid request' }, { status: 400 })
  }
  const provider = body?.provider
  const voiceId = typeof body?.voiceId === 'string' ? body.voiceId.trim() : ''
  const text = typeof body?.text === 'string' ? body.text.trim().slice(0, 1200) : ''
  const style = typeof body?.style === 'string' ? body.style.slice(0, 300) : ''
  if (!text || !voiceId) return Response.json({ error: 'Missing text or voice' }, { status: 400 })

  try {
    let upstream: Response
    if (provider === 'elevenlabs') {
      const key = process.env.ELEVENLABS_API_KEY
      if (!key) return Response.json({ error: 'ElevenLabs is not configured' }, { status: 503 })
      if (!/^[A-Za-z0-9]{8,40}$/.test(voiceId)) return Response.json({ error: 'Bad voice' }, { status: 400 })
      upstream = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
        {
          method: 'POST',
          headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
          body: JSON.stringify({
            text,
            model_id: process.env.ELEVENLABS_MODEL?.trim() || 'eleven_flash_v2_5',
            voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true },
          }),
          signal: request.signal,
        },
      )
    } else if (provider === 'openai') {
      const key = process.env.OPENAI_TTS_API_KEY
      if (!key) return Response.json({ error: 'OpenAI TTS is not configured' }, { status: 503 })
      if (!OPENAI_VOICES.has(voiceId)) return Response.json({ error: 'Bad voice' }, { status: 400 })
      const model = process.env.OPENAI_TTS_MODEL?.trim() || 'gpt-4o-mini-tts'
      upstream = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          voice: voiceId,
          input: text,
          response_format: 'mp3',
          ...(style && model.includes('gpt') ? { instructions: style } : {}),
        }),
        signal: request.signal,
      })
    } else {
      return Response.json({ error: 'Unknown provider' }, { status: 400 })
    }

    if (!upstream.ok || !upstream.body) {
      console.error('tts upstream error', provider, upstream.status)
      return Response.json({ error: 'Voice service error' }, { status: 502 })
    }
    return new Response(upstream.body, {
      headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' },
    })
  } catch (e) {
    if (request.signal.aborted) return new Response(null, { status: 499 })
    console.error('tts failed', e)
    return Response.json({ error: 'Voice service error' }, { status: 502 })
  }
}

type ElVoice = { id: string; name: string; desc: string; gender?: string }
let elCache: { at: number; voices: ElVoice[] } | null = null

export async function handleVoices(): Promise<Response> {
  const providers = ttsProviders()
  let elevenlabsVoices: ElVoice[] = []
  const key = process.env.ELEVENLABS_API_KEY
  if (key) {
    if (elCache && Date.now() - elCache.at < 10 * 60_000) {
      elevenlabsVoices = elCache.voices
    } else {
      try {
        const res = await fetch('https://api.elevenlabs.io/v1/voices', {
          headers: { 'xi-api-key': key },
          signal: AbortSignal.timeout(8000),
        })
        if (res.ok) {
          const data: any = await res.json()
          elevenlabsVoices = (Array.isArray(data?.voices) ? data.voices : [])
            .filter((v: any) => typeof v?.voice_id === 'string' && typeof v?.name === 'string')
            .slice(0, 200)
            .map((v: any) => {
              const l = v.labels || {}
              const desc = [l.description || l.descriptive, l.accent, l.age, l.use_case]
                .filter((x: unknown) => typeof x === 'string' && x)
                .join(' · ')
              return { id: v.voice_id, name: v.name.split(' - ')[0].slice(0, 40), desc, gender: l.gender }
            })
          elCache = { at: Date.now(), voices: elevenlabsVoices }
        }
      } catch (e) {
        console.error('voices fetch failed', e)
      }
    }
  }
  return Response.json(
    { providers, elevenlabsVoices },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
