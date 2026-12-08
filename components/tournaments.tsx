'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Diamond,
  Loader2,
  Lock,
  Play,
  RefreshCw,
  Sparkles,
  Target,
  Trophy,
  Users,
} from 'lucide-react'

import { AppFrame } from '@/components/AppFrame'
import { TypingText } from '@/components/TypingText'
import { useTyping } from '@/hooks/use-typing'
import { refreshSession, useSession } from '@/lib/session'
import { playFinishSound, playLoseSound } from '@/lib/sound'
import {
  fetchTournament,
  fetchTournaments,
  joinTournament,
  submitTournamentRun,
  type TournamentDetailData,
  type TournamentStatus,
  type TournamentSummary,
} from '@/lib/tournaments'
import type { RunStats } from '@/lib/types'

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm focus-visible:ring-offset-2 focus-visible:ring-offset-ink'

const STATUS_STYLE: Record<TournamentStatus, string> = {
  live: 'border-ok/30 bg-ok/[0.08] text-ok',
  scheduled: 'border-cold/30 bg-cold/[0.08] text-cold',
  finished: 'border-line bg-raise/70 text-mute',
  cancelled: 'border-err/25 bg-err/[0.06] text-err',
}

const STATUS_LABEL: Record<TournamentStatus, string> = {
  live: 'Live now',
  scheduled: 'Upcoming',
  finished: 'Finished',
  cancelled: 'Cancelled',
}

function dateLabel(value: string) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function poolSparks(tournament: TournamentSummary) {
  return tournament.prizeSparks
}

function poolDiamonds(tournament: TournamentSummary) {
  return tournament.prizeDiamonds + tournament.entries * tournament.entryDiamonds
}

