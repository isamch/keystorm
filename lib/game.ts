'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'

import { ME } from './mock-data'

export type RoomVisibility = 'public' | 'private'
export type RoomStatus = 'waiting' | 'live' | 'finished'
export type RoomCategory = 'mixed' | 'code' | 'prose' | 'science' | 'history' | 'quotes'

export type RoomPlayer = {
  handle: string
  flag: string
  ready: boolean
  host: boolean
  me?: boolean
  wpm?: number
}

export type Room = {
  id?: string
  roomCode: string
  visibility: RoomVisibility
  privateCode?: string
  hostHandle: string
  players: RoomPlayer[]
  maxPlayers: number
  rounds: number
  category: RoomCategory
  status: RoomStatus
  createdAt: number
  ringAt?: number
}

export type GameSettings = {
  brDefaultPlayers: number
  brMinPlayers: number
  brMaxPlayers: number
  brRounds: number
  brRoundSeconds: number
  duelDefaultSeconds: number
  duelBotFallback: boolean
  dailyAttempts: number
  dailyCategory: RoomCategory
  roomMinPlayers: number
  roomMaxPlayers: number
  roomRounds: number
  roomDefaultVisibility: RoomVisibility
  roomCodeLength: number
  roomIdleMinutes: number
  practiceDefaultSeconds: number
  practiceDefaultWords: number
  practiceCustomText: boolean
  practiceCodeMode: boolean
  googleAuthEnabled: boolean
  emailAuthEnabled: boolean
  requireEmailVerification: boolean
  guestPracticeEnabled: boolean
  guestDuelEnabled: boolean
  maintenanceMode: boolean
  blogEnabled: boolean
  sparksPerRace: number
  dailyDiamonds: number
  maintenanceMessage: string
  flags: {
    arena: boolean
    rooms: boolean
    store: boolean
    ranked: boolean
    duel: boolean
    daily: boolean
    practice: boolean
    blog: boolean
    tournaments: boolean
  }
}

export type AdminLog = {
  id: string
  key: string
  before: GameSettings | null
  after: GameSettings
  at: number
}

export const DEFAULT_SETTINGS: GameSettings = {
  brDefaultPlayers: 5,
  brMinPlayers: 2,
  brMaxPlayers: 100,
  brRounds: 3,
  brRoundSeconds: 30,
  duelDefaultSeconds: 60,
  duelBotFallback: true,
  dailyAttempts: 3,
  dailyCategory: 'mixed',
  roomMinPlayers: 2,
  roomMaxPlayers: 8,
  roomRounds: 3,
  roomDefaultVisibility: 'public',
  roomCodeLength: 6,
  roomIdleMinutes: 30,
  practiceDefaultSeconds: 60,
  practiceDefaultWords: 25,
  practiceCustomText: true,
  practiceCodeMode: true,
  googleAuthEnabled: true,
  emailAuthEnabled: true,
  requireEmailVerification: true,
  guestPracticeEnabled: true,
  guestDuelEnabled: true,
  maintenanceMode: false,
  blogEnabled: true,
  sparksPerRace: 12,
  dailyDiamonds: 2,
  maintenanceMessage: 'Keystorm is getting a quick tune-up. Back in a few minutes.',
  flags: {
    arena: true,
    rooms: true,
    store: true,
    ranked: false,
    duel: true,
    daily: true,
    practice: true,
    blog: true,
    tournaments: true,
  },
}

export const CATEGORY_LABELS: Record<RoomCategory, string> = {
  mixed: 'Mixed',
  code: 'Code',
  prose: 'Prose',
  science: 'Science',
  history: 'History',
  quotes: 'Quotes',
}

export const ARENA_TEXTS = [
  'the storm does not ask if you are ready. it arrives, it moves fast, and it rewards the hands that stay calm and the eyes that stay on the next word, not the last one.',
  'a good race is not won by typing faster than your hands can think. it is won by breathing, by looking one word ahead, and by letting accuracy carry the speed.',
  'const pace = (correct, seconds) => Math.round(correct / (seconds / 60) / 5); // speed is a result, not a command',
]

