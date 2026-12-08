'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  Check,
  Copy,
  Crown,
  Globe2,
  Loader2,
  Lock,
  LogOut,
  Play,
  UserMinus,
} from 'lucide-react'

import { AccountGate } from '@/components/auth/account-gate'
import { AppFrame } from '@/components/AppFrame'
import { TypingStage } from '@/components/play/TypingStage'
import { RaceCountdown, RaceStat, RaceTrack } from '@/components/race-ui'
import { useTyping } from '@/hooks/use-typing'
import { CATEGORY_LABELS } from '@/lib/game'
import {
  advanceOnlineRoom,
  fetchOnlineRoom,
  joinOnlineRoom,
  kickOnlinePlayer,
  leaveOnlineRoom,
  ringOnlineRoom,
  removeRoomProgressChannel,
  roomProgressChannel,
  setOnlineReady,
  startOnlineRoom,
  submitOnlineResult,
  subscribeOnlineRoom,
  type OnlinePlayer,
  type OnlineRoomState,
  type OnlineRound,
} from '@/lib/online-rooms'
import { refreshSession, useSession, type SessionUser } from '@/lib/session'
import { playFinishSound, playLoseSound } from '@/lib/sound'

type LoadState = OnlineRoomState | null | undefined

export function OnlineRoomLobby({ roomCode }: { roomCode: string }) {
  const router = useRouter()
  const { session, ready } = useSession()
  const [state, setState] = useState<LoadState>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [joinSecret, setJoinSecret] = useState('')
  const [showRing, setShowRing] = useState(false)
  const refreshTimer = useRef<number | null>(null)

  const load = useCallback(async () => {
    const result = await fetchOnlineRoom(roomCode)
    if (result.error) {
      setError(result.error)
      return
    }
    setState(result.state)
    setError(null)
  }, [roomCode])

  useEffect(() => {
    if (!ready || !session?.id) return
    void load()
  }, [ready, session?.id, load])

  useEffect(() => {
    const roomId = state?.room.id
    if (!roomId) return

    const unsubscribe = subscribeOnlineRoom(roomId, () => {
      if (refreshTimer.current) window.clearTimeout(refreshTimer.current)
      refreshTimer.current = window.setTimeout(() => {
        void load()
      }, 180)
    })

    // Close the gap between the first fetch and the live subscription.
    void load()

    return () => {
      unsubscribe()
      if (refreshTimer.current) window.clearTimeout(refreshTimer.current)
    }
  }, [state?.room.id, load])

  useEffect(() => {
    if (!state?.room.ringAt) return
    setShowRing(true)
    const id = window.setTimeout(() => setShowRing(false), 6000)
    return () => window.clearTimeout(id)
  }, [state?.room.ringAt])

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

  if (state === undefined) {
    return (
      <AppFrame active="rooms">
        <main className="grid flex-1 place-items-center text-sm text-mute">
          <span className="inline-flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading room…
          </span>
        </main>
      </AppFrame>
    )
  }

  if (state === null) {
    return (
      <AppFrame active="rooms">
        <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-5 text-center">
          <Lock className="h-8 w-8 text-mute" />
          <h1 className="mt-4 text-2xl font-bold">Room not found</h1>
          <p className="mt-2 text-sm text-mute">
            {error ?? 'Check the 6-digit Room ID, or ask the host to share it again.'}
          </p>
          <Link href="/play/rooms" className="mt-5 rounded-lg bg-warm px-4 py-2 text-sm font-bold text-warm-ink">
            Back to rooms
          </Link>
        </main>
      </AppFrame>
    )
  }

  const { room, players, privateCode } = state
  const me = players.find((player) => player.userId === session.id)

  if (room.status === 'live') {
    if (!me) {
      return (
        <AppFrame active="rooms">
          <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-5 text-center">
            <Play className="h-8 w-8 text-mute" />
            <h1 className="mt-4 text-2xl font-bold">This room is already live</h1>
            <p className="mt-2 text-sm text-mute">Wait for this race to finish, then join the next lobby.</p>
            <Link href="/play/rooms" className="mt-5 rounded-lg bg-warm px-4 py-2 text-sm font-bold text-warm-ink">
              Back to rooms
            </Link>
          </main>
        </AppFrame>
      )
    }

    if (!state.round) {
      return (
        <AppFrame active="rooms">
          <main className="grid flex-1 place-items-center text-sm text-mute">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading round…
            </span>
          </main>
        </AppFrame>
      )
    }

    return (
      <AppFrame active="rooms" quiet>
        <OnlineRoomRace
          key={state.round.roundNo}
          state={state}
          round={state.round}
          session={session}
          onRefresh={load}
        />
      </AppFrame>
    )
  }

  if (room.status === 'finished') {
    return (
      <AppFrame active="rooms" quiet>
        <OnlineRoomResult state={state} session={session} onLeave={async () => {
          await leaveOnlineRoom(room.id)
          router.push('/play/rooms')
        }} />
      </AppFrame>
    )
  }

  const isHost = room.hostId === session.id
  const allReady = players.length > 0 && players.every((player) => player.ready)
  const notReady = players.filter((player) => !player.ready)

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    } catch {}
  }

  const run = async (action: () => Promise<{ ok: boolean; error?: string }>) => {
    setBusy(true)
    setError(null)
    const result = await action()
    setBusy(false)
    if (!result.ok) {
      setError(result.error ?? 'Something went wrong.')
      return
    }
    await load()
  }

  const onJoin = () => {
    void run(async () => {
      const result = await joinOnlineRoom(room.code, joinSecret || undefined)
      return result.ok ? { ok: true } : result
    })
  }

  const onReady = () => {
    if (!me) return
    void run(() => setOnlineReady(room.id, !me.ready))
  }

  const onStart = () => {
    void run(async () => {
      const result = await startOnlineRoom(room.id)
      return result.ok ? { ok: true } : result
    })
  }

  const onKick = (userId: string) => {
    void run(() => kickOnlinePlayer(room.id, userId))
  }

  const onRing = () => {
    void run(async () => {
      const result = await ringOnlineRoom(room.id)
      return result.ok ? { ok: true } : result
    })
  }

  const onLeave = async () => {
    await leaveOnlineRoom(room.id)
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
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-warm">Live room</span>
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
              <h1 className="mt-2 font-mono text-4xl font-black tracking-[0.18em]">{room.code}</h1>
              <p className="mt-2 text-sm text-mute">
                {players.length}/{room.maxPlayers} players · {room.rounds} rounds ·{' '}
                {CATEGORY_LABELS[room.category]} · {room.roundSeconds}s per round
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void copy(room.code)}
                className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-dim hover:text-fg"
              >
                {copied ? <Check className="h-4 w-4 text-ok" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy Room ID'}
              </button>
              <button
                type="button"
                onClick={() => void onLeave()}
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

          {isHost && room.visibility === 'private' && privateCode && (
            <div className="mt-5 rounded-xl border border-cold/30 bg-cold/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-cold">Private code · host only</p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span className="font-mono text-2xl font-bold tracking-[0.2em] text-fg">{privateCode}</span>
                <button
                  type="button"
                  onClick={() => void copy(privateCode)}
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
                <span className="text-xs text-mute">{players.length}/{room.maxPlayers}</span>
              </div>
              <div className="mt-4 space-y-2">
                {players.map((player) => (
                  <OnlinePlayerRow
                    key={player.userId}
                    player={player}
                    meId={session.id}
                    canKick={isHost}
                    onKick={onKick}
                  />
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-line bg-panel/70 p-5">
              <h2 className="text-lg font-bold tracking-tight">Ready check</h2>
              <p className="mt-1 text-xs text-mute">
                The host can start once everyone is ready. Minimum 2 players.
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
              {showRing && (
                <p className="mt-2 flex items-center gap-2 rounded-lg border border-cold/30 bg-cold/[0.07] px-3 py-2 text-xs text-cold">
                  <BellRing className="h-3.5 w-3.5 animate-pulse" />
                  Ready bell sent — tap Ready to join the race.
                </p>
              )}
              <div className="mt-4 space-y-3">
                {!me ? (
                  <>
                    <p className="text-sm text-mute">You are viewing this room but have not joined yet.</p>
                    {room.visibility === 'private' && (
                      <input
                        value={joinSecret}
                        onChange={(event) => setJoinSecret(event.target.value.toUpperCase().slice(0, 6))}
                        placeholder="Private code"
                        className="w-full rounded-lg border border-line bg-ink px-3 py-2.5 font-mono text-sm tracking-[0.2em] text-fg outline-none placeholder:text-faint focus:border-warm/60"
                      />
                    )}
                    <button
                      type="button"
                      onClick={onJoin}
                      disabled={busy}
                      className="w-full rounded-lg bg-warm px-4 py-2.5 text-sm font-bold text-warm-ink hover:opacity-90 disabled:opacity-50"
                    >
                      Join room
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onReady}
                      disabled={busy}
                      className={`w-full rounded-lg px-4 py-2.5 text-sm font-bold disabled:opacity-50 ${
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
                        disabled={busy}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-cold/40 bg-cold/10 px-4 py-2.5 text-sm font-bold text-cold hover:bg-cold/15 disabled:opacity-50"
                      >
                        <BellRing className="h-4 w-4" />
                        Ring all ({notReady.length} not ready)
                      </button>
                    )}
                    {isHost ? (
                      <button
                        type="button"
                        onClick={onStart}
                        disabled={busy || !allReady || players.length < 2}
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
            <span className="font-semibold text-dim">Server-owned room.</span> The round text, clock, and score
            are verified by the server. Leave and rejoin any time before the host starts.
          </div>
        </div>
      </main>
    </AppFrame>
  )
}

function OnlinePlayerRow({
  player,
  meId,
  canKick,
  onKick,
}: {
  player: OnlinePlayer
  meId?: string
  canKick: boolean
  onKick: (userId: string) => void
}) {
  const isMe = player.userId === meId
  return (
    <div className="flex items-center gap-3 rounded-lg border border-line bg-ink/40 px-3 py-2.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-raise text-xs font-bold text-warm">
        {player.flag}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">
          {player.handle}
          {isMe && <span className="ml-2 text-[10px] font-medium uppercase tracking-wider text-mute">you</span>}
        </p>
        <p className="text-[11px] text-mute">{player.isHost ? 'Host' : 'Player'}</p>
      </div>
      <span className={`text-xs font-semibold ${player.ready ? 'text-ok' : 'text-warm'}`}>
        {player.ready ? 'Ready' : 'Not ready'}
      </span>
      {canKick && !player.isHost && (
        <button
          type="button"
          onClick={() => onKick(player.userId)}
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

type RoundStats = { wpm: number; accuracy: number; mistakes: number; seconds: number }

function OnlineRoomRace({
  state,
  round,
  session,
  onRefresh,
}: {
  state: OnlineRoomState
  round: OnlineRound
  session: SessionUser
  onRefresh: () => Promise<void>
}) {
  const router = useRouter()
  const { room, players } = state

  const meId = session.id ?? ''
  const me = players.find((player) => player.userId === meId)
  const rivals = players.filter((player) => player.userId !== meId)

  const startsAt = Date.parse(round.startsAt)
  const endsAt = Date.parse(round.endsAt)
  const [now, setNow] = useState(() => Date.now())
  const [done, setDone] = useState(false)
  const [saving, setSaving] = useState(false)
  const [myStats, setMyStats] = useState<RoundStats | null>(null)
  const [earnedSparks, setEarnedSparks] = useState(0)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [rivalProgress, setRivalProgress] = useState<Record<string, { progress: number; wpm: number }>>({})
  const doneRef = useRef(false)
  const submittedRef = useRef(false)
  const advanceRef = useRef(false)
  const progressRef = useRef({ progress: 0, wpm: 0 })

  const racing = now >= startsAt
  const countdown = Math.max(0, Math.ceil((startsAt - now) / 1000))
  const remaining = Math.max(0, (endsAt - now) / 1000)
  const roundLabel = `${round.roundNo}/${room.rounds}`

  const engine = useTyping(round.body, { enabled: racing && !done })

  progressRef.current = { progress: engine.progress, wpm: engine.live.wpm }

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 100)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (!racing) return
    const channel = roomProgressChannel(room.id, round.roundNo)
    if (!channel) return

    channel
      .on('broadcast', { event: 'progress' }, (message: { payload: unknown }) => {
        const payload = message.payload as { userId?: string; progress?: number; wpm?: number }
        if (!payload.userId || payload.userId === meId) return
        setRivalProgress((prev) => ({
          ...prev,
          [payload.userId!]: {
            progress: Math.max(0, Math.min(1, Number(payload.progress ?? 0))),
            wpm: Math.max(0, Math.round(Number(payload.wpm ?? 0))),
          },
        }))
      })
      .subscribe()

    const timer = window.setInterval(() => {
      if (doneRef.current) return
      void channel.send({
        type: 'broadcast',
        event: 'progress',
        payload: {
          userId: meId,
          progress: progressRef.current.progress,
          wpm: progressRef.current.wpm,
        },
      })
    }, 250)

    return () => {
      window.clearInterval(timer)
      removeRoomProgressChannel(channel)
    }
  }, [racing, room.id, round.roundNo, meId])

  const submit = useCallback(
    async (stats: RoundStats) => {
      if (submittedRef.current) return
      submittedRef.current = true
      doneRef.current = true
      setDone(true)
      setSaving(true)
      setMyStats(stats)
      const result = await submitOnlineResult({
        roomId: room.id,
        roundNo: round.roundNo,
        wpm: stats.wpm,
        accuracy: stats.accuracy,
        mistakes: stats.mistakes,
        seconds: stats.seconds,
      })
      setSaving(false)
      if (!result.ok) {
        setSubmitError(result.error)
      } else {
        setEarnedSparks(result.sparks)
        if (result.sparks > 0) refreshSession()
      }
      await onRefresh()
    },
    [room.id, round.roundNo, onRefresh],
  )

  useEffect(() => {
    if (!racing || doneRef.current) return
    if (!engine.finished) return
    const seconds = Math.max(0.5, engine.elapsed)
    const correct = engine.typed.filter((char, index) => char === engine.chars[index]).length
    void submit({
      wpm: Math.round(correct / (seconds / 60) / 5),
      accuracy: engine.live.accuracy,
      mistakes: engine.live.mistakes,
      seconds,
    })
  }, [racing, engine.finished, engine.elapsed, engine.typed, engine.chars, engine.live.accuracy, engine.live.mistakes, submit])

  useEffect(() => {
    if (!racing || doneRef.current) return
    if (now < endsAt) return
    const seconds = Math.max(0.5, (endsAt - startsAt) / 1000)
    const correct = engine.typed.filter((char, index) => char === engine.chars[index]).length
    void submit({
      wpm: Math.round(correct / (seconds / 60) / 5),
      accuracy: engine.live.accuracy,
      mistakes: engine.live.mistakes,
      seconds,
    })
  }, [racing, now, endsAt, startsAt, engine.typed, engine.chars, engine.live.accuracy, engine.live.mistakes, submit])

  useEffect(() => {
    if (!racing) return
    const allSubmitted = players.length > 0 && state.results.length >= players.length
    const graceOver = now >= endsAt + 5500
    if (!allSubmitted && !graceOver) return
    if (advanceRef.current) return
    advanceRef.current = true
    void advanceOnlineRoom(room.id, round.roundNo).then(async (result) => {
      if (!result.ok) {
        advanceRef.current = false
        return
      }
      await onRefresh()
      if (!result.advanced) {
        window.setTimeout(() => {
          advanceRef.current = false
        }, 1200)
      }
    })
  }, [racing, players.length, state.results.length, now, endsAt, room.id, round.roundNo, onRefresh])

  const resultByUser = useMemo(() => {
    const map = new Map<string, { wpm: number }>()
    state.results.forEach((result) => map.set(result.userId, { wpm: result.wpm }))
    return map
  }, [state.results])

  const pendingRivals = rivals.filter((player) => !resultByUser.has(player.userId))
  const leadingRival = rivals.reduce((max, player) => {
    const result = resultByUser.get(player.userId)
    if (result) return 1
    return Math.max(max, rivalProgress[player.userId]?.progress ?? 0)
  }, 0)
  const ghostIndex = engine.chars.length ? Math.round(leadingRival * engine.chars.length) : 0

  const exitRoom = async () => {
    await leaveOnlineRoom(room.id)
    router.push('/play/rooms')
  }

  return (
    <main className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-10">
      <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-warm">Room #{room.code}</p>
          <p className="mt-1 text-sm text-mute">Round {roundLabel} · same text for everyone</p>
        </div>
        <div className="flex items-center gap-3">
          <p className="tabular font-mono text-sm text-mute">
            {!racing ? (
              <span className="text-warm">Get ready</span>
            ) : (
              <>
                <span className="text-fg">{remaining.toFixed(0)}</span>s
              </>
            )}
          </p>
          <button
            type="button"
            onClick={() => void exitRoom()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-mute transition-colors hover:border-err/40 hover:text-err"
          >
            <LogOut className="h-3.5 w-3.5" />
            Exit
          </button>
        </div>
      </div>

      {!racing ? (
        <RaceCountdown
          count={countdown}
          me={{
            handle: me?.handle ?? session.handle,
            flag: me?.flag ?? 'MA',
            division: 'You',
            tone: 'warm',
          }}
          rivals={rivals.map((player) => ({
            handle: player.handle,
            flag: player.flag,
            division: player.isHost ? 'Host' : 'Player',
            rating: null,
            tone: 'cold',
          }))}
        />
      ) : (
        <>
          <div className="mt-5 flex shrink-0 flex-col gap-3">
            {players.map((player) => {
              const isMe = player.userId === meId
              const result = resultByUser.get(player.userId)
              const progress = isMe ? engine.progress : result ? 1 : (rivalProgress[player.userId]?.progress ?? 0)
              const wpm = isMe ? engine.live.wpm : result ? result.wpm : (rivalProgress[player.userId]?.wpm ?? 0)
              return (
                <RaceTrack
                  key={player.userId}
                  label={`${player.handle}${isMe ? ' · you' : player.isHost ? ' · host' : ''}`}
                  tone={isMe ? 'warm' : 'cold'}
                  progress={progress}
                  wpm={wpm}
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

          {done && (
            <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-ok/30 bg-ok/[0.06] px-4 py-3 text-sm">
              {saving ? (
                <span className="inline-flex items-center gap-2 font-semibold text-warm">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving your result…
                </span>
              ) : submitError ? (
                <span className="font-semibold text-err">Result not saved.</span>
              ) : (
                <span className="font-semibold text-ok">Result saved.</span>
              )}
              {!saving && !submitError && earnedSparks > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-warm/40 bg-warm/10 px-2 py-0.5 text-xs font-semibold text-warm">
                  +{earnedSparks} sparks
                </span>
              )}
              {pendingRivals.length > 0 ? (
                <span className="text-mute">
                  Waiting for {pendingRivals.map((player) => player.handle).join(', ')} to finish
                  {remaining > 0 ? ` — ${remaining.toFixed(0)}s left.` : '.'}
                </span>
              ) : (
                <span className="text-mute">Everyone is in. Loading the next round…</span>
              )}
            </div>
          )}

          {submitError && (
            <p className="mt-3 rounded-lg border border-err/30 bg-err/10 px-4 py-2 text-xs text-err">
              Result was not saved: {submitError}
            </p>
          )}

          {myStats && (
            <div className="mt-4 grid grid-cols-3 gap-2">
              <RaceStat label="WPM" value={`${myStats.wpm}`} />
              <RaceStat
                label="Accuracy"
                value={`${myStats.accuracy.toFixed(1)}%`}
                tone={myStats.accuracy < 60 ? 'err' : undefined}
              />
              <RaceStat label="Wrong keys" value={`${myStats.mistakes}`} tone={myStats.mistakes > 0 ? 'err' : undefined} />
            </div>
          )}

          {!engine.started && !done && (
            <p className="mt-6 text-sm text-mute">Go — start typing. Points are net CPM.</p>
          )}
        </>
      )}
    </main>
  )
}

function OnlineRoomResult({
  state,
  session,
  onLeave,
}: {
  state: OnlineRoomState
  session: SessionUser
  onLeave: () => Promise<void>
}) {
  const { room, players, allResults } = state
  const meId = session.id ?? ''
  const ranked = [...players].sort(
    (a, b) => b.totalScore - a.totalScore || a.joinedAt.localeCompare(b.joinedAt),
  )
  const winner = ranked[0]
  const won = winner?.userId === meId
  const myLast = [...allResults]
    .filter((result) => result.userId === meId)
    .sort((a, b) => b.roundNo - a.roundNo)[0]
  const soundRef = useRef(false)

  useEffect(() => {
    if (soundRef.current) return
    soundRef.current = true
    if (won) playFinishSound()
    else playLoseSound()
  }, [won])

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
                Room #{room.code} · {room.rounds} rounds
              </p>
              <h1 className={`mt-1 text-4xl font-black tracking-tight sm:text-5xl ${won ? 'text-warm' : 'text-fg'}`}>
                {won ? 'Victory!' : `${winner?.handle ?? 'No one'} wins`}
              </h1>
              <p className="mt-2 text-sm text-mute">
                {won ? 'The room is yours. Clean hands, clear head.' : 'The room has a champion.'}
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

          {myLast && (
            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <RaceStat label="WPM" value={`${myLast.wpm}`} />
              <RaceStat
                label="Accuracy"
                value={`${myLast.accuracy.toFixed(1)}%`}
                tone={myLast.accuracy < 60 ? 'err' : undefined}
              />
              <RaceStat label="Wrong keys" value={`${myLast.mistakes}`} tone={myLast.mistakes > 0 ? 'err' : undefined} />
              <RaceStat label="Last round" value={`${myLast.seconds.toFixed(1)}s`} />
            </div>
          )}

          <div className="mt-5 rounded-2xl border border-line bg-panel/70 p-4">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-mute">Final standings</h2>
            <div className="mt-3 space-y-2">
              {ranked.map((player, index) => (
                <motion.div
                  key={player.userId}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25, delay: index * 0.05, ease: [0.23, 1, 0.32, 1] }}
                  className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${
                    player.userId === meId ? 'border-warm/40 bg-warm/5' : 'border-line bg-ink/40'
                  }`}
                >
                  <span className="w-5 font-mono text-sm text-mute">{index + 1}</span>
                  <span
                    className={`grid h-7 w-7 place-items-center rounded-full text-[10px] font-bold ${
                      player.userId === meId ? 'bg-warm/20 text-warm' : 'bg-raise text-cold'
                    }`}
                  >
                    {player.flag}
                  </span>
                  <span className="flex-1 truncate text-sm font-semibold">{player.handle}</span>
                  <span className="tabular font-mono text-sm text-warm">{player.totalScore}</span>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void onLeave()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-warm to-[#ff8a00] px-4 py-2.5 text-sm font-bold text-warm-ink"
            >
              Back to rooms
              <ArrowRight className="h-4 w-4" />
            </button>
            <Link
              href="/play/rooms"
              className="inline-flex items-center rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-dim transition-colors hover:bg-raise hover:text-fg"
            >
              Browse lobbies
            </Link>
          </div>
        </div>
      </motion.div>
    </main>
  )
}
