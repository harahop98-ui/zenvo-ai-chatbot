import { GoogleGenAI } from '@google/genai'

export async function handleBackground(request: Request): Promise<Response> {
  let body: any
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Invalid request' }, { status: 400 })
  }
  const prompt = typeof body?.prompt === 'string' ? body.prompt.trim().slice(0, 500) : ''
  if (prompt.length < 3) return Response.json({ error: 'Please describe the background.' }, { status: 400 })

  try {
    const ai = new GoogleGenAI({
      apiKey: process.env.NETLIFY_AI_GATEWAY_KEY,
      httpOptions: { baseUrl: process.env.NETLIFY_AI_GATEWAY_URL?.replace(/\/$/, '') },
    })
    const response = await ai.models.generateContent({
      model: process.env.ZENVO_IMAGE_MODEL?.trim() || 'gemini-nano-banana-3',
      contents:
        'Create a beautiful vertical phone wallpaper (portrait, 9:16) to be used as a chat app background. ' +
        'It should be atmospheric, slightly dark and not too busy so white chat text stays readable. ' +
        'Absolutely no text, letters, logos or watermarks. The user describes it as: ' +
        prompt,
      config: { imageConfig: { aspectRatio: '9:16' } } as any,
    })
    const parts = response.candidates?.[0]?.content?.parts ?? []
    const img = parts.find((p) => p.inlineData?.data)?.inlineData
    if (!img?.data) {
      return Response.json(
        { error: 'Image nahi ban paayi. Try a different description.' },
        { status: 422 },
      )
    }
    return Response.json(
      { image: `data:${img.mimeType || 'image/png'};base64,${img.data}` },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (e) {
    console.error('background generation failed', e)
    return Response.json(
      { error: 'Background generator abhi busy hai. Please try again.' },
      { status: 502 },
    )
  }
}