const SETTINGS_KEY = 'keystorm:game-settings:v1'
const SETTINGS_DRAFT_KEY = 'keystorm:game-settings-draft:v1'
const ROOMS_KEY = 'keystorm:rooms:v1'
const LOG_KEY = 'keystorm:admin-log:v1'

function cloneSettings(settings: GameSettings): GameSettings {
  return { ...settings, flags: { ...settings.flags } }
}

function readJson<T>(key: string): T | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {}
}

function removeJson(key: string) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(key)
  } catch {}
}

function normalizeSettings(settings: GameSettings): GameSettings {
  return {
    ...settings,
    brRoundSeconds: Math.max(15, Math.min(120, Math.round(settings.brRoundSeconds))),
    flags: { ...settings.flags },
  }
}

export function loadSettings(): GameSettings {
  const saved = readJson<Partial<GameSettings>>(SETTINGS_KEY)
  if (!saved) return cloneSettings(DEFAULT_SETTINGS)
  return normalizeSettings({
    ...DEFAULT_SETTINGS,
    ...saved,
    flags: { ...DEFAULT_SETTINGS.flags, ...(saved.flags ?? {}) },
  })
}

export function saveSettings(settings: GameSettings) {
  writeJson(SETTINGS_KEY, normalizeSettings(settings))
}

export function loadSettingsDraft(): GameSettings | null {
  const saved = readJson<Partial<GameSettings>>(SETTINGS_DRAFT_KEY)
  if (!saved) return null
  return cloneSettings({
    ...DEFAULT_SETTINGS,
    ...saved,
    flags: { ...DEFAULT_SETTINGS.flags, ...(saved.flags ?? {}) },
  })
}

export function saveSettingsDraft(settings: GameSettings) {
  writeJson(SETTINGS_DRAFT_KEY, settings)
}

export function clearSettingsDraft() {
  removeJson(SETTINGS_DRAFT_KEY)
}

export function resetStoredSettings() {
  writeJson(SETTINGS_KEY, DEFAULT_SETTINGS)
}

export async function fetchServerGameSettings(): Promise<{
  settings: Partial<GameSettings> | null
  error: string | null
}> {
  if (!isSupabaseConfigured()) return { settings: null, error: null }

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('get_game_settings')
    if (error) return { settings: null, error: error.message }

    const value = data as unknown
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return { settings: null, error: 'Settings response was empty' }
    }
    return { settings: value as Partial<GameSettings>, error: null }
  } catch (err) {
    return {
      settings: null,
      error: err instanceof Error ? err.message : 'Could not load settings',
    }
  }
}

export async function saveServerGameSettings(settings: GameSettings): Promise<{
  ok: boolean
  error: string | null
}> {
  if (!isSupabaseConfigured()) return { ok: true, error: null }

  try {
    const supabase = getSupabaseBrowserClient()
    const { error } = await supabase.rpc('update_game_settings', { p_data: settings })
    if (error) return { ok: false, error: error.message }
    return { ok: true, error: null }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not save settings',
    }
  }
}

export function useGameSettings() {
  const [settings, setSettings] = useState<GameSettings>(() => cloneSettings(DEFAULT_SETTINGS))
  const settingsRef = useRef<GameSettings>(settings)

  const apply = useCallback((next: GameSettings) => {
    settingsRef.current = next
    setSettings(next)
  }, [])

  useEffect(() => {
    apply(loadSettings())
    if (!isSupabaseConfigured()) return

    let active = true
    void fetchServerGameSettings().then((result) => {
      if (!active || !result.settings) return
      const merged = cloneSettings({
        ...DEFAULT_SETTINGS,
        ...result.settings,
        flags: { ...DEFAULT_SETTINGS.flags, ...(result.settings.flags ?? {}) },
      })
      saveSettings(merged)
      apply(merged)
    })

    return () => {
      active = false
    }
  }, [apply])

  const update = useCallback(
    (patch: Partial<GameSettings>, persist = true) => {
      const next = cloneSettings({
        ...settingsRef.current,
        ...patch,
        flags: { ...settingsRef.current.flags, ...(patch.flags ?? {}) },
      })
      saveSettings(next)
      apply(next)
      if (persist && isSupabaseConfigured()) {
        void saveServerGameSettings(next)
      }
    },
    [apply],
  )

  const reset = useCallback(
    (persist = true) => {
      resetStoredSettings()
      const next = cloneSettings(DEFAULT_SETTINGS)
      saveSettings(next)
      apply(next)
      if (persist && isSupabaseConfigured()) {
        void saveServerGameSettings(next)
      }
    },
    [apply],
  )

  return { settings, update, reset }
}

