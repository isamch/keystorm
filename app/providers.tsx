'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'

import { GlobalSoundLayer } from '@/components/GlobalSoundLayer'
import { ToastProvider } from '@/components/toast'
import type { LastRun } from '@/lib/types'

type RunContextValue = {
  last: LastRun | null
  ready: boolean
  setLast: (run: LastRun) => void
  clear: () => void
}

const STORAGE_KEY = 'keystorm:last-run'

const RunContext = createContext<RunContextValue | null>(null)

export function Providers({ children }: { children: React.ReactNode }) {
  const [last, setLastState] = useState<LastRun | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY)
      if (raw) setLastState(JSON.parse(raw) as LastRun)
    } catch {}
    setReady(true)
  }, [])

  const setLast = useCallback((run: LastRun) => {
    setLastState(run)
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(run))
    } catch {}
  }, [])

  const clear = useCallback(() => {
    setLastState(null)
    try {
      window.sessionStorage.removeItem(STORAGE_KEY)
    } catch {}
  }, [])

  return (
    <ToastProvider>
      <RunContext.Provider value={{ last, ready, setLast, clear }}>
        {children}
        <GlobalSoundLayer />
      </RunContext.Provider>
    </ToastProvider>
  )
}

export function useLastRun() {
  const ctx = useContext(RunContext)
  if (!ctx) throw new Error('useLastRun must be used inside <Providers>')
  return ctx
}
