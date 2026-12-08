'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowDown, ArrowRight, ArrowUp, Crown, ShieldCheck, Trophy } from 'lucide-react'

import { AppFrame } from '@/components/AppFrame'
import { useSession } from '@/lib/session'
import type { LeaderRow, LeaderboardData } from '@/lib/types'

type Props = {
  data: LeaderboardData
  initialScope?: string
  mode?: string
  /** True when the rows come from the live backend (no per-language data yet). */
  real?: boolean
}

const SCOPES = [
  { id: 'global', label: 'Global', blurb: 'Every rated player, every language, one ladder.' },
  { id: 'arabic', label: 'Arabic', blurb: 'Arabic script · scored in CPM, shown as WPM = CPM ÷ 5.' },
  { id: 'arabizi', label: 'Arabizi', blurb: 'Darija written in Latin script. The board Arabic speakers actually type.' },
  { id: 'morocco', label: 'Morocco', blurb: 'Every rated player racing from Morocco.' },
] as const

type Scope = (typeof SCOPES)[number]['id']

export function Leaderboard({ data, initialScope = 'global', mode = '60s', real = false }: Props) {
  const { session } = useSession()
  const signedIn = Boolean(session)
  const myHandle = session?.handle ?? data.me.handle
  const hasArabic = data.rows.some((row) => row.lang === 'ar')
  const hasArabizi = data.rows.some((row) => row.lang === 'arabizi')
  const scopes = SCOPES.filter(
    (s) =>
      s.id === 'global' ||
      s.id === 'morocco' ||
      (s.id === 'arabic' && hasArabic) ||
      (s.id === 'arabizi' && hasArabizi),
  )
  const start = scopes.some((s) => s.id === initialScope) ? (initialScope as Scope) : 'global'
  const [active, setActive] = useState<Scope>(start)
  const { me, league } = data
  const scope = scopes.find((s) => s.id === active) ?? SCOPES[0]

  const rows = data.rows
    .filter((r) =>
      active === 'global'
        ? true
        : active === 'morocco'
          ? r.flag === 'MA'
          : active === 'arabic'
            ? r.lang === 'ar'
            : r.lang === 'arabizi',
    )
    .slice()
    .sort((a, b) => b.rating - a.rating)

  const showMe = signedIn && (active === 'global' || (active === 'morocco' && me.country === 'MA'))
  const myRank = active === 'global' ? me.globalRank : me.countryRank
  const top = rows.slice(0, 3)
  const qualifyHref =
    active === 'arabic' ? '/play/daily?lang=ar' : active === 'arabizi' ? '/play/daily?lang=arabizi' : '/play/daily'

  return (
    <AppFrame active="leaderboard">
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-8 sm:px-8 sm:py-12 lg:grid-cols-[minmax(0,1fr)_300px]">
          <section className="min-w-0">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Leaderboard</h1>
                <p className="mt-2 text-sm text-mute">
                  {real
                    ? 'All-time ladder · every mode'
                    : `${me.season.name} · week ${me.season.week} of ${me.season.weeks} · ${me.season.daysLeft} days left · ranked ${mode}`}
                </p>
              </div>
              <div
                className="flex max-w-full overflow-x-auto rounded-lg border border-line p-1"
                role="tablist"
                aria-label="Leaderboard scope"
              >
                {scopes.map((s) => (
                  <button
                    key={s.id}
                    role="tab"
                    aria-selected={active === s.id}
                    onClick={() => setActive(s.id)}
                    className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-semibold transition-colors duration-150 ease-out ${
                      active === s.id ? 'bg-fg text-ink' : 'text-mute hover:text-fg'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <p className="mt-3 text-sm text-mute">{scope.blurb}</p>
            <Link
              href="/leaderboard/arena"
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-warm transition-colors hover:text-fg"
            >
              <Trophy className="h-3.5 w-3.5" /> Arena RP ladder
            </Link>

            {top.length === 3 && (
              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                {top.map((r, i) => (
                  <PodiumCard key={r.handle} place={i + 1} row={r} />
                ))}
              </div>
            )}

            <div className="mt-8 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-dim">
                Top {rows.length} · {scope.label}
              </h2>
              <span className="text-xs text-mute">Click a player to open their profile</span>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-mute">
                    <th className="w-14 py-3 font-medium">#</th>
                    <th className="py-3 font-medium">Player</th>
                    <th className="py-3 text-right font-medium">Rating</th>
                    <th className="py-3 text-right font-medium">Best WPM</th>
                    <th className="hidden py-3 text-right font-medium sm:table-cell">Accuracy</th>
                    <th className="hidden py-3 text-right font-medium md:table-cell">Races</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.handle} className="border-b border-line/60 transition-colors duration-100 hover:bg-raise/60">
                      <td className="py-3.5">
                        <span className={`tabular font-mono ${i < 3 ? 'text-lg font-bold text-warm' : 'text-dim'}`}>
                          {i + 1}
                        </span>
                      </td>
                      <td className="py-3.5">
                        <Link
                          href={`/profile/${encodeURIComponent(r.handle)}`}
                          className="flex items-center gap-3 outline-none focus-visible:underline"
                        >
                          <span className="w-6 font-mono text-xs text-mute">{r.flag}</span>
                          <span className={`font-semibold ${i < 3 ? 'text-base' : ''}`}>{r.handle}</span>
                          {i < 3 && <ShieldCheck className="h-3.5 w-3.5 text-mute" aria-label="Replay verified" />}
                          <Trend v={r.trend} />
                        </Link>
                      </td>
                      <td className="tabular py-3.5 text-right font-mono font-semibold">{r.rating}</td>
                      <td className="tabular py-3.5 text-right font-mono text-dim">{r.bestWpm}</td>
                      <td className="tabular hidden py-3.5 text-right font-mono text-dim sm:table-cell">{r.accuracy}%</td>
                      <td className="tabular hidden py-3.5 text-right font-mono text-mute md:table-cell">
                        {r.races.toLocaleString('en-US')}
                      </td>
                    </tr>
                  ))}

                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sm text-mute">
                        No rated players on this board yet. Be the first.
                      </td>
                    </tr>
                  )}

                  {showMe && (
                    <>
                      <tr aria-hidden>
                        <td colSpan={6} className="py-2 text-center font-mono text-xs text-faint">
                          ···
                        </td>
                      </tr>
                      <tr className="bg-warm/10">
                        <td className="py-3.5 pl-2">
                          <span className="tabular font-mono text-warm">{myRank.toLocaleString('en-US')}</span>
                        </td>
                        <td className="py-3.5">
                          <Link
                            href={`/profile/${encodeURIComponent(myHandle)}`}
                            className="flex items-center gap-3 outline-none focus-visible:underline"
                          >
                            <span className="w-6 font-mono text-xs text-mute">{me.country}</span>
                            <span className="font-semibold text-warm">{myHandle} · you</span>
                            <span className="text-xs text-mute">{me.division}</span>
                          </Link>
                        </td>
                        <td className="tabular py-3.5 text-right font-mono font-semibold">{me.rating}</td>
                        <td className="tabular py-3.5 text-right font-mono text-dim">{me.bestWpm}</td>
                        <td className="tabular hidden py-3.5 text-right font-mono text-dim sm:table-cell">{me.accuracy}%</td>
                        <td className="tabular hidden py-3.5 pr-2 text-right font-mono text-mute md:table-cell">
                          {me.season.wins + me.season.losses}
                        </td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>

            {!showMe && (
              signedIn ? (
                <div className="mt-6 flex flex-col gap-4 rounded-xl border border-line bg-panel/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-semibold">Not on this board yet</p>
                    <p className="mt-1 text-sm text-mute">
                      {real
                        ? `Race 10 ${scope.label} runs to qualify.`
                        : `Race 10 ${scope.label} runs this season to qualify.`}{' '}
                      Your global rank is #{me.globalRank.toLocaleString('en-US')}.
                    </p>
                  </div>
                  <Link
                    href={qualifyHref}
                    className="flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-warm px-4 py-2.5 text-sm font-bold text-warm-ink transition-transform duration-100 ease-out active:scale-[0.98]"
                  >
                    Qualify <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ) : (
                <div className="mt-6 flex flex-col gap-4 rounded-xl border border-line bg-panel/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-semibold">Want your name on this board?</p>
                    <p className="mt-1 text-sm text-mute">
                      Leaderboard viewing is open to guests. Log in or create a free account to compete and claim your rank.
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Link
                      href={`/login?next=${encodeURIComponent('/leaderboard')}`}
                      className="flex items-center justify-center rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-fg hover:bg-raise"
                    >
                      Log in
                    </Link>
                    <Link
                      href={`/register?next=${encodeURIComponent('/leaderboard')}`}
                      className="flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-warm px-4 py-2.5 text-sm font-bold text-warm-ink"
                    >
                      Create account <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              )
            )}

            <p className="mt-4 flex items-center gap-2 text-xs text-mute">
              <ShieldCheck className="h-3.5 w-3.5" />{' '}
              {real
                ? 'Ratings come from server-verified runs.'
                : 'Top-100 runs are replay-verified. Sustained speeds above 300 CPM wait for review before appearing.'}
            </p>
          </section>

          <aside className="min-w-0">
            <h2 className="text-lg font-bold">
              {real ? 'Top 10' : signedIn ? 'Your weekly league' : 'Weekly league'}
            </h2>
            <p className="mt-1 text-sm text-mute">
              {real
                ? 'Top players by rating · every mode'
                : `${signedIn ? `${me.division.split(' ')[0]} · ` : ''}30 players · resets Sunday 23:59`}
            </p>
            <ol className="mt-5 text-sm">
              {league.map((l, i) => {
                const promote = !real && l.pos <= 5
                const demote = !real && l.pos >= 26
                return (
                  <li key={l.handle}>
                    {i > 0 && league[i - 1].pos + 1 !== l.pos && (
                      <div className="py-1 text-center font-mono text-xs text-faint">···</div>
                    )}
                    {!real && l.pos === 6 && (
                      <div className="flex items-center gap-2 py-2 text-[11px] font-medium text-ok">
                        <ArrowUp className="h-3 w-3" /> promotion
                        <span className="h-px flex-1 bg-ok/40" />
                      </div>
                    )}
                    {!real && l.pos === 26 && (
                      <div className="flex items-center gap-2 py-2 text-[11px] font-medium text-err">
                        <ArrowDown className="h-3 w-3" /> demotion
                        <span className="h-px flex-1 bg-err/40" />
                      </div>
                    )}
                    <div className={`flex items-center gap-3 rounded-md px-2 py-2 ${l.me ? 'bg-warm/10 text-warm' : ''}`}>
                      <span className={`tabular w-6 font-mono ${promote ? 'text-fg' : demote ? 'text-mute' : 'text-dim'}`}>
                        {l.pos}
                      </span>
                      {l.me ? (
                        <span className="min-w-0 flex-1 truncate font-semibold">{l.handle}</span>
                      ) : (
                        <Link
                          href={`/profile/${encodeURIComponent(l.handle)}`}
                          className="min-w-0 flex-1 truncate transition-colors duration-150 hover:text-fg"
                        >
                          {l.handle}
                        </Link>
                      )}
                      <span className="tabular font-mono text-dim">{l.points}</span>
                    </div>
                  </li>
                )
              })}
            </ol>
            <p className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-mute">
              {real
                ? 'Top players by rating across duels and daily runs.'
                : 'Top 5 promote, bottom 5 demote. League points come from rated duels and the Daily Gauntlet.'}
            </p>
          </aside>
        </div>
      </main>
    </AppFrame>
  )
}