export function loadAdminLog(): AdminLog[] {
  return readJson<AdminLog[]>(LOG_KEY) ?? []
}

export function logAdminChange(before: GameSettings | null, after: GameSettings) {
  const next: AdminLog = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    key: 'game_settings',
    before,
    after,
    at: Date.now(),
  }
  const logs = [next, ...loadAdminLog()].slice(0, 20)
  writeJson(LOG_KEY, logs)
  return logs
}

function bot(handle: string, flag: string, wpm: number, ready = true): RoomPlayer {
  return { handle, flag, ready, host: false, wpm }
}

function seedRooms(): Room[] {
  const now = Date.now()
  return [
    {
      roomCode: '482913',
      visibility: 'public',
      hostHandle: 'amine.k',
      players: [
        { handle: 'amine.k', flag: 'MA', ready: true, host: true, wpm: 96 },
        bot('salma', 'MA', 82),
        bot('yassir', 'MA', 74),
      ],
      maxPlayers: 8,
      rounds: 3,
      category: 'mixed',
      status: 'waiting',
      createdAt: now - 1000 * 60 * 8,
    },
    {
      roomCode: '731204',
      visibility: 'public',
      hostHandle: 'sara.typs',
      players: [
        { handle: 'sara.typs', flag: 'EG', ready: true, host: true, wpm: 88 },
        bot('nour', 'JO', 79),
      ],
      maxPlayers: 8,
      rounds: 3,
      category: 'prose',
      status: 'waiting',
      createdAt: now - 1000 * 60 * 21,
    },
    {
      roomCode: '905117',
      visibility: 'private',
      privateCode: 'KS7X',
      hostHandle: 'drari',
      players: [
        { handle: 'drari', flag: 'MA', ready: true, host: true, wpm: 84 },
        bot('khalil', 'MA', 71),
      ],
      maxPlayers: 8,
      rounds: 3,
      category: 'code',
      status: 'waiting',
      createdAt: now - 1000 * 60 * 3,
    },
  ]
}

export function loadRooms(): Room[] {
  const saved = readJson<Room[]>(ROOMS_KEY)
  if (saved) return saved
  const seeded = seedRooms()
  writeJson(ROOMS_KEY, seeded)
  return seeded
}

function saveRooms(rooms: Room[]) {
  writeJson(ROOMS_KEY, rooms)
}

export function getRoom(roomCode: string): Room | null {
  return loadRooms().find((room) => room.roomCode === roomCode) ?? null
}

function generateRoomCode(existing: string[]): string {
  for (let i = 0; i < 40; i += 1) {
    const code = String(Math.floor(100000 + Math.random() * 900000))
    if (!existing.includes(code)) return code
  }
  return String(Date.now()).slice(-6)
}

function generatePrivateCode(length: number): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from(
    { length: Math.max(4, Math.min(6, length)) },
    () => alphabet[Math.floor(Math.random() * alphabet.length)],
  ).join('')
}

export type RoomResult = { ok: true; room: Room } | { ok: false; error: string }

export function createRoom(input: { visibility: RoomVisibility; category: RoomCategory }): RoomResult {
  const settings = loadSettings()
  const rooms = loadRooms()
  const me: RoomPlayer = { handle: ME.handle, flag: ME.flag, ready: false, host: true, me: true }
  const room: Room = {
    roomCode: generateRoomCode(rooms.map((r) => r.roomCode)),
    visibility: input.visibility,
    privateCode:
      input.visibility === 'private' ? generatePrivateCode(settings.roomCodeLength) : undefined,
    hostHandle: ME.handle,
    players: [me],
    maxPlayers: settings.roomMaxPlayers,
    rounds: settings.roomRounds,
    category: input.category,
    status: 'waiting',
    createdAt: Date.now(),
  }
  saveRooms([room, ...rooms])
  return { ok: true, room }
}

