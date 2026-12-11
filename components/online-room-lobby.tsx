'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  Bot,
  Check,
  Copy,
  Crown,
  Globe2,
  Loader2,
  Lock,
  LogOut,
  Play,
  Radio,
  Sparkles,
  Timer,
  Users,
  UserMinus,
  Zap,
} from 'lucide-react'

import { AccountGate } from '@/components/auth/account-gate'
import { AppFrame } from '@/components/AppFrame'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { TypingStage } from '@/components/play/TypingStage'
import { RaceCountdown, RaceStat, RaceTrack } from '@/components/race-ui'
import { useToast } from '@/components/toast'
import { useTyping } from '@/hooks/use-typing'
import { CATEGORY_LABELS } from '@/lib/game'
import {
  advanceOnlineRoom,
  fetchOnlineRoom,
  heartbeatOnlineRoom,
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
  type OnlineRoomClosure,
  type OnlineRoomState,
  type OnlineRound,
} from '@/lib/online-rooms'
import { refreshSession, useSession, type SessionUser } from '@/lib/session'
import { playFinishSound, playLoseSound } from '@/lib/sound'

type LoadState = OnlineRoomState | null | undefined

export function OnlineRoomLobby({ roomCode }: { roomCode: string }) {
  const router = useRouter()
  const { session, ready } = useSession()
  const { toast } = useToast()
  const [state, setState] = useState<LoadState>(undefined)
  const [closure, setClosure] = useState<OnlineRoomClosure | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [joinSecret, setJoinSecret] = useState('')
  const [showRing, setShowRing] = useState(false)
  const [confirmClose, setConfirmClose] = useState(false)
  const refreshTimer = useRef<number | null>(null)
  const closureToastRef = useRef<string | null>(null)
  const rosterRef = useRef<Map<string, { ready: boolean; isBot: boolean; handle: string }>>(new Map())
  const isBotSeat = Boolean(
    state?.players.some((player) => player.userId === session?.id && player.isBot),
  )

  const load = useCallback(async () => {
    const result = await fetchOnlineRoom(roomCode)
    if (result.error) {
      setError(result.error)
      return
    }
    setState(result.state)
    setClosure(result.closure)
    setError(null)
  }, [roomCode])

  useEffect(() => {
    if (!ready || !session?.id) return
    void load()
  }, [ready, session?.id, load])

  useEffect(() => {
    const roomId = state?.room.id
    if (!roomId || !session?.id || isBotSeat) return

    const beat = () => {
      void heartbeatOnlineRoom(roomId)
    }
    beat()
    const timer = window.setInterval(beat, 25000)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') beat()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [state?.room.id, session?.id, isBotSeat])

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
    if (state?.room.status !== 'waiting' || !session?.id) return
    const id = state.room.id
    const onHide = () => {
      void leaveOnlineRoom(id)
    }
    window.addEventListener('pagehide', onHide)
    return () => window.removeEventListener('pagehide', onHide)
  }, [state?.room.id, state?.room.status, session?.id])

  useEffect(() => {
    if (state?.room.status !== 'waiting' || !session?.id) return
    const id = state.room.id
    const path = `/play/rooms/${encodeURIComponent(roomCode)}`
    return () => {
      if (typeof window !== 'undefined' && window.location.pathname !== path) {
        void leaveOnlineRoom(id)
      }
    }
  }, [state?.room.id, state?.room.status, session?.id, roomCode])

  useEffect(() => {
    if (!state?.room.ringAt) return
    setShowRing(true)
    const host = state.room.hostHandle
    toast({
      tone: 'warn',
      title: state.room.hostId === session?.id ? 'Ready bell sent' : 'Ready check requested',
      description:
        state.room.hostId === session?.id
          ? 'Everyone still in the room was reminded to mark ready.'
          : `${host ? `@${host}` : 'The host'} wants everyone ready before the room starts.`,
      sound: 'ring',
    })
    const id = window.setTimeout(() => setShowRing(false), 6000)
    return () => window.clearTimeout(id)
  }, [state?.room.ringAt, state?.room.hostId, state?.room.hostHandle, session?.id, toast])

  useEffect(() => {
    const players = state?.players
    const meId = session?.id
    if (!players || !meId) return

    const previous = rosterRef.current
    if (previous.size === 0) {
      rosterRef.current = new Map(
        players.map((player) => [player.userId, { ready: player.ready, isBot: player.isBot, handle: player.handle }]),
      )
      return
    }

    for (const player of players) {
      if (player.userId === meId) continue
      const old = previous.get(player.userId)
      if (!old) {
        toast({
          tone: 'info',
          title: `${player.handle} joined`,
          description: 'The lobby just got a new racer.',
          sound: 'join',
        })
      } else if (!old.isBot && player.isBot) {
        toast({
          tone: 'warn',
          title: `${player.handle} left`,
          description: 'A 15 WPM bot took over their seat.',
          sound: 'ring',
        })
      } else if (old.ready !== player.ready) {
        toast({
          tone: player.ready ? 'success' : 'info',
          title: player.ready ? `${player.handle} is ready` : `${player.handle} is not ready`,
          description: player.ready ? 'One step closer to the start line.' : 'The host is waiting on this player.',
          sound: player.ready ? 'ready' : 'none',
        })
      }
    }

    for (const [id, old] of previous) {
      if (id !== meId && !players.some((player) => player.userId === id)) {
        toast({
          tone: 'info',
          title: `${old.handle} left`,
          description: 'Their seat is open again.',
          sound: 'none',
        })
      }
    }

    rosterRef.current = new Map(
      players.map((player) => [player.userId, { ready: player.ready, isBot: player.isBot, handle: player.handle }]),
    )
  }, [state?.players, session?.id, toast])

  useEffect(() => {
    if (!closure) return
    const key = `${closure.roomId}:${closure.createdAt}`
    if (closureToastRef.current === key) return
    closureToastRef.current = key
    toast({
      tone: 'warn',
      title: 'Room closed by host',
      description: `${closure.hostHandle ? `@${closure.hostHandle}` : 'The host'} closed this lobby. Ask for a new Room ID.`,
      sound: 'ring',
      duration: 6500,
    })
  }, [closure, toast])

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
        <main className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto">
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
          <h1 className="mt-4 text-2xl font-bold">
            {closure ? 'Room closed by host' : 'Room not found'}
          </h1>
          <p className="mt-2 text-sm text-mute">
            {closure
              ? `${closure.hostHandle ? `@${closure.hostHandle}` : 'The host'} closed this lobby. Ask them for a new Room ID.`
              : error ?? 'Check the 6-digit Room ID, or ask the host to share it again.'}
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

    if (me.isBot) {
      return (
        <AppFrame active="rooms">
          <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-5 text-center">
            <Bot className="h-8 w-8 text-cold" />
            <h1 className="mt-4 text-2xl font-bold">A bot is racing in your seat</h1>
            <p className="mt-2 text-sm text-mute">
              You left this live room, so a 15 WPM bot took over. The other players can finish the room
              without waiting for it.
            </p>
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
  const readyCount = players.length - notReady.length
  const readyPct = players.length > 0 ? Math.round((readyCount / players.length) * 100) : 0

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      toast({
        tone: 'success',
        title: 'Copied to clipboard',
        description: value === room.code ? 'Room ID copied. Share it with your friends.' : 'Private code copied.',
        sound: 'none',
      })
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
      toast({
        tone: 'error',
        title: 'Room action failed',
        description: result.error ?? 'Please try again.',
        sound: 'lose',
      })
      return
    }
    await load()
  }

  const onJoin = () => {
    void run(async () => {
      const result = await joinOnlineRoom(room.code, joinSecret || undefined)
      if (result.ok) {
        toast({
          tone: 'success',
          title: 'Joined the room',
          description: `Room #${room.code} is ready when you are.`,
          sound: 'join',
        })
      }
      return result.ok ? { ok: true } : result
    })
  }

  const onReady = () => {
    if (!me) return
    void run(async () => {
      const result = await setOnlineReady(room.id, !me.ready)
      if (result.ok) {
        toast({
          tone: me.ready ? 'info' : 'success',
          title: me.ready ? 'Ready removed' : 'You are ready',
          description: me.ready
            ? 'The host can still start once everyone is ready.'
            : allReady
              ? 'Everyone is ready. The host can start.'
              : 'Waiting for the rest of the lobby.',
          sound: 'ready',
        })
      }
      return result
    })
  }

  const onStart = () => {
    void run(async () => {
      const result = await startOnlineRoom(room.id)
      if (result.ok) {
        toast({
          tone: 'success',
          title: 'Room starting',
          description: `Round 1 of ${room.rounds} is loading. Same text for everyone.`,
          sound: 'start',
        })
      }
      return result.ok ? { ok: true } : result
    })
  }

  const onKick = (userId: string) => {
    const handle = players.find((player) => player.userId === userId)?.handle ?? 'Player'
    void run(async () => {
      const result = await kickOnlinePlayer(room.id, userId)
      if (result.ok) {
        toast({
          tone: 'info',
          title: `${handle} removed`,
          description: 'Their seat is open for someone else.',
          sound: 'none',
        })
      }
      return result
    })
  }

  const onRing = () => {
    void run(async () => {
      const result = await ringOnlineRoom(room.id)
      return result.ok ? { ok: true } : result
    })
  }

  const onLeave = async () => {
    const result = await leaveOnlineRoom(room.id)
    if (!result.ok) {
      toast({
        tone: 'error',
        title: 'Could not leave the room',
        description: result.error,
        sound: 'lose',
      })
      return
    }
    router.push('/play/rooms')
  }

  const closeRoom = async () => {
    setConfirmClose(false)
    setBusy(true)
    const result = await leaveOnlineRoom(room.id)
    setBusy(false)
    if (!result.ok) {
      toast({
        tone: 'error',
        title: 'Could not close the room',
        description: result.error,
        sound: 'lose',
      })
      return
    }
    toast({
      tone: 'warn',
      title: 'Room closed',
      description: 'Everyone in the lobby was notified.',
      sound: 'none',
    })
    router.push('/play/rooms')
  }

  const requestLeave = () => {
    if (isHost) setConfirmClose(true)
    else void onLeave()
  }

  return (
    <AppFrame active="rooms">
      <main className="scrollbar-elegant min-h-0 flex-1 touch-pan-y overflow-x-hidden overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-6xl px-5 py-6 sm:px-8 sm:py-8">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={requestLeave}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-mute transition-colors hover:text-fg"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Rooms
            </button>
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-cold">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              Lobby open
            </span>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0">
              <motion.section
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
                className="relative overflow-hidden rounded-3xl border border-line bg-panel/60 p-6 sm:p-8"
              >
                <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-cold/20 blur-3xl" />
                <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-12 h-56 w-56 rounded-full bg-warm/10 blur-3xl" />
                <div className="relative">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-2 rounded-full border border-cold/30 bg-cold/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-cold">
                      <Radio className="h-3.5 w-3.5 animate-pulse" />
                      Room lobby
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-ink/40 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-mute">
                      {room.visibility === 'public' ? (
                        <>
                          <Globe2 className="h-3 w-3" /> Public
                        </>
                      ) : (
                        <>
                          <Lock className="h-3 w-3" /> Private
                        </>
                      )}
                    </span>
                    {isHost && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-warm/30 bg-warm/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-warm">
                        <Crown className="h-3 w-3" /> Host
                      </span>
                    )}
                  </div>

                  <h1 className="mt-4 bg-gradient-to-br from-fg via-fg to-warm bg-clip-text font-mono text-4xl font-black tracking-[0.12em] text-transparent sm:text-5xl sm:tracking-[0.16em] md:text-6xl">
                    {room.code}
                  </h1>
                  <p className="mt-3 max-w-xl text-sm leading-relaxed text-mute sm:text-base">
                    {CATEGORY_LABELS[room.category]} · {room.rounds} rounds · {room.roundSeconds}s per round.
                    Share the Room ID, fill the lobby, then take the start line together.
                  </p>

                  <div className="mt-5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void copy(room.code)}
                      className="inline-flex items-center gap-2 rounded-lg border border-line bg-ink/30 px-3 py-2 text-sm font-semibold text-dim transition-colors hover:bg-raise hover:text-fg"
                    >
                      {copied ? <Check className="h-4 w-4 text-ok" /> : <Copy className="h-4 w-4" />}
                      {copied ? 'Copied' : 'Copy Room ID'}
                    </button>
                    <button
                      type="button"
                      onClick={requestLeave}
                      className="inline-flex items-center gap-2 rounded-lg border border-line bg-ink/30 px-3 py-2 text-sm font-semibold text-mute transition-colors hover:border-err/40 hover:text-err"
                    >
                      <LogOut className="h-4 w-4" />
                      {isHost ? 'Close room' : 'Leave room'}
                    </button>
                  </div>
                </div>
              </motion.section>

              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <RoomFact icon={Users} label="Players" value={`${players.length}/${room.maxPlayers}`} />
                <RoomFact icon={Timer} label="Rounds" value={String(room.rounds)} />
                <RoomFact icon={Sparkles} label="Mode" value={CATEGORY_LABELS[room.category]} />
                <RoomFact icon={Zap} label="Round time" value={`${room.roundSeconds}s`} />
              </div>

              <motion.section
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.08 }}
                className="mt-3 rounded-3xl border border-line bg-panel/60 p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold tracking-tight">Arena lobby</h2>
                    <p className="mt-1 text-xs text-mute">
                      {allReady ? 'Everyone is ready. The host can launch the room.' : 'Ready up while the room fills.'}
                    </p>
                  </div>
                  <span className="rounded-full border border-line bg-ink/40 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-mute">
                    {readyCount}/{players.length} ready
                  </span>
                </div>
                <RoomOrbit
                  players={players}
                  maxPlayers={room.maxPlayers}
                  meId={session.id}
                  readyCount={readyCount}
                  allReady={allReady}
                />
              </motion.section>

              <motion.section
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.14 }}
                className="mt-3 rounded-2xl border border-line bg-panel/60 p-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight">
                    <Users className="h-4 w-4 text-cold" /> Squad
                  </h2>
                  <span className="text-xs text-mute">
                    {players.length}/{room.maxPlayers}
                  </span>
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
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
                {players.length < 2 && (
                  <p className="mt-3 rounded-lg border border-warm/25 bg-warm/[0.06] px-3 py-2 text-xs text-warm">
                    At least 2 players are needed before the host can start.
                  </p>
                )}
              </motion.section>
            </div>

            <aside className="min-w-0 lg:sticky lg:top-4 lg:self-start">
              {error && (
                <p className="mb-3 rounded-xl border border-err/30 bg-err/10 px-4 py-3 text-sm text-err">{error}</p>
              )}

              <motion.section
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.1 }}
                className="rounded-2xl border border-line bg-panel/70 p-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight">
                    Ready check
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        allReady
                          ? 'border-ok/30 bg-ok/10 text-ok'
                          : 'border-warm/30 bg-warm/10 text-warm'
                      }`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${allReady ? 'bg-ok' : 'bg-warm'}`} />
                      {allReady ? 'ready' : 'waiting'}
                    </span>
                  </h2>
                  <span className="tabular font-mono text-xs text-mute">
                    {readyCount}/{players.length}
                  </span>
                </div>

                <div className="mt-4 h-2 overflow-hidden rounded-full bg-line">
                  <motion.span
                    initial={{ width: 0 }}
                    animate={{ width: `${readyPct}%` }}
                    transition={{ duration: 0.45, ease: 'easeOut' }}
                    className={`block h-full rounded-full ${allReady ? 'bg-ok' : 'bg-gradient-to-r from-warm to-[#ff8a00]'}`}
                  />
                </div>

                {notReady.length > 0 ? (
                  <p className="mt-3 rounded-lg border border-warm/25 bg-warm/[0.07] px-3 py-2 text-xs text-warm">
                    Waiting on{' '}
                    <span className="font-semibold">{notReady.map((player) => player.handle).join(', ')}</span> to
                    tap Ready.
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
                          className="w-full rounded-xl border border-line bg-ink px-3 py-2.5 font-mono text-sm tracking-[0.2em] text-fg outline-none placeholder:text-faint focus:border-warm/60"
                        />
                      )}
                      <motion.button
                        type="button"
                        onClick={onJoin}
                        disabled={busy}
                        whileHover={busy ? undefined : { scale: 1.02 }}
                        whileTap={busy ? undefined : { scale: 0.98 }}
                        className="w-full rounded-xl bg-gradient-to-r from-warm to-[#ff8a00] px-5 py-3 text-sm font-black text-warm-ink shadow-[0_0_30px_-10px_var(--color-warm)] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Join room
                      </motion.button>
                    </>
                  ) : (
                    <>
                      <motion.button
                        type="button"
                        onClick={onReady}
                        disabled={busy}
                        whileHover={busy ? undefined : { scale: 1.02 }}
                        whileTap={busy ? undefined : { scale: 0.98 }}
                        className={`w-full rounded-xl px-5 py-3 text-sm font-black disabled:cursor-not-allowed disabled:opacity-50 ${
                          me.ready
                            ? 'border border-ok/40 bg-ok/10 text-ok'
                            : 'bg-gradient-to-r from-warm to-[#ff8a00] text-warm-ink shadow-[0_0_30px_-10px_var(--color-warm)]'
                        }`}
                      >
                        {me.ready ? 'Ready ✓' : 'Mark ready'}
                      </motion.button>
                      {isHost && notReady.length > 0 && (
                        <button
                          type="button"
                          onClick={onRing}
                          disabled={busy}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-cold/40 bg-cold/10 px-4 py-2.5 text-sm font-bold text-cold transition-colors hover:bg-cold/15 disabled:opacity-50"
                        >
                          <BellRing className="h-4 w-4" />
                          Ring all ({notReady.length} not ready)
                        </button>
                      )}
                      {isHost ? (
                        <motion.button
                          type="button"
                          onClick={onStart}
                          disabled={busy || !allReady || players.length < 2}
                          whileHover={busy || !allReady || players.length < 2 ? undefined : { scale: 1.02 }}
                          whileTap={busy || !allReady || players.length < 2 ? undefined : { scale: 0.98 }}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cold px-5 py-3 text-sm font-black text-ink shadow-[0_0_30px_-10px_var(--color-cold)] transition-shadow hover:shadow-[0_0_34px_-8px_var(--color-cold)] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Play className="h-4 w-4" />
                          Start room
                        </motion.button>
                      ) : (
                        <p className="rounded-xl border border-line bg-ink/30 px-4 py-3 text-center text-sm text-mute">
                          Waiting for the host to start.
                        </p>
                      )}
                    </>
                  )}
                  <p className="text-[11px] leading-relaxed text-mute">
                    Room ID is always required. Private code is never placed in the URL.
                  </p>
                </div>
              </motion.section>

              {isHost && room.visibility === 'private' && privateCode && (
                <motion.section
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: 0.16 }}
                  className="mt-3 rounded-2xl border border-cold/30 bg-cold/5 p-4"
                >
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
                </motion.section>
              )}

              <p className="mt-3 rounded-xl border border-line bg-panel/40 p-4 text-xs leading-relaxed text-mute">
                <span className="font-semibold text-dim">Server-owned room.</span> The round text, clock, and score
                are verified by the server. Leave and rejoin any time before the host starts.
              </p>
            </aside>
          </div>
        </div>
      </main>

      <ConfirmDialog
        open={confirmClose}
        title="Close this room?"
        description="Everyone in the lobby will be removed and notified. This cannot be undone."
        confirmLabel="Close room"
        cancelLabel="Keep lobby"
        tone="danger"
        busy={busy}
        icon={<LogOut className="h-5 w-5" />}
        onConfirm={() => void closeRoom()}
        onClose={() => {
          if (!busy) setConfirmClose(false)
        }}
      />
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
    <div
      className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${
        player.ready ? 'border-ok/20 bg-ok/[0.03]' : 'border-line bg-ink/40'
      }`}
    >
      <span
        className={`relative grid h-9 w-9 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
          isMe ? 'bg-warm/20 text-warm ring-2 ring-warm/30' : 'bg-raise text-cold'
        }`}
      >
        {player.flag}
        {player.isHost && (
          <Crown className="absolute -right-1 -top-2 h-3.5 w-3.5 text-warm drop-shadow" aria-label="Host" />
        )}
        {player.ready && (
          <span className="absolute -bottom-0.5 -right-0.5 grid h-3 w-3 place-items-center rounded-full border-2 border-ink bg-ok">
            <Check className="h-2 w-2 text-ink" />
          </span>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate text-sm font-semibold">
          {player.handle}
          {isMe && (
            <span className="rounded-full bg-warm/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-warm">
              you
            </span>
          )}
        </p>
        <p className="text-[11px] text-mute">
          {player.isBot ? `Bot · ${player.botWpm} WPM` : player.isHost ? 'Host' : 'Player'}
        </p>
      </div>
      <span
        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
          player.isBot
            ? 'border-cold/30 bg-cold/10 text-cold'
            : player.ready
              ? 'border-ok/30 bg-ok/10 text-ok'
              : 'border-warm/30 bg-warm/10 text-warm'
        }`}
      >
        {player.isBot ? 'Bot' : player.ready ? 'Ready' : 'Not ready'}
      </span>
      {canKick && !player.isHost && !player.isBot && (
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

function RoomFact({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Users
  label: string
  value: string
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-line bg-panel/50 px-3 py-2.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-ink/30 text-cold">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-mute">{label}</p>
        <p className="truncate text-sm font-bold text-fg">{value}</p>
      </div>
    </div>
  )
}

function RoomOrbit({
  players,
  maxPlayers,
  meId,
  readyCount,
  allReady,
}: {
  players: OnlinePlayer[]
  maxPlayers: number
  meId?: string
  readyCount: number
  allReady: boolean
}) {
  const total = Math.max(2, maxPlayers)
  return (
    <div className="relative mt-4 h-[20rem] overflow-hidden rounded-2xl border border-line/80 bg-ink/40 sm:h-[24rem]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.14] [background-image:linear-gradient(to_right,var(--color-line)_1px,transparent_1px),linear-gradient(to_bottom,var(--color-line)_1px,transparent_1px)] [background-size:34px_34px]"
      />
      <motion.div
        aria-hidden
        animate={{ opacity: [0.2, 0.45, 0.2], scale: [1, 1.06, 1] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute left-1/2 top-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-warm/10 blur-3xl"
      />
      <div className="relative grid h-full w-full place-items-center p-4">
        <div className="relative z-10 flex h-32 w-32 flex-col items-center justify-center rounded-full border border-warm/25 bg-ink/75 text-center shadow-[0_0_45px_-12px_rgba(0,0,0,0.8)] backdrop-blur sm:h-36 sm:w-36">
          <span className="text-[9px] font-semibold uppercase tracking-[0.2em] text-mute">Ready</span>
          <span className="tabular font-mono text-4xl font-black leading-none text-warm">
            {readyCount}/{players.length}
          </span>
          <span className="mt-2 px-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-mute">
            {allReady ? 'Host can start' : 'Waiting'}
          </span>
        </div>

        {Array.from({ length: total }).map((_, i) => {
          const angle = (i / total) * Math.PI * 2 - Math.PI / 2
          const x = 50 + Math.cos(angle) * 38
          const y = 50 + Math.sin(angle) * 38
          const player = players[i]
          return (
            <motion.div
              key={player?.userId ?? `slot-${i}`}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${x}%`, top: `${y}%` }}
              initial={{ opacity: 0, scale: 0.3 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.06 + i * 0.05, type: 'spring', stiffness: 300, damping: 20 }}
            >
              {player ? (
                <motion.div
                  animate={{ y: [0, -5, 0] }}
                  transition={{
                    duration: 2.2 + (i % 3) * 0.35,
                    repeat: Infinity,
                    ease: 'easeInOut',
                    delay: i * 0.18,
                  }}
                  className="flex w-16 flex-col items-center"
                >
                  <div
                    className={`relative grid h-12 w-12 place-items-center rounded-full text-[11px] font-black shadow-[0_8px_24px_-6px_rgba(0,0,0,0.6)] ring-2 ${
                      player.userId === meId
                        ? 'bg-warm text-ink ring-warm/60'
                        : player.ready
                          ? 'bg-cold text-ink ring-ok/50'
                          : 'bg-cold text-ink ring-cold/50'
                    }`}
                  >
                    {player.flag}
                    {player.isHost && (
                      <Crown className="absolute -right-1.5 -top-2 h-4 w-4 text-warm drop-shadow" aria-label="Host" />
                    )}
                    {player.ready && (
                      <span className="absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full border-2 border-ink bg-ok">
                        <Check className="h-2.5 w-2.5 text-ink" />
                      </span>
                    )}
                  </div>
                  <p className="mt-1 w-full truncate text-center text-[10px] font-semibold text-mute">
                    {player.handle}
                    {player.userId === meId ? ' · you' : ''}
                  </p>
                  <p
                    className={`text-[9px] font-semibold uppercase tracking-wider ${
                      player.ready ? 'text-ok' : 'text-warm'
                    }`}
                  >
                    {player.ready ? 'ready' : 'waiting'}
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  animate={{ opacity: [0.35, 0.7, 0.35], scale: [1, 1.05, 1] }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut', delay: i * 0.15 }}
                  className="grid h-10 w-10 place-items-center rounded-full border border-dashed border-line text-[10px] font-semibold text-mute"
                >
                  +
                </motion.div>
              )}
            </motion.div>
          )
        })}
      </div>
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
    const id = room.id
    const onHide = () => {
      void leaveOnlineRoom(id)
    }
    window.addEventListener('pagehide', onHide)
    return () => window.removeEventListener('pagehide', onHide)
  }, [room.id])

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

  const botProgressFor = (player: OnlinePlayer) => {
    const chars = engine.chars.length
    if (!chars || !racing) return 0
    const seconds = Math.max(0, (now - startsAt) / 1000)
    const cps = (Math.max(1, player.botWpm || 15) * 5) / 60
    return Math.min(1, (seconds * cps) / chars)
  }

  const pendingRivals = rivals.filter(
    (player) => !player.isBot && !resultByUser.has(player.userId),
  )
  const leadingRival = rivals.reduce((max, player) => {
    if (player.isBot) return Math.max(max, botProgressFor(player))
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
    <main className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col overflow-x-hidden px-5 py-8 sm:px-8 sm:py-10">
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
              const progress = isMe
                ? engine.progress
                : player.isBot
                  ? botProgressFor(player)
                  : result
                    ? 1
                    : (rivalProgress[player.userId]?.progress ?? 0)
              const wpm = isMe
                ? engine.live.wpm
                : player.isBot
                  ? Math.max(1, player.botWpm || 15)
                  : result
                    ? result.wpm
                    : (rivalProgress[player.userId]?.wpm ?? 0)
              return (
                <RaceTrack
                  key={player.userId}
                  label={`${player.handle}${
                    isMe ? ' · you' : player.isBot ? ` · bot ${player.botWpm} WPM` : player.isHost ? ' · host' : ''
                  }`}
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
  const won = winner?.userId === meId && !winner.isBot
  const myLast = [...allResults]
    .filter((result) => result.userId === meId && !result.isBot)
    .sort((a, b) => b.roundNo - a.roundNo)[0]
  const soundRef = useRef(false)

  useEffect(() => {
    if (soundRef.current) return
    soundRef.current = true
    if (won) playFinishSound()
    else playLoseSound()
  }, [won])

  return (
    <main className="scrollbar-elegant mx-auto flex min-h-0 w-full max-w-3xl flex-1 touch-pan-y flex-col justify-center overflow-x-hidden overflow-y-auto overscroll-contain px-5 py-10 sm:px-8">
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
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                    {player.handle}
                    {player.isBot && (
                      <span className="ml-1.5 rounded-full border border-cold/30 bg-cold/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-cold">
                        bot
                      </span>
                    )}
                  </span>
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
