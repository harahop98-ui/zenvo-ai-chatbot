import { createFileRoute } from '@tanstack/react-router'
import { handleVoices } from '@/lib/server/tts'

export const Route = createFileRoute('/api/voices')({
  server: { handlers: { GET: () => handleVoices() } },
})
