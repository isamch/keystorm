'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Check, Copy, Crown, Globe2, Lock, LogOut, Play, UserPlus } from 'lucide-react'

import { AccountGate } from '@/components/auth/account-gate'
import { AppFrame } from '@/components/AppFrame'
import { Keyboard } from '@/components/Keyboard'
import { TypingText } from '@/components/TypingText'
import { useTyping } from '@/hooks/use-typing'
import { ME } from '@/lib/mock-data'
import { useSession } from '@/lib/session'
import {
  ARENA_TEXTS,
  type Room,
  type RoomPlayer,
  addDemoPlayer,
  finishRoom,
  getRoom,
  joinRoom,
  leaveRoom,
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
    setRoom(result.room)
  }

  const onStart = () => {
    const result = startRoom(room.roomCode)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setError(null)
    setRoom(result.room)
  }

  const onLeave = () => {
    leaveRoom(room.roomCode)
    router.push('/play/rooms')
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
                  <PlayerRow key={player.handle} player={player} />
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
                        if (next) setRoom(next)
                      }}
                      className={`w-full rounded-lg px-4 py-2.5 text-sm font-bold ${
                        me.ready
                          ? 'border border-ok/40 bg-ok/10 text-ok'
                          : 'bg-warm text-warm-ink hover:opacity-90'
                      }`}
                    >
                      {me.ready ? 'Ready ✓' : 'Mark ready'}
                    </button>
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

function PlayerRow({ player }: { player: RoomPlayer }) {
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
      <span className={`text-xs font-semibold ${player.ready ? 'text-ok' : 'text-mute'}`}>
        {player.ready ? 'Ready' : 'Not ready'}
      </span>
    </div>
  )
}

function RoomRace({ room }: { room: Room }) {
  const [phase, setPhase] = useState<'racing' | 'roundEnd' | 'done'>('racing')
  const [round, setRound] = useState(0)
  const [text, setText] = useState(ARENA_TEXTS[0])
  const [lastScores, setLastScores] = useState<Record<string, number>>({})
  const [totals, setTotals] = useState<Record<string, number>>({})
  const doneRef = useRef(false)

  const engine = useTyping(text, { enabled: phase === 'racing', timeLimit: 30 })
  const me = room.players.find((p) => p.me) ?? { handle: ME.handle, flag: ME.flag, ready: true, host: false, wpm: 90 }
  const roundLabel = `${Math.min(round + 1, room.rounds)}/${room.rounds}`

  const myScore = useMemo(() => {
    if (!engine.started) return 0
    const correct = engine.typed.filter((c, i) => c === engine.chars[i]).length
    return Math.max(0, Math.round(correct / (Math.max(engine.elapsed, 0.5) / 60)))
  }, [engine.started, engine.typed, engine.chars, engine.elapsed])

  useEffect(() => {
    if (phase !== 'racing' || !engine.finished || doneRef.current) return
    doneRef.current = true
    const scores: Record<string, number> = {}
    room.players.forEach((player) => {
      scores[player.handle] = player.me
        ? myScore
        : (player.wpm ?? 70) + ((player.handle.length + round * 5) % 9)
    })
    setLastScores(scores)
    setTotals((prev) => {
      const next = { ...prev }
      Object.entries(scores).forEach(([handle, score]) => {
        next[handle] = (next[handle] ?? 0) + score
      })
      return next
    })
    if (round + 1 >= room.rounds) {
      finishRoom(room.roomCode)
      setPhase('done')
    } else {
      setPhase('roundEnd')
    }
  }, [engine.finished, phase, myScore, room, round])

  const next = () => {
    doneRef.current = false
    setRound((r) => r + 1)
    setText(ARENA_TEXTS[(round + 1) % ARENA_TEXTS.length])
    engine.reset()
    setPhase('racing')
  }

  const ranked = [...room.players].sort((a, b) => (totals[b.handle] ?? 0) - (totals[a.handle] ?? 0))

  if (phase === 'done') {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-10 sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-warm">Room #{room.roomCode} complete</p>
        <h1 className="mt-2 text-4xl font-black tracking-tight">
          {ranked[0]?.handle === ME.handle ? 'You win' : `${ranked[0]?.handle} wins`}
        </h1>
        <div className="mt-6 rounded-xl border border-line bg-panel/70 p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-mute">Final standings</h2>
          <div className="mt-3 space-y-2">
            {ranked.map((player, i) => (
              <div key={player.handle} className="flex items-center gap-3 rounded-lg border border-line bg-ink/40 px-3 py-2">
                <span className="w-5 font-mono text-sm text-mute">{i + 1}</span>
                <span className="flex-1 text-sm font-semibold">{player.handle}</span>
                <span className="tabular font-mono text-sm text-warm">{totals[player.handle] ?? 0}</span>
              </div>
            ))}
          </div>
        </div>
        <Link href="/play/rooms" className="mt-5 w-fit rounded-lg bg-warm px-4 py-2 text-sm font-bold text-warm-ink">
          Back to rooms
        </Link>
      </main>
    )
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-10">
      <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-warm">Room #{room.roomCode}</p>
          <p className="mt-1 text-sm text-mute">Round {roundLabel} · same text for everyone</p>
        </div>
        <p className="tabular font-mono text-sm text-mute">
          <span className="text-fg">{Math.max(0, 30 - engine.elapsed).toFixed(0)}</span>s
        </p>
      </div>

      {phase === 'roundEnd' ? (
        <RoundResult
          round={round + 1}
          scores={lastScores}
          totals={totals}
          players={room.players}
          onNext={next}
        />
      ) : (
        <>
          <div className="mt-5 flex items-end justify-between border-b border-line pb-4">
            <span className="text-sm text-mute">Type the text. Points are net CPM.</span>
            <span className="tabular font-mono text-3xl font-bold text-warm">{engine.live.wpm} <span className="text-sm text-mute">WPM</span></span>
          </div>
          <div className="mt-6">
            <TypingText chars={engine.chars} typed={engine.typed} started={engine.started} />
          </div>
          <div className="mt-7">
            <Keyboard next={engine.chars[engine.index]} />
          </div>
        </>
      )}
    </main>
  )
}

function RoundResult({
  round,
  scores,
  totals,
  players,
  onNext,
}: {
  round: number
  scores: Record<string, number>
  totals: Record<string, number>
  players: RoomPlayer[]
  onNext: () => void
}) {
  const ranked = [...players].sort((a, b) => (scores[b.handle] ?? 0) - (scores[a.handle] ?? 0))
  return (
    <div className="mt-8">
      <h1 className="text-3xl font-black tracking-tight">Round {round} done</h1>
      <p className="mt-1 text-sm text-mute">Points are carried into the next round.</p>
      <div className="mt-5 space-y-2">
        {ranked.map((player, i) => (
          <div key={player.handle} className="flex items-center gap-3 rounded-lg border border-line bg-panel/70 px-3 py-2.5">
            <span className="w-5 font-mono text-sm text-mute">{i + 1}</span>
            <span className="flex-1 text-sm font-semibold">{player.handle}</span>
            <span className="tabular font-mono text-sm text-warm">{scores[player.handle] ?? 0}</span>
            <span className="tabular font-mono text-xs text-mute">total {totals[player.handle] ?? 0}</span>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={onNext}
        className="mt-5 inline-flex items-center gap-2 rounded-lg bg-cold px-4 py-2.5 text-sm font-bold text-ink hover:opacity-90"
      >
        <Play className="h-4 w-4" />
        Next round
      </button>
    </div>
  )
}
