'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  Copy,
  Gauge,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react'

import { AppFrame } from '@/components/AppFrame'
import { EventCountdown, useEventClock } from '@/components/events/event-countdown'
import { EventStatusBadge } from '@/components/events/event-status-badge'
import { EVENT_THEME_STYLES } from '@/components/events/event-theme'
import {
  EVENT_KIND_LABELS,
  fetchPlatformEvent,
  formatEventDate,
  type EventDetail,
} from '@/lib/events'

function NotReady({ message, title = 'Event unavailable' }: { message: string; title?: string }) {
  return (
    <AppFrame active="play">
      <main className="flex min-h-0 flex-1 items-center justify-center px-6">
        <div className="max-w-md rounded-2xl border border-line bg-ink/70 px-6 py-10 text-center">
          <Sparkles className="mx-auto h-8 w-8 text-mute" aria-hidden />
          <h1 className="mt-4 text-xl font-black text-fg">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-mute">{message}</p>
          <Link
            href="/events"
            className="mt-6 inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-bold text-fg hover:bg-raise"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden /> All events
          </Link>
        </div>
      </main>
    </AppFrame>
  )
}

export function EventDetailView({
  slug,
  initialDetail,
}: {
  slug: string
  initialDetail?: EventDetail
}) {
  const reduced = useReducedMotion()
  const [detail, setDetail] = useState<EventDetail | null>(initialDetail ?? null)
  const [loading, setLoading] = useState(!initialDetail)
  const [copied, setCopied] = useState(false)
  const now = useEventClock(detail?.now ?? null)
  const event = detail?.event ?? null

  useEffect(() => {
    let active = true
    const load = () => {
      void fetchPlatformEvent(slug).then((next) => {
        if (!active || (!next && initialDetail)) return
        setDetail(next)
        setLoading(false)
      })
    }
    if (!initialDetail) load()
    const timer = window.setInterval(load, 60_000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [slug, initialDetail])

  if (loading) return <NotReady title="Loading event" message="Loading the event details…" />
  if (!detail) return <NotReady message="The event server could not be reached. Try again in a moment." />
  if (!event) return <NotReady message="This event does not exist or is not published." />

  const theme = EVENT_THEME_STYLES[event.theme]
  const live = event.status === 'live'
  const scheduled = event.status === 'scheduled'
  const finished = event.status === 'finished'
  const target = scheduled ? event.startsAt : event.endsAt

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <AppFrame active="play">
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="relative overflow-hidden border-b border-line">
          <div className={`absolute inset-0 bg-gradient-to-br ${theme.gradient}`} aria-hidden />
          <div className="pointer-events-none absolute inset-0" aria-hidden>
            <motion.div
              className={`absolute -left-20 top-0 h-72 w-96 rounded-full blur-3xl ${theme.orbA}`}
              animate={reduced ? undefined : { x: [0, 70, 0], scale: [1, 1.25, 1] }}
              transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.div
              className={`absolute -right-20 bottom-0 h-80 w-96 rounded-full blur-3xl ${theme.orbB}`}
              animate={reduced ? undefined : { x: [0, -60, 0], y: [0, 24, 0] }}
              transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
            />
          </div>

          <div className="relative mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
            <Link
              href="/events"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-dim transition-colors hover:text-fg"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> All events
            </Link>

            <div className="mt-8 grid gap-8 lg:grid-cols-[1.35fr_0.65fr] lg:items-end">
              <motion.div
                initial={reduced ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <EventStatusBadge status={event.status} />
                  <span className="rounded-full border border-white/10 bg-black/20 px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-mute">
                    {EVENT_KIND_LABELS[event.kind]}
                  </span>
                  {event.featured && (
                    <span className="rounded-full border border-warm/25 bg-warm/10 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-warm">
                      Featured
                    </span>
                  )}
                </div>

                <h1 className="mt-5 text-4xl font-black tracking-tight text-balance text-fg sm:text-6xl">{event.title}</h1>
                <p className="mt-4 max-w-2xl text-base leading-relaxed text-dim sm:text-lg">{event.tagline}</p>

                <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-mute">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                    {formatEventDate(event.startsAt)} — {formatEventDate(event.endsAt)}
                  </span>
                  {event.rewardMultiplier > 1 && (
                    <span className={`inline-flex items-center gap-1.5 font-semibold ${theme.text}`}>
                      <Sparkles className="h-3.5 w-3.5" aria-hidden />×{event.rewardMultiplier} reward multiplier
                    </span>
                  )}
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Link
                    href={event.ctaHref}
                    className="group inline-flex items-center gap-2 rounded-full bg-fg px-5 py-2.5 text-sm font-black text-ink transition-transform hover:scale-[1.02]"
                  >
                    {event.ctaLabel}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                  <button
                    type="button"
                    onClick={() => void share()}
                    className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2.5 text-sm font-semibold text-fg hover:bg-white/10"
                  >
                    {copied ? <Check className="h-4 w-4 text-emerald-300" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
                    {copied ? 'Link copied' : 'Share event'}
                  </button>
                </div>
              </motion.div>

              <motion.div
                initial={reduced ? false : { opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.08 }}
                className={`rounded-2xl border ${theme.border} bg-black/25 p-4 backdrop-blur-md ${theme.glow}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-mute">
                    <Clock3 className="h-3.5 w-3.5" aria-hidden />
                    {live ? 'Event ends in' : scheduled ? 'Event starts in' : 'Event finished'}
                  </span>
                  <EventStatusBadge status={event.status} />
                </div>

                <div className="mt-4">
                  {finished ? (
                    <div className="rounded-xl border border-white/10 bg-black/20 px-4 py-5 text-center">
                      <p className="text-lg font-black text-fg">That&apos;s a wrap.</p>
                      <p className="mt-1 text-xs text-mute">This event ended {formatEventDate(event.endsAt)}.</p>
                    </div>
                  ) : (
                    <EventCountdown endsAt={target} now={now} />
                  )}
                </div>

                {event.rewardMultiplier > 1 && (
                  <div className="mt-4 flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-full border ${theme.chip}`}>
                      <Gauge className="h-4 w-4" aria-hidden />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-fg">×{event.rewardMultiplier} rewards</p>
                      <p className="text-[11px] text-mute">Applied automatically when the server settles a qualifying run.</p>
                    </div>
                  </div>
                )}
              </motion.div>
            </div>
          </div>
        </div>

        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[1.35fr_0.65fr]">
          <motion.section
            initial={reduced ? false : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            className="rounded-2xl border border-line bg-ink/60 p-6 sm:p-8"
          >
            <h2 className="text-lg font-black tracking-tight text-fg">About this event</h2>
            <div className="mt-4 space-y-4 text-sm leading-7 text-dim">
              {event.description.split(/\n{2,}/).map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          </motion.section>

          <div className="space-y-4">
            <section className="rounded-2xl border border-line bg-ink/60 p-5">
              <h2 className="text-sm font-black uppercase tracking-[0.14em] text-mute">What counts</h2>
              <ul className="mt-4 space-y-3 text-sm text-dim">
                <li className="flex gap-2.5">
                  <Swords className="mt-0.5 h-4 w-4 shrink-0 text-warm" aria-hidden />
                  Ranked duels and daily gauntlet runs
                </li>
                <li className="flex gap-2.5">
                  <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-warm" aria-hidden />
                  Online room races and tournament prize pools
                </li>
                <li className="flex gap-2.5">
                  <Gauge className="mt-0.5 h-4 w-4 shrink-0 text-warm" aria-hidden />
                  Battle Royale match payouts
                </li>
              </ul>
              <p className="mt-4 border-t border-line pt-4 text-[11px] leading-relaxed text-mute">
                {event.rewardMultiplier > 1
                  ? `Rewards are multiplied by ×${event.rewardMultiplier}. Sparks and qualifying diamonds are both boosted.`
                  : 'This event does not change reward amounts.'}
              </p>
            </section>

            <section className="rounded-2xl border border-line bg-ink/60 p-5">
              <h2 className="inline-flex items-center gap-2 text-sm font-black uppercase tracking-[0.14em] text-mute">
                <ShieldCheck className="h-4 w-4" aria-hidden /> Fair play
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-dim">
                Every player gets the same multiplier. Payouts are calculated by the server, so refreshing or editing the
                page cannot change your reward.
              </p>
            </section>

            <Link
              href="/play"
              className="flex items-center justify-between rounded-2xl border border-line bg-raise/60 px-5 py-4 text-sm font-bold text-fg transition-colors hover:bg-raise"
            >
              Open the play hub
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
      </main>
    </AppFrame>
  )
}
