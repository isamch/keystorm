'use client'

import Link from 'next/link'
import {
  ArrowUpRight,
  CalendarDays,
  Crown,
  GraduationCap,
  Keyboard,
  Lock,
  Settings2,
  Swords,
  Trophy,
  Users,
  Zap,
} from 'lucide-react'

import { AppFrame } from '@/components/AppFrame'
import { useGameSettings } from '@/lib/game'

export function PlayHub() {
  const { settings } = useGameSettings()

  return (
    <AppFrame active="play">
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
          <div className="flex flex-col gap-5 border-b border-line pb-7 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-warm">Arena hub</p>
              <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Play</h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-mute">
                Pick a mode. Duel is casual, Battle Royale is the elimination arena, and rooms are for
                playing with friends.
              </p>
            </div>
            <Link
              href="/admin"
              className="inline-flex w-fit items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-sm font-semibold text-dim transition-colors hover:border-warm/50 hover:text-warm"
            >
              <Crown className="h-4 w-4" />
              Owner dashboard
              <Settings2 className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <Stat label="Battle Royale" value={`${settings.brDefaultPlayers} players`} note={`${settings.brRounds} rounds · elimination`} />
            <Stat label="Custom rooms" value={`${settings.roomMinPlayers}–${settings.roomMaxPlayers} players`} note="Public / private · Room ID" />
            <Stat label="Daily" value="One text" note="Same for everyone · 3 attempts" />
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <ModeCard
              href="/duel"
              icon={Swords}
              eyebrow="Casual 1v1"
              title="Duel"
              body="Same text, first to finish wins. No signup needed for a quick race."
              meta="30 / 60 / 120s · unranked"
              tone="warm"
            />
            <ModeCard
              href="/arena"
              icon={Trophy}
              eyebrow="Elimination"
              title="Battle Royale"
              body={`${settings.brDefaultPlayers} players, ${settings.brRounds} rounds, slowest players drop out.`}
              meta={`${settings.brRoundSeconds}s rounds · last one wins`}
              tone="cold"
            />
            <ModeCard
              href="/rooms"
              icon={Users}
              eyebrow="Custom"
              title="Rooms"
              body="Host a public room or keep it private with a Room ID and code."
              meta={`${settings.roomMinPlayers}–${settings.roomMaxPlayers} players · ${settings.roomRounds} rounds`}
              tone="warm"
            />
            <ModeCard
              href="/daily"
              icon={CalendarDays}
              eyebrow="Daily habit"
              title="Daily Gauntlet"
              body="One text for the whole world, three attempts, and a card worth sharing."
              meta="Same text · 3 attempts · streak"
              tone="cold"
            />
            <ModeCard
              href="/leaderboard"
              icon={Zap}
              eyebrow="Rankings"
              title="Leaderboard"
              body="See the global, Arabic, Darija, and Morocco boards."
              meta="Global · language · country"
              tone="cold"
            />
            <ModeCard
              href="/daily"
              icon={Keyboard}
              eyebrow="Warm-up"
              title="Free play"
              body="A quiet place to practise before a race. Full free play is coming next."
              meta="Practice · no rating"
              tone="muted"
              comingSoon
            />
          </div>

          <div className="mt-8 grid gap-3 rounded-xl border border-line bg-panel/60 p-5 sm:grid-cols-2">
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

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-xl border border-line bg-panel/70 px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">{label}</p>
      <p className="mt-1 text-xl font-bold tracking-tight">{value}</p>
      <p className="mt-0.5 text-xs text-mute">{note}</p>
    </div>
  )
}

type ModeCardProps = {
  href: string
  icon: typeof Swords
  eyebrow: string
  title: string
  body: string
  meta: string
  tone: 'warm' | 'cold' | 'muted'
  comingSoon?: boolean
}

function ModeCard({ href, icon: Icon, eyebrow, title, body, meta, tone, comingSoon }: ModeCardProps) {
  const accent = tone === 'warm' ? 'text-warm' : tone === 'cold' ? 'text-cold' : 'text-mute'
  return (
    <Link
      href={href}
      className={`group relative overflow-hidden rounded-xl border border-line bg-panel/70 p-5 transition-colors duration-200 hover:border-fg/20 ${
        comingSoon ? 'opacity-70' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className={`grid h-10 w-10 place-items-center rounded-lg bg-raise ${accent}`}>
          <Icon className="h-5 w-5" />
        </div>
        <ArrowUpRight className="h-4 w-4 text-faint transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </div>
      <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-mute">{eyebrow}</p>
      <h2 className="mt-1 text-2xl font-bold tracking-tight">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-dim">{body}</p>
      <div className="mt-4 flex items-center gap-2 text-xs text-mute">
        <span>{meta}</span>
        {comingSoon && (
          <span className="rounded-full border border-line px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
            Soon
          </span>
        )}
      </div>
    </Link>
  )
}
