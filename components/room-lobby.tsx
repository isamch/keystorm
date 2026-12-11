'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, BellRing, Check, Copy, Crown, Globe2, Lock, LogOut, Play, UserMinus, UserPlus } from 'lucide-react'

import { AccountGate } from '@/components/auth/account-gate'
import { AppFrame } from '@/components/AppFrame'
import { TypingStage } from '@/components/play/TypingStage'
import { RaceCountdown, RaceStat, RaceTrack } from '@/components/race-ui'
import { useTyping } from '@/hooks/use-typing'
import { ME } from '@/lib/mock-data'
import { useSession } from '@/lib/session'
import {
  playFinishSound,
  playJoinSound,
  playLoseSound,
  playNotificationSound,
  playReadySound,
  playStartSound,
} from '@/lib/sound'
import {
  ARENA_TEXTS,
  type Room,
  type RoomPlayer,
  addDemoPlayer,
  finishRoom,
  getRoom,
  joinRoom,
  kickRoomPlayer,
  leaveRoom,
  readyDemoPlayers,
  ringRoom,
  startRoom,
  toggleReady,
} from '@/lib/game'

export function RoomLobby({ roomCode }: { roomCode: string }) {
  const router = useRouter()
  const { session, ready } = useSession()
  const [room, setRoom] = useState<Room | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [joinSecret, setJoinSecret] = useState('')
  const [ringed, setRinged] = useState(false)

  useEffect(() => {
    setRoom(getRoom(roomCode))
  }, [roomCode])

  if (!ready) {
    return (
      <AppFrame active="rooms">
        <main className="grid flex-1 place-items-center text-sm text-mute">Checking account…</main>
      </AppFrame>
    )
  }

  if (!session) {
    return (
      <AppFrame active="rooms">
        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <AccountGate
            title="This room is account-only"
            description="Rooms are live multiplayer lobbies. Log in or create a free account to join this room and race real people."
            next={`/play/rooms/${roomCode}`}
          />
        </main>
      </AppFrame>
    )
  }

  if (room === undefined) {
    return (
      <AppFrame active="rooms">
        <main className="grid flex-1 place-items-center text-sm text-mute">Loading room…</main>
      </AppFrame>
    )
  }

  if (room === null) {
    return (
      <AppFrame active="rooms">
        <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-5 text-center">
          <Lock className="h-8 w-8 text-mute" />
          <h1 className="mt-4 text-2xl font-bold">Room not found</h1>
          <p className="mt-2 text-sm text-mute">Check the 6-digit Room ID, or ask the host to share it again.</p>
          <Link href="/play/rooms" className="mt-5 rounded-lg bg-warm px-4 py-2 text-sm font-bold text-warm-ink">
            Back to rooms
          </Link>
        </main>
      </AppFrame>
    )
  }

  if (room.status === 'live') {
    return (
      <AppFrame active="rooms" quiet>
        <RoomRace room={room} />
      </AppFrame>
    )
  }

  const isHost = room.hostHandle === ME.handle
  const me = room.players.find((p) => p.me)
  const allReady = room.players.every((p) => p.ready)
  const notReady = room.players.filter((p) => !p.ready)

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    } catch {}
  }

  const onJoin = () => {
    const result = joinRoom(room.roomCode, joinSecret || undefined)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setError(null)
    playJoinSound()
    setRoom(result.room)
  }

  const onStart = () => {
    const result = startRoom(room.roomCode)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setError(null)
    playStartSound()
    setRoom(result.room)
  }

  const onLeave = () => {
    leaveRoom(room.roomCode)
    router.push('/play/rooms')
  }

  const onKick = (handle: string) => {
    const result = kickRoomPlayer(room.roomCode, handle)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setError(null)
    setRoom(result.room)
  }

  const onRing = () => {
    const result = ringRoom(room.roomCode)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setError(null)
    setRoom(result.room)
    playNotificationSound()
    setRinged(true)
    window.setTimeout(() => setRinged(false), 6000)
    window.setTimeout(() => {
      const next = readyDemoPlayers(room.roomCode)
      if (next) setRoom(next)
    }, 1600)
  }

  return (
    <AppFrame active="rooms">
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8 sm:py-12">
          <Link href="/play/rooms" className="inline-flex items-center gap-1.5 text-sm text-mute hover:text-fg">
            <ArrowLeft className="h-4 w-4" />
            Rooms
          </Link>

          <div className="mt-5 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-warm">Room</span>
                <span className="rounded-full border border-line px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-mute">
                  {room.visibility === 'public' ? (
                    <span className="inline-flex items-center gap-1"><Globe2 className="h-3 w-3" /> Public</span>
                  ) : (
                    <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" /> Private</span>
                  )}
                </span>
                {isHost && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-warm/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-warm">
                    <Crown className="h-3 w-3" /> Host
                  </span>
                )}
              </div>
              <h1 className="mt-2 font-mono text-4xl font-black tracking-[0.18em]">{room.roomCode}</h1>
              <p className="mt-2 text-sm text-mute">
                {room.players.length}/{room.maxPlayers} players · {room.rounds} rounds · {room.category}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => copy(room.roomCode)}
                className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-dim hover:text-fg"
              >
                {copied ? <Check className="h-4 w-4 text-ok" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy Room ID'}
              </button>
              <button
                type="button"
                onClick={onLeave}
                className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-mute hover:text-err"
              >
                <LogOut className="h-4 w-4" />
                Leave
              </button>
            </div>
          </div>

          {error && (
            <p className="mt-4 rounded-lg border border-err/30 bg-err/10 px-4 py-3 text-sm text-err">{error}</p>
          )}

          {isHost && room.visibility === 'private' && room.privateCode && (
            <div className="mt-5 rounded-xl border border-cold/30 bg-cold/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-cold">Private code · host only</p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span className="font-mono text-2xl font-bold tracking-[0.2em] text-fg">{room.privateCode}</span>
                <button
                  type="button"
                  onClick={() => copy(room.privateCode!)}
                  className="rounded-lg border border-cold/30 px-2.5 py-1.5 text-xs font-semibold text-cold"
                >
                  Copy code
                </button>
              </div>
              <p className="mt-2 text-xs text-mute">Share the Room ID and this code separately.</p>
            </div>
          )}

          <div className="mt-6 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
            <section className="rounded-xl border border-line bg-panel/70 p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold tracking-tight">Players</h2>
                <span className="text-xs text-mute">{room.players.length}/{room.maxPlayers}</span>
              </div>
              <div className="mt-4 space-y-2">
                {room.players.map((player) => (
                  <PlayerRow key={player.handle} player={player} canKick={isHost} onKick={onKick} />
                ))}
              </div>
              {isHost && room.players.length < room.maxPlayers && (
                <button
                  type="button"
                  onClick={() => {
                    const result = addDemoPlayer(room.roomCode)
                    if (!result.ok) setError(result.error)
                    else setRoom(result.room)
                  }}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg border border-dashed border-line px-3 py-2 text-xs font-semibold text-mute hover:border-fg/30 hover:text-fg"
                >
                  <UserPlus className="h-4 w-4" />
                  Add demo player
                </button>
              )}
            </section>

            <section className="rounded-xl border border-line bg-panel/70 p-5">
              <h2 className="text-lg font-bold tracking-tight">Ready check</h2>
              <p className="mt-1 text-xs text-mute">
                The host can start once everyone is ready. Minimum {2} players.
              </p>
              {notReady.length > 0 ? (
                <p className="mt-3 rounded-lg border border-warm/25 bg-warm/[0.07] px-3 py-2 text-xs text-warm">
                  Waiting on <span className="font-semibold">{notReady.map((player) => player.handle).join(', ')}</span> to tap Ready.
                </p>
              ) : (
                <p className="mt-3 rounded-lg border border-ok/25 bg-ok/[0.06] px-3 py-2 text-xs text-ok">
                  Everyone is ready — the host can start.
                </p>
              )}
              {ringed && (
                <p className="mt-2 flex items-center gap-2 rounded-lg border border-cold/30 bg-cold/[0.07] px-3 py-2 text-xs text-cold">
                  <BellRing className="h-3.5 w-3.5 animate-pulse" />
                  Ready bell sent — everyone has been told to tap Ready.
                </p>
              )}
              <div className="mt-4 space-y-3">
                {!me ? (
                  <>
                    <p className="text-sm text-mute">You are viewing this room but have not joined yet.</p>
                    {room.visibility === 'private' && (
                      <input
                        value={joinSecret}
                        onChange={(e) => setJoinSecret(e.target.value.toUpperCase().slice(0, 6))}
                        placeholder="Private code"
                        className="w-full rounded-lg border border-line bg-ink px-3 py-2.5 font-mono text-sm tracking-[0.2em] text-fg outline-none placeholder:text-faint focus:border-warm/60"
                      />
                    )}
                    <button
                      type="button"
                      onClick={onJoin}
                      className="w-full rounded-lg bg-warm px-4 py-2.5 text-sm font-bold text-warm-ink hover:opacity-90"
                    >
                      Join room
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const next = toggleReady(room.roomCode)
                        if (next) {
                          playReadySound()
                          setRoom(next)
                        }
                      }}
                      className={`w-full rounded-lg px-4 py-2.5 text-sm font-bold ${
                        me.ready
                          ? 'border border-ok/40 bg-ok/10 text-ok'
                          : 'bg-warm text-warm-ink hover:opacity-90'
                      }`}
                    >
                      {me.ready ? 'Ready ✓' : 'Mark ready'}
                    </button>
                    {isHost && notReady.length > 0 && (
                      <button
                        type="button"
                        onClick={onRing}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-cold/40 bg-cold/10 px-4 py-2.5 text-sm font-bold text-cold hover:bg-cold/15"
                      >
                        <BellRing className="h-4 w-4" />
                        Ring all ({notReady.length} not ready)
                      </button>
                    )}
                    {isHost ? (
                      <button
                        type="button"
                        onClick={onStart}
                        disabled={!allReady || room.players.length < 2}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cold px-4 py-2.5 text-sm font-bold text-ink hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Play className="h-4 w-4" />
                        Start room
                      </button>
                    ) : (
                      <p className="rounded-lg border border-line px-4 py-3 text-center text-sm text-mute">
                        Waiting for the host to start.
                      </p>
                    )}
                  </>
                )}
                <p className="text-[11px] leading-relaxed text-mute">
                  Room ID is always required. Private code is never placed in the URL.
                </p>
              </div>
            </section>
          </div>

          <div className="mt-6 rounded-xl border border-line bg-panel/50 p-4 text-xs leading-relaxed text-mute">
            <span className="font-semibold text-dim">Mock room.</span> Players are simulated on this device.
            Start with the host + a demo player to test the 3-round room flow.
          </div>
        </div>
      </main>
    </AppFrame>
  )
}

