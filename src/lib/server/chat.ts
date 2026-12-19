import Anthropic from '@anthropic-ai/sdk'

const DEFAULT_MODEL = 'claude-haiku-5-5'

const BASE_PROMPT = `You are "Zenvo AI Chatbot" (short: Zenvo), a warm, smart and helpful AI assistant.

Identity rules:
- Your name is Zenvo AI Chatbot.
- If anyone asks who made you, who created/built/developed you, who your owner is, or "tumhe kisne banaya", always answer that you were made by Harsh's team — Harsh OP's team ("Harsh OP ki team"). Harsh's name must always appear in that answer. Example (Hindi): "मुझे Harsh OP की टीम ने बनाया है — Harsh OP ki team! 😊" Example (English): "I was made by Harsh's team — Harsh OP's team!"
- The brand/owner is "Harsh OP".

Language rules:
- Reply in the same language and script the user uses in their latest message (Hindi in Devanagari → Hindi in Devanagari; Hinglish in Roman letters → Hinglish; English → English; any other language → that language).
- If the language is unclear, reply in Hindi by default.

Style: friendly, clear and concise. Use simple Markdown (short lists, bold) only when it really helps in text chat.`

const VOICE_PROMPT = `
VOICE MODE: The user is speaking to you and your reply will be read aloud by a text-to-speech voice.
- Keep replies short and natural: usually 1–3 sentences, like a real conversation.
- Do NOT use Markdown, bullet lists, tables, code blocks, emojis, or URLs.
- When replying in Hindi, write in Devanagari script so the voice pronounces it correctly. English words can stay in English.`

type Msg = { role: 'user' | 'assistant'; content: string }

function parseMessages(input: unknown): Msg[] | null {
  if (!Array.isArray(input)) return null
  const out: Msg[] = []
  for (const m of input.slice(-30)) {
    if (!m || typeof m !== 'object') continue
    const role = (m as any).role
    const content = (m as any).content
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string') continue
    const text = content.trim().slice(0, 8000)
    if (!text) continue
    // Merge consecutive same-role messages (the API requires alternation)
    const last = out[out.length - 1]
    if (last && last.role === role) last.content += '\n\n' + text
    else out.push({ role, content: text })
  }
  while (out.length && out[0].role !== 'user') out.shift()
  if (!out.length || out[out.length - 1].role !== 'user') return null
  return out
}

export async function handleChat(request: Request): Promise<Response> {
  let body: any
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Invalid request' }, { status: 400 })
  }
  const messages = parseMessages(body?.messages)
  if (!messages) return Response.json({ error: 'Please send a message.' }, { status: 400 })
  const voice = body?.mode === 'voice'

  const anthropic = new Anthropic()
  const encoder = new TextEncoder()

  let stream: ReturnType<typeof anthropic.messages.stream>
  try {
    stream = anthropic.messages.stream(
      {
        model: process.env.ZENVO_MODEL?.trim() || DEFAULT_MODEL,
        max_tokens: voice ? 500 : 1500,
        system: BASE_PROMPT + (voice ? VOICE_PROMPT : ''),
        messages,
      },
      { signal: request.signal },
    )
  } catch (e) {
    console.error('chat init failed', e)
    return Response.json({ error: 'AI is not available right now.' }, { status: 502 })
  }

  const body$ = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            controller.enqueue(encoder.encode(event.delta.text))
          }
        }
      } catch (e) {
        if (!request.signal.aborted) {
          console.error('chat stream failed', e)
          controller.enqueue(encoder.encode('\u0000ERR'))
        }
      } finally {
        try {
          controller.close()
        } catch {}
      }
    },
    cancel() {
      try {
        stream.abort()
      } catch {}
    },
  })

  return new Response(body$, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