export function joinRoom(roomCode: string, code?: string): RoomResult {
  const rooms = loadRooms()
  const index = rooms.findIndex((room) => room.roomCode === roomCode.trim())
  if (index < 0) return { ok: false, error: 'Room not found. Check the 6-digit Room ID.' }
  const room = rooms[index]
  if (room.players.some((p) => p.handle === ME.handle)) return { ok: true, room }
  if (room.status !== 'waiting') return { ok: false, error: 'This room has already started.' }
  if (room.players.length >= room.maxPlayers) return { ok: false, error: 'This room is full.' }
  if (room.visibility === 'private' && room.privateCode !== (code ?? '').trim().toUpperCase()) {
    return { ok: false, error: 'Wrong private code.' }
  }
  const next: Room = {
    ...room,
    players: [...room.players, { handle: ME.handle, flag: ME.flag, ready: false, host: false, me: true }],
  }
  rooms[index] = next
  saveRooms(rooms)
  return { ok: true, room: next }
}

export function toggleReady(roomCode: string): Room | null {
  const rooms = loadRooms()
  const index = rooms.findIndex((room) => room.roomCode === roomCode)
  if (index < 0) return null
  const room = rooms[index]
  const next: Room = {
    ...room,
    players: room.players.map((p) => (p.me ? { ...p, ready: !p.ready } : p)),
  }
  rooms[index] = next
  saveRooms(rooms)
  return next
}

export function addDemoPlayer(roomCode: string): RoomResult {
  const rooms = loadRooms()
  const index = rooms.findIndex((room) => room.roomCode === roomCode)
  if (index < 0) return { ok: false, error: 'Room not found.' }
  const room = rooms[index]
  if (room.hostHandle !== ME.handle) return { ok: false, error: 'Only the host can add a demo player.' }
  if (room.players.length >= room.maxPlayers) return { ok: false, error: 'Room is full.' }
  const names = ['meryem', 'reda', 'lina', 'omar', 'chloe', 'jin', 'faris', 'safaa']
  const used = new Set(room.players.map((p) => p.handle))
  const handle = names.find((name) => !used.has(name)) ?? `guest${room.players.length + 1}`
  const next: Room = {
    ...room,
    players: [...room.players, bot(handle, 'MA', 62 + Math.floor(Math.random() * 22), false)],
  }
  rooms[index] = next
  saveRooms(rooms)
  return { ok: true, room: next }
}

export function kickRoomPlayer(roomCode: string, handle: string): RoomResult {
  const rooms = loadRooms()
  const index = rooms.findIndex((room) => room.roomCode === roomCode)
  if (index < 0) return { ok: false, error: 'Room not found.' }
  const room = rooms[index]
  if (room.hostHandle !== ME.handle) return { ok: false, error: 'Only the host can remove players.' }
  const target = room.players.find((player) => player.handle === handle)
  if (!target) return { ok: false, error: 'Player not found.' }
  if (target.host || target.me) return { ok: false, error: 'You cannot remove yourself from the room.' }
  const next: Room = { ...room, players: room.players.filter((player) => player.handle !== handle) }
  rooms[index] = next
  saveRooms(rooms)
  return { ok: true, room: next }
}

export function ringRoom(roomCode: string): RoomResult {
  const rooms = loadRooms()
  const index = rooms.findIndex((room) => room.roomCode === roomCode)
  if (index < 0) return { ok: false, error: 'Room not found.' }
  const room = rooms[index]
  if (room.hostHandle !== ME.handle) return { ok: false, error: 'Only the host can ring the room.' }
  const next: Room = { ...room, ringAt: Date.now() }
  rooms[index] = next
  saveRooms(rooms)
  return { ok: true, room: next }
}