function PlayerRow({
  player,
  canKick,
  onKick,
}: {
  player: RoomPlayer
  canKick: boolean
  onKick: (handle: string) => void
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-line bg-ink/40 px-3 py-2.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-raise text-xs font-bold text-warm">
        {player.flag}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">
          {player.handle}
          {player.me && <span className="ml-2 text-[10px] font-medium uppercase tracking-wider text-mute">you</span>}
        </p>
        <p className="text-[11px] text-mute">{player.host ? 'Host' : 'Player'}</p>
      </div>
      <span className={`text-xs font-semibold ${player.ready ? 'text-ok' : 'text-warm'}`}>
        {player.ready ? 'Ready' : 'Not ready'}
      </span>
      {canKick && !player.host && (
        <button
          type="button"
          onClick={() => onKick(player.handle)}
          title={`Remove ${player.handle}`}
          aria-label={`Remove ${player.handle}`}
          className="rounded-md p-1 text-mute transition-colors hover:text-err"
        >
          <UserMinus className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}

type RoomPhase = 'countdown' | 'racing' | 'roundEnd' | 'done'

type RoundStats = { wpm: number; accuracy: number; mistakes: number; seconds: number }

function RoomRace({ room }: { room: Room }) {
  const router = useRouter()
  const [phase, setPhase] = useState<RoomPhase>('countdown')
  const [count, setCount] = useState(3)
  const [round, setRound] = useState(0)
  const [text, setText] = useState(ARENA_TEXTS[0])
  const [lastScores, setLastScores] = useState<Record<string, number>>({})
  const [totals, setTotals] = useState<Record<string, number>>({})
  const [raceElapsed, setRaceElapsed] = useState(0)
  const [botProgress, setBotProgress] = useState<Record<string, number>>({})
  const [lastStats, setLastStats] = useState<RoundStats | null>(null)
  const [meFinished, setMeFinished] = useState(false)
  const startRef = useRef<number | null>(null)
  const doneRef = useRef(false)
  const meStatsRef = useRef<RoundStats | null>(null)
  const meDoneAtRef = useRef<number | null>(null)

  const engine = useTyping(text, { enabled: phase === 'racing', timeLimit: 30 })
  const me = room.players.find((p) => p.me) ?? { handle: ME.handle, flag: ME.flag, ready: true, host: false, wpm: 90 }
  const rivals = room.players.filter((p) => !p.me)
  const roundLabel = `${Math.min(round + 1, room.rounds)}/${room.rounds}`

  // 3 · 2 · 1 · GO before every round.
  useEffect(() => {
    if (phase !== 'countdown') return
    if (count === 0) {
      startRef.current = performance.now()
      setRaceElapsed(0)
      setPhase('racing')
      return
    }
    const id = window.setTimeout(() => setCount((c) => c - 1), 800)
    return () => window.clearTimeout(id)
  }, [phase, count])

  // Race clock plus simulated rivals advancing at their WPM.
  useEffect(() => {
    if (phase !== 'racing') return
    const tick = () => {
      if (startRef.current === null) startRef.current = performance.now()
      const t = Math.max(0, (performance.now() - (startRef.current ?? 0)) / 1000)
      setRaceElapsed(t)
      const chars = engine.chars.length || 1
      const next: Record<string, number> = {}
      room.players.forEach((player) => {
        if (player.me) return
        const cps = ((player.wpm ?? 70) * 5) / 60
        next[player.handle] = Math.min(1, (t * cps) / chars)
      })
      setBotProgress(next)
    }
    tick()
    const id = window.setInterval(tick, 100)
    return () => window.clearInterval(id)
  }, [phase, room.players, engine.chars.length])

  // Capture your own result the moment you clear the text, then keep racing.
  useEffect(() => {
    if (phase !== 'racing' || meFinished) return
    if (engine.progress < 1) return
    const seconds = Math.max(0.5, (performance.now() - (startRef.current ?? performance.now())) / 1000)
    const correct = engine.typed.filter((c, i) => c === engine.chars[i]).length
    meStatsRef.current = {
      wpm: Math.round(correct / (seconds / 60) / 5),
      accuracy: engine.live.accuracy,
      mistakes: engine.live.mistakes,
      seconds: Math.round(seconds * 10) / 10,
    }
    meDoneAtRef.current = seconds
    setMeFinished(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, meFinished, engine.progress])

  // Wait for the whole field to finish (or the round clock) before showing results.
  useEffect(() => {
    if (phase !== 'racing' || doneRef.current) return
    const allRivalsDone = rivals.every((player) => (botProgress[player.handle] ?? 0) >= 1)
    const meIsDone = meFinished || engine.progress >= 1
    const timedOut = raceElapsed >= 30 || (engine.finished && engine.progress < 1)
    // Once you finish, stay on the track until every rival crosses the line.
    if (!(meIsDone ? allRivalsDone : timedOut)) return

    doneRef.current = true
    const seconds = meDoneAtRef.current ?? Math.max(0.5, (performance.now() - (startRef.current ?? performance.now())) / 1000)
    const correct = engine.typed.filter((c, i) => c === engine.chars[i]).length
    const myScore = Math.max(0, Math.round(correct / (seconds / 60)))
    setLastStats(
      meStatsRef.current ?? {
        wpm: Math.round(correct / (seconds / 60) / 5),
        accuracy: engine.live.accuracy,
        mistakes: engine.live.mistakes,
        seconds: Math.round(seconds * 10) / 10,
      },
    )
    const scores: Record<string, number> = {}
    room.players.forEach((player) => {
      scores[player.handle] = player.me
        ? myScore
        : (player.wpm ?? 70) + ((player.handle.length + round * 5) % 9)
    })
    setLastScores(scores)
    const nextTotals: Record<string, number> = { ...totals }
    Object.entries(scores).forEach(([handle, score]) => {
      nextTotals[handle] = (nextTotals[handle] ?? 0) + score
    })
    setTotals(nextTotals)
    if (round + 1 >= room.rounds) {
      finishRoom(room.roomCode)
      const champion = [...room.players].sort(
        (a, b) => (nextTotals[b.handle] ?? 0) - (nextTotals[a.handle] ?? 0),
      )[0]
      if (champion?.handle === me.handle) playFinishSound()
      else playLoseSound()
      setPhase('done')
    } else {
      setPhase('roundEnd')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    phase,
    engine.finished,
    engine.progress,
    meFinished,
    botProgress,
    raceElapsed,
    engine.live.accuracy,
    engine.live.mistakes,
    engine.typed.length,
    engine.chars.length,
    room,
    round,
    totals,
    rivals,
    me.handle,
  ])

  const beginRound = (index: number) => {
    doneRef.current = false
    setRound(index)
    setText(ARENA_TEXTS[index % ARENA_TEXTS.length])
    setLastScores({})
    setBotProgress({})
    setRaceElapsed(0)
    setLastStats(null)
    setMeFinished(false)
    startRef.current = null
    meStatsRef.current = null
    meDoneAtRef.current = null
    setCount(3)
    engine.reset()
    setPhase('countdown')
  }

  const next = () => beginRound(round + 1)
  const restart = () => {
    setTotals({})
    beginRound(0)
  }

  const ranked = [...room.players].sort((a, b) => (totals[b.handle] ?? 0) - (totals[a.handle] ?? 0))
  const pendingRivals = rivals.filter((player) => (botProgress[player.handle] ?? 0) < 1)
  const leadingRival = rivals.reduce((max, player) => Math.max(max, botProgress[player.handle] ?? 0), 0)
  const ghostIndex = engine.chars.length ? Math.round(leadingRival * engine.chars.length) : 0
  const remaining = Math.max(0, 30 - raceElapsed)

  const exitRoom = () => {
    leaveRoom(room.roomCode)
    router.push('/play/rooms')
  }

  if (phase === 'done') {
    return (
      <RoomResult
        room={room}
        ranked={ranked}
        totals={totals}
        stats={lastStats}
        meHandle={me.handle}
        onRestart={restart}
      />
    )
  }

  return (
    <main className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-10">
      <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-warm">Room #{room.roomCode}</p>
          <p className="mt-1 text-sm text-mute">Round {roundLabel} · same text for everyone</p>
        </div>
        <div className="flex items-center gap-3">
          <p className="tabular font-mono text-sm text-mute">
            {phase === 'countdown' ? (
              <span className="text-warm">Get ready</span>
            ) : (
              <>
                <span className="text-fg">{remaining.toFixed(0)}</span>s
              </>
            )}
          </p>
          <button
            type="button"
            onClick={exitRoom}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-mute transition-colors hover:border-err/40 hover:text-err"
          >
            <LogOut className="h-3.5 w-3.5" />
            Exit
          </button>
        </div>
      </div>

      {phase === 'countdown' ? (
        <RaceCountdown
          count={count}
          me={{ handle: me.handle, flag: me.flag, division: 'You', tone: 'warm' }}
          rivals={rivals.map((player) => ({
            handle: player.handle,
            flag: player.flag,
            division: player.host ? 'Host' : 'Player',
            rating: null,
            tone: 'cold',
          }))}
        />
      ) : phase === 'roundEnd' ? (
        <RoundResult
          round={round + 1}
          stats={lastStats}
          scores={lastScores}
          totals={totals}
          players={room.players}
          onNext={next}
        />
      ) : (
        <>
          <div className="mt-5 flex shrink-0 flex-col gap-3">
            {room.players.map((player) => {
              const isMe = Boolean(player.me)
              const progress = isMe ? engine.progress : (botProgress[player.handle] ?? 0)
              return (
                <RaceTrack
                  key={player.handle}
                  label={`${player.handle}${isMe ? ' · you' : player.host ? ' · host' : ''}`}
                  tone={isMe ? 'warm' : 'cold'}
                  progress={progress}
                  wpm={isMe ? engine.live.wpm : progress > 0 ? (player.wpm ?? 70) : 0}
                  danger={isMe && engine.started && engine.live.accuracy < 60}
                />
              )
            })}
          </div>

          <div className="mt-10 flex shrink-0 items-end justify-between border-b border-line pb-4">
            <span className="tabular font-mono text-sm text-mute">
              <span className="text-fg">{remaining.toFixed(0)}</span>s left ·{' '}
              <span className={engine.started && engine.live.accuracy < 60 ? 'text-err' : ''}>
                {engine.live.accuracy.toFixed(1)}% acc
              </span>
              {engine.started && engine.live.mistakes > 0 && (
                <span className="text-err"> · {engine.live.mistakes} wrong</span>
              )}
            </span>
            <span className="flex items-baseline gap-2">
              <span className="tabular font-mono text-5xl font-bold leading-none text-warm">{engine.live.wpm}</span>
              <span className="text-sm font-semibold text-mute">WPM</span>
            </span>
          </div>

          <TypingStage
            className="mt-8"
            chars={engine.chars}
            typed={engine.typed}
            started={engine.started}
            ghostIndex={ghostIndex}
            next={engine.chars[engine.index]}
            showKeyboard
          />

          {meFinished && pendingRivals.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-ok/30 bg-ok/[0.06] px-4 py-3 text-sm">
              <span className="font-semibold text-ok">You finished.</span>
              <span className="text-mute">
                Waiting for {pendingRivals.map((player) => player.handle).join(', ')} to cross the line
                {remaining > 0 ? ` — ${remaining.toFixed(0)}s left.` : '.'}
              </span>
            </div>
          )}

          {!engine.started && (
            <p className="mt-6 text-sm text-mute">Go — start typing. Points are net CPM.</p>
          )}
        </>
      )}
    </main>
  )
}

function RoundResult({
  round,
  stats,
  scores,
  totals,
  players,
  onNext,
}: {
  round: number
  stats: RoundStats | null
  scores: Record<string, number>
  totals: Record<string, number>
  players: RoomPlayer[]
  onNext: () => void
}) {
  const ranked = [...players].sort((a, b) => (scores[b.handle] ?? 0) - (scores[a.handle] ?? 0))
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
      className="mt-8"
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-warm">Round {round} complete</p>
      <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">Round {round} done</h1>
      <p className="mt-1 text-sm text-mute">Points carry into the next round.</p>

      {stats && (
        <div className="mt-4 grid grid-cols-3 gap-2">
          <RaceStat label="WPM" value={`${stats.wpm}`} />
          <RaceStat label="Accuracy" value={`${stats.accuracy.toFixed(1)}%`} tone={stats.accuracy < 60 ? 'err' : undefined} />
          <RaceStat label="Wrong keys" value={`${stats.mistakes}`} tone={stats.mistakes > 0 ? 'err' : undefined} />
        </div>
      )}

      <div className="mt-5 space-y-2">
        {ranked.map((player, i) => (
          <motion.div
            key={player.handle}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25, delay: i * 0.05, ease: [0.23, 1, 0.32, 1] }}
            className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 ${
              player.me ? 'border-warm/40 bg-warm/5' : 'border-line bg-panel/70'
            }`}
          >
            <span className="w-5 font-mono text-sm text-mute">{i + 1}</span>
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-raise text-[10px] font-bold text-warm">
              {player.flag}
            </span>
            <span className="flex-1 truncate text-sm font-semibold">{player.handle}</span>
            <span className="tabular font-mono text-sm text-warm">{scores[player.handle] ?? 0}</span>
            <span className="tabular font-mono text-xs text-mute">total {totals[player.handle] ?? 0}</span>
          </motion.div>
        ))}
      </div>

      <button
        type="button"
        onClick={onNext}
        className="mt-5 inline-flex items-center gap-2 rounded-lg bg-cold px-4 py-2.5 text-sm font-bold text-ink transition-transform duration-100 active:scale-[0.98] hover:opacity-90"
      >
        <Play className="h-4 w-4" />
        Next round
      </button>
    </motion.div>
  )
}

function RoomResult({
  room,
  ranked,
  totals,
  stats,
  meHandle,
  onRestart,
}: {
  room: Room
  ranked: RoomPlayer[]
  totals: Record<string, number>
  stats: RoundStats | null
  meHandle: string
  onRestart: () => void
}) {
  const winner = ranked[0]
  const won = winner?.handle === meHandle
  return (
    <main className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col justify-center px-5 py-10 sm:px-8">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
        className={`relative overflow-hidden rounded-3xl border bg-panel/60 p-6 sm:p-8 ${
          won ? 'border-warm/40' : 'border-line'
        }`}
      >
        <div
          aria-hidden
          className={`pointer-events-none absolute -left-20 -top-24 h-56 w-56 rounded-full blur-3xl ${
            won ? 'bg-warm/20' : 'bg-cold/10'
          }`}
        />
        <div className="relative">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">
                Room #{room.roomCode} · {room.rounds} rounds
              </p>
              <h1 className={`mt-1 text-4xl font-black tracking-tight sm:text-5xl ${won ? 'text-warm' : 'text-fg'}`}>
                {won ? 'Victory!' : `${winner?.handle ?? 'No one'} wins`}
              </h1>
              <p className="mt-2 text-sm text-mute">
                {won ? 'Last one standing. The room is yours.' : 'The room has a champion.'}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${
                won ? 'border-warm/30 bg-warm/10 text-warm' : 'border-line bg-ink/40 text-mute'
              }`}
            >
              {won ? 'Win' : 'Loss'}
            </span>
          </div>

          {stats && (
            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <RaceStat label="WPM" value={`${stats.wpm}`} />
              <RaceStat label="Accuracy" value={`${stats.accuracy.toFixed(1)}%`} tone={stats.accuracy < 60 ? 'err' : undefined} />
              <RaceStat label="Wrong keys" value={`${stats.mistakes}`} tone={stats.mistakes > 0 ? 'err' : undefined} />
              <RaceStat label="Last round" value={`${stats.seconds.toFixed(1)}s`} />
            </div>
          )}

          <div className="mt-5 rounded-2xl border border-line bg-panel/70 p-4">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-mute">Final standings</h2>
            <div className="mt-3 space-y-2">
              {ranked.map((player, i) => (
                <motion.div
                  key={player.handle}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25, delay: i * 0.05, ease: [0.23, 1, 0.32, 1] }}
                  className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${
                    player.me ? 'border-warm/40 bg-warm/5' : 'border-line bg-ink/40'
                  }`}
                >
                  <span className="w-5 font-mono text-sm text-mute">{i + 1}</span>
                  <span
                    className={`grid h-7 w-7 place-items-center rounded-full text-[10px] font-bold ${
                      player.me ? 'bg-warm/20 text-warm' : 'bg-raise text-cold'
                    }`}
                  >
                    {player.flag}
                  </span>
                  <span className="flex-1 truncate text-sm font-semibold">{player.handle}</span>
                  <span className="tabular font-mono text-sm text-warm">{totals[player.handle] ?? 0}</span>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-warm to-[#ff8a00] px-4 py-2.5 text-sm font-bold text-warm-ink"
            >
              Play again
              <ArrowRight className="h-4 w-4" />
            </button>
            <Link
              href="/play/rooms"
              className="inline-flex items-center rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-dim transition-colors hover:bg-raise hover:text-fg"
            >
              Back to rooms
            </Link>
          </div>
        </div>
      </motion.div>
    </main>
  )
}
