'use client'

import { useEffect, useRef, useState } from 'react'
import { eventRemaining } from '@/lib/events'

export function useEventClock(serverNow: number | null): number {
  const offset = useRef(0)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (serverNow) {
      offset.current = serverNow - Date.now()
      setNow(Date.now() + offset.current)
    }
  }, [serverNow])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now() + offset.current)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  return now
}

type Props = {
  endsAt: string
  now: number
  compact?: boolean
}

export function EventCountdown({ endsAt, now, compact = false }: Props) {
  const remaining = eventRemaining(endsAt, now)

  if (compact) {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold tabular-nums text-fg">
        {remaining.days > 0 && <span>{remaining.days}d</span>}
        <span>{String(remaining.hours).padStart(2, '0')}h</span>
        <span>{String(remaining.minutes).padStart(2, '0')}m</span>
        <span className="text-mute">{String(remaining.seconds).padStart(2, '0')}s</span>
      </span>
    )
  }

  const cells = [
    { value: remaining.days, label: 'days' },
    { value: remaining.hours, label: 'hours' },
    { value: remaining.minutes, label: 'minutes' },
    { value: remaining.seconds, label: 'seconds' },
  ]

  return (
    <div className="grid grid-cols-4 gap-2" aria-live="off">
      {cells.map((cell) => (
        <div
          key={cell.label}
          className="rounded-xl border border-white/10 bg-black/25 px-2 py-2.5 text-center backdrop-blur-sm"
        >
          <div className="font-mono text-xl font-bold tabular-nums text-fg sm:text-2xl">
            {String(cell.value).padStart(2, '0')}
          </div>
          <div className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-mute">
            {cell.label}
          </div>
        </div>
      ))}
    </div>
  )
}
