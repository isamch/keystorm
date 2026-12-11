'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Globe2, KeyRound, Lock, Plus, Users } from 'lucide-react'

import { AccountGate } from '@/components/auth/account-gate'
import { AppFrame } from '@/components/AppFrame'
import { useSession } from '@/lib/session'
import { playJoinSound } from '@/lib/sound'
import {
  CATEGORY_LABELS,
  type Room,
  type RoomCategory,
  createRoom,
  joinRoom,
  loadRooms,
  useGameSettings,
} from '@/lib/game'

export function RoomsBrowser() {
  const router = useRouter()
  const { session, ready } = useSession()
  const { settings } = useGameSettings()
  const [rooms, setRooms] = useState<Room[]>([])
  const [visibility, setVisibility] = useState<'public' | 'private'>('public')
  const [category, setCategory] = useState<RoomCategory>('mixed')
  const [joinCode, setJoinCode] = useState('')
  const [joinSecret, setJoinSecret] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setRooms(loadRooms())
    setVisibility(settings.roomDefaultVisibility)
  }, [settings.roomDefaultVisibility])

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
            title="Rooms need an account"
            description="Custom lobbies let real people race together. Create a free account or log in to host a room, join a friend, or share a private code."
            next="/play/rooms"
          />
        </main>
      </AppFrame>
    )
  }

  const refresh = () => setRooms(loadRooms())

  const onCreate = () => {
    const result = createRoom({ visibility, category })
    if (!result.ok) {
      setError(result.error)
      return
    }
    playJoinSound()
    router.push(`/play/rooms/${result.room.roomCode}`)
  }

  const onJoin = (code: string, secret?: string) => {
    const result = joinRoom(code, secret)
    if (!result.ok) {
      setError(result.error)
      return
    }
    playJoinSound()
    router.push(`/play/rooms/${result.room.roomCode}`)
  }

  const publicRooms = rooms.filter((room) => room.visibility === 'public')

  return (
    <AppFrame active="rooms">
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
          <div className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-warm">Custom lobbies</p>
              <h1 className="mt-2 text-4xl font-black tracking-tight">Rooms</h1>
              <p className="mt-2 max-w-xl text-sm text-mute">
                Up to {settings.roomMaxPlayers} players. Host can start with as few as{' '}
                {settings.roomMinPlayers}. Every room has a 6-digit Room ID.
              </p>
            </div>
          </div>

          {error && (
            <p className="mt-4 rounded-lg border border-err/30 bg-err/10 px-4 py-3 text-sm text-err">{error}</p>
          )}

          <div className="mt-6 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
            <section className="rounded-xl border border-line bg-panel/70 p-5">
              <div className="flex items-center gap-2">
                <Plus className="h-4 w-4 text-warm" />
                <h2 className="text-lg font-bold tracking-tight">Create a room</h2>
              </div>
              <p className="mt-1 text-xs text-mute">Public rooms are listed. Private rooms need the ID + code.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setVisibility('public')}
                  className={`rounded-lg border px-3 py-3 text-left transition-colors ${
                    visibility === 'public' ? 'border-warm/60 bg-warm/10' : 'border-line bg-ink/40 hover:border-fg/20'
                  }`}
                >
                  <Globe2 className="h-4 w-4 text-warm" />
                  <p className="mt-2 text-sm font-semibold">Public</p>
                  <p className="mt-0.5 text-xs text-mute">Listed in Rooms</p>
                </button>
                <button
                  type="button"
                  onClick={() => setVisibility('private')}
                  className={`rounded-lg border px-3 py-3 text-left transition-colors ${
                    visibility === 'private' ? 'border-cold/60 bg-cold/10' : 'border-line bg-ink/40 hover:border-fg/20'
                  }`}
                >
                  <Lock className="h-4 w-4 text-cold" />
                  <p className="mt-2 text-sm font-semibold">Private</p>
                  <p className="mt-0.5 text-xs text-mute">Hidden · ID + code</p>
                </button>
              </div>
              <label className="mt-4 block">
                <span className="text-xs font-semibold uppercase tracking-wider text-mute">Text category</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as RoomCategory)}
                  className="mt-1.5 w-full rounded-lg border border-line bg-ink px-3 py-2 text-sm text-fg outline-none focus:border-warm/60"
                >
                  {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={onCreate}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-warm px-4 py-2.5 text-sm font-bold text-warm-ink hover:opacity-90"
              >
                Create room
                <ArrowRight className="h-4 w-4" />
              </button>
            </section>

            <section className="rounded-xl border border-line bg-panel/70 p-5">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-cold" />
                <h2 className="text-lg font-bold tracking-tight">Join a room</h2>
              </div>
              <p className="mt-1 text-xs text-mute">Enter the 6-digit Room ID. Private rooms also need the code.</p>
              <div className="mt-4 space-y-3">
                <input
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  inputMode="numeric"
                  placeholder="Room ID · 482913"
                  className="tabular w-full rounded-lg border border-line bg-ink px-3 py-2.5 font-mono text-lg tracking-[0.2em] text-fg outline-none placeholder:text-faint focus:border-warm/60"
                />
                <input
                  value={joinSecret}
                  onChange={(e) => setJoinSecret(e.target.value.toUpperCase().slice(0, 6))}
                  placeholder="Private code (optional)"
                  className="w-full rounded-lg border border-line bg-ink px-3 py-2.5 font-mono text-sm tracking-[0.2em] text-fg outline-none placeholder:text-faint focus:border-warm/60"
                />
                <button
                  type="button"
                  onClick={() => onJoin(joinCode, joinSecret || undefined)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-cold/40 bg-cold/10 px-4 py-2.5 text-sm font-bold text-cold hover:bg-cold/15"
                >
                  Join by Room ID
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </section>
          </div>

          <div className="mt-8 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold tracking-tight">Public rooms</h2>
              <p className="mt-1 text-xs text-mute">Private rooms are not listed.</p>
            </div>
            <button type="button" onClick={refresh} className="text-xs font-semibold text-mute hover:text-fg">
              Refresh
            </button>
          </div>

          <div className="mt-3 grid gap-3">
            {publicRooms.length === 0 && (
              <p className="rounded-xl border border-line bg-panel/50 px-4 py-8 text-center text-sm text-mute">
                No public rooms yet. Create one.
              </p>
            )}
            {publicRooms.map((room) => (
              <div
                key={room.roomCode}
                className="flex flex-col gap-3 rounded-xl border border-line bg-panel/70 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-lg font-bold tracking-wider text-fg">{room.roomCode}</span>
                    <span className="rounded-full border border-line px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-mute">
                      {CATEGORY_LABELS[room.category]}
                    </span>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mute">
                    <span>Host {room.hostHandle}</span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {room.players.length}/{room.maxPlayers}
                    </span>
                    <span>{room.rounds} rounds</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onJoin(room.roomCode)}
                  disabled={room.players.length >= room.maxPlayers || room.status !== 'waiting'}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-warm px-4 py-2 text-sm font-bold text-warm-ink hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Join
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </main>
    </AppFrame>
  )
}
