'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Play, Shield, Timer, Trophy, Users } from 'lucide-react'

import { AccountGate } from '@/components/auth/account-gate'
import { AppFrame } from '@/components/AppFrame'
import { Keyboard } from '@/components/Keyboard'
import { TypingText } from '@/components/TypingText'
import { useTyping } from '@/hooks/use-typing'
import { useSession } from '@/lib/session'
import {
  ARENA_TEXTS,
  type ArenaPlayer,
  buildArenaPlayers,
  buildEliminationPlan,
  scoreFor,
  useGameSettings,
} from '@/lib/game'

type Phase = 'lobby' | 'racing' | 'roundEnd' | 'done'
type RoundResult = { scores: Record<string, number>; eliminated: string[]; players: ArenaPlayer[] }

export function BattleArena() {
  const { settings } = useGameSettings()
  const { session, ready } = useSession()
  const signedIn = Boolean(session)
  const myHandle = session?.handle ?? 'Player'
  const [players, setPlayers] = useState<ArenaPlayer[]>([])
  const [alive, setAlive] = useState<ArenaPlayer[]>([])
  const [phase, setPhase] = useState<Phase>('lobby')
  const [round, setRound] = useState(0)
  const [text, setText] = useState(ARENA_TEXTS[0])
  const [last, setLast] = useState<RoundResult>({ scores: {}, eliminated: [], players: [] })
  const [endReason, setEndReason] = useState<'winner' | 'eliminated' | null>(null)
  const doneRef = useRef(false)

  const plan = useMemo(
    () => buildEliminationPlan(players.length || settings.brDefaultPlayers, settings.brRounds),
    [players.length, settings.brDefaultPlayers, settings.brRounds],
  )

  useEffect(() => {
    if (phase !== 'lobby') return
    const next = buildArenaPlayers(settings).map((player) =>
      player.isMe ? { ...player, handle: myHandle, flag: signedIn ? player.flag : 'GU' } : player,
    )
    setPlayers(next)
    setAlive(next)
  }, [phase, settings, myHandle, signedIn])

  const engine = useTyping(text, {
    enabled: phase === 'racing' && alive.some((p) => p.isMe),
    timeLimit: settings.brRoundSeconds,
  })

  const meAlive = alive.some((p) => p.isMe)
  const canStart = signedIn && players.length >= 2
  const myScore = useMemo(() => {
    if (!engine.started) return 0
    const correct = engine.typed.filter((c, i) => c === engine.chars[i]).length
    return Math.max(0, Math.round(correct / (Math.max(engine.elapsed, 0.5) / 60)))
  }, [engine.started, engine.typed, engine.chars, engine.elapsed])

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

    if (nextAlive.length <= 1 || round + 1 >= settings.brRounds) {
      setAlive(nextAlive.length ? nextAlive : ranked.slice(0, 1))
      setEndReason('winner')
      setPhase('done')
    } else if (!nextAlive.some((p) => p.isMe)) {
      setAlive(nextAlive)
      setEndReason('eliminated')
      setPhase('done')
    } else {
      setAlive(nextAlive)
      setPhase('roundEnd')
    }
  }, [engine.finished, phase, alive, myScore, plan, round, settings.brRounds])

  const start = () => {
    doneRef.current = false
    setRound(0)
    setText(ARENA_TEXTS[0])
    setLast({ scores: {}, eliminated: [], players: [] })
    setEndReason(null)
    setPhase('racing')
    engine.reset()
  }

  const next = () => {
    const nextRound = round + 1
    doneRef.current = false
    setRound(nextRound)
    setText(ARENA_TEXTS[nextRound % ARENA_TEXTS.length])
    engine.reset()
    setPhase('racing')
  }

  const restart = () => {
    setPhase('lobby')
    setRound(0)
    setLast({ scores: {}, eliminated: [], players: [] })
    setEndReason(null)
    doneRef.current = false
  }

  const ranked = [...alive].sort((a, b) => (last.scores[b.handle] ?? 0) - (last.scores[a.handle] ?? 0))
  const winner = ranked[0]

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
    <AppFrame active="play" quiet={phase === 'racing'}>
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
          {phase === 'lobby' && (
            <>
              <div className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cold">Elimination arena</p>
                  <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Battle Royale</h1>
                  <p className="mt-2 max-w-xl text-sm text-mute">
                    {settings.brDefaultPlayers} players, {settings.brRounds} rounds. The slowest players
                    drop each round. Same text for everyone.
                  </p>
                </div>
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                <Fact icon={Users} label="Players" value={String(settings.brDefaultPlayers)} />
                <Fact icon={Timer} label="Rounds" value={String(settings.brRounds)} />
                <Fact icon={Shield} label="Round time" value={`${settings.brRoundSeconds}s`} />
              </div>

              <div className="mt-5 rounded-xl border border-line bg-panel/70 p-5">
                <h2 className="text-lg font-bold tracking-tight">Elimination plan</h2>
                <p className="mt-1 text-xs text-mute">
                  Slowest players drop. The final round is head-to-head.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-2 font-mono text-sm">
                  <span className="rounded-lg bg-warm/10 px-2.5 py-1.5 text-warm">{players.length || settings.brDefaultPlayers}</span>
                  {plan.map((count, i) => (
                    <span key={i} className="flex items-center gap-2">
                      <span className="text-mute">→</span>
                      <span className="rounded-lg bg-raise px-2.5 py-1.5 text-dim">
                        {Math.max(1, (players.length || settings.brDefaultPlayers) - plan.slice(0, i + 1).reduce((a, b) => a + b, 0))}
                        {count > 0 && <span className="ml-1 text-[10px] text-mute">−{count}</span>}
                      </span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 rounded-xl border border-line bg-panel/70 p-5">
                <h2 className="text-lg font-bold tracking-tight">Lobby</h2>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {players.map((player) => (
                    <div key={player.handle} className="flex items-center gap-3 rounded-lg border border-line bg-ink/40 px-3 py-2.5">
                      <span className="grid h-8 w-8 place-items-center rounded-full bg-raise text-xs font-bold text-cold">
                        {player.flag}
                      </span>
                      <span className="flex-1 truncate text-sm font-semibold">
                        {player.handle}
                        {player.isMe && <span className="ml-2 text-[10px] uppercase tracking-wider text-mute">you</span>}
                      </span>
                      <span className="tabular font-mono text-xs text-mute">{player.wpm} wpm</span>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={start}
                  disabled={!canStart}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-cold px-4 py-2.5 text-sm font-bold text-ink hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Play className="h-4 w-4" />
                  Start Battle Royale
                </button>
                {!canStart && <p className="mt-2 text-xs text-mute">The lobby needs at least two players.</p>}
              </div>
            </>
          )}

          {phase === 'racing' && (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-cold">
                    Round {round + 1}/{settings.brRounds} · {alive.length} alive
                  </p>
                  <p className="mt-1 text-sm text-mute">Slowest {plan[round] ?? 0} eliminated · same text for all</p>
                </div>
                <p className="tabular font-mono text-sm text-mute">
                  <span className="text-fg">{Math.max(0, settings.brRoundSeconds - engine.elapsed).toFixed(0)}</span>s
                </p>
              </div>
              {!meAlive && (
                <p className="mt-4 rounded-lg border border-err/30 bg-err/10 px-4 py-3 text-sm text-err">
                  You were eliminated. Finish the mock race to see the winner.
                </p>
              )}
              <div className="mt-5 flex items-end justify-between border-b border-line pb-4">
                <span className="text-sm text-mute">Net CPM decides the round.</span>
                <span className="tabular font-mono text-4xl font-bold text-warm">
                  {engine.live.wpm} <span className="text-sm text-mute">WPM</span>
                </span>
              </div>
              <div className="mt-6">
                <TypingText chars={engine.chars} typed={engine.typed} started={engine.started} />
              </div>
              <div className="mt-7">
                <Keyboard next={engine.chars[engine.index]} />
              </div>
            </>
          )}

          {phase === 'roundEnd' && (
            <RoundPanel
              title={`Round ${round + 1} complete`}
              subtitle={`${last.eliminated.length} eliminated. ${alive.length} still alive.`}
              scores={last.scores}
              players={last.players}
              eliminated={last.eliminated}
              actionLabel="Next round"
              onAction={next}
            />
          )}

          {phase === 'done' && (
            <div className="flex flex-1 flex-col justify-center">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cold">
                {endReason === 'eliminated' ? 'Eliminated' : 'Battle Royale complete'}
              </p>
              <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">
                {endReason === 'eliminated'
                  ? 'You were eliminated'
                  : winner?.isMe
                    ? 'You win'
                    : winner
                      ? `${winner.handle} wins`
                      : 'No winner'}
              </h1>
              {endReason === 'eliminated' && winner && (
                <p className="mt-2 text-sm text-mute">{winner.handle} leads the remaining players.</p>
              )}
              <div className="mt-6 rounded-xl border border-line bg-panel/70 p-5">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-warm" />
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-mute">Final standings</h2>
                </div>
                <div className="mt-3 space-y-2">
                  {ranked.map((player, i) => (
                    <div key={player.handle} className="flex items-center gap-3 rounded-lg border border-line bg-ink/40 px-3 py-2">
                      <span className="w-5 font-mono text-sm text-mute">{i + 1}</span>
                      <span className="flex-1 text-sm font-semibold">{player.handle}</span>
                      <span className="tabular font-mono text-sm text-warm">{last.scores[player.handle] ?? 0}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={restart}
                  className="rounded-lg bg-warm px-4 py-2 text-sm font-bold text-warm-ink"
                >
                  Back to lobby
                </button>
                <Link href="/play" className="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-dim">
                  Play hub
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>
    </AppFrame>
  )
}

function Fact({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-panel/70 px-4 py-3">
      <Icon className="h-4 w-4 text-cold" />
      <p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-mute">{label}</p>
      <p className="text-xl font-bold tracking-tight">{value}</p>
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
  onAction,
}: {
  title: string
  subtitle: string
  scores: Record<string, number>
  players: ArenaPlayer[]
  eliminated: string[]
  actionLabel: string
  onAction: () => void
}) {
  const ranked = [...players].sort((a, b) => (scores[b.handle] ?? 0) - (scores[a.handle] ?? 0))
  return (
    <div>
      <h1 className="text-3xl font-black tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-mute">{subtitle}</p>
      <div className="mt-5 space-y-2">
        {ranked.map((player, i) => (
          <div key={player.handle} className="flex items-center gap-3 rounded-lg border border-line bg-panel/70 px-3 py-2.5">
            <span className="w-5 font-mono text-sm text-mute">{i + 1}</span>
            <span className="flex-1 text-sm font-semibold">
              {player.handle}
              {eliminated.includes(player.handle) && <span className="ml-2 text-[10px] uppercase tracking-wider text-err">out</span>}
            </span>
            <span className="tabular font-mono text-sm text-warm">{scores[player.handle] ?? 0}</span>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={onAction}
        className="mt-5 inline-flex items-center gap-2 rounded-lg bg-cold px-4 py-2.5 text-sm font-bold text-ink hover:opacity-90"
      >
        <Play className="h-4 w-4" />
        {actionLabel}
      </button>
    </div>
  )
}