function StatusBadge({ status }: { status: TournamentStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] ${STATUS_STYLE[status]}`}
    >
      {status === 'live' && <span className="h-1.5 w-1.5 rounded-full bg-ok shadow-[0_0_8px_var(--color-ok)]" />}
      {STATUS_LABEL[status]}
    </span>
  )
}

export function TournamentsPage() {
  const { session, ready } = useSession()
  const [items, setItems] = useState<TournamentSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const rows = await fetchTournaments()
    setLoading(false)
    if (!rows) {
      setError('Could not load tournaments. Is the tournament migration applied?')
      return
    }
    setError(null)
    setItems(rows)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const live = items.filter((item) => item.status === 'live')
  const upcoming = items.filter((item) => item.status === 'scheduled')
  const past = items.filter((item) => item.status === 'finished' || item.status === 'cancelled')

  return (
    <AppFrame active="play">
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
          <div className="flex flex-col gap-5 border-b border-line pb-7 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-warm">
                <Trophy className="h-3.5 w-3.5" />
                Tournament board
              </p>
              <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-6xl">Tournaments</h1>
              <p className="mt-3 text-sm leading-relaxed text-mute sm:text-base">
                Same text, one run, a live leaderboard. Join before the window closes, post your best score,
                and the top three split the prize pool.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void load()}
              className={`inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-panel/80 px-3 text-sm font-semibold text-mute hover:text-fg ${focusRing}`}
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {!ready ? null : !session && (
            <p className="mt-5 rounded-xl border border-line bg-panel/60 px-4 py-3 text-sm text-mute">
              You can browse the board as a guest.{' '}
              <Link href="/login" className="font-semibold text-warm hover:underline">
                Log in
              </Link>{' '}
              to join a tournament.
            </p>
          )}

          {error && (
            <p className="mt-5 rounded-lg border border-err/30 bg-err/[0.06] px-3 py-2 text-sm text-err">{error}</p>
          )}

          {loading && items.length === 0 ? (
            <div className="mt-16 flex items-center justify-center gap-3 text-sm text-mute">
              <Loader2 className="h-5 w-5 animate-spin" /> Loading the bracket…
            </div>
          ) : items.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-line bg-panel/60 p-8 text-center">
              <Trophy className="mx-auto h-8 w-8 text-mute" />
              <h2 className="mt-3 text-lg font-bold">No tournaments scheduled</h2>
              <p className="mt-1 text-sm text-mute">Check back soon — the next window is being prepared.</p>
            </div>
          ) : (
            <div className="mt-8 space-y-9">
              {live.length > 0 && <TournamentGroup title="Live now" items={live} />}
              {upcoming.length > 0 && <TournamentGroup title="Upcoming" items={upcoming} />}
              {past.length > 0 && <TournamentGroup title="Past tournaments" items={past} muted />}
            </div>
          )}
        </div>
      </main>
    </AppFrame>
  )
}

function TournamentGroup({
  title,
  items,
  muted = false,
}: {
  title: string
  items: TournamentSummary[]
  muted?: boolean
}) {
  return (
    <section aria-labelledby={`group-${title}`}>
      <h2 id={`group-${title}`} className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">
        {title}
      </h2>
      <div className="mt-3 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <TournamentCard key={item.id} item={item} muted={muted} />
        ))}
      </div>
    </section>
  )
}

function TournamentCard({ item, muted }: { item: TournamentSummary; muted: boolean }) {
  return (
    <article
      className={`flex flex-col rounded-2xl border border-line bg-panel/75 p-5 transition-colors ${
        muted ? 'opacity-80 hover:opacity-100' : ''
      } hover:border-fg/20`}
    >
      <div className="flex items-start justify-between gap-3">
        <StatusBadge status={item.status} />
        <span className="text-[11px] font-semibold text-mute">{item.entries} joined</span>
      </div>
      <h3 className="mt-3 text-xl font-bold tracking-tight">{item.title}</h3>
      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-mute">
        {item.description || 'One shared text. One run. Top three split the pool.'}
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-lg bg-raise/70 px-3 py-2">
          <span className="text-[10px] uppercase tracking-wider text-mute">Prize pool</span>
          <span className="mt-0.5 flex items-center gap-1 font-bold text-warm">
            <Sparkles className="h-3.5 w-3.5" /> {poolSparks(item).toLocaleString()}
          </span>
          {poolDiamonds(item) > 0 && (
            <span className="mt-0.5 flex items-center gap-1 font-semibold text-cold">
              <Diamond className="h-3 w-3" /> {poolDiamonds(item).toLocaleString()}
            </span>
          )}
        </div>
        <div className="rounded-lg bg-raise/70 px-3 py-2">
          <span className="text-[10px] uppercase tracking-wider text-mute">Entry</span>
          <span className="mt-0.5 flex items-center gap-1 font-bold text-dim">
            {item.entryDiamonds > 0 ? (
              <>
                <Diamond className="h-3 w-3 text-cold" /> {item.entryDiamonds}
              </>
            ) : (
              'Free'
            )}
          </span>
          <span className="mt-0.5 block text-[10px] text-mute">
            {item.maxPlayers ? `${item.entries}/${item.maxPlayers} slots` : 'Open slots'}
          </span>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-[11px] text-mute">
        <Clock3 className="h-3.5 w-3.5" />
        {dateLabel(item.startsAt)} → {dateLabel(item.endsAt)}
      </div>
      <Link
        href={`/play/tournaments/${item.id}`}
        className={`mt-4 inline-flex h-10 items-center justify-between gap-2 rounded-lg border border-line bg-raise px-4 text-sm font-bold text-fg transition-colors hover:border-warm/50 hover:bg-warm hover:text-warm-ink ${focusRing}`}
      >
        {item.status === 'live' ? (item.joined ? 'Continue run' : 'Join race') : 'View tournament'}
        <ArrowRight className="h-4 w-4" />
      </Link>
    </article>
  )
}

export function TournamentDetail({ id }: { id: string }) {
  const { session, ready } = useSession()
  const [detail, setDetail] = useState<TournamentDetailData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [joining, setJoining] = useState(false)
  const [armed, setArmed] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<RunStats | null>(null)

  const load = useCallback(async () => {
    const data = await fetchTournament(id)
    setLoading(false)
    if (!data) {
      setError('Tournament not found, or the tournament migration is missing.')
      return
    }
    setError(null)
    setDetail(data)
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  const tournament = detail?.tournament ?? null
  const me = detail?.me ?? null
  const canRace =
    Boolean(session) &&
    tournament?.status === 'live' &&
    Boolean(tournament.joined) &&
    !me?.submittedAt &&
    Boolean(tournament.text)

  const activeText = canRace && tournament?.text ? tournament.text.content : ''

  const onFinish = useCallback(
    async (stats: RunStats) => {
      setSubmitting(true)
      setError(null)
      setNotice(null)
      const outcome = await submitTournamentRun(id, {
        wpm: stats.wpm,
        netCpm: stats.netCpm,
        rawCpm: stats.rawCpm,
        accuracy: stats.accuracy,
        consistency: stats.consistency,
        seconds: stats.seconds,
        mistakes: stats.mistakes ?? 0,
      })
      setSubmitting(false)
      if (!outcome.ok) {
        setError(outcome.error)
        return
      }
      setResult(stats)
      setArmed(false)
      if (stats.accuracy >= 80) playFinishSound()
      else playLoseSound()
      setNotice('Run submitted. The leaderboard is updated.')
      await load()
    },
    [id, load],
  )

  const engine = useTyping(activeText, {
    enabled: armed && canRace && !submitting,
    onFinish,
  })

  const join = async () => {
    if (!session || joining) return
    setJoining(true)
    setError(null)
    setNotice(null)
    const outcome = await joinTournament(id)
    setJoining(false)
    if (!outcome.ok) {
      setError(outcome.error)
      return
    }
    refreshSession()
    setNotice('You are in. The run unlocks when the window goes live.')
    await load()
  }

  if (loading) {
    return (
      <AppFrame active="play">
        <main className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 text-sm text-mute">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading tournament…
        </main>
      </AppFrame>
    )
  }

  if (!tournament || !detail) {
    return (
      <AppFrame active="play">
        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <div className="mx-auto w-full max-w-3xl px-5 py-12">
            <Link href="/play/tournaments" className="inline-flex items-center gap-2 text-sm font-semibold text-mute hover:text-fg">
              <ArrowLeft className="h-4 w-4" /> All tournaments
            </Link>
            <p className="mt-6 rounded-lg border border-err/30 bg-err/[0.06] px-3 py-2 text-sm text-err">
              {error ?? 'Tournament not found.'}
            </p>
          </div>
        </main>
      </AppFrame>
    )
  }

  const showJoin = ready && session && !tournament.joined && (tournament.status === 'scheduled' || tournament.status === 'live')
  const showRace = canRace
  const showSubmitted = Boolean(me?.submittedAt) || result !== null

  return (
    <AppFrame active="play" quiet={armed}>
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
          <Link href="/play/tournaments" className="inline-flex items-center gap-2 text-xs font-semibold text-mute hover:text-fg">
            <ArrowLeft className="h-3.5 w-3.5" /> All tournaments
          </Link>

          <div className="mt-5 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={tournament.status} />
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-mute">
                  <Users className="h-3.5 w-3.5" /> {tournament.entries} joined
                </span>
                {tournament.maxPlayers && (
                  <span className="text-[11px] text-mute">cap {tournament.maxPlayers}</span>
                )}
              </div>
              <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">{tournament.title}</h1>
              <p className="mt-2 text-sm leading-relaxed text-mute">
                {tournament.description || 'One shared text, one run. Top three split the pool.'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs sm:min-w-64">
              <div className="rounded-xl border border-line bg-panel/70 p-3">
                <span className="text-[10px] uppercase tracking-wider text-mute">Spark pool</span>
                <span className="mt-1 flex items-center gap-1 text-base font-black text-warm">
                  <Sparkles className="h-4 w-4" /> {poolSparks(tournament).toLocaleString()}
                </span>
              </div>
              <div className="rounded-xl border border-line bg-panel/70 p-3">
                <span className="text-[10px] uppercase tracking-wider text-mute">Diamond pool</span>
                <span className="mt-1 flex items-center gap-1 text-base font-black text-cold">
                  <Diamond className="h-4 w-4" /> {poolDiamonds(tournament).toLocaleString()}
                </span>
              </div>
              <div className="col-span-2 rounded-xl border border-line bg-panel/70 p-3 text-[11px] text-mute">
                <span className="flex items-center gap-1.5">
                  <Clock3 className="h-3.5 w-3.5" /> {dateLabel(tournament.startsAt)} → {dateLabel(tournament.endsAt)}
                </span>
                <span className="mt-1 flex items-center gap-1.5">
                  <Diamond className="h-3.5 w-3.5 text-cold" />
                  Entry {tournament.entryDiamonds > 0 ? `${tournament.entryDiamonds} diamonds` : 'free'}
                </span>
              </div>
            </div>
          </div>

          {error && (
            <p className="mt-4 rounded-lg border border-err/30 bg-err/[0.06] px-3 py-2 text-sm text-err">{error}</p>
          )}
          {notice && (
            <p className="mt-4 rounded-lg border border-ok/30 bg-ok/[0.06] px-3 py-2 text-sm text-ok">{notice}</p>
          )}

          <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
            <section className="space-y-4">
              {!session && ready && (
                <div className="rounded-xl border border-line bg-panel/70 p-5">
                  <Lock className="h-5 w-5 text-warm" />
                  <h2 className="mt-2 text-lg font-bold">Log in to compete</h2>
                  <p className="mt-1 text-sm text-mute">Viewing is open to everyone. Joining needs an account.</p>
                  <Link
                    href={`/login?next=${encodeURIComponent(`/play/tournaments/${id}`)}`}
                    className="mt-3 inline-flex h-10 items-center gap-2 rounded-lg bg-warm px-4 text-sm font-bold text-warm-ink"
                  >
                    Log in <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              )}

              {showJoin && (
                <div className="rounded-xl border border-line bg-panel/70 p-5">
                  <h2 className="text-lg font-bold">Join this tournament</h2>
                  <p className="mt-1 text-sm leading-relaxed text-mute">
                    Pay the entry once. You get one run while the window is live. Rankings use net CPM ×
                    accuracy, so clean speed wins.
                  </p>
                  <button
                    type="button"
                    onClick={() => void join()}
                    disabled={joining}
                    className={`mt-4 inline-flex h-11 items-center gap-2 rounded-lg bg-warm px-5 text-sm font-black text-warm-ink disabled:opacity-60 ${focusRing}`}
                  >
                    {joining ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trophy className="h-4 w-4" />}
                    {tournament.entryDiamonds > 0
                      ? `Join for ${tournament.entryDiamonds} diamonds`
                      : 'Join for free'}
                  </button>
                </div>
              )}

              {showRace && !armed && (
                <div className="rounded-xl border border-warm/30 bg-warm/[0.05] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold">Your run is ready</h2>
                      <p className="mt-1 text-sm text-mute">
                        One attempt. The text locks in when you start typing.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        engine.reset()
                        setResult(null)
                        setArmed(true)
                      }}
                      className={`inline-flex h-11 items-center gap-2 rounded-lg bg-warm px-5 text-sm font-black text-warm-ink ${focusRing}`}
                    >
                      <Play className="h-4 w-4 fill-current" /> Start typing
                    </button>
                  </div>
                </div>
              )}

              {armed && tournament.text && (
                <div className="rounded-xl border border-line bg-panel/70 p-5">
                  <div className="flex items-center justify-between gap-3 text-xs text-mute">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-warm">
                      <Target className="h-3.5 w-3.5" /> {tournament.text.title}
                    </span>
                    <span>
                      {Math.round(engine.progress * 100)}% · {engine.live.wpm} wpm ·{' '}
                      {Math.round(engine.live.accuracy)}% acc
                    </span>
                  </div>
                  <div className="mt-4 max-h-[52vh] overflow-y-auto pr-1">
                    <TypingText
                      chars={engine.chars}
                      typed={engine.typed}
                      dir={tournament.text.dir}
                      started={engine.started}
                      scrollable
                    />
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs text-mute">
                    <span>
                      {submitting ? (
                        <span className="inline-flex items-center gap-1.5 text-warm">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Submitting…
                        </span>
                      ) : (
                        'Keep typing — the run submits automatically at the end.'
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        engine.reset()
                        setArmed(false)
                        setResult(null)
                      }}
                      className="font-semibold text-mute hover:text-err"
                    >
                      Leave run
                    </button>
                  </div>
                </div>
              )}

              {showSubmitted && (
                <div className="rounded-xl border border-ok/30 bg-ok/[0.05] p-5">
                  <div className="flex items-center gap-2 text-ok">
                    <CheckCircle2 className="h-5 w-5" />
                    <h2 className="text-lg font-bold">Run locked in</h2>
                  </div>
                  <p className="mt-1 text-sm text-mute">
                    {me?.submittedAt
                      ? 'Your score is on the board. Payouts settle automatically when the window closes.'
                      : 'Submitting your score…'}
                  </p>
                  {me?.submittedAt && (
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                      <Stat label="Score" value={String(me.score ?? 0)} />
                      <Stat label="Net CPM" value={String(me.netCpm ?? 0)} />
                      <Stat label="WPM" value={String(me.wpm ?? 0)} />
                      <Stat label="Accuracy" value={`${me.accuracy ?? 0}%`} />
                    </div>
                  )}
                </div>
              )}

              {tournament.status === 'scheduled' && tournament.joined && (
                <div className="rounded-xl border border-cold/30 bg-cold/[0.05] p-5">
                  <CalendarDays className="h-5 w-5 text-cold" />
                  <h2 className="mt-2 text-lg font-bold">You are registered</h2>
                  <p className="mt-1 text-sm text-mute">
                    Come back when the window starts at {dateLabel(tournament.startsAt)} to post your run.
                  </p>
                </div>
              )}

              {tournament.status === 'cancelled' && (
                <div className="rounded-xl border border-err/25 bg-err/[0.05] p-5 text-sm text-mute">
                  This tournament was cancelled. Entry fees were refunded automatically.
                </div>
              )}

              <Leaderboard detail={detail} />
            </section>

            <aside className="space-y-4">
              {me && (
                <div className="rounded-xl border border-line bg-panel/70 p-5">
                  <h2 className="text-sm font-bold">Your standing</h2>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <Stat label="Rank" value={me.rank ? `#${me.rank}` : '—'} />
                    <Stat label="Score" value={me.score != null ? String(me.score) : '—'} />
                    <Stat label="Accuracy" value={me.accuracy != null ? `${me.accuracy}%` : '—'} />
                    <Stat label="Net CPM" value={me.netCpm != null ? String(me.netCpm) : '—'} />
                  </div>
                  {(me.payoutSparks > 0 || me.payoutDiamonds > 0) && (
                    <p className="mt-3 rounded-lg bg-ok/[0.07] px-3 py-2 text-xs font-semibold text-ok">
                      Paid {me.payoutSparks.toLocaleString()} sparks and{' '}
                      {me.payoutDiamonds.toLocaleString()} diamonds.
                    </p>
                  )}
                </div>
              )}

              <div className="rounded-xl border border-line bg-panel/70 p-5">
                <h2 className="text-sm font-bold">Scoring</h2>
                <ul className="mt-2 space-y-2 text-xs leading-relaxed text-mute">
                  <li>One submitted run per entry.</li>
                  <li>Score = net CPM × accuracy.</li>
                  <li>Accuracy breaks ties, then faster time.</li>
                  <li>Top three split the spark and diamond pools.</li>
                  <li>Entry fees are refunded if the tournament is cancelled.</li>
                </ul>
              </div>
            </aside>
          </div>
        </div>
      </main>
    </AppFrame>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-raise/70 px-3 py-2">
      <span className="block text-[10px] uppercase tracking-wider text-mute">{label}</span>
      <span className="mt-0.5 block font-bold text-fg">{value}</span>
    </div>
  )
}

