'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

import { useLastRun } from '@/app/providers'
import type { RunMode } from '@/lib/types'

const ROUTE: Record<RunMode, string> = {
  daily: '/play/daily/result',
  duel: '/play/duel/result',
  'battle-royale': '/play/battle-royale/result',
  freeplay: '/play/free-play/result',
}

/** Legacy `/play/result` entry: forwards to the mode-owned result route. */
export function ResultRedirect({ guest = false }: { guest?: boolean }) {
  const router = useRouter()
  const { last, ready } = useLastRun()

  useEffect(() => {
    if (!ready) return
    const suffix = guest ? '?guest=1' : ''
    router.replace(`${ROUTE[last?.mode ?? 'daily']}${suffix}`)
  }, [ready, last, guest, router])

  return <div className="min-h-screen bg-ink" />
}
