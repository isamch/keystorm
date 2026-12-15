'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, CalendarDays, Clock3, Sparkles, Trophy } from 'lucide-react'

import { AppFrame } from '@/components/AppFrame'
import { EventCountdown, useEventClock } from '@/components/events/event-countdown'
import { EventStatusBadge } from '@/components/events/event-status-badge'
import { EVENT_THEME_STYLES } from '@/components/events/event-theme'
import {
  EVENT_KIND_LABELS,
  fetchPlatformEvents,
  formatEventDate,
  type EventFeed,
  type PlatformEvent,
} from '@/lib/events'

function EventCard({ event, now, compact = false }: { event: PlatformEvent; now: number; compact?: boolean }) {
  const theme = EVENT_THEME_STYLES[event.theme]
  const target = event.status === 'scheduled' ? event.startsAt : event.endsAt

  return (
    <motion.div
      layout
      whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      className={`group relative ${compact ? '' : 'h-full'}`}
    >
      <Link
        href={`/events/${event.slug}`}
        className={`relative flex h-full flex-col overflow-hidden rounded-2xl border ${theme.border} bg-ink/70 p-5 ${theme.glow} transition-colors hover:bg-ink`}
      >
        <div className={`absolute inset-0 bg-gradient-to-br ${theme.gradient} opacity-80 transition-opacity group-hover:opacity-100`} aria-hidden />
        <div className={`absolute -right-14 -top-14 h-40 w-40 rounded-full blur-3xl ${theme.orbA}`} aria-hidden />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <EventStatusBadge status={event.status} />
            <span className="rounded-full border border-white/10 bg-black/20 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.15em] text-mute">
              {EVENT_KIND_LABELS[event.kind]}
            </span>
          </div>
          {event.rewardMultiplier > 1 && (
            <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${theme.chip}`}>
              <Sparkles className="h-3 w-3" aria-hidden />×{event.rewardMultiplier}
            </span>
          )}
        </div>

        <div className="relative mt-8">
          <h3 className={`${compact ? 'text-lg' : 'text-xl sm:text-2xl'} font-black tracking-tight text-fg`}>{event.title}</h3>
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-dim">{event.tagline}</p>
        </div>

        <div className="relative mt-auto flex flex-wrap items-center justify-between gap-3 pt-6">
          <div className="flex items-center gap-1.5 text-[11px] text-mute">
            {event.status === 'finished' ? (
              <>
                <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                Ended {formatEventDate(event.endsAt)}
              </>
            ) : (
              <>
                <Clock3 className="h-3.5 w-3.5" aria-hidden />
                <span>{event.status === 'scheduled' ? 'Starts in' : 'Ends in'}</span>
                <EventCountdown endsAt={target} now={now} compact />
              </>
            )}
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-fg">
            View event
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
        </div>
      </Link>
    </motion.div>
  )
}

function Section({
  title,
  subtitle,
  events,
  now,
  muted = false,
}: {
  title: string
  subtitle: string
  events: PlatformEvent[]
  now: number
  muted?: boolean
}) {
  if (events.length === 0) return null
  return (
    <section className={muted ? 'opacity-80' : ''}>
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-black tracking-tight text-fg sm:text-2xl">{title}</h2>
          <p className="mt-1 text-sm text-mute">{subtitle}</p>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-mute">{events.length}</span>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {events.map((event) => (
          <EventCard key={event.id} event={event} now={now} compact={muted} />
        ))}
      </div>
    </section>
  )
}

export function EventsIndex({ initialFeed = null }: { initialFeed?: EventFeed | null }) {
  const reduced = useReducedMotion()
  const [feed, setFeed] = useState<EventFeed | null>(initialFeed)
  const [loading, setLoading] = useState(!initialFeed)
  const now = useEventClock(feed?.now ?? null)

  useEffect(() => {
    let active = true
    const load = () => {
      void fetchPlatformEvents(60).then((next) => {
        if (!active) return
        setFeed((current) => next ?? current)
        setLoading(false)
      })
    }
    if (!initialFeed) load()
    const timer = window.setInterval(load, 60_000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [initialFeed])

  const groups = useMemo(() => {
    const events = feed?.events ?? []
    return {
      live: events.filter((event) => event.status === 'live'),
      scheduled: events.filter((event) => event.status === 'scheduled'),
      finished: events.filter((event) => event.status === 'finished'),
    }
  }, [feed])

  return (
    <AppFrame active="play">
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="relative overflow-hidden border-b border-line">
          <div className="pointer-events-none absolute inset-0" aria-hidden>
            <div className="absolute left-1/2 top-0 h-72 w-[52rem] -translate-x-1/2 rounded-full bg-warm/[0.07] blur-[90px]" />
            <div className="absolute right-10 top-20 h-40 w-40 rounded-full bg-cold/[0.08] blur-2xl" />
          </div>
          <div className="relative mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
            <motion.div
              initial={reduced ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="max-w-2xl"
            >
              <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-warm">
                <Trophy className="h-3.5 w-3.5" aria-hidden />
                Limited-time events
              </p>
              <h1 className="mt-4 text-4xl font-black tracking-tight text-balance sm:text-6xl">
                The storm is always <span className="text-warm">changing.</span>
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-dim">
                Seasonal surges, community challenges, and reward boosts. Join while they are live — every event runs on a
                real server clock.
              </p>
            </motion.div>

            <div className="mt-8 flex flex-wrap gap-3">
              <div className="rounded-xl border border-line bg-ink/60 px-4 py-2.5">
                <div className="text-lg font-black text-fg">{groups.live.length}</div>
                <div className="text-[10px] uppercase tracking-[0.16em] text-mute">Live now</div>
              </div>
              <div className="rounded-xl border border-line bg-ink/60 px-4 py-2.5">
                <div className="text-lg font-black text-fg">{groups.scheduled.length}</div>
                <div className="text-[10px] uppercase tracking-[0.16em] text-mute">Upcoming</div>
              </div>
              <div className="rounded-xl border border-line bg-ink/60 px-4 py-2.5">
                <div className="text-lg font-black text-fg">{groups.finished.length}</div>
                <div className="text-[10px] uppercase tracking-[0.16em] text-mute">Finished</div>
              </div>
            </div>
          </div>
        </div>

        <div className="mx-auto w-full max-w-6xl space-y-12 px-4 py-10 sm:px-6 sm:py-14">
          {loading ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div key={item} className="h-56 animate-pulse rounded-2xl border border-line bg-raise/60" />
              ))}
            </div>
          ) : !feed ? (
            <div className="rounded-2xl border border-line bg-ink/60 px-6 py-12 text-center">
              <p className="text-sm font-semibold text-fg">Events are taking a quick break.</p>
              <p className="mt-1 text-sm text-mute">Could not reach the event server. Try refreshing in a moment.</p>
            </div>
          ) : feed.events.length === 0 ? (
            <div className="rounded-2xl border border-line bg-ink/60 px-6 py-14 text-center">
              <Sparkles className="mx-auto h-8 w-8 text-mute" aria-hidden />
              <p className="mt-4 text-lg font-bold text-fg">No events announced yet.</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-mute">
                New surges drop from the owner console. Check back soon — or jump into a ranked run while you wait.
              </p>
              <Link
                href="/play"
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-warm px-4 py-2 text-sm font-bold text-warm-ink"
              >
                Open play hub <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          ) : (
            <>
              <Section title="Live now" subtitle="Reward boosts and challenges are active." events={groups.live} now={now} />
              <Section title="Coming next" subtitle="Mark the clock — these open soon." events={groups.scheduled} now={now} />
              <Section title="Past events" subtitle="The archive of previous surges." events={groups.finished} now={now} muted />
            </>
          )}
        </div>
      </main>
    </AppFrame>
  )
}