/** Demo players “tap ready” a beat after the host rings the bell. */
export function readyDemoPlayers(roomCode: string): Room | null {
  const rooms = loadRooms()
  const index = rooms.findIndex((room) => room.roomCode === roomCode)
  if (index < 0) return null
  const room = rooms[index]
  const next: Room = {
    ...room,
    players: room.players.map((player) => (player.me ? player : { ...player, ready: true })),
  }
  rooms[index] = next
  saveRooms(rooms)
  return next
}

export function startRoom(roomCode: string): RoomResult {
  const settings = loadSettings()
  const rooms = loadRooms()
  const index = rooms.findIndex((room) => room.roomCode === roomCode)
  if (index < 0) return { ok: false, error: 'Room not found.' }
  const room = rooms[index]
  if (room.hostHandle !== ME.handle) return { ok: false, error: 'Only the host can start the room.' }
  if (room.players.length < settings.roomMinPlayers) {
    return { ok: false, error: `Add at least ${settings.roomMinPlayers} players.` }
  }
  if (room.players.some((p) => !p.ready)) return { ok: false, error: 'Everyone must be ready.' }
  const next: Room = { ...room, status: 'live' }
  rooms[index] = next
  saveRooms(rooms)
  return { ok: true, room: next }
}

export function finishRoom(roomCode: string) {
  const rooms = loadRooms()
  const index = rooms.findIndex((room) => room.roomCode === roomCode)
  if (index < 0) return
  rooms[index] = { ...rooms[index], status: 'finished' }
  saveRooms(rooms)
}

export function leaveRoom(roomCode: string) {
  const rooms = loadRooms()
  const index = rooms.findIndex((room) => room.roomCode === roomCode)
  if (index < 0) return
  const room = rooms[index]
  const players = room.players.filter((p) => !p.me)
  if (players.length === 0) {
    rooms.splice(index, 1)
  } else {
    const host = players.find((p) => p.host) ?? players[0]
    rooms[index] = {
      ...room,
      players: players.map((p) => ({ ...p, host: p.handle === host.handle })),
      hostHandle: host.handle,
    }
  }
  saveRooms(rooms)
}

export type ArenaPlayer = {
  handle: string
  flag: string
  wpm: number
  isMe?: boolean
}

export function buildArenaPlayers(settings: GameSettings): ArenaPlayer[] {
  const names = ['amine.k', 'sara.typs', 'yassir', 'nour', 'mxl', 'lina', 'reda', 'chloe']
  const count = Math.max(2, settings.brDefaultPlayers)
  return [
    { handle: ME.handle, flag: ME.flag, wpm: ME.medianWpm, isMe: true },
    ...Array.from({ length: count - 1 }, (_, i) => ({
      handle: names[i % names.length] + (i >= names.length ? `.${i}` : ''),
      flag: ['MA', 'EG', 'JO', 'FR', 'MA'][i % 5],
      wpm: 20 + (i % 2) * 5,
    })),
  ]
}

export function buildEliminationPlan(players: number, rounds: number): number[] {
  const total = Math.max(0, players - 1)
  const safeRounds = Math.max(1, rounds)
  const base = Math.floor(total / safeRounds)
  const extra = total % safeRounds
  return Array.from({ length: safeRounds }, (_, i) => base + (i < extra ? 1 : 0))
}

export function scoreFor(player: ArenaPlayer, round: number): number {
  if (player.isMe) return 0
  return player.wpm + ((player.handle.length * 3 + round * 11) % 9) - 4
}

/** Seconds a racer at `wpm` needs to clear `chars` characters. */
export function finishSecondsFor(wpm: number, chars: number): number {
  const cps = (Math.max(1, wpm) * 5) / 60
  return chars / cps
}

/** Milliseconds until a racer finishes, given chars already typed. */
export function finishMsFor(wpm: number, chars: number, typedChars = 0, capMs = 5000): number {
  const remaining = Math.max(0, chars - typedChars)
  const ms = Math.round(finishSecondsFor(wpm, remaining) * 1000)
  return Math.min(capMs, ms)
}
