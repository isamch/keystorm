'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, Crown, Play, RotateCcw, Sparkles, Timer, Trophy, Users } from 'lucide-react'

import { AppFrame } from '@/components/AppFrame'
import { TypingStage } from '@/components/play/TypingStage'
import { RaceTrack } from '@/components/race-ui'
import { useToast } from '@/components/toast'

import { useLastRun } from '@/app/providers'
import { useTyping, type RunStats } from '@/hooks/use-typing'
import {
  awardArena,
  forfeitArena,
  getActiveArena,
  getArena,
  getMyRank,
  leaveArena,
  settleArenaRp,
  startArenaLobby,
  subscribeArena,
  submitArenaRound,
  updateArenaProgress,
  type ArenaEntry,
  type ArenaMatch,
} from '@/lib/arena'
import { divisionFor } from '@/lib/duels'
import { useGameSettings } from '@/lib/game'
import { playCountdownSound, playFinishSound, playJoinSound, playLoseSound } from '@/lib/sound'
import { useSession } from '@/lib/session'
import type { LastRun, Opponent, RunReward } from '@/lib/types'

type Phase = 'loading' | 'landing' | 'lobby' | 'countdown' | 'racing' | 'roundEnd' | 'done'
type Timing = {
  startsAt: number | null
  endsAt: number | null
  nextAt: number | null
  lobbyEndsAt: number | null
}

const EMPTY_STATS: RunStats = {
  wpm: 0,
  netCpm: 0,
  rawCpm: 0,
  accuracy: 0,
  consistency: 0,
  seconds: 0,
  grid: [],
}

function scoreToList(match: ArenaMatch) {
  const byId = new Map(match.entries.map((entry) => [entry.id, entry]))
  return match.scores
    .map((score) => ({ score, entry: byId.get(score.entryId) }))
    .filter((row): row is { score: (typeof match.scores)[number]; entry: ArenaEntry } => Boolean(row.entry))
}

function rankEntries(entries: ArenaEntry[]) {
  return [...entries].sort((a, b) => {
    const ea = a.eliminatedRound ?? Number.MAX_SAFE_INTEGER
    const eb = b.eliminatedRound ?? Number.MAX_SAFE_INTEGER
    if (ea !== eb) return eb - ea
    return b.totalScore - a.totalScore
  })
}

function ArenaGlow() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <motion.div
        animate={{ scale: [1, 1.15, 1], opacity: [0.2, 0.34, 0.2] }}
        transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -left-16 -top-24 h-72 w-72 rounded-full bg-cold/25 blur-3xl"
      />
      <motion.div
        animate={{ scale: [1, 1.1, 1], opacity: [0.16, 0.3, 0.16] }}
        transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut', delay: 1.4 }}
        className="absolute -bottom-28 -right-12 h-80 w-80 rounded-full bg-warm/20 blur-3xl"
      />
    </div>
  )
}

