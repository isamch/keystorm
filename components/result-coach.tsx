'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { animate, AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { CalendarDays, Check, ChevronDown, Copy, RotateCcw, Swords, Target } from 'lucide-react'

import { AppFrame } from '@/components/AppFrame'
import { CurrencyBadge } from '@/components/economy/currency'
import { CoachPanel } from '@/components/CoachPanel'
import { DrillModal } from '@/components/DrillModal'
import { ShareCard } from '@/components/ShareCard'
import { useLastRun } from '@/app/providers'
import { dailyNumber } from '@/lib/daily-number'
import { OPPONENTS } from '@/lib/mock-data'
import type { Opponent, RunStats } from '@/lib/types'

type Props = {
  guest?: boolean
  /** Route-scoped mode: each result route owns its own URL. */
  modeOverride?: import('@/lib/types').RunMode
}

export function ResultCoach({ guest = false, modeOverride }: Props) {
  const router = useRouter()
  const { last, ready } = useLastRun()
  const [coachOpen, setCoachOpen] = useState(true)
  const [drillOpen, setDrillOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const reward = last?.reward

  useEffect(() => {
    if (window.matchMedia('(max-width: 640px)').matches) setCoachOpen(false)
  }, [])

  if (!ready) {
    return <div className="h-screen bg-ink" />
  }

  const mode = modeOverride ?? last?.mode ?? 'daily'

  if (!last) {
    const playHref =
      mode === 'duel'
        ? '/play/duel'
        : mode === 'battle-royale'
          ? '/play/battle-royale/lobby'
          : mode === 'freeplay'
            ? '/play/free-play'
            : '/play/daily'
    return (
      <AppFrame active={mode === 'duel' ? 'duel' : 'daily'} guest={guest}>
        <main className="grid flex-1 place-items-center px-5 py-16">
          <div className="max-w-md text-center">
            <h1 className="text-3xl font-black tracking-tight">No run found</h1>
            <p className="mt-3 text-sm leading-relaxed text-mute">
              Finish a run and its result and coach will appear here.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href={playHref}
                className="rounded-lg bg-warm px-4 py-2.5 text-sm font-bold text-warm-ink"
              >
                Play now
              </Link>
              <Link
                href="/play"
                className="rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-fg transition-colors hover:bg-raise"
              >
                All modes
              </Link>
            </div>
          </div>
        </main>
      </AppFrame>
    )
  }

  const outcome = last.outcome ?? 'win'
  const stats: RunStats = last.stats
  const isDuel = mode === 'duel'
  const isArena = mode === 'battle-royale'
  const isFreeplay = mode === 'freeplay'
  const won = outcome === 'win'
  const grid = stats.grid
  const opponent: Opponent = last?.opponent ?? OPPONENTS.human
  const rated = Boolean(opponent.rated)
  const duration = last?.duration ?? 60

  const copyDuel = async () => {
    const delta = last?.ratingDelta ?? 0
    const line = `Keystorm ${rated ? 'ranked' : 'practice'} duel · ${stats.wpm} WPM vs ${opponent.handle} · ${
      won ? 'won' : 'lost'
    }${rated ? ` · ${delta > 0 ? '+' : ''}${delta} rating` : ''}`
    try {
      await navigator.clipboard.writeText(line)
    } catch {}
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return (
    <AppFrame active={isDuel ? 'duel' : 'daily'} guest={guest}>
      {/* mode note: arena/freeplay share the daily nav section */}
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-8 sm:px-8 sm:py-12 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-14">
          <section className="min-w-0">
            <p className="text-sm font-medium text-mute">
              {isDuel ? (
                <>
                  {rated ? 'Ranked duel' : 'Practice duel'} · {duration}s · vs{' '}
                  <span className="text-cold">{opponent.handle}</span>
                </>
              ) : isArena ? (
                <>
                  Battle Royale
                  {last?.placement ? ` · placed #${last.placement}` : ' · placement run'}
                  {last?.totalPlayers ? ` of ${last.totalPlayers}` : ''}
                </>
              ) : isFreeplay ? (
                <>Free play · unranked</>
              ) : (
                <>
                  Daily Gauntlet #{dailyNumber()}
                </>
              )}
            </p>

            {(isDuel || isArena) && (
              <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <h1 className={`text-4xl font-black tracking-tight sm:text-5xl ${won ? 'text-fg' : 'text-dim'}`}>
                  {isArena ? (won ? 'Champion' : 'Eliminated') : won ? 'Victory' : 'Defeat'}
                </h1>
                {isDuel &&
                  (rated ? (
                    <RatingDelta delta={last?.ratingDelta ?? 0} rating={last?.myRating} />
                  ) : (
                    <span className="text-sm text-mute">Unrated · practice</span>
                  ))}
                {isArena && last?.rp != null && (
                  <span
                    className={`font-mono text-sm font-bold ${
                      last.rpDelta && last.rpDelta < 0 ? 'text-err' : 'text-warm'
                    }`}
                  >
                    {last.rpDelta ? `${last.rpDelta > 0 ? '+' : ''}${last.rpDelta} RP · ` : ''}
                    {last.rp.toLocaleString('en-US')} RP total
                  </span>
                )}
              </div>
            )}

            {/* The number they came for */}
            <div className="mt-6 flex flex-wrap items-end gap-x-6 gap-y-2">
              <div className="flex items-baseline gap-3">
                <span className="tabular text-[7rem] font-black leading-[0.85] tracking-tighter text-warm sm:text-[9rem]">
                  {stats.wpm}
                </span>
                <span className="text-xl font-bold text-dim" title="WPM = net CPM ÷ 5">
                  WPM
                </span>
              </div>
              <p className="pb-3 text-lg text-dim">
                {isDuel ? (
                  <>
                    vs <span className="font-bold text-fg">@{opponent.handle}</span>
                  </>
                ) : isFreeplay ? (
                  <>Free play · unranked</>
                ) : isArena ? (
                  <>Battle Royale</>
                ) : (
                  <>Saved to today&apos;s Gauntlet</>
                )}
              </p>
            </div>

            {/* Secondary metrics, one quiet line */}
            <dl className="mt-10 grid grid-cols-2 gap-y-5 border-y border-line py-5 sm:grid-cols-5 sm:divide-x sm:divide-line">
              <Metric label="Accuracy" value={`${stats.accuracy.toFixed(1)}%`} />
              <Metric label="Consistency" value={`${stats.consistency}%`} />
              <Metric label="Net CPM" value={stats.netCpm} />
              <Metric label="Raw CPM" value={stats.rawCpm} />
              <Metric
                label="Wrong keys"
                value={stats.mistakes != null && stats.mistakes >= 0 ? stats.mistakes : '—'}
              />
            </dl>

            {reward?.awarded && (
              <div
                className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-panel/50 px-3 py-2.5"
                aria-live="polite"
              >
                <span className="text-xs font-semibold uppercase tracking-wider text-mute">Run reward</span>
                <CurrencyBadge kind="sparks" value={`+${reward.sparks}`} />
                {reward.diamonds > 0 && <CurrencyBadge kind="diamonds" value={`+${reward.diamonds}`} />}
              </div>
            )}

            <div className="mt-6 flex flex-wrap gap-2">
              {isDuel ? (
                <PrimaryButton
                  onClick={() =>
                    router.push(`/play/duel?duration=${duration}${opponent.isBot ? '&opponent=bot' : ''}`)
                  }
                  icon={<RotateCcw className="h-4 w-4" />}
                >
                  Rematch {opponent.handle}
                </PrimaryButton>
              ) : isArena ? (
                <PrimaryButton onClick={() => router.push('/play/battle-royale/lobby')} icon={<Swords className="h-4 w-4" />}>
                  Back to arena
                </PrimaryButton>
              ) : isFreeplay ? (
                <PrimaryButton onClick={() => router.push('/play/free-play')} icon={<RotateCcw className="h-4 w-4" />}>
                  Practice again
                </PrimaryButton>
              ) : (
                <PrimaryButton onClick={() => router.push('/play/duel')} icon={<Swords className="h-4 w-4" />}>
                  Duel now
                </PrimaryButton>
              )}
              <SecondaryButton icon={<Target className="h-4 w-4" />} onClick={() => setDrillOpen(true)}>
                Drill 90s
              </SecondaryButton>
              {!isArena && !isFreeplay && (
                <SecondaryButton icon={<CalendarDays className="h-4 w-4" />} onClick={() => router.push('/play/daily')}>
                  {isDuel ? 'Daily Gauntlet' : 'Retry · 2 left'}
                </SecondaryButton>
              )}
            </div>

          </section>

          <aside className="min-w-0 lg:sticky lg:top-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
            {isDuel ? (
              <>
                <HeadToHead
                  stats={stats}
                  myHandle={last?.myHandle ?? 'You'}
                  myRating={last?.myRating}
                  opp={opponent}
                />
                <button
                  onClick={copyDuel}
                  className="mt-5 flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-fg transition-colors duration-150 ease-out hover:bg-raise"
                >
                  {copied ? <Check className="h-4 w-4 text-ok" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'Result copied' : 'Copy result'}
                </button>
              </>
            ) : isArena || isFreeplay ? (
              <div className="rounded-2xl border border-line bg-panel/60 p-5">
                <h2 className="text-sm font-semibold text-dim">Run summary</h2>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <dt className="text-mute">WPM</dt>
                    <dd className="tabular font-mono font-bold text-warm">{stats.wpm}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-mute">Accuracy</dt>
                    <dd className="tabular font-mono font-bold">{stats.accuracy.toFixed(1)}%</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-mute">Net CPM</dt>
                    <dd className="tabular font-mono font-bold">{stats.netCpm}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-mute">Wrong keys</dt>
                    <dd className="tabular font-mono font-bold text-err">
                      {stats.mistakes != null && stats.mistakes >= 0 ? stats.mistakes : '—'}
                    </dd>
                  </div>
                </dl>
                <p className="mt-4 text-xs leading-relaxed text-mute">
                  {isArena
                    ? 'Placement depends on how many racers finished ahead of you this round.'
                    : 'Free play is unranked — nothing changes on your profile.'}
                </p>
              </div>
            ) : (
              <>
                <h2 className="mb-4 text-sm font-semibold text-dim">Your card — send it to someone</h2>
                <ShareCard
                  number={dailyNumber()}
                  wpm={stats.wpm}
                  accuracy={stats.accuracy}
                  consistency={stats.consistency}
                  grid={grid}
                />
                <p className="mt-4 text-xs leading-relaxed text-mute">
                  The link opens today&apos;s text, playable without signup. Your friend sees how they did against you —
                  your card never shows anyone else&apos;s name.
                </p>
              </>
            )}
          </aside>

          {/* Coach */}
          <div className="mt-12 border-t border-line lg:col-start-1 lg:row-start-2 lg:mt-0">
            <button
              onClick={() => setCoachOpen((o) => !o)}
              aria-expanded={coachOpen}
              className="flex w-full items-center justify-between py-5 text-left"
            >
              <span>
                <span className="block text-xl font-bold">Coach</span>
                <span className="mt-0.5 block text-sm text-mute">
                  Your <span className="font-mono text-fg">th</span> latency is 50% above average — it cost you about
                  2.1s this run.
                </span>
              </span>
              <ChevronDown
                className={`h-5 w-5 shrink-0 text-mute transition-transform duration-200 ease-out ${coachOpen ? 'rotate-180' : ''}`}
              />
            </button>
            <AnimatePresence initial={false}>
              {coachOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
                  className="overflow-hidden"
                >
                  <CoachPanel onDrill={() => setDrillOpen(true)} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>

      {drillOpen && <DrillModal onClose={() => setDrillOpen(false)} />}
    </AppFrame>
  )
}

function RatingDelta({ delta, rating }: { delta: number; rating?: number }) {
  const reduce = useReducedMotion()
  const [shown, setShown] = useState(reduce ? delta : 0)
  useEffect(() => {
    if (reduce) return setShown(delta)
    const c = animate(0, delta, { duration: 0.3, ease: [0.23, 1, 0.32, 1], onUpdate: (v) => setShown(Math.round(v)) })
    return () => c.stop()
  }, [delta, reduce])
  const up = delta >= 0
  return (
    <span className="flex items-baseline gap-2 font-mono">
      <span className={`tabular text-2xl font-bold ${up ? 'text-ok' : 'text-err'}`}>
        {up ? '+' : '−'}
        {Math.abs(shown)}
      </span>
      {rating != null && (
        <span className="tabular text-sm text-mute">
          {rating - delta} → {rating}
        </span>
      )}
    </span>
  )
}

function Metric({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="sm:px-5 sm:first:pl-0">
      <dt className="text-xs font-medium text-mute">{label}</dt>
      <dd className="tabular mt-1 font-mono text-2xl font-bold">{value}</dd>
    </div>
  )
}

function HeadToHead({
  stats,
  myHandle,
  myRating,
  opp,
}: {
  stats: RunStats
  myHandle: string
  myRating?: number
  opp: Opponent
}) {
  const oppAccuracy = opp.accuracy != null ? `${opp.accuracy.toFixed(1)}%` : '—'
  const oppConsistency = opp.consistency != null ? `${opp.consistency}%` : '—'
  const oppWpm = opp.accuracy != null && opp.wpm > 0 ? String(opp.wpm) : '—'
  const rows = [
    { k: 'Net WPM', me: String(stats.wpm), them: oppWpm },
    { k: 'Accuracy', me: `${stats.accuracy.toFixed(1)}%`, them: oppAccuracy },
    { k: 'Consistency', me: `${stats.consistency}%`, them: oppConsistency },
    { k: 'Rating', me: myRating != null ? String(myRating) : '—', them: opp.rated ? String(opp.rating) : '—' },
  ]
  return (
    <div>
      <h2 className="mb-4 text-sm font-semibold text-dim">Head to head</h2>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-line pb-4">
        <span className="truncate font-bold text-warm">{myHandle}</span>
        <span className="font-mono text-xs text-mute">vs</span>
        <span className="truncate text-right font-bold text-cold">{opp.handle}</span>
      </div>
      <dl>
        {rows.map((r) => (
          <div key={r.k} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-line py-3">
            <dd className="tabular font-mono text-lg font-semibold">{r.me}</dd>
            <dt className="text-xs text-mute">{r.k}</dt>
            <dd className="tabular text-right font-mono text-lg font-semibold text-dim">{r.them}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-dim">
        {!opp.rated ? (
          <>Practice run — your rating did not change.</>
        ) : myRating != null ? (
          <>
            You and <span className="text-cold">{opp.handle}</span> are now{' '}
            <span className="font-semibold text-fg">{Math.abs(myRating - opp.rating)} rating</span> apart.
          </>
        ) : (
          <>Ranked duel complete.</>
        )}
      </p>
    </div>
  )
}

function PrimaryButton({ children, icon, onClick }: { children: React.ReactNode; icon: React.ReactNode; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-warm px-5 py-2.5 text-sm font-bold text-warm-ink transition-transform duration-100 ease-out active:scale-[0.98]"
    >
      {icon}
      {children}
    </button>
  )
}

function SecondaryButton({ children, icon, onClick }: { children: React.ReactNode; icon: React.ReactNode; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-fg transition-colors duration-150 ease-out hover:bg-raise"
    >
      {icon}
      {children}
    </button>
  )
}