function Leaderboard({ detail }: { detail: TournamentDetailData }) {
  return (
    <section className="rounded-xl border border-line bg-panel/70 p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Leaderboard</h2>
        <span className="text-[11px] font-semibold text-mute">{detail.tournament.submitted} runs</span>
      </div>
      {detail.leaderboard.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-line px-4 py-8 text-center text-sm text-mute">
          No runs submitted yet. Be the first on the board.
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-[10px] uppercase tracking-wider text-mute">
              <tr>
                <th className="py-2 pr-2 font-semibold">#</th>
                <th className="py-2 pr-2 font-semibold">Player</th>
                <th className="py-2 pr-2 text-right font-semibold">Score</th>
                <th className="py-2 pr-2 text-right font-semibold">Net</th>
                <th className="py-2 pr-2 text-right font-semibold">WPM</th>
                <th className="py-2 pr-2 text-right font-semibold">Acc</th>
                <th className="py-2 text-right font-semibold">Payout</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {detail.leaderboard.map((row) => (
                <tr key={`${row.rank}-${row.handle}`} className={row.rank <= 3 ? 'text-fg' : 'text-dim'}>
                  <td className="py-2 pr-2 font-mono font-bold">{row.rank}</td>
                  <td className="py-2 pr-2">
                    <Link href={`/profile/${row.handle}`} className="font-semibold hover:text-warm">
                      {row.displayName}
                    </Link>
                    <span className="ml-1 text-[10px] text-mute">@{row.handle}</span>
                  </td>
                  <td className="py-2 pr-2 text-right font-bold">{row.score}</td>
                  <td className="py-2 pr-2 text-right">{row.netCpm}</td>
                  <td className="py-2 pr-2 text-right">{row.wpm}</td>
                  <td className="py-2 pr-2 text-right">{row.accuracy}%</td>
                  <td className="py-2 text-right">
                    {row.payoutSparks > 0 || row.payoutDiamonds > 0 ? (
                      <span className="font-semibold text-warm">
                        {row.payoutSparks}
                        {row.payoutDiamonds > 0 ? ` + ${row.payoutDiamonds}d` : ''}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