function LobbyRing({ value, max, label }: { value: number; max: number; label: string }) {
  const radius = 54
  const circumference = 2 * Math.PI * radius
  const progress = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0
  return (
    <div className="relative grid h-36 w-36 shrink-0 place-items-center">
      <svg viewBox="0 0 128 128" className="absolute inset-0 -rotate-90">
        <circle cx="64" cy="64" r={radius} className="fill-none stroke-line" strokeWidth="6" />
        <motion.circle
          cx="64"
          cy="64"
          r={radius}
          className="fill-none stroke-warm"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          animate={{ strokeDashoffset: circumference * (1 - progress) }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        />
      </svg>
      <div className="text-center">
        <p className="tabular font-mono text-4xl font-black leading-none text-warm">{label}</p>
        <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-mute">seconds</p>
      </div>
    </div>
  )
}

type ArenaBall = {
  id: string
  handle: string
  country: string
  isMe: boolean
}

function ballOf(entry: ArenaEntry): ArenaBall {
  return { id: entry.id, handle: entry.handle, country: entry.country, isMe: entry.isMe }
}

function BallArena({
  players,
  emptySlots = 0,
  children,
  className,
}: {
  players: ArenaBall[]
  emptySlots?: number
  children?: ReactNode
  className?: string
}) {
  const total = Math.max(2, players.length + emptySlots)
  return (
    <div
      className={`relative isolate overflow-hidden rounded-[2rem] border border-line/80 bg-ink/40 ${className ?? ''}`}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.14] [background-image:linear-gradient(to_right,var(--color-line)_1px,transparent_1px),linear-gradient(to_bottom,var(--color-line)_1px,transparent_1px)] [background-size:34px_34px]"
      />
      <motion.div
        aria-hidden
        animate={{ opacity: [0.22, 0.48, 0.22], scale: [1, 1.06, 1] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute left-1/2 top-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-warm/10 blur-3xl"
      />
      <div className="relative grid h-full w-full place-items-center p-4">
        {children}
        {Array.from({ length: total }).map((_, i) => {
          const angle = (i / total) * Math.PI * 2 - Math.PI / 2
          const x = 50 + Math.cos(angle) * 38
          const y = 50 + Math.sin(angle) * 38
          const player = players[i]
          return (
            <motion.div
              key={player?.id ?? `slot-${i}`}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${x}%`, top: `${y}%` }}
              initial={{ opacity: 0, scale: 0.3 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.06 + i * 0.05, type: 'spring', stiffness: 300, damping: 20 }}
            >
              {player ? (
                <motion.div
                  animate={{ y: [0, -6, 0] }}
                  transition={{
                    duration: 2.2 + (i % 3) * 0.35,
                    repeat: Infinity,
                    ease: 'easeInOut',
                    delay: i * 0.18,
                  }}
                  className="flex w-16 flex-col items-center"
                >
                  <div
                    className={`grid h-14 w-14 place-items-center rounded-full text-xs font-black shadow-[0_8px_24px_-6px_rgba(0,0,0,0.6)] ring-2 ${
                      player.isMe ? 'bg-warm text-ink ring-warm/60' : 'bg-cold text-ink ring-cold/50'
                    }`}
                  >
                    {player.country}
                  </div>
                  <p className="mt-1 w-full truncate text-center text-[10px] font-semibold text-mute">
                    {player.handle}
                    {player.isMe ? ' · you' : ''}
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  animate={{ opacity: [0.35, 0.7, 0.35], scale: [1, 1.05, 1] }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut', delay: i * 0.15 }}
                  className="grid h-12 w-12 place-items-center rounded-full border border-dashed border-line text-[10px] font-semibold text-mute"
                >
                  ?
                </motion.div>
              )}
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}

export function OnlineBattleArena() {
  const router = useRouter()
  const { session, ready } = useSession()
  const { settings } = useGameSettings()
  const { setLast } = useLastRun()
  const { toast } = useToast()

  const [match, setMatch] = useState<ArenaMatch | null>(null)
  const [timing, setTiming] = useState<Timing>({
    startsAt: null,
    endsAt: null,
    nextAt: null,
    lobbyEndsAt: null,
  })
  const [checked, setChecked] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [submittedRound, setSubmittedRound] = useState<number | null>(null)
  const [resultLocked, setResultLocked] = useState(false)
  const [rank, setRank] = useState<number | null>(null)
  const [rpResult, setRpResult] = useState<{ rp: number; rpDelta: number } | null>(null)
  const [rewardResult, setRewardResult] = useState<RunReward | null>(null)

  const matchRef = useRef<ArenaMatch | null>(null)
  const submittedRoundRef = useRef<number | null>(null)
  const myStatsRef = useRef<RunStats | null>(null)
  const joinedRef = useRef(false)
  const lastRoundRef = useRef(0)
  const rewardedRef = useRef(false)
  const wasCountdownRef = useRef(false)
  const entryBotsRef = useRef<Map<string, boolean>>(new Map())
  const forfeitRef = useRef<() => void>(() => {})
  const applyRef = useRef<(next: ArenaMatch) => void>(() => {})

  const applyMatch = (next: ArenaMatch) => {
    const offset = Date.parse(next.serverNow) - Date.now()
    setMatch(next)
    matchRef.current = next
    setTiming({
      startsAt: next.roundStartsAt ? Date.parse(next.roundStartsAt) - offset : null,
      endsAt: next.roundEndsAt ? Date.parse(next.roundEndsAt) - offset : null,
      nextAt: next.nextRoundAt ? Date.parse(next.nextRoundAt) - offset : null,
      lobbyEndsAt: next.lobbyEndsAt ? Date.parse(next.lobbyEndsAt) - offset : null,
    })
    setChecked(true)
    setError(null)
  }
  applyRef.current = applyMatch

  const resetForNewMatch = () => {
    setError(null)
    setMatch(null)
    matchRef.current = null
    setTiming({ startsAt: null, endsAt: null, nextAt: null, lobbyEndsAt: null })
    setSubmittedRound(null)
    submittedRoundRef.current = null
    myStatsRef.current = null
    setResultLocked(false)
    setRpResult(null)
    setRewardResult(null)
    lastRoundRef.current = 0
    rewardedRef.current = false
  }

  const resume = () => {
    void getMyRank().then(({ rp }) => setRank(rp))
    void getActiveArena().then(({ match: found, error: failure }) => {
      if (failure) {
        setError(failure)
        setChecked(true)
        return
      }
      if (found) applyRef.current(found)
      else setChecked(true)
    })
  }

  const startLobby = () => {
    resetForNewMatch()
    setChecked(true)
    setBusy(true)
    void getMyRank().then(({ rp }) => setRank(rp))
    void startArenaLobby().then(({ match: found, error: failure }) => {
      setBusy(false)
      if (failure || !found) {
        setError(failure ?? 'Could not start the arena.')
        return
      }
      playJoinSound()
      applyRef.current(found)
    })
  }

  const meEntry = match?.entries.find((entry) => entry.isMe) ?? null
  const meAlive = Boolean(meEntry && meEntry.eliminatedRound === null)
  const alive = match?.entries.filter((entry) => entry.eliminatedRound === null) ?? []

  const phase: Phase = !match
    ? checked
      ? 'landing'
      : 'loading'
    : match.status === 'waiting'
      ? 'lobby'
      : match.status === 'round_end'
        ? 'roundEnd'
        : match.status === 'finished' || match.status === 'cancelled'
          ? 'done'
          : timing.startsAt != null && now < timing.startsAt
            ? 'countdown'
            : 'racing'

  const count = timing.startsAt ? Math.max(0, Math.ceil((timing.startsAt - now) / 1000)) : 0
  const remaining = timing.endsAt ? Math.max(0, (timing.endsAt - now) / 1000) : 0
  const nextIn = timing.nextAt ? Math.max(0, Math.ceil((timing.nextAt - now) / 1000)) : 0
  const lobbyIn = timing.lobbyEndsAt ? Math.max(0, Math.ceil((timing.lobbyEndsAt - now) / 1000)) : null

  const submitRound = (stats: RunStats, finished: boolean) => {
    const current = matchRef.current
    if (!current || current.status !== 'live') return
    if (submittedRoundRef.current === current.round) return
    submittedRoundRef.current = current.round
    setSubmittedRound(current.round)
    myStatsRef.current = stats
    void submitArenaRound(
      current.id,
      {
        netWpm: stats.wpm,
        accuracy: stats.accuracy,
        rawCpm: stats.rawCpm,
        consistency: stats.consistency,
        seconds: stats.seconds,
      },
      finished,
    ).then(({ match: next, error: failure }) => {
      if (failure) {
        setSubmittedRound(null)
        setError(failure)
        return
      }
      if (next) applyRef.current(next)
    })
  }

  const engine = useTyping(match?.text?.content ?? '', {
    enabled: phase === 'racing' && meAlive,
    timeLimit: match?.roundSeconds,
    onFinish: (stats) => {
      const current = matchRef.current
      if (!current) return
      submitRound(stats, stats.seconds < current.roundSeconds - 0.5)
    },
  })
  const engineRef = useRef(engine)
  engineRef.current = engine

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 100)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (phase === 'countdown' && count >= 1 && count <= 3) playCountdownSound(count)
    if (phase === 'racing' && wasCountdownRef.current) playCountdownSound(0)
    wasCountdownRef.current = phase === 'countdown'
  }, [phase, count])

  useEffect(() => {
    if (!ready || !session || joinedRef.current) return
    joinedRef.current = true
    resume()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, session])

  useEffect(() => {
    if (!match) return
    if (match.round !== lastRoundRef.current) {
      lastRoundRef.current = match.round
      engineRef.current.reset()
    }
  }, [match?.round])

  useEffect(() => {
    if (!match) return
    const previous = entryBotsRef.current
    if (previous.size === 0) {
      entryBotsRef.current = new Map(match.entries.map((entry) => [entry.id, entry.isBot]))
      return
    }

    for (const entry of match.entries) {
      if (previous.get(entry.id) === false && entry.isBot) {
        toast({
          tone: 'warn',
          title: `${entry.handle} left`,
          description: 'A 15 WPM bot took over their arena seat.',
          sound: 'ring',
        })
      }
    }

    entryBotsRef.current = new Map(match.entries.map((entry) => [entry.id, entry.isBot]))
  }, [match?.entries, toast])

  useEffect(() => {
    if (!match) return
    if (match.status !== 'waiting' && match.status !== 'live' && match.status !== 'round_end') return
    const id = window.setInterval(() => {
      void getArena(match.id).then(({ match: next, error: failure }) => {
        if (failure || !next) return
        applyRef.current(next)
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [match?.id, match?.status])

  // Instant lobby updates through Supabase Realtime; the poll above is the fallback.
  useEffect(() => {
    if (!match || match.status !== 'waiting') return
    return subscribeArena(match.id, () => {
      void getArena(match.id).then(({ match: next, error: failure }) => {
        if (!failure && next) applyRef.current(next)
      })
    })
  }, [match?.id, match?.status])

  // Leaving while the lobby is still open removes the player for everyone.
  useEffect(() => {
    if (!match || match.status !== 'waiting') return
    const id = match.id
    const onHide = () => {
      if (matchRef.current?.status === 'waiting') void leaveArena(id)
    }
    window.addEventListener('pagehide', onHide)
    return () => {
      window.removeEventListener('pagehide', onHide)
      if (matchRef.current?.status === 'waiting') void leaveArena(id)
    }
  }, [match?.id, match?.status])

  // Closing or navigating away during a live round hands the seat to a bot.
  useEffect(() => {
    if (!match || !meAlive) return
    if (match.status !== 'live' && match.status !== 'round_end') return
    const id = match.id
    const onHide = () => {
      void forfeitArena(id)
    }
    window.addEventListener('pagehide', onHide)
    return () => window.removeEventListener('pagehide', onHide)
  }, [match?.id, match?.status, meAlive])

  useEffect(() => {
    if (!match || match.status !== 'live' || !meAlive) return
    const send = () => {
      const current = matchRef.current
      if (!current || current.status !== 'live') return
      const live = engineRef.current
      void updateArenaProgress(current.id, live.typed.length, live.live.wpm)
    }
    send()
    const id = window.setInterval(send, 750)
    return () => window.clearInterval(id)
  }, [match?.id, match?.status, match?.round, meAlive])

  // If the server clock runs out before the local typing clock, report what was
  // typed during the grace window so an unfinished run still counts.
  useEffect(() => {
    if (!match || match.status !== 'live' || !meAlive) return
    if (submittedRoundRef.current === match.round) return
    if (!timing.endsAt || now < timing.endsAt) return
    const live = engineRef.current
    if (!live.started) return
    const correct = live.typed.filter((char, index) => char === live.chars[index]).length
    const seconds = Math.max(0.5, Math.min(match.roundSeconds, live.elapsed))
    const netCpm = correct / (seconds / 60)
    submitRound(
      {
        wpm: Math.round(netCpm / 5),
        netCpm: Math.round(netCpm),
        rawCpm: Math.round(live.typed.length / (seconds / 60)),
        accuracy: Math.round(live.live.accuracy * 10) / 10,
        mistakes: live.live.mistakes,
        consistency: 70,
        seconds: Math.round(seconds * 10) / 10,
        grid: [],
      },
      false,
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, match, meAlive, timing.endsAt])

  const buildLastRun = (next: ArenaMatch, reward?: RunReward): LastRun => {
    const me = next.entries.find((entry) => entry.isMe)
    const won = Boolean(
      next.status === 'finished' && next.winnerEntry != null && me && next.winnerEntry === me.id,
    )
    const winner = next.entries.find((entry) => entry.id === next.winnerEntry)
    const opponent: Opponent | undefined =
      winner && !winner.isMe
        ? {
            handle: winner.handle,
            flag: winner.country,
            rating: winner.rating,
            division: divisionFor(winner.rating),
            wpm: winner.totalScore,
            isBot: winner.isBot,
            rated: false,
          }
        : undefined
    const placement = me
      ? rankEntries(next.entries).findIndex((entry) => entry.id === me.id) + 1
      : undefined
    return {
      mode: 'battle-royale',
      stats: myStatsRef.current ?? EMPTY_STATS,
      outcome: won ? 'win' : 'loss',
      opponent,
      duration: next.roundSeconds,
      reward,
      placement,
      totalPlayers: next.entries.length,
    }
  }

  useEffect(() => {
    if (!match || resultLocked) return
    const me = match.entries.find((entry) => entry.isMe)
    if (!me) return
    const eliminated = me.eliminatedRound != null
    const finished = match.status === 'finished' || match.status === 'cancelled'
    if (!eliminated && !finished) return

    setResultLocked(true)
    const won = finished && match.winnerEntry != null && match.winnerEntry === me.id
    setLast(buildLastRun(match))
    if (won) playFinishSound()
    else playLoseSound()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match, resultLocked, setLast])

  // Pay once when the arena finishes, then refresh the stored result with the reward.
  useEffect(() => {
    if (!match || match.status !== 'finished' || rewardedRef.current) return
    rewardedRef.current = true
    void Promise.all([awardArena(match.id), settleArenaRp(match.id)]).then(([reward, rp]) => {
      const current = matchRef.current
      if (!current) return
      setRewardResult(reward)
      const rpKnown = rp.settled || rp.rpDelta !== 0 || rp.rp > 0
      if (rpKnown) {
        setRank(rp.rp)
        setRpResult({ rp: rp.rp, rpDelta: rp.rpDelta })
      }
      setLast({
        ...buildLastRun(current, reward),
        ...(rpKnown ? { rp: rp.rp, rpDelta: rp.rpDelta } : {}),
      })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match?.id, match?.status])

  useEffect(() => {
    if (phase !== 'racing' || !meAlive) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        forfeitRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, meAlive])

  const retrySubmit = () => {
    const current = matchRef.current
    const stats = myStatsRef.current
    if (!current || !stats || current.status !== 'live') return
    setError(null)
    const finished = stats.seconds < current.roundSeconds - 0.5
    void submitArenaRound(
      current.id,
      {
        netWpm: stats.wpm,
        accuracy: stats.accuracy,
        rawCpm: stats.rawCpm,
        consistency: stats.consistency,
        seconds: stats.seconds,
      },
      finished,
    ).then(({ match: next, error: failure }) => {
      if (failure || !next) {
        setError(failure ?? 'Could not submit your run.')
        return
      }
      applyRef.current(next)
    })
  }

  const leave = () => {
    const id = matchRef.current?.id
    if (!id) {
      router.push('/play')
      return
    }
    void leaveArena(id).finally(() => router.push('/play'))
  }

  const exitMatch = () => {
    const current = matchRef.current
    if (!current) {
      router.push('/play')
      return
    }
    if (current.status === 'waiting') {
      void leaveArena(current.id).finally(() => router.push('/play'))
      return
    }
    if (current.status === 'live' || current.status === 'round_end') {
      void forfeitArena(current.id).finally(() => router.push('/play'))
      return
    }
    router.push('/play')
  }

  const forfeit = () => {
    const current = matchRef.current
    if (!current || current.status !== 'live' || !meAlive) return
    setError(null)
    void forfeitArena(current.id).then((result) => {
      if (!result.ok) {
        setError(result.error)
        return
      }
      router.push('/play')
    })
  }
  forfeitRef.current = forfeit

  const chars = match?.text?.chars ?? 0
  const roundElapsed = timing.startsAt != null ? Math.max(0, (now - timing.startsAt) / 1000) : 0
  const trackRows = [...alive]
    .map((entry) => {
      if (entry.isMe) {
        return { entry, progress: engine.progress, wpm: engine.live.wpm }
      }
      if (entry.isBot) {
        const cps = (entry.botWpm * 5) / 60
        return {
          entry,
          progress: chars ? Math.min(1, (roundElapsed * cps) / chars) : 0,
          wpm: entry.botWpm,
        }
      }
      return {
        entry,
        progress: chars ? Math.min(1, entry.progress / chars) : 0,
        wpm: entry.progressWpm,
      }
    })
    .sort((a, b) => b.progress - a.progress)
  const leading = trackRows.find((row) => !row.entry.isMe)?.progress ?? 0
  const ghostIndex = Math.round(leading * chars)
  const roundRows = useMemo(() => (match ? scoreToList(match) : []), [match])
  const ranking = useMemo(() => (match ? rankEntries(match.entries) : []), [match])
  const winnerEntry = match?.entries.find((entry) => entry.id === match.winnerEntry) ?? null
  const isChampion = Boolean(winnerEntry && meEntry && winnerEntry.id === meEntry.id)
  const podium = ranking.slice(0, 3)
  const myStats = myStatsRef.current
  const confetti = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => ({
        id: i,
        left: `${(i * 37) % 100}%`,
        delay: (i % 6) * 0.12,
        duration: 2.6 + (i % 5) * 0.3,
        rotate: (i * 53) % 360,
        color: ['var(--color-warm)', 'var(--color-cold)', 'var(--color-ok)'][i % 3],
        size: 5 + (i % 3) * 3,
      })),
    [],
  )
  const trackPlace = trackRows.findIndex((row) => row.entry.isMe) + 1
  const finalPlace = meEntry ? ranking.findIndex((entry) => entry.id === meEntry.id) + 1 : 0
  const meEliminated = Boolean(meEntry && meEntry.eliminatedRound != null)
  const dropCount = match ? match.plan[match.round - 1] ?? 0 : 0

  return (
    <AppFrame active="play" quiet={phase === 'racing'}>
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-6 sm:px-8 sm:py-8">
        {error && (
          <div className="mx-auto mb-4 flex w-full max-w-4xl flex-wrap items-center gap-3 rounded-xl border border-err/30 bg-err/10 px-3 py-2 text-sm text-err">
            <span className="min-w-0 flex-1">{error}</span>
            <button
              type="button"
              onClick={match?.status === 'live' && myStatsRef.current ? retrySubmit : resume}
              className="rounded-md border border-err/40 px-2 py-1 text-xs font-semibold transition-colors hover:bg-err/15"
            >
              {match?.status === 'live' && myStatsRef.current ? 'Retry submit' : 'Retry'}
            </button>
          </div>
        )}

        {phase === 'loading' && (
          <div className="m-auto text-center">
            <p className="text-sm text-mute">Checking your arena…</p>
          </div>
        )}

        {phase === 'landing' && (
          <div className="relative isolate m-auto w-full max-w-3xl">
            <ArenaGlow />
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
              className="text-center"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cold">Battle Royale</p>
              <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Ready for the arena?</h1>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-mute">
                {settings.brDefaultPlayers} players · {settings.brRounds} rounds · the slowest drop each round. The
                server groups everyone who readies up.
              </p>

              <BallArena
                players={[{ id: 'me', handle: session?.handle ?? 'You', country: 'YOU', isMe: true }]}
                emptySlots={Math.max(0, settings.brDefaultPlayers - 1)}
                className="mx-auto mt-6 aspect-[16/10] w-full max-w-xl"
              >
                <div className="relative z-10 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-mute">Arena lobby</p>
                  <p className="mt-1 text-2xl font-black text-warm">1/{settings.brDefaultPlayers}</p>
                </div>
              </BallArena>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <motion.button
                  type="button"
                  onClick={startLobby}
                  disabled={busy}
                  whileHover={busy ? undefined : { scale: 1.03 }}
                  whileTap={busy ? undefined : { scale: 0.97 }}
                  className="inline-flex items-center gap-2 rounded-xl bg-warm px-7 py-3.5 text-sm font-bold text-warm-ink shadow-[0_0_40px_-12px_var(--color-warm)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Play className="h-4 w-4" /> {busy ? 'Starting…' : 'Start Battle Royale'}
                </motion.button>
                <button
                  type="button"
                  onClick={() => router.push('/play')}
                  className="inline-flex items-center gap-2 rounded-xl border border-line px-5 py-3 text-sm font-semibold text-mute transition-colors hover:bg-raise hover:text-fg"
                >
                  <ArrowLeft className="h-4 w-4" /> Exit
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {[
                  { label: 'players', value: settings.brDefaultPlayers },
                  { label: 'rounds', value: settings.brRounds },
                  { label: 'per round', value: `${Math.max(15, settings.brRoundSeconds)}s` },
                ].map((stat, i) => (
                  <motion.span
                    key={stat.label}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 + i * 0.06 }}
                    className="rounded-full border border-line bg-ink/40 px-3 py-1 text-xs text-mute"
                  >
                    <span className="font-bold text-fg">{stat.value}</span> {stat.label}
                  </motion.span>
                ))}
                {rank != null && (
                  <motion.span
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="rounded-full border border-warm/40 bg-warm/10 px-3 py-1 text-xs font-bold text-warm"
                  >
                    {rank.toLocaleString('en-US')} RP
                  </motion.span>
                )}
              </div>
            </motion.div>
          </div>
        )}

        {phase === 'lobby' && match && (
          <div className="relative isolate mx-auto w-full max-w-3xl">
            <ArenaGlow />
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
            >
              <div className="text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cold">Battle Royale</p>
                <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">The arena is filling</h1>
                <p className="mt-2 text-sm text-mute">
                  {match.maxPlayers} players · {match.rounds} rounds · {match.roundSeconds}s · the slowest drop each round
                </p>
                {rank != null && (
                  <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-warm">
                    Rank {rank.toLocaleString('en-US')} RP
                  </p>
                )}
              </div>

              <div className="mt-6 flex flex-col items-center">
                <BallArena
                  players={match.entries.map(ballOf)}
                  emptySlots={Math.max(0, match.maxPlayers - match.entries.length)}
                  className="mx-auto aspect-square w-full max-w-[26rem]"
                >
                  {lobbyIn != null ? (
                    <LobbyRing value={lobbyIn} max={match.lobbySeconds} label={String(lobbyIn)} />
                  ) : (
                    <div className="grid h-28 w-28 place-items-center rounded-full border border-line bg-ink/50 text-xs text-mute">
                      waiting…
                    </div>
                  )}
                </BallArena>

                <p className="mt-5 flex items-center gap-1.5 text-sm text-mute">
                  <Users className="h-4 w-4" />
                  {match.entries.length}/{match.maxPlayers} ready · minimum {match.minPlayers}
                </p>

                <div className="mt-4 w-full max-w-md">
                  <div
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm ${
                      match.entries.length >= match.minPlayers
                        ? 'border-ok/30 bg-ok/[0.06] text-ok'
                        : 'border-warm/30 bg-warm/[0.06] text-warm'
                    }`}
                  >
                    {match.entries.length >= match.minPlayers ? (
                      <>
                        <span className="font-semibold">Ready.</span>
                        <span className="text-mute">Match starts in {lobbyIn ?? 0}s.</span>
                      </>
                    ) : (
                      <>
                        <motion.span
                          animate={{ opacity: [1, 0.25, 1] }}
                          transition={{ duration: 1.4, repeat: Infinity }}
                          className="h-2 w-2 rounded-full bg-current"
                        />
                        <span>
                          Waiting for players ({match.entries.length}/{match.minPlayers})
                        </span>
                      </>
                    )}
                  </div>
                  <p className="mt-2 text-center text-xs text-mute">
                    The match starts when at least {match.minPlayers} players are ready.
                  </p>
                  <button
                    type="button"
                    onClick={leave}
                    className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-line px-5 py-2.5 text-sm font-semibold text-mute transition-colors hover:bg-raise hover:text-fg"
                  >
                    Exit
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}

        {phase === 'countdown' && match && (
          <div className="m-auto flex flex-col items-center text-center">
            {meAlive ? (
              <>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cold">
                  Round {match.round}/{match.rounds} · {alive.length} players ready
                </p>
                <BallArena players={alive.map(ballOf)} className="mt-5 aspect-square w-full max-w-[28rem]">
                  <div className="relative z-10 grid h-36 w-36 place-items-center">
                    <motion.span
                      aria-hidden
                      animate={{ scale: [1, 1.16, 1], opacity: [0.2, 0.5, 0.2] }}
                      transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                      className="absolute inset-0 rounded-full border border-warm/30"
                    />
                    <motion.span
                      aria-hidden
                      animate={{ scale: [1, 1.08, 1], opacity: [0.12, 0.3, 0.12] }}
                      transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
                      className="absolute inset-4 rounded-full bg-warm/10"
                    />
                    <AnimatePresence mode="popLayout">
                      <motion.span
                        key={count}
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 1.4, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="relative text-[5rem] font-black leading-none text-warm"
                      >
                        {count === 0 ? 'GO' : count}
                      </motion.span>
                    </AnimatePresence>
                  </div>
                </BallArena>
                <p className="mt-5 text-sm text-mute">
                  All players are in · same text · the race starts after the countdown
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cold">
                  Round {match.round}/{match.rounds} · spectating
                </p>
                <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Next round starting</h1>
                <div className="relative mt-6 grid h-40 w-40 place-items-center">
                  <motion.span
                    aria-hidden
                    animate={{ scale: [1, 1.16, 1], opacity: [0.2, 0.5, 0.2] }}
                    transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute inset-0 rounded-full border border-cold/30"
                  />
                  <AnimatePresence mode="popLayout">
                    <motion.span
                      key={count}
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 1.4, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="relative text-[4.5rem] font-black leading-none text-cold"
                    >
                      {count === 0 ? 'GO' : count}
                    </motion.span>
                  </AnimatePresence>
                </div>
                <p className="mt-4 text-sm text-mute">
                  {alive.length} players still in · you&apos;re spectating
                </p>
              </>
            )}
            <button
              type="button"
              onClick={exitMatch}
              className="mt-5 inline-flex items-center gap-2 rounded-xl border border-line px-5 py-2.5 text-sm font-semibold text-mute transition-colors hover:bg-raise hover:text-fg"
            >
              <ArrowLeft className="h-4 w-4" /> Exit
            </button>
          </div>
        )}

        {phase === 'racing' && match && (
          <div className="mx-auto grid min-h-0 w-full max-w-6xl flex-1 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="flex min-h-0 flex-col">
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line pb-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-cold">
                    Round {match.round}/{match.rounds} · {alive.length} alive
                  </p>
                  <p className="mt-0.5 text-sm text-mute">
                    {meAlive ? `Slowest ${dropCount} drop · same text for all` : 'You were eliminated · spectating'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-2 rounded-full border border-line bg-panel/70 px-3 py-1.5">
                    <Timer className="h-4 w-4 text-cold" />
                    <span className="tabular font-mono text-lg font-bold">{remaining.toFixed(0)}</span>
                    <span className="text-xs text-mute">s</span>
                  </div>
                  <button
                    type="button"
                    onClick={exitMatch}
                    className="rounded-md border border-line px-2.5 py-1 text-[11px] font-semibold text-mute transition-colors hover:bg-raise hover:text-fg"
                  >
                    Exit
                  </button>
                </div>
              </div>

              {meAlive ? (
                <TypingStage
                  className="mt-3 min-h-0 flex-1"
                  chars={engine.chars}
                  typed={engine.typed}
                  dir={match.text?.dir}
                  started={engine.started}
                  ghostIndex={ghostIndex}
                  next={engine.chars[engine.index]}
                  dimmed={submittedRound === match.round}
                />
              ) : (
                <div className="mt-3 grid flex-1 place-items-center rounded-2xl border border-line bg-panel/40 text-sm text-mute">
                  Spectating the surviving players…
                </div>
              )}

              <div className="mt-3 flex shrink-0 items-center gap-3">
                <div className="flex items-end gap-1.5 rounded-lg border border-warm/40 bg-warm/10 px-2.5 py-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-warm">Place</span>
                  <span className="tabular font-mono text-xl font-black leading-none text-warm">
                    {trackPlace || '—'}
                  </span>
                  <span className="font-mono text-xs text-mute">/ {alive.length}</span>
                </div>
                <span className="tabular ml-auto font-mono text-2xl font-bold text-warm">
                  {engine.live.wpm} <span className="text-[10px] text-mute">WPM</span>
                </span>
                {meAlive && (
                  <button
                    type="button"
                    onClick={forfeit}
                    className="rounded-md border border-line px-2 py-1 text-[11px] font-semibold text-mute transition-colors hover:bg-raise hover:text-fg"
                  >
                    Forfeit
                  </button>
                )}
              </div>

              {submittedRound === match.round && (
                <p className="mt-2 shrink-0 rounded-lg border border-ok/30 bg-ok/[0.06] px-3 py-2 text-xs text-ok">
                  Run submitted — waiting for the arena.
                </p>
              )}
              {error && myStatsRef.current && (
                <button
                  type="button"
                  onClick={retrySubmit}
                  className="mt-2 shrink-0 self-start rounded-md border border-line px-2 py-1 text-[11px] font-semibold text-mute transition-colors hover:bg-raise hover:text-fg"
                >
                  Retry submit
                </button>
              )}
            </div>

            <aside className="flex max-h-[24vh] min-h-0 flex-col rounded-2xl border border-line bg-panel/60 p-3 lg:max-h-none">
              <p className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.16em] text-mute">Live positions</p>
              <div className="mt-2 min-h-0 flex-1 space-y-2 overflow-y-auto pr-1 [scrollbar-width:thin]">
                {trackRows.map((row) => (
                  <motion.div
                    key={row.entry.id}
                    layout
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  >
                    <RaceTrack
                      label={`${row.entry.handle}${
                        row.entry.isMe ? ' (you)' : row.entry.isBot ? ` (bot ${row.entry.botWpm} WPM)` : ''
                      }`}
                      tone={row.entry.isMe ? 'warm' : 'cold'}
                      progress={row.progress}
                      wpm={row.wpm}
                    />
                  </motion.div>
                ))}
              </div>
            </aside>
          </div>
        )}

        {phase === 'roundEnd' && match && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
            className="mx-auto w-full max-w-2xl"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cold">Round {match.round} complete</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
              {meEliminated ? 'Eliminated' : 'Safe'}
            </h1>
            <p className="mt-1 text-sm text-mute">Next round in {nextIn}s · {alive.length} still alive</p>

            <ul className="mt-5 space-y-2">
              {roundRows.map(({ score, entry }, index) => {
                const out = entry.eliminatedRound === match.round
                return (
                  <motion.li
                    key={entry.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: Math.min(index * 0.04, 0.3), duration: 0.25 }}
                    className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                      entry.isMe ? 'border-warm/40 bg-warm/10' : 'border-line bg-panel/50'
                    }`}
                  >
                    <span className="w-6 text-center font-mono text-xs text-mute">{index + 1}</span>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-raise text-[10px] font-bold text-cold">
                      {entry.country}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-semibold">
                      {entry.handle}
                      {entry.isMe && <span className="ml-1 text-warm">you</span>}
                      {entry.isBot && <span className="ml-1 text-cold">bot</span>}
                    </span>
                    <span className="tabular font-mono text-sm">{Math.round(score.netWpm)} wpm</span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                        out ? 'bg-err/15 text-err' : 'bg-ok/15 text-ok'
                      }`}
                    >
                      {out ? 'Out' : 'Safe'}
                    </span>
                  </motion.li>
                )
              })}
            </ul>

            {meEntry?.eliminatedRound != null && (
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/play/battle-royale/result"
                  className="inline-flex items-center gap-2 rounded-xl bg-warm px-4 py-2.5 text-sm font-bold text-ink"
                >
                  <Trophy className="h-4 w-4" /> View result
                </Link>
                <button
                  type="button"
                  onClick={startLobby}
                  className="inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-mute transition-colors hover:bg-raise hover:text-fg"
                >
                  <RotateCcw className="h-4 w-4" /> Play again
                </button>
              </div>
            )}
          </motion.div>
        )}

        {phase === 'done' && match && (
          <div className="relative isolate m-auto w-full max-w-3xl">
            <ArenaGlow />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 240, damping: 22 }}
              className="relative text-center"
            >
              {isChampion && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 -top-6 mx-auto h-[26rem] max-w-xl overflow-hidden"
                >
                  {confetti.map((piece) => (
                    <motion.span
                      key={piece.id}
                      className="absolute top-0 rounded-sm"
                      style={{
                        left: piece.left,
                        width: piece.size,
                        height: piece.size * 1.6,
                        backgroundColor: piece.color,
                      }}
                      initial={{ y: -40, opacity: 0, rotate: 0 }}
                      animate={{ y: 360, opacity: [0, 1, 1, 0], rotate: piece.rotate + 360 }}
                      transition={{
                        duration: piece.duration,
                        delay: piece.delay,
                        repeat: Infinity,
                        repeatDelay: 0.4,
                        ease: 'easeIn',
                      }}
                    />
                  ))}
                </div>
              )}

              <span
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] ${
                  isChampion
                    ? 'border-warm/40 bg-warm/10 text-warm'
                    : 'border-cold/30 bg-cold/10 text-cold'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" /> {isChampion ? 'Victory Royale' : 'Battle Royale'}
              </span>

              <div className="relative mx-auto mt-8 grid h-52 w-52 place-items-center">
                <motion.span
                  aria-hidden
                  className="absolute inset-0 rounded-full border border-warm/30"
                  animate={{ scale: [1, 1.12, 1], opacity: [0.25, 0.5, 0.25] }}
                  transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                />
                <motion.span
                  aria-hidden
                  className="absolute inset-6 rounded-full border border-warm/20"
                  animate={{ scale: [1, 1.08, 1], opacity: [0.15, 0.35, 0.15] }}
                  transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
                />
                <motion.div
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1, y: [0, -6, 0] }}
                  transition={{
                    scale: { type: 'spring', stiffness: 260, damping: 20 },
                    opacity: { duration: 0.4 },
                    y: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' },
                  }}
                  className="relative grid h-32 w-32 place-items-center rounded-full bg-warm text-ink shadow-[0_0_90px_-10px_var(--color-warm)] ring-8 ring-warm/20"
                >
                  <span className="text-2xl font-black">{winnerEntry?.country ?? '—'}</span>
                  <motion.span
                    className="absolute -top-14"
                    animate={{ y: [-3, 3, -3], rotate: [-4, 4, -4] }}
                    transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                  >
                    <Crown className="h-12 w-12 text-warm drop-shadow-[0_0_16px_var(--color-warm)]" />
                  </motion.span>
                </motion.div>
              </div>

              <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-6xl">
                {isChampion ? 'Champion' : winnerEntry ? `${winnerEntry.handle} wins` : 'Arena closed'}
              </h1>
              {winnerEntry && (
                <p className="mt-2 text-sm text-mute">
                  {isChampion ? 'You are the last one standing.' : `@${winnerEntry.handle} took the arena.`}
                </p>
              )}

              <div className="mx-auto mt-7 grid max-w-xl grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: 'Placement', value: finalPlace ? `#${finalPlace}` : '—' },
                  { label: 'Players', value: String(match.entries.length) },
                  { label: 'Your WPM', value: myStats ? String(myStats.wpm) : '—' },
                  { label: 'Your accuracy', value: myStats ? `${myStats.accuracy.toFixed(1)}%` : '—' },
                ].map((stat, i) => (
                  <motion.div
                    key={stat.label}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 + i * 0.06 }}
                    className="rounded-2xl border border-line bg-panel/60 px-3 py-3"
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-mute">{stat.label}</p>
                    <p className="tabular mt-1 font-mono text-xl font-black text-fg">{stat.value}</p>
                  </motion.div>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                {rewardResult?.awarded && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-warm/30 bg-warm/10 px-3 py-1.5 text-xs font-bold text-warm">
                    <Sparkles className="h-3.5 w-3.5" /> +{rewardResult.sparks} sparks
                  </span>
                )}
                {rpResult && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${
                      rpResult.rpDelta >= 0
                        ? 'border-ok/30 bg-ok/10 text-ok'
                        : 'border-err/30 bg-err/10 text-err'
                    }`}
                  >
                    <Trophy className="h-3.5 w-3.5" /> {rpResult.rpDelta > 0 ? '+' : ''}
                    {rpResult.rpDelta} RP · {rpResult.rp.toLocaleString('en-US')} total
                  </span>
                )}
              </div>

              {podium.length > 0 && (
                <div className="mt-8">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-mute">Final podium</h2>
                  <div className="mt-3 grid grid-cols-3 items-end gap-3">
                    {[podium[1], podium[0], podium[2]].map((entry, index) => {
                      if (!entry) return <div key={index} />
                      const place = entry.id === podium[0]?.id ? 1 : entry.id === podium[1]?.id ? 2 : 3
                      const height = place === 1 ? 'h-24' : place === 2 ? 'h-16' : 'h-12'
                      return (
                        <motion.div
                          key={entry.id}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.3 + index * 0.08 }}
                          className="flex flex-col items-center"
                        >
                          <div
                            className={`grid ${place === 1 ? 'h-14 w-14' : 'h-11 w-11'} place-items-center rounded-full text-[10px] font-black ${
                              entry.isMe ? 'bg-warm text-ink' : 'bg-cold text-ink'
                            } ring-2 ${place === 1 ? 'ring-warm/50' : 'ring-line'}`}
                          >
                            {entry.country}
                          </div>
                          <p className="mt-1 w-full truncate text-[11px] font-semibold">
                            {entry.handle}
                            {entry.isMe ? ' · you' : entry.isBot ? ' · bot' : ''}
                          </p>
                          <p className="tabular text-[10px] text-mute">{entry.totalScore} pts</p>
                          <div
                            className={`mt-2 flex w-full items-start justify-center rounded-t-lg border border-line bg-panel/60 pt-1 ${height}`}
                          >
                            <span className={`font-mono text-sm font-black ${place === 1 ? 'text-warm' : 'text-mute'}`}>
                              #{place}
                            </span>
                          </div>
                        </motion.div>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={startLobby}
                  className="inline-flex items-center gap-2 rounded-xl bg-warm px-6 py-3 text-sm font-bold text-warm-ink shadow-[0_0_40px_-12px_var(--color-warm)]"
                >
                  <RotateCcw className="h-4 w-4" /> Play again
                </motion.button>
                <Link
                  href="/play/battle-royale/result"
                  className="inline-flex items-center gap-2 rounded-xl border border-line px-5 py-3 text-sm font-semibold text-mute transition-colors hover:bg-raise hover:text-fg"
                >
                  <Trophy className="h-4 w-4" /> View result
                </Link>
                <button
                  type="button"
                  onClick={exitMatch}
                  className="inline-flex items-center gap-2 rounded-xl border border-line px-5 py-3 text-sm font-semibold text-mute transition-colors hover:bg-raise hover:text-fg"
                >
                  <ArrowLeft className="h-4 w-4" /> Exit
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </main>
    </AppFrame>
  )
}
