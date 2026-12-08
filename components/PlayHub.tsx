'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  CalendarDays,
  DoorOpen,
  GraduationCap,
  Keyboard,
  Lock,
  Swords,
  Trophy,
} from 'lucide-react'

import { AppFrame } from '@/components/AppFrame'
import { useArenaSeason } from '@/lib/arena'
import { useGameSettings } from '@/lib/game'
import { useSession } from '@/lib/session'

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm focus-visible:ring-offset-2 focus-visible:ring-offset-ink'

type Mode = {
  href: string
  icon: typeof Swords
  eyebrow: string
  title: string
  body: string
  image: string
  badge: string
  meta: string[]
  accent: 'warm' | 'cold'
  locked?: boolean
  flag?: 'duel' | 'rooms' | 'daily' | 'practice'
  disabled?: boolean
}

export function PlayHub() {
  const { settings } = useGameSettings()
  const { session } = useSession()
  const season = useArenaSeason()
  const signedIn = Boolean(session)

  const modes: Mode[] = [
    {
      href: '/play/duel',
      icon: Swords,
      eyebrow: 'Ranked 1v1',
      title: 'Duel',
      body: 'Same text, two players, one finish line. Queue ranked for rating or play a casual race with no stakes.',
      image: '/modes/duel.svg',
      badge: 'Ranked · Casual',
      meta: [`${settings.duelDefaultSeconds}s default`, 'Live matchmaking'],
      accent: 'warm',
      flag: 'duel',
    },
    {
      href: signedIn ? '/play/rooms' : `/login?next=${encodeURIComponent('/play/rooms')}`,
      icon: DoorOpen,
      eyebrow: 'Play with friends',
      title: 'Rooms',
      body: 'Create a public room or keep it private with a 6-digit Room ID and a shared code.',
      image: '/modes/rooms.svg',
      badge: signedIn ? 'Custom' : 'Account required',
      meta: [`${settings.roomMinPlayers}–${settings.roomMaxPlayers} players`, `${settings.roomRounds} rounds`],
      accent: 'cold',
      locked: !signedIn,
      flag: 'rooms',
    },
    {
      href: '/play/daily',
      icon: CalendarDays,
      eyebrow: 'Daily gauntlet',
      title: 'Daily',
      body: 'One text for everyone. Three attempts, a streak to protect, and a card worth sharing.',
      image: '/modes/daily.svg',
      badge: signedIn ? 'Today' : 'Guest play',
      meta: [`${settings.dailyAttempts} attempts`, 'Same text for all'],
      accent: 'warm',
      locked: false,
      flag: 'daily',
    },
    {
      href: '/play/free-play',
      icon: Keyboard,
      eyebrow: 'No rating',
      title: 'Free Play',
      body: 'Pick a timer, word count, quote, or your own text. Practise solo or race the bot.',
      image: '/modes/free-play.svg',
      badge: 'Guest ok',
      meta: [`${settings.practiceDefaultSeconds}s default`, 'Custom text'],
      accent: 'cold',
      flag: 'practice',
    },
  ]

  const [disabledMode, setDisabledMode] = useState<string | null>(null)
  useEffect(() => {
    setDisabledMode(new URLSearchParams(window.location.search).get('disabled'))
  }, [])

  const arenaEnabled = settings.flags.arena !== false
  const modeCards = modes.map((mode) => ({
    ...mode,
    disabled: mode.flag ? settings.flags[mode.flag] === false : false,
  }))

  return (
    <AppFrame active="play">
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
          <div className="flex flex-col gap-6 border-b border-line pb-7 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-warm">
                <span className="h-1.5 w-1.5 rounded-full bg-ok shadow-[0_0_10px_var(--color-ok)]" />
                Arena hub · Season {String(season.number).padStart(2, '0')}
              </p>
              <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-6xl">Play</h1>
              <p className="mt-3 text-sm leading-relaxed text-mute sm:text-base">
                Choose your arena. Race a rival or a pacing ghost, survive the Battle Royale, or open a
                room for friends.
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-mute">
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${
                arenaEnabled ? 'text-ok' : 'text-mute'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${arenaEnabled ? 'bg-ok' : 'bg-line'}`} />
              {arenaEnabled ? 'Arena open' : 'Arena offline'}
            </span>
            {arenaEnabled && (
              <span>
                Battle Royale · {settings.brDefaultPlayers} players · {settings.brRounds} rounds
              </span>
            )}
            {settings.flags.rooms !== false && (
              <span>
                Rooms · {settings.roomMinPlayers}–{settings.roomMaxPlayers} players
              </span>
            )}
            {settings.flags.daily !== false && <span>Daily resets at midnight</span>}
          </div>

          {disabledMode && (
            <p className="mt-5 rounded-lg border border-warm/30 bg-warm/[0.06] px-3 py-2 text-sm text-warm">
              That mode is temporarily disabled. Try another one.
            </p>
          )}

          {arenaEnabled && (
            <section className="mt-8" aria-labelledby="featured-heading">
            <div className="mb-3 flex items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">Featured arena</p>
                <h2 id="featured-heading" className="mt-1 text-lg font-bold tracking-tight">
                  Last player standing
                </h2>
              </div>
              <span className="hidden text-xs text-mute sm:block">Slowest drops each round</span>
            </div>

            <article className="group relative isolate overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl shadow-black/25">
              <img
                src="/modes/battle-royale.svg"
                alt=""
                aria-hidden="true"
                loading="eager"
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/80 to-ink/15 sm:bg-gradient-to-r sm:from-ink sm:via-ink/80 sm:to-ink/5" />
              <div className="relative flex min-h-[430px] flex-col justify-end p-6 sm:min-h-[410px] sm:max-w-[640px] sm:justify-center sm:p-9">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-warm/35 bg-ink/55 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-warm backdrop-blur-sm">
                    <Trophy className="h-3.5 w-3.5" />
                    Featured
                  </span>
                  <span className="rounded-full border border-line bg-ink/45 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-dim backdrop-blur-sm">
                    {settings.brDefaultPlayers} players · {settings.brRounds} rounds
                  </span>
                </div>

                <h2 className="mt-5 text-4xl font-black tracking-tight sm:text-6xl">Battle Royale</h2>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-dim sm:text-base">
                  Everyone types the same text. The slowest players are eliminated each round until one
                  champion is left.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
                  <Link
                    href={signedIn ? '/play/battle-royale/lobby' : `/login?next=${encodeURIComponent('/play/battle-royale/lobby')}`}
                    aria-label={signedIn ? 'Play Battle Royale' : 'Log in to play Battle Royale'}
                    className={`inline-flex h-12 items-center gap-3 rounded-xl bg-warm px-5 text-sm font-black text-warm-ink transition-transform hover:-translate-y-0.5 hover:bg-[#ffc04a] active:translate-y-0 motion-reduce:transform-none ${focusRing}`}
                  >
                    {signedIn ? 'Play Battle Royale' : 'Log in to play'}
                    {signedIn ? <ArrowRight className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  </Link>
                  <span className="text-xs text-mute">
                    {signedIn ? 'Last one wins · account arena' : 'Account required to enter'}
                  </span>
                </div>
              </div>
            </article>
          </section>
          )}

          {settings.flags.tournaments !== false && (
            <section className="mt-8" aria-labelledby="tournaments-heading">
              <Link
                href={signedIn ? '/play/tournaments' : `/login?next=${encodeURIComponent('/play/tournaments')}`}
                className={`group flex flex-col gap-4 rounded-2xl border border-line bg-panel/70 p-5 transition-colors hover:border-warm/40 sm:flex-row sm:items-center sm:justify-between sm:p-6 ${focusRing}`}
              >
                <div className="flex items-start gap-4">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-warm/10 text-warm">
                    <Trophy className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-warm">Tournament board</p>
                    <h2 id="tournaments-heading" className="mt-1 text-xl font-bold tracking-tight">
                      One text. One run. A live prize pool.
                    </h2>
                    <p className="mt-1 max-w-xl text-sm text-mute">
                      Join a scheduled tournament before the window closes, post your best run, and let the top three split the pool.
                    </p>
                  </div>
                </div>
                <span className="inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-lg border border-line bg-raise px-4 text-sm font-bold text-fg transition-colors group-hover:border-warm/50 group-hover:bg-warm group-hover:text-warm-ink sm:self-auto">
                  {signedIn ? 'View tournaments' : 'Log in to compete'}
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </section>
          )}

          <section className="mt-9" aria-labelledby="modes-heading">
            <div className="mb-3 flex items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">All modes</p>
                <h2 id="modes-heading" className="mt-1 text-lg font-bold tracking-tight">
                  Pick your pace
                </h2>
              </div>
              <span className="hidden text-xs text-mute sm:block">Same text. Different stakes.</span>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {modeCards
                .filter((mode) => !mode.disabled)
                .map((mode) => (
                  <ModeCard key={mode.href} mode={mode} />
                ))}
              {modeCards.every((mode) => mode.disabled) && (
                <p className="rounded-xl border border-line bg-panel/60 p-5 text-sm text-mute md:col-span-2 lg:col-span-4">
                  Every mode is temporarily disabled while we tune the arena.
                </p>
              )}
            </div>
          </section>

          <div className="mt-6 grid gap-3 rounded-xl border border-line bg-panel/60 p-5 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-raise text-warm">
                <Lock className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold">Private rooms</p>
                <p className="mt-1 text-xs leading-relaxed text-mute">
                  Share the 6-digit Room ID. For private rooms, share the code separately. The code never
                  appears in the URL.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-raise text-cold">
                <GraduationCap className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold">Text that teaches</p>
                <p className="mt-1 text-xs leading-relaxed text-mute">
                  Curated categories, real code snippets, and a short learning card after the race.
                  Coming to every mode.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </AppFrame>
  )
}

function ModeCard({ mode }: { mode: Mode }) {
  const Icon = mode.icon
  const accent = mode.accent === 'warm' ? 'text-warm' : 'text-cold'

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-panel/75 transition-colors duration-200 hover:border-fg/20 focus-within:border-warm/40">
      <div className="relative aspect-[16/10] overflow-hidden">
        <img
          src={mode.image}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transform-none motion-reduce:transition-none"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-panel via-panel/20 to-transparent" />
        <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-ink/55 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-dim backdrop-blur-sm">
            <Icon className={`h-3.5 w-3.5 ${accent}`} />
            {mode.badge}
          </span>
          <span className="rounded-full border border-line bg-ink/45 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-mute backdrop-blur-sm">
            {mode.eyebrow}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-2xl font-bold tracking-tight">{mode.title}</h3>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-dim">{mode.body}</p>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-mute">
          {mode.meta.map((item) => (
            <span key={item} className="rounded-md bg-raise/80 px-2 py-1">
              {item}
            </span>
          ))}
        </div>

        <Link
          href={mode.href}
          aria-label={mode.locked ? `${mode.title} requires an account` : `Play ${mode.title}`}
          className={`mt-5 inline-flex h-11 items-center justify-between gap-3 rounded-lg border border-line bg-raise px-4 text-sm font-bold text-fg transition-colors hover:border-warm/50 hover:bg-warm hover:text-warm-ink ${focusRing}`}
        >
          {mode.locked ? 'Log in to play' : 'Play'}
          {mode.locked ? <Lock className="h-4 w-4 text-warm" /> : <ArrowRight className="h-4 w-4" />}
        </Link>
      </div>
    </article>
  )
}
