import { createFileRoute } from '@tanstack/react-router'
import { handleTts } from '@/lib/server/tts'

export const Route = createFileRoute('/api/tts')({
  server: { handlers: { POST: ({ request }) => handleTts(request) } },
})
