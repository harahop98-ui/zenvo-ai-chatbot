import { createFileRoute } from '@tanstack/react-router'
import { handleBackground } from '@/lib/server/background'

export const Route = createFileRoute('/api/background')({
  server: { handlers: { POST: ({ request }) => handleBackground(request) } },
})