function PodiumCard({ place, row }: { place: number; row: LeaderRow }) {
  return (
    <Link
      href={`/profile/${encodeURIComponent(row.handle)}`}
      className={`group rounded-xl border p-4 transition-colors duration-150 ease-out ${
        place === 1
          ? 'border-warm/40 bg-warm/[0.06] hover:bg-warm/[0.1]'
          : 'border-line bg-panel/60 hover:bg-raise'
      }`}
    >
      <span className="flex items-center justify-between">
        <span
          className={`flex items-center gap-1.5 font-mono text-xs font-semibold ${
            place === 1 ? 'text-warm' : place === 2 ? 'text-fg' : 'text-dim'
          }`}
        >
          {place === 1 ? <Crown className="h-4 w-4" /> : `#${place}`}
        </span>
        <span className="font-mono text-xs text-mute">{row.flag}</span>
      </span>
      <p className="mt-3 truncate text-lg font-bold group-hover:text-warm">{row.handle}</p>
      <p className="mt-1 text-xs text-mute">{row.division}</p>
      <div className="mt-4 flex items-end justify-between">
        <span className="tabular font-mono text-2xl font-bold">{row.rating}</span>
        <span className="tabular text-xs text-dim">{row.bestWpm} wpm</span>
      </div>
    </Link>
  )
}

function Trend({ v }: { v: number }) {
  if (v === 0) return null
  return (
    <span className={`flex items-center font-mono text-xs ${v > 0 ? 'text-ok' : 'text-err'}`}>
      {v > 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
      {Math.abs(v)}
    </span>
  )
}
