'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, Crown, Flame, Play, Radio, Shield, Timer, Trophy, Users, Zap } from 'lucide-react'

import { AccountGate } from '@/components/auth/account-gate'
import { AppFrame } from '@/components/AppFrame'
import { TypingStage } from '@/components/play/TypingStage'
import { useTyping, type RunStats } from '@/hooks/use-typing'
import { playCountdownSound, playFinishSound, playJoinSound, playLoseSound } from '@/lib/sound'
import { useLastRun } from '@/app/providers'
import { useSession } from '@/lib/session'
import {
  ARENA_TEXTS,
  type ArenaPlayer,
  buildArenaPlayers,
  buildEliminationPlan,
  scoreFor,
  useGameSettings,
} from '@/lib/game'

type Phase = 'lobby' | 'countdown' | 'racing' | 'roundWait' | 'roundEnd' | 'done'
type RoundResult = { scores: Record<string, number>; eliminated: string[]; players: ArenaPlayer[] }
type PendingResolve = {
  nextAlive: ArenaPlayer[]
  final: boolean
  iAmOut: boolean
  won: boolean
  stats: RunStats
  runId: string
}

const PHASES: Phase[] = ['lobby', 'countdown', 'racing', 'roundWait', 'roundEnd', 'done']

export function BattleArena({ forceLobby = false }: { forceLobby?: boolean }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const guestQuery = searchParams.get('guest') === '1'
  const initialPhase: Phase =
    forceLobby && !guestQuery ? 'lobby' : (PHASES.find((p) => p === searchParams.get('phase')) ?? 'lobby')
  const { settings } = useGameSettings()
  const { session, ready } = useSession()
  const { setLast: setGlobalLast } = useLastRun()
  const guestPreview = searchParams.get('guest') === '1'
  const signedIn = Boolean(session) || guestPreview
  const myHandle = session?.handle ?? (guestPreview ? 'Guest' : 'Player')
  const [players, setPlayers] = useState<ArenaPlayer[]>([])
  const [alive, setAlive] = useState<ArenaPlayer[]>([])
  const [phase, setPhase] = useState<Phase>(initialPhase)
  const [round, setRound] = useState(0)
  const [text, setText] = useState(ARENA_TEXTS[0])
  const [last, setLast] = useState<RoundResult>({ scores: {}, eliminated: [], players: [] })
  const [endReason, setEndReason] = useState<'winner' | 'eliminated' | null>(null)
  const [count, setCount] = useState(3)
  const [progress, setProgress] = useState<Record<string, number>>({})
  const [finishAccuracy, setFinishAccuracy] = useState(0)
  const [finishWpm, setFinishWpm] = useState(0)
  const [finishMistakes, setFinishMistakes] = useState(0)
  const [watching, setWatching] = useState(false)
  const [canWatch, setCanWatch] = useState(false)
  const [roundElapsed, setRoundElapsed] = useState(0)
  const [nextIn, setNextIn] = useState(3)
  const pendingRef = useRef<PendingResolve | null>(null)
  const resolveRef = useRef<() => void>(() => {})
  const doneRef = useRef(false)
  const raceStartRef = useRef<number | null>(null)
  const autoStartedRef = useRef(false)

  const plan = useMemo(
    () => buildEliminationPlan(players.length || settings.brDefaultPlayers, settings.brRounds),
    [players.length, settings.brDefaultPlayers, settings.brRounds],
  )

  // Reflect the current phase in the URL so each step is a shareable/back-safe route.
  useEffect(() => {
    const onLobbyPath = forceLobby || guestPreview
    if (onLobbyPath && phase === 'lobby' && !searchParams.get('phase')) return
    const params = new URLSearchParams(Array.from(searchParams.entries()))
    if (phase === 'lobby') params.delete('phase')
    else params.set('phase', phase)
    const query = params.toString()
    const base = onLobbyPath ? '/play/battle-royale/lobby' : '/play/battle-royale'
    router.replace(`${base}${query ? `?${query}` : ''}`, { scroll: false })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  useEffect(() => {
    if (players.length) return
    const next = buildArenaPlayers(settings).map((player) =>
      player.isMe ? { ...player, handle: myHandle, flag: signedIn ? player.flag : 'GU' } : player,
    )
    setPlayers(next)
    setAlive(next)
  }, [players.length, settings, myHandle, signedIn])

  const engine = useTyping(text, {
    enabled: phase === 'racing' && alive.some((p) => p.isMe),
    timeLimit: settings.brRoundSeconds,
  })

  const meAlive = alive.some((p) => p.isMe)
  const inRace = phase === 'racing' || phase === 'roundWait'
  const canStart = signedIn && players.length >= 2
  const maxWpm = Math.max(1, ...players.map((p) => p.wpm))
  const myScore = useMemo(() => {
    if (!engine.started) return 0
    const correct = engine.typed.filter((c, i) => c === engine.chars[i]).length
    const cpm = correct / (Math.max(engine.elapsed, 0.5) / 60)
    // Errors scale the score down so mashing cannot out-rank clean typing.
    return Math.max(0, Math.round(cpm * (engine.live.accuracy / 100)))
  }, [engine.started, engine.typed, engine.chars, engine.elapsed, engine.live.accuracy])

  useEffect(() => {
    if (phase !== 'countdown') return
    if (count === 0) {
      engine.reset()
      raceStartRef.current = null
      setProgress({})
      setRoundElapsed(0)
      setPhase('racing')
      return
    }
    const id = window.setTimeout(() => setCount((c) => c - 1), 800)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, count])

  useEffect(() => {
    if (phase !== 'countdown' || count < 0 || count > 3) return
    playCountdownSound(count)
  }, [phase, count])

  useEffect(() => {
    if (phase !== 'racing' && phase !== 'roundWait') return
    if (raceStartRef.current === null) raceStartRef.current = performance.now()
    const start = raceStartRef.current
    const total = Math.max(1, engine.chars.length)
    const id = window.setInterval(() => {
      const t = (performance.now() - start) / 1000
      setRoundElapsed(t)
      const next: Record<string, number> = {}
      alive.forEach((p) => {
        if (p.isMe) return
        const cps = (p.wpm * 5) / 60
        next[p.handle] = Math.min(1, (t * cps) / total)
      })
      setProgress(next)
      if (phase === 'roundWait') {
        const allDone = alive.every((p) => p.isMe || (next[p.handle] ?? 0) >= 0.999)
        if (allDone || t >= settings.brRoundSeconds) resolveRef.current()
      }
    }, 120)
    return () => window.clearInterval(id)
  }, [phase, alive, engine.chars.length, settings.brRoundSeconds])

  useEffect(() => {
    if (phase !== 'racing' || !engine.finished || doneRef.current) return
    doneRef.current = true

    const scores: Record<string, number> = {}
    alive.forEach((player) => {
      scores[player.handle] = player.isMe ? myScore : scoreFor(player, round)
    })

    const ranked = [...alive].sort((a, b) => (scores[b.handle] ?? 0) - (scores[a.handle] ?? 0))
    const elimCount = Math.min(plan[round] ?? 0, Math.max(0, ranked.length - 1))
    const eliminated = elimCount > 0 ? ranked.slice(-elimCount).map((p) => p.handle) : []
    const nextAlive = ranked.filter((p) => !eliminated.includes(p.handle))

    setLast({ scores, eliminated, players: alive })

    // Capture the run once, the moment the text ends.
    setFinishAccuracy(engine.live.accuracy)
    setFinishWpm(engine.live.wpm)
    setFinishMistakes(engine.live.mistakes)
    const myStats: RunStats = {
      wpm: myScore,
      netCpm: myScore * 5,
      rawCpm: Math.round(myScore * 5.6),
      accuracy: Math.round(engine.live.accuracy * 10) / 10,
      mistakes: engine.live.mistakes,
      consistency: 70,
      seconds: Math.round(engine.elapsed * 10) / 10,
      grid: [] as boolean[],
    }

    const final = nextAlive.length <= 1 || round + 1 >= settings.brRounds
    const champion = final ? (nextAlive.length ? nextAlive : ranked.slice(0, 1)) : null
    const iAmOut = !nextAlive.some((p) => p.isMe)
    const won = Boolean(champion?.[0]?.isMe)

    pendingRef.current = { nextAlive, final, iAmOut, won, stats: myStats, runId: `${Date.now()}` }

    if (engine.progress >= 1) {
      // Keep the arena visible while the rest of the field crosses the line.
      setPhase('roundWait')
    } else {
      // The clock ran out before you cleared the text — resolve without the wait beat.
      resolveWait()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine.finished, phase, alive, myScore, plan, round, settings.brRounds])

  const resolveWait = () => {
    const pending = pendingRef.current
    if (!pending) return
    setAlive(pending.nextAlive)
    if (pending.final || pending.iAmOut) {
      const won = pending.final && pending.won
      setEndReason(pending.final ? 'winner' : 'eliminated')
      setCanWatch(!pending.final && pending.iAmOut)
      if (won) playFinishSound()
      else playLoseSound()
      setPhase('done')
      setGlobalLast({
        mode: 'battle-royale',
        stats: pending.stats,
        outcome: won ? 'win' : 'loss',
        runId: pending.runId,
      })
    } else {
      setCanWatch(false)
      setNextIn(3)
      setPhase('roundEnd')
    }
  }

  resolveRef.current = resolveWait

  const watchMatch = () => {
    setCanWatch(false)
    setWatching(true)
    setNextIn(3)
    setPhase('roundEnd')
  }

  // While spectating, simulated rounds resolve on a short beat so the user can
  // watch the remaining field and see who takes the arena.
  const resolveSpectatorRound = () => {
    if (doneRef.current) return
    doneRef.current = true
    const scores: Record<string, number> = {}
    alive.forEach((player) => {
      scores[player.handle] = scoreFor(player, round)
    })
    const ranked = [...alive].sort((a, b) => (scores[b.handle] ?? 0) - (scores[a.handle] ?? 0))
    const elimCount = Math.min(plan[round] ?? 0, Math.max(0, ranked.length - 1))
    const eliminated = elimCount > 0 ? ranked.slice(-elimCount).map((p) => p.handle) : []
    const nextAlive = ranked.filter((p) => !eliminated.includes(p.handle))
    setLast({ scores, eliminated, players: alive })
    setAlive(nextAlive)
    if (nextAlive.length <= 1 || round + 1 >= settings.brRounds) {
      setEndReason('winner')
      setPhase('done')
    } else {
      setNextIn(3)
      setPhase('roundEnd')
    }
  }

  useEffect(() => {
    if (!watching || phase !== 'racing') return
    const id = window.setTimeout(resolveSpectatorRound, 6500)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watching, phase, round])

  const start = () => {
    if (forceLobby && !guestPreview) {
      router.push('/play/battle-royale')
      return
    }
    playJoinSound()
    doneRef.current = false
    raceStartRef.current = null
    setRound(0)
    setText(ARENA_TEXTS[0])
    setLast({ scores: {}, eliminated: [], players: [] })
    setEndReason(null)
    setProgress({})
    setRoundElapsed(0)
    setFinishAccuracy(0)
    setFinishWpm(0)
    setFinishMistakes(0)
    setWatching(false)
    setCanWatch(false)
    setNextIn(3)
    setCount(3)
    engine.reset()
    setPhase('countdown')
  }

  // Arriving on the arena route (not the lobby route) auto-starts the first round.
  useEffect(() => {
    if (forceLobby || !signedIn || !ready || autoStartedRef.current) return
    if (phase !== 'lobby' || players.length < 2) return
    autoStartedRef.current = true
    start()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forceLobby, signedIn, ready, phase, players.length])

  const next = () => {
    const nextRound = round + 1
    doneRef.current = false
    raceStartRef.current = null
    setRound(nextRound)
    setText(ARENA_TEXTS[nextRound % ARENA_TEXTS.length])
    setProgress({})
    setRoundElapsed(0)
    setNextIn(3)
    setCount(3)
    engine.reset()
    setPhase('countdown')
  }

  // Auto-advance the round reveal with a 3·2·1 countdown.
  useEffect(() => {
    if (phase !== 'roundEnd') return
    if (nextIn <= 0) {
      next()
      return
    }
    const id = window.setTimeout(() => setNextIn((n) => n - 1), 1000)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, nextIn])

  const finalRows = useMemo(() => {
    const source = last.players.length ? last.players : alive
    return [...source].sort((a, b) => (last.scores[b.handle] ?? 0) - (last.scores[a.handle] ?? 0))
  }, [last, alive])
  const winner = finalRows[0]
  const leadingOpp = alive.filter((p) => !p.isMe).reduce((max, p) => Math.max(max, progress[p.handle] ?? 0), 0)
  const ghostIndex = engine.chars.length ? Math.round(leadingOpp * engine.chars.length) : 0
  const trackRows = useMemo(() => {
    return [...alive]
      .map((player) => {
        const value = player.isMe ? engine.progress : (progress[player.handle] ?? 0)
        return {
          player,
          progress: value,
          wpm: player.isMe ? engine.live.wpm : progress[player.handle] ? player.wpm : 0,
        }
      })
      .sort((a, b) => b.progress - a.progress)
  }, [alive, progress, engine.progress, engine.live.wpm])
  const waitDone = 1 + alive.filter((p) => !p.isMe && (progress[p.handle] ?? 0) >= 0.999).length

  if (!ready) {
    return (
      <AppFrame active="play">
        <main className="grid flex-1 place-items-center text-sm text-mute">Checking account…</main>
      </AppFrame>
    )
  }

  if (!signedIn) {
    return (
      <AppFrame active="play">
        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <AccountGate
            title="Battle Royale needs an account"
            description="Battle Royale is a live elimination arena. Log in or create a free account to join the lobby, keep your placement, and race the next round."
            next="/play/battle-royale"
          />
        </main>
      </AppFrame>
    )
  }

  return (
    <AppFrame active="play" quiet={inRace}>
      <main
        className={`flex min-h-0 flex-1 flex-col ${
          inRace ? 'overflow-hidden' : 'overflow-y-auto'
        }`}
      >
        <div
          className={`mx-auto flex min-h-0 w-full flex-1 flex-col px-5 sm:px-8 ${
            inRace ? 'max-w-6xl py-3 sm:py-4' : 'max-w-4xl py-8 sm:py-12'
          }`}
        >
          <div className={`flex shrink-0 items-center justify-between gap-3 ${inRace ? 'mb-2' : 'mb-4'}`}>
            <Link
              href={phase === 'lobby' ? '/play' : '/play/battle-royale/lobby'}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-mute transition-colors hover:text-fg"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {phase === 'lobby' ? 'Exit' : 'Leave to lobby'}
            </Link>
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-cold">Battle Royale</span>
          </div>
          {phase === 'lobby' && (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
              <div className="min-w-0">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
                  className="relative overflow-hidden rounded-3xl border border-line bg-panel/60 p-6 sm:p-8"
                >
                  <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-cold/20 blur-3xl" />
                  <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-12 h-56 w-56 rounded-full bg-warm/10 blur-3xl" />
                  <div className="relative">
                    <span className="inline-flex items-center gap-2 rounded-full border border-cold/30 bg-cold/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-cold">
                      <Radio className="h-3.5 w-3.5 animate-pulse" />
                      Elimination arena
                    </span>
                    <h1 className="mt-4 bg-gradient-to-br from-fg via-fg to-cold bg-clip-text text-4xl font-black tracking-tight text-transparent sm:text-6xl">
                      Battle Royale
                    </h1>
                    <p className="mt-3 max-w-xl text-sm text-mute sm:text-base">
                      {settings.brDefaultPlayers} players. {settings.brRounds} rounds. The slowest drop each round —
                      last one standing takes the crown.
                    </p>
                  </div>
                </motion.div>

                <div className="mt-4 grid grid-cols-3 gap-3">
                  <Fact icon={Users} label="Players" value={String(settings.brDefaultPlayers)} delay={0} />
                  <Fact icon={Timer} label="Rounds" value={String(settings.brRounds)} delay={0.06} />
                  <Fact icon={Shield} label="Round time" value={`${settings.brRoundSeconds}s`} delay={0.12} />
                </div>

                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: 0.15 }}
                  className="mt-4 rounded-2xl border border-line bg-panel/70 p-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-lg font-bold tracking-tight">Elimination plan</h2>
                    <span className="text-xs text-mute">slowest drop</span>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2 font-mono text-sm">
                    <span className="rounded-lg bg-warm/10 px-2.5 py-1.5 font-bold text-warm">
                      {players.length || settings.brDefaultPlayers}
                    </span>
                    {plan.map((drop, i) => {
                      const remaining = Math.max(
                        1,
                        (players.length || settings.brDefaultPlayers) -
                          plan.slice(0, i + 1).reduce((a, b) => a + b, 0),
                      )
                      return (
                        <motion.span
                          key={i}
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.2 + i * 0.08 }}
                          className="flex items-center gap-2"
                        >
                          <span className="text-mute">→</span>
                          <span className="rounded-lg bg-raise px-2.5 py-1.5 text-dim">
                            {remaining}
                            {drop > 0 && <span className="ml-1 text-[10px] text-err">−{drop}</span>}
                          </span>
                        </motion.span>
                      )
                    })}
                  </div>
                </motion.div>
              </div>

              <motion.aside
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.1 }}
                className="flex min-w-0 flex-col rounded-2xl border border-line bg-panel/70 p-5 lg:sticky lg:top-4 lg:self-start"
              >
                <div className="flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight">
                    Lobby
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-ok/30 bg-ok/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ok">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ok" />
                      live
                    </span>
                  </h2>
                  <span className="text-xs text-mute">{players.length} in lobby</span>
                </div>

                <div className="mt-3 max-h-[42vh] space-y-2 overflow-y-auto pr-1 [scrollbar-width:thin]">
                  {players.map((player, i) => (
                    <motion.div
                      key={player.handle}
                      initial={{ opacity: 0, x: -8, scale: 0.98 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      transition={{ delay: i * 0.05, duration: 0.3 }}
                      className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${
                        player.isMe ? 'border-warm/40 bg-warm/5' : 'border-line bg-ink/40'
                      }`}
                    >
                      <span
                        className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
                          player.isMe ? 'bg-warm/20 text-warm' : 'bg-raise text-cold'
                        }`}
                      >
                        {player.flag}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 truncate text-sm font-semibold">
                          {player.handle}
                          {player.isMe && (
                            <span className="rounded-full bg-warm/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-warm">
                              you
                            </span>
                          )}
                        </p>
                        <div className="relative mt-1 h-1 overflow-hidden rounded-full bg-line">
                          <motion.span
                            initial={{ width: 0 }}
                            animate={{ width: `${(player.wpm / maxWpm) * 100}%` }}
                            transition={{ delay: 0.15 + i * 0.05, duration: 0.5, ease: 'easeOut' }}
                            className={`absolute inset-y-0 left-0 rounded-full ${player.isMe ? 'bg-warm' : 'bg-cold/70'}`}
                          />
                        </div>
                      </div>
                      <span className="tabular shrink-0 font-mono text-xs text-mute">{player.wpm} wpm</span>
                    </motion.div>
                  ))}
                </div>

                <div className="mt-4 border-t border-line pt-4">
                  <motion.button
                    type="button"
                    onClick={start}
                    disabled={!canStart}
                    whileHover={canStart ? { scale: 1.02 } : undefined}
                    whileTap={canStart ? { scale: 0.98 } : undefined}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cold px-5 py-3 text-sm font-bold text-ink transition-shadow hover:shadow-[0_0_30px_-6px_var(--color-cold)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Play className="h-4 w-4" />
                    Start Battle Royale
                  </motion.button>
                  {!canStart && <p className="mt-2 text-xs text-mute">The lobby needs at least two players.</p>}
                </div>
              </motion.aside>
            </div>
          )}

          {phase === 'countdown' && (
            <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden text-center">
              <motion.div
                aria-hidden
                animate={{ scale: [1, 1.12, 1], opacity: [0.25, 0.55, 0.25] }}
                transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute h-[22rem] w-[22rem] rounded-full border border-cold/25 sm:h-[30rem] sm:w-[30rem]"
              />
              <motion.div
                aria-hidden
                animate={{ scale: [1, 1.06, 1], opacity: [0.18, 0.35, 0.18] }}
                transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
                className="pointer-events-none absolute h-[15rem] w-[15rem] rounded-full border border-warm/25 sm:h-[20rem] sm:w-[20rem]"
              />
              <p className="relative text-xs font-semibold uppercase tracking-[0.2em] text-cold">
                Round {round + 1}/{settings.brRounds} · {alive.length} alive{watching ? ' · spectating' : ''}
              </p>
              <AnimatePresence mode="wait">
                <motion.span
                  key={count}
                  initial={{ scale: 0.4, opacity: 0, filter: 'blur(8px)' }}
                  animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
                  exit={{ scale: 1.7, opacity: 0, filter: 'blur(8px)' }}
                  transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
                  className="relative mt-5 text-[7rem] font-black leading-none tracking-tight text-warm sm:text-[9rem]"
                >
                  {count === 0 ? 'GO' : count}
                </motion.span>
              </AnimatePresence>
              <div className="relative mt-6 flex flex-wrap items-center justify-center gap-2">
                {alive.map((player, i) => (
                  <motion.span
                    key={player.handle}
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.1 + i * 0.05 }}
                    className={`grid h-9 w-9 place-items-center rounded-full text-[11px] font-bold ${
                      player.isMe ? 'bg-warm/20 text-warm ring-2 ring-warm/50' : 'bg-raise text-cold'
                    }`}
                  >
                    {player.flag}
                  </motion.span>
                ))}
              </div>
              <p className="relative mt-5 text-sm text-mute">Same text for everyone · slowest players drop</p>
            </div>
          )}

          {inRace && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.25 }}
              className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)_auto] gap-3 lg:grid-cols-[minmax(0,1fr)_320px] lg:grid-rows-1 lg:gap-4"
            >
              <div className="flex min-h-0 flex-col">
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-cold">
                      Round {round + 1}/{settings.brRounds} · {alive.length} alive{watching ? ' · spectating' : ''}
                    </p>
                    <p className="mt-0.5 text-sm text-mute">Slowest {plan[round] ?? 0} eliminated · same text for all</p>
                  </div>
                  <div className="flex items-center gap-2 rounded-full border border-line bg-panel/70 px-3 py-1.5">
                    <Timer className="h-4 w-4 text-cold" />
                    <span className="tabular font-mono text-lg font-bold text-fg">
                      {Math.max(0, settings.brRoundSeconds - roundElapsed).toFixed(0)}
                    </span>
                    <span className="text-xs text-mute">s</span>
                  </div>
                </div>

                {!meAlive && (
                  <motion.p
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-2 shrink-0 rounded-lg border border-err/30 bg-err/10 px-3 py-2 text-xs text-err"
                  >
                    You were eliminated. Keep going to see the winner.
                  </motion.p>
                )}

                {phase === 'roundWait' && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-2 flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-ok/30 bg-ok/[0.06] px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-ok">You finished.</span>
                    <span className="text-mute">
                      Waiting for the arena — {waitDone}/{alive.length} done. Live positions stay on the right.
                    </span>
                    <button
                      onClick={resolveWait}
                      className="ml-auto rounded-md border border-line px-2 py-1 text-[11px] font-semibold text-mute transition-colors hover:bg-raise hover:text-fg"
                    >
                      Skip to results
                    </button>
                  </motion.div>
                )}

                <div className="mt-2 flex shrink-0 items-center gap-3">
                  <div className="flex items-end gap-1.5 rounded-lg border border-warm/40 bg-warm/10 px-2.5 py-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-warm">Place</span>
                    <span className="tabular font-mono text-xl font-black leading-none text-warm">
                      {(trackRows.findIndex((r) => r.player.isMe) + 1) || '—'}
                    </span>
                    <span className="font-mono text-xs text-mute">/ {alive.length}</span>
                  </div>
                  <span className="flex items-center gap-1.5 text-xs text-mute">
                    <Zap className="h-3.5 w-3.5 text-warm" />
                    {engine.started && engine.live.mistakes > 0 ? (
                      <span className="text-err">{engine.live.mistakes} wrong</span>
                    ) : (
                      'Net CPM decides'
                    )}
                  </span>
                  <span
                    className={`tabular ml-auto font-mono text-2xl font-bold ${
                      engine.started && engine.live.accuracy < 60 ? 'text-err' : 'text-warm'
                    }`}
                  >
                    {engine.live.wpm} <span className="text-[10px] text-mute">WPM</span>
                  </span>
                </div>

                <TypingStage
                  className="mt-2 min-h-0 flex-1"
                  chars={engine.chars}
                  typed={engine.typed}
                  started={engine.started}
                  ghostIndex={ghostIndex}
                  next={engine.chars[engine.index]}
                />

              </div>

              <aside className="flex max-h-[24vh] min-h-0 flex-col rounded-2xl border border-line bg-panel/60 p-3 lg:max-h-none">
                <div className="flex shrink-0 items-center justify-between gap-2 pb-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-mute">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cold" />
                    Live positions
                  </p>
                  <span className="text-[11px] text-mute">{alive.length} racing</span>
                </div>
                <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1 [scrollbar-width:thin]">
                  {trackRows.map((row, i) => (
                    <ArenaTrack
                      key={row.player.handle}
                      player={row.player}
                      progress={row.progress}
                      wpm={row.wpm}
                      rank={i + 1}
                      danger={row.player.isMe && engine.started && engine.live.accuracy < 60}
                    />
                  ))}
                </div>
              </aside>
            </motion.div>
          )}

          {phase === 'roundEnd' && (
            <RoundPanel
              title={`Round ${round + 1} complete`}
              subtitle={`${last.eliminated.length} eliminated. ${alive.length} still alive.`}
              scores={last.scores}
              players={last.players}
              eliminated={last.eliminated}
              actionLabel="Next round"
              autoIn={nextIn}
              onAction={next}
            />
          )}

          {phase === 'done' && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
              className="flex flex-1 flex-col justify-center"
            >
              <div className="relative overflow-hidden rounded-3xl border border-line bg-panel/60 p-6 text-center sm:p-8">
                {endReason === 'winner' && winner?.isMe && <Confetti />}
                <div className="relative">
                  <span className="inline-flex items-center gap-2 rounded-full border border-warm/30 bg-warm/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-warm">
                    {endReason === 'eliminated' ? <Flame className="h-3.5 w-3.5" /> : <Crown className="h-3.5 w-3.5" />}
                    {endReason === 'eliminated' ? 'Eliminated' : 'Battle Royale complete'}
                  </span>
                  <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">
                    {endReason === 'eliminated'
                      ? 'You were eliminated'
                      : winner?.isMe
                        ? 'You win'
                        : winner
                          ? `${winner.handle} wins`
                          : 'No winner'}
                  </h1>
                  <p className="mt-2 text-sm text-mute">
                    {endReason === 'eliminated' && winner
                      ? `${winner.handle} leads the remaining players.`
                      : winner?.isMe
                        ? 'Last one standing. The arena is yours.'
                        : 'The arena has a champion.'}
                  </p>
                  <Podium rows={finalRows} scores={last.scores} />

                  <div className="mt-4 grid grid-cols-3 gap-2">
                    {[
                      { label: 'WPM', value: `${finishWpm}` },
                      { label: 'Accuracy', value: `${finishAccuracy.toFixed(1)}%` },
                      { label: 'Wrong', value: `${finishMistakes}` },
                    ].map((stat) => (
                      <div key={stat.label} className="rounded-xl border border-line bg-ink/40 px-3 py-2 text-left">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-mute">{stat.label}</p>
                        <p className="tabular mt-0.5 font-mono text-lg font-bold text-fg">{stat.value}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-5 rounded-2xl border border-line bg-panel/70 p-5">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-warm" />
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-mute">Final standings</h2>
                </div>
                <div className="mt-3 space-y-2">
                  {finalRows.map((player, i) => (
                    <motion.div
                      key={player.handle}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.25, delay: i * 0.05, ease: [0.23, 1, 0.32, 1] }}
                      className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${
                        player.isMe ? 'border-warm/40 bg-warm/5' : 'border-line bg-ink/40'
                      }`}
                    >
                      <span className="w-5 font-mono text-sm text-mute">{i + 1}</span>
                      <span
                        className={`grid h-7 w-7 place-items-center rounded-full text-[10px] font-bold ${
                          player.isMe ? 'bg-warm/20 text-warm' : 'bg-raise text-cold'
                        }`}
                      >
                        {player.flag}
                      </span>
                      <span className="flex-1 truncate text-sm font-semibold">{player.handle}</span>
                      <span className="tabular font-mono text-sm text-warm">{last.scores[player.handle] ?? 0}</span>
                    </motion.div>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                {endReason === 'eliminated' && canWatch && (
                  <motion.button
                    type="button"
                    onClick={watchMatch}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="inline-flex items-center gap-2 rounded-xl bg-cold px-4 py-2.5 text-sm font-bold text-ink"
                  >
                    <Radio className="h-4 w-4" />
                    Watch match
                  </motion.button>
                )}
                <motion.button
                  type="button"
                  onClick={() => start()}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="inline-flex items-center gap-2 rounded-xl bg-warm px-4 py-2.5 text-sm font-bold text-warm-ink"
                >
                  <Play className="h-4 w-4" />
                  Play again
                </motion.button>
                <Link
                  href="/play/battle-royale/result"
                  className="inline-flex items-center rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-dim transition-colors hover:text-fg"
                >
                  Full result
                </Link>
                <Link
                  href="/play"
                  className="inline-flex items-center rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-dim transition-colors hover:text-fg"
                >
                  Play hub
                </Link>
              </div>
            </motion.div>
          )}
        </div>
      </main>

    </AppFrame>
  )
}

function Fact({ icon: Icon, label, value, delay = 0 }: { icon: typeof Users; label: string; value: string; delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.3 }}
      whileHover={{ y: -2 }}
      className="rounded-xl border border-line bg-panel/70 px-4 py-3"
    >
      <Icon className="h-4 w-4 text-cold" />
      <p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-mute">{label}</p>
      <p className="text-xl font-bold tracking-tight">{value}</p>
    </motion.div>
  )
}

function ArenaTrack({
  player,
  progress,
  wpm,
  rank,
  danger = false,
}: {
  player: ArenaPlayer
  progress: number
  wpm: number
  rank: number
  danger?: boolean
}) {
  const clamped = Math.max(0, Math.min(1, progress))
  const pip = Math.min(0.985, Math.max(0.015, clamped))
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
      className={`relative flex items-center gap-3 rounded-xl border px-3 py-2 ${
        danger ? 'border-err/40 bg-err/5' : player.isMe ? 'border-warm/40 bg-warm/5' : 'border-line bg-panel/50'
      }`}
    >
      <span className="w-4 shrink-0 text-center font-mono text-xs text-mute">{rank}</span>
      <span
        className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
          player.isMe ? 'bg-warm/20 text-warm' : 'bg-raise text-cold'
        }`}
      >
        {player.flag}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-semibold sm:text-sm">
            {player.handle}
            {player.isMe && (
              <span className="ml-1.5 text-[10px] uppercase tracking-wider text-warm">you</span>
            )}
          </span>
          <span className={`tabular shrink-0 font-mono text-[11px] ${danger ? 'text-err' : 'text-dim'}`}>{wpm} wpm</span>
        </div>
        <div className="relative mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
          <motion.span
            className={`absolute inset-y-0 left-0 rounded-full ${danger ? 'bg-err' : player.isMe ? 'bg-warm' : 'bg-cold'}`}
            animate={{ width: `${clamped * 100}%` }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          />
          <motion.span
            className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-ink ${
              danger ? 'border-err' : player.isMe ? 'border-warm' : 'border-cold'
            }`}
            animate={{ left: `${pip * 100}%` }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          />
        </div>
      </div>
    </motion.div>
  )
}

function Confetti() {
  const sparks = Array.from({ length: 18 }, (_, i) => ({
    left: (i * 53) % 100,
    delay: (i % 6) * 0.12,
    size: 4 + (i % 4) * 2,
    warm: i % 2 === 0,
  }))
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {sparks.map((spark, i) => (
        <motion.span
          key={i}
          initial={{ opacity: 0, y: -12, rotate: 0 }}
          animate={{ opacity: [0, 1, 0], y: [0, 140], rotate: 220 }}
          transition={{
            duration: 2.4,
            delay: spark.delay,
            repeat: Infinity,
            repeatDelay: 1.6,
            ease: 'easeOut',
          }}
          style={{ left: `${spark.left}%`, width: spark.size, height: spark.size }}
          className={`absolute top-0 rounded-sm ${spark.warm ? 'bg-warm' : 'bg-cold'}`}
        />
      ))}
    </div>
  )
}

function Podium({ rows, scores }: { rows: ArenaPlayer[]; scores: Record<string, number> }) {
  const top = rows.slice(0, 3)
  const order = [1, 0, 2]
  const heights = ['h-20', 'h-28', 'h-16']
  const tones = ['border-cold/30 bg-cold/15', 'border-warm/40 bg-warm/15', 'border-line bg-raise']
  return (
    <div className="mt-8 flex items-end justify-center gap-3 sm:gap-5">
      {order.map((idx) => {
        const player = top[idx]
        if (!player) return <div key={idx} className="w-20 sm:w-28" />
        const rank = idx + 1
        return (
          <motion.div
            key={player.handle}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 * idx + 0.2, type: 'spring', stiffness: 120, damping: 16 }}
            className="flex w-20 flex-col items-center sm:w-28"
          >
            <span
              className={`grid h-11 w-11 place-items-center rounded-full border text-sm font-black ${tones[idx]} ${
                player.isMe ? 'ring-2 ring-warm/60' : ''
              }`}
            >
              {player.flag}
            </span>
            <p className="mt-2 w-full truncate text-center text-xs font-bold sm:text-sm">{player.handle}</p>
            <p className="tabular font-mono text-[11px] text-mute">{scores[player.handle] ?? 0}</p>
            <motion.div
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ delay: 0.25 + idx * 0.1, duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
              style={{ transformOrigin: 'bottom' }}
              className={`mt-2 flex w-full items-start justify-center rounded-t-xl border border-b-0 pt-2 ${heights[idx]} ${tones[idx]}`}
            >
              <span className="font-mono text-lg font-black text-fg">{rank}</span>
            </motion.div>
          </motion.div>
        )
      })}
    </div>
  )
}

function RoundPanel({
  title,
  subtitle,
  scores,
  players,
  eliminated,
  actionLabel,
  autoIn = 0,
  onAction,
}: {
  title: string
  subtitle: string
  scores: Record<string, number>
  players: ArenaPlayer[]
  eliminated: string[]
  actionLabel: string
  autoIn?: number
  onAction: () => void
}) {
  const ranked = [...players].sort((a, b) => (scores[b.handle] ?? 0) - (scores[a.handle] ?? 0))
  const max = Math.max(1, ...ranked.map((p) => scores[p.handle] ?? 0))
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
      className="flex flex-1 flex-col"
    >
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-warm/10 text-warm">
          <Flame className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{title}</h1>
          <p className="mt-0.5 text-sm text-mute">{subtitle}</p>
        </div>
      </div>

      <div className="mt-5 space-y-2">
        {ranked.map((player, i) => {
          const out = eliminated.includes(player.handle)
          const score = scores[player.handle] ?? 0
          return (
            <motion.div
              key={player.handle}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: out ? 0.55 : 1, x: 0 }}
              transition={{ duration: 0.25, delay: i * 0.06, ease: [0.23, 1, 0.32, 1] }}
              className={`relative flex items-center gap-3 overflow-hidden rounded-xl border px-3 py-2.5 ${
                out ? 'border-err/30 bg-err/5' : 'border-line bg-panel/70'
              }`}
            >
              <span className="w-5 shrink-0 font-mono text-sm text-mute">{i + 1}</span>
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
                  out ? 'bg-err/15 text-err' : 'bg-raise text-cold'
                }`}
              >
                {player.flag}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className={`truncate text-sm font-semibold ${out ? 'line-through decoration-err/60' : ''}`}>
                    {player.handle}
                    {player.isMe && (
                      <span className="ml-1.5 text-[10px] uppercase tracking-wider text-warm">you</span>
                    )}
                  </span>
                  <span className={`tabular shrink-0 font-mono text-sm ${out ? 'text-err' : 'text-warm'}`}>{score}</span>
                </div>
                <div className="relative mt-1.5 h-1 overflow-hidden rounded-full bg-line">
                  <motion.span
                    initial={{ width: 0 }}
                    animate={{ width: `${(score / max) * 100}%` }}
                    transition={{ duration: 0.5, delay: i * 0.06, ease: 'easeOut' }}
                    className={`absolute inset-y-0 left-0 rounded-full ${out ? 'bg-err' : 'bg-warm'}`}
                  />
                </div>
              </div>
              {out && (
                <span className="shrink-0 rounded-full bg-err/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-err">
                  out
                </span>
              )}
            </motion.div>
          )
        })}
      </div>

      <motion.button
        type="button"
        onClick={onAction}
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        className="mt-6 inline-flex w-fit items-center gap-2 rounded-xl bg-cold px-5 py-2.5 text-sm font-bold text-ink"
      >
        <Play className="h-4 w-4" />
        {actionLabel}
        {autoIn > 0 && <span className="tabular font-mono text-xs opacity-80">· {autoIn}s</span>}
      </motion.button>
    </motion.div>
  )
}
