import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Splash } from '@/components/Splash'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import ZenvoApp from '@/components/ZenvoApp'

export const Route = createFileRoute('/')({ component: Home })

function Home() {
  const [mounted, setMounted] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setMounted(true)
    const t = setTimeout(() => setReady(true), 900)
    if ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(location.hostname)) {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
    return () => clearTimeout(t)
  }, [])

  return (
    <>
      {mounted && (
        <ErrorBoundary>
          <ZenvoApp />
        </ErrorBoundary>
      )}
      <Splash hide={ready} />
    </>
  )
}
