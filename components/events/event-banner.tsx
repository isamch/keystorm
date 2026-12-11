'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Sparkles, X } from 'lucide-react'

import { EventCountdown, useEventClock } from '@/components/events/event-countdown'
import { EventStatusBadge } from '@/components/events/event-status-badge'
import { EVENT_THEME_STYLES } from '@/components/events/event-theme'
import {
  EVENT_KIND_LABELS,
  fetchPlatformEvents,
  formatEventRemaining,
  type EventFeed,
  type PlatformEvent,
} from '@/lib/events'

function pickEvent(events: PlatformEvent[]): PlatformEvent | null {
  return (
    events.find((event) => event.featured && event.status === 'live') ??
    events.find((event) => event.status === 'live') ??
    events.find((event) => event.featured && event.status === 'scheduled') ??
    events.find((event) => event.status === 'scheduled') ??
    null
  )
}

export function EventBanner() {
  const pathname = usePathname()
  const reduced = useReducedMotion()
  const [feed, setFeed] = useState<EventFeed | null>(null)
  const [dismissed, setDismissed] = useState<string | null>(null)
  const event = useMemo(() => (feed ? pickEvent(feed.events) : null), [feed])
  const now = useEventClock(feed?.now ?? null)

  useEffect(() => {
    let active = true
    const load = () => {
      void fetchPlatformEvents(12).then((next) => {
        if (active && next) setFeed(next)
      })
    }
    load()
    const timer = window.setInterval(load, 60_000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    if (!event) return
    try {
      if (window.sessionStorage.getItem(`keystorm:event-dismissed:${event.id}`)) {
        setDismissed(event.id)
      }
    } catch {
      setDismissed(null)
    }
  }, [event])

  const hiddenByRoute = pathname.startsWith('/events') || pathname.startsWith('/admin')
  const visible = Boolean(event) && !hiddenByRoute && dismissed !== event?.id

  if (!event) return null

  const theme = EVENT_THEME_STYLES[event.theme]
  const live = event.status === 'live'
  const target = live ? event.endsAt : event.startsAt
  const countdownLabel = live ? 'Ends in' : 'Starts in'
  const timing = live
    ? formatEventRemaining(event.endsAt, now)
    : `Opens ${new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric' }).format(new Date(event.startsAt))}`

  const dismiss = () => {
    setDismissed(event.id)
    try {
      window.sessionStorage.setItem(`keystorm:event-dismissed:${event.id}`, '1')
    } catch {
      return
    }
  }

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.aside
          key={event.id}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-20 shrink-0 overflow-hidden border-b border-line bg-ink/85 text-fg"
          aria-label={`${event.title} event`}
        >
          <div className={`absolute inset-0 bg-gradient-to-r ${theme.gradient}`} aria-hidden />
          {!reduced && (
            <>
              <motion.div
                aria-hidden
                className={`pointer-events-none absolute -left-16 top-1/2 h-28 w-52 -translate-y-1/2 rounded-full blur-3xl ${theme.orbA}`}
                animate={{ x: [0, 80, 0], scale: [1, 1.35, 1] }}
                transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
              />
              <motion.div
                aria-hidden
                className={`pointer-events-none absolute right-10 top-0 h-24 w-52 rounded-full blur-3xl ${theme.orbB}`}
                animate={{ x: [0, -70, 0], y: [0, 12, 0] }}
                transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
              />
            </>
          )}

          <div className="relative mx-auto flex w-full max-w-6xl items-center gap-2.5 px-3 py-2.5 sm:gap-3 sm:px-6">
            <span className={`hidden shrink-0 rounded-full border p-1.5 sm:inline-flex ${theme.chip}`}>
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
            </span>

            <EventStatusBadge status={event.status} className="hidden sm:inline-flex" />

            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-2">
                <p className="truncate text-[13px] font-bold tracking-tight text-fg">{event.title}</p>
                <span className="hidden shrink-0 font-mono text-[9px] uppercase tracking-[0.16em] text-mute md:inline">
                  {EVENT_KIND_LABELS[event.kind]}
                </span>
                {event.rewardMultiplier > 1 && (
                  <span className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-bold ${theme.chip}`}>
                    ×{event.rewardMultiplier} rewards
                  </span>
                )}
              </div>
              <p className="truncate text-[11px] text-dim sm:text-xs">{event.tagline || timing}</p>
            </div>

            <div className="hidden shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-black/20 px-2.5 py-1 text-[10px] text-mute md:flex">
              <span>{countdownLabel}</span>
              <EventCountdown endsAt={target} now={now} compact />
            </div>

            <Link
              href={event.ctaHref}
              className="group inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-fg transition-transform hover:scale-[1.03] hover:bg-white/15"
            >
              <span className="hidden sm:inline">{event.ctaLabel}</span>
              <span className="sm:hidden">Join</span>
              <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>

            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss event banner"
              className="shrink-0 rounded-full p-1.5 text-mute transition-colors hover:bg-white/10 hover:text-fg"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}
