'use client'

import type { RealtimeChannel } from '@supabase/supabase-js'

import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import type { RoomCategory } from '@/lib/game'

export type OnlineRoomStatus = 'waiting' | 'live' | 'finished'
export type OnlineVisibility = 'public' | 'private'

export type OnlineRoom = {
  id: string
  code: string
  hostId: string
  hostHandle: string | null
  visibility: OnlineVisibility
  maxPlayers: number
  rounds: number
  category: RoomCategory
  status: OnlineRoomStatus
  currentRound: number
  roundSeconds: number
  ringAt: string | null
  createdAt: string
  startedAt: string | null
  finishedAt: string | null
  playerCount: number
}

export type OnlinePlayer = {
  userId: string
  handle: string
  flag: string
  ready: boolean
  isHost: boolean
  isBot: boolean
  botWpm: number
  totalScore: number
  joinedAt: string
}

export type OnlineRound = {
  roundNo: number
  body: string
  startsAt: string
  endsAt: string
  status: 'live' | 'done'
}

export type OnlineResult = {
  roundNo: number
  userId: string
  wpm: number
  accuracy: number
  mistakes: number
  seconds: number
  score: number
  isBot: boolean
}

export type OnlineStanding = {
  user_id: string
  handle: string
  flag: string
  total_score: number
  joined_at: string
}

export type OnlineRoomState = {
  room: OnlineRoom
  players: OnlinePlayer[]
  privateCode: string | null
  round: OnlineRound | null
  results: OnlineResult[]
  allResults: OnlineResult[]
}

export type OnlineRoomClosure = {
  roomId: string
  code: string
  hostHandle: string | null
  reason: string
  createdAt: string
}

type RoomRow = {
  id: string
  code: string
  host_id: string
  host_handle?: string | null
  visibility: OnlineVisibility
  max_players: number
  rounds: number
  category: RoomCategory
  status: OnlineRoomStatus
  current_round: number
  round_seconds: number
  ring_at: string | null
  created_at: string
  started_at: string | null
  finished_at: string | null
  player_count?: number
}

type PlayerRow = {
  user_id: string
  handle: string
  flag: string
  ready: boolean
  is_host: boolean
  is_bot?: boolean
  bot_wpm?: number
  total_score: number
  joined_at: string
}

type RoundRow = {
  round_no: number
  body: string
  starts_at: string
  ends_at: string
  status: 'live' | 'done'
}

type ResultRow = {
  round_no: number
  user_id: string
  wpm: number
  accuracy: number
  mistakes: number
  seconds: number
  score: number
  is_bot?: boolean
}

type ClosureRow = {
  room_id: string
  code: string
  host_handle?: string | null
  reason: string
  created_at: string
}

export type OnlineFailure = { ok: false; error: string }

export type CreateRoomInput = {
  visibility: OnlineVisibility
  category: RoomCategory
  maxPlayers?: number
  rounds?: number
  roundSeconds?: number
}

export type OnlineRoundPayload = {
  roundNo: number
  body: string
  startsAt: string
  endsAt: string
}

function mapRoom(row: RoomRow): OnlineRoom {
  return {
    id: row.id,
    code: row.code,
    hostId: row.host_id,
    hostHandle: row.host_handle ?? null,
    visibility: row.visibility,
    maxPlayers: row.max_players,
    rounds: row.rounds,
    category: row.category,
    status: row.status,
    currentRound: row.current_round,
    roundSeconds: row.round_seconds,
    ringAt: row.ring_at,
    createdAt: row.created_at,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    playerCount: row.player_count ?? 0,
  }
}

function mapPlayer(row: PlayerRow): OnlinePlayer {
  return {
    userId: row.user_id,
    handle: row.handle,
    flag: row.flag,
    ready: row.ready,
    isHost: row.is_host,
    isBot: row.is_bot === true,
    botWpm: Math.max(0, Math.round(Number(row.bot_wpm ?? 0))),
    totalScore: row.total_score,
    joinedAt: row.joined_at,
  }
}

function mapClosure(row: ClosureRow): OnlineRoomClosure {
  return {
    roomId: row.room_id,
    code: row.code,
    hostHandle: row.host_handle ?? null,
    reason: row.reason,
    createdAt: row.created_at,
  }
}

function mapRound(row: RoundRow): OnlineRound {
  return {
    roundNo: row.round_no,
    body: row.body,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status,
  }
}

function mapResult(row: ResultRow): OnlineResult {
  return {
    roundNo: row.round_no,
    userId: row.user_id,
    wpm: row.wpm,
    accuracy: Number(row.accuracy),
    mistakes: row.mistakes,
    seconds: Number(row.seconds),
    score: row.score,
    isBot: row.is_bot === true,
  }
}

function mapRoundPayload(value: unknown): OnlineRoundPayload | null {
  if (!value || typeof value !== 'object') return null
  const round = value as Partial<OnlineRoundPayload>
  if (typeof round.roundNo !== 'number' || typeof round.body !== 'string') return null
  if (typeof round.startsAt !== 'string' || typeof round.endsAt !== 'string') return null
  return {
    roundNo: round.roundNo,
    body: round.body,
    startsAt: round.startsAt,
    endsAt: round.endsAt,
  }
}

function unavailable(): OnlineFailure {
  return { ok: false, error: 'Online rooms need a Supabase project.' }
}

export async function fetchPublicRooms(): Promise<{ rooms: OnlineRoom[]; error: string | null }> {
  if (!isSupabaseConfigured()) return { rooms: [], error: null }

  const supabase = getSupabaseBrowserClient()
  await supabase.rpc('cleanup_stale_rooms')
  const { data, error } = await supabase
    .from('room_summaries')
    .select('*')
    .eq('visibility', 'public')
    .eq('stale', false)
    .in('status', ['waiting', 'live'])
    .order('created_at', { ascending: false })
    .limit(50)

  if (error) return { rooms: [], error: error.message }
  return { rooms: ((data ?? []) as RoomRow[]).map(mapRoom), error: null }
}

export async function heartbeatOnlineRoom(roomId: string): Promise<void> {
  if (!isSupabaseConfigured()) return

  const supabase = getSupabaseBrowserClient()
  await supabase.rpc('room_heartbeat', { p_room_id: roomId })
}

export async function fetchOnlineRoom(
  code: string,
): Promise<{ state: OnlineRoomState | null; closure: OnlineRoomClosure | null; error: string | null }> {
  if (!isSupabaseConfigured()) return { state: null, closure: null, error: null }

  const supabase = getSupabaseBrowserClient()
  const { data: roomRow, error: roomError } = await supabase
    .from('room_summaries')
    .select('*')
    .eq('code', code.trim())
    .maybeSingle()

  if (roomError) return { state: null, closure: null, error: roomError.message }
  if (!roomRow) {
    const { data: closureRow } = await supabase
      .from('room_closures')
      .select('*')
      .eq('code', code.trim())
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    return {
      state: null,
      closure: closureRow ? mapClosure(closureRow as ClosureRow) : null,
      error: null,
    }
  }

  const room = mapRoom(roomRow as RoomRow)

  const [playersRes, roundRes, resultsRes, botResultsRes, secretRes] = await Promise.all([
    supabase.from('room_players').select('*').eq('room_id', room.id).order('joined_at', { ascending: true }),
    supabase
      .from('room_rounds')
      .select('*')
      .eq('room_id', room.id)
      .eq('round_no', room.currentRound)
      .maybeSingle(),
    supabase.from('room_results').select('*').eq('room_id', room.id),
    supabase.from('room_bot_results').select('*').eq('room_id', room.id),
    supabase.from('room_secrets').select('private_code').eq('room_id', room.id).maybeSingle(),
  ])

  if (playersRes.error) return { state: null, closure: null, error: playersRes.error.message }
  if (roundRes.error) return { state: null, closure: null, error: roundRes.error.message }
  if (resultsRes.error) return { state: null, closure: null, error: resultsRes.error.message }
  if (botResultsRes.error) return { state: null, closure: null, error: botResultsRes.error.message }

  const players = ((playersRes.data ?? []) as PlayerRow[]).map(mapPlayer)
  const allResults = [
    ...((resultsRes.data ?? []) as ResultRow[]).map(mapResult),
    ...((botResultsRes.data ?? []) as ResultRow[]).map((row) =>
      mapResult({ ...row, is_bot: true }),
    ),
  ]
  const round = roundRes.data ? mapRound(roundRes.data as RoundRow) : null
  const results = round ? allResults.filter((result) => result.roundNo === round.roundNo) : []
  const privateCode = secretRes.data
    ? ((secretRes.data as { private_code: string }).private_code ?? null)
    : null

  return {
    state: { room, players, privateCode, round, results, allResults },
    closure: null,
    error: null,
  }
}

export async function createOnlineRoom(
  input: CreateRoomInput,
): Promise<{ ok: true; roomId: string; code: string; privateCode: string | null } | OnlineFailure> {
  if (!isSupabaseConfigured()) return unavailable()

  const supabase = getSupabaseBrowserClient()
  const { data, error } = await supabase.rpc('create_room', {
    p_visibility: input.visibility,
    p_category: input.category,
    p_max_players: input.maxPlayers ?? 8,
    p_rounds: input.rounds ?? 3,
    p_round_seconds: input.roundSeconds ?? 30,
  })

  if (error) return { ok: false, error: error.message }

  const payload = (data ?? {}) as {
    ok?: boolean
    roomId?: string
    code?: string
    privateCode?: string | null
  }

  if (!payload.roomId || !payload.code) {
    return { ok: false, error: 'The room could not be created.' }
  }

  return {
    ok: true,
    roomId: payload.roomId,
    code: payload.code,
    privateCode: payload.privateCode ?? null,
  }
}

export async function joinOnlineRoom(
  code: string,
  secret?: string,
): Promise<{ ok: true; roomId: string; code: string; joined: boolean } | OnlineFailure> {
  if (!isSupabaseConfigured()) return unavailable()

  const supabase = getSupabaseBrowserClient()
  const { data, error } = await supabase.rpc('join_room', {
    p_code: code.trim(),
    p_secret: secret?.trim() ? secret.trim() : null,
  })

  if (error) return { ok: false, error: error.message }

  const payload = (data ?? {}) as { roomId?: string; code?: string; joined?: boolean }
  if (!payload.roomId || !payload.code) return { ok: false, error: 'Could not join this room.' }

  return { ok: true, roomId: payload.roomId, code: payload.code, joined: Boolean(payload.joined) }
}

export async function leaveOnlineRoom(roomId: string): Promise<{ ok: true } | OnlineFailure> {
  if (!isSupabaseConfigured()) return { ok: true }

  const supabase = getSupabaseBrowserClient()
  const { error } = await supabase.rpc('leave_room', { p_room_id: roomId })
  if (error) return { ok: false, error: error.message }
  return { ok: true }
}

export async function setOnlineReady(roomId: string, ready: boolean): Promise<{ ok: true } | OnlineFailure> {
  if (!isSupabaseConfigured()) return { ok: true }

  const supabase = getSupabaseBrowserClient()
  const { error } = await supabase.rpc('set_ready', { p_room_id: roomId, p_ready: ready })
  if (error) return { ok: false, error: error.message }
  return { ok: true }
}

export async function kickOnlinePlayer(roomId: string, userId: string): Promise<{ ok: true } | OnlineFailure> {
  if (!isSupabaseConfigured()) return { ok: true }

  const supabase = getSupabaseBrowserClient()
  const { error } = await supabase.rpc('kick_player', { p_room_id: roomId, p_user_id: userId })
  if (error) return { ok: false, error: error.message }
  return { ok: true }
}

export async function ringOnlineRoom(roomId: string): Promise<{ ok: true; ringAt: string } | OnlineFailure> {
  if (!isSupabaseConfigured()) return { ok: true, ringAt: new Date().toISOString() }

  const supabase = getSupabaseBrowserClient()
  const { data, error } = await supabase.rpc('ring_room', { p_room_id: roomId })
  if (error) return { ok: false, error: error.message }

  const payload = (data ?? {}) as { ringAt?: string }
  return { ok: true, ringAt: payload.ringAt ?? new Date().toISOString() }
}

export async function startOnlineRoom(
  roomId: string,
): Promise<{ ok: true; round: OnlineRoundPayload | null } | OnlineFailure> {
  if (!isSupabaseConfigured()) return unavailable()

  const supabase = getSupabaseBrowserClient()
  const { data, error } = await supabase.rpc('start_room', { p_room_id: roomId })
  if (error) return { ok: false, error: error.message }

  const payload = (data ?? {}) as { round?: unknown }
  return { ok: true, round: mapRoundPayload(payload.round) }
}

export type SubmitRoomResultInput = {
  roomId: string
  roundNo: number
  wpm: number
  accuracy: number
  mistakes: number
  seconds: number
}

export async function submitOnlineResult(
  input: SubmitRoomResultInput,
): Promise<{ ok: true; inserted: boolean; score: number; sparks: number } | OnlineFailure> {
  if (!isSupabaseConfigured()) return unavailable()

  const supabase = getSupabaseBrowserClient()
  const { data, error } = await supabase.rpc('submit_room_result', {
    p_room_id: input.roomId,
    p_round_no: input.roundNo,
    p_wpm: Math.max(0, Math.round(input.wpm)),
    p_accuracy: Math.max(0, Math.min(100, Number(input.accuracy.toFixed(2)))),
    p_mistakes: Math.max(0, Math.round(input.mistakes)),
    p_seconds: Math.max(0.5, Number(input.seconds.toFixed(1))),
  })

  if (error) return { ok: false, error: error.message }

  const payload = (data ?? {}) as { inserted?: boolean; score?: number; sparks?: number }
  return {
    ok: true,
    inserted: Boolean(payload.inserted),
    score: Number(payload.score ?? 0),
    sparks: Math.max(0, Number(payload.sparks ?? 0)),
  }
}

export async function advanceOnlineRoom(
  roomId: string,
  roundNo: number,
): Promise<
  | { ok: true; advanced: boolean; finished: boolean; round: OnlineRoundPayload | null; standings: OnlineStanding[] }
  | OnlineFailure
> {
  if (!isSupabaseConfigured()) return { ok: true, advanced: false, finished: false, round: null, standings: [] }

  const supabase = getSupabaseBrowserClient()
  const { data, error } = await supabase.rpc('advance_room', {
    p_room_id: roomId,
    p_round_no: roundNo,
  })

  if (error) return { ok: false, error: error.message }

  const payload = (data ?? {}) as {
    advanced?: boolean
    finished?: boolean
    round?: unknown
    standings?: OnlineStanding[]
  }

  return {
    ok: true,
    advanced: Boolean(payload.advanced),
    finished: Boolean(payload.finished),
    round: mapRoundPayload(payload.round),
    standings: Array.isArray(payload.standings) ? payload.standings : [],
  }
}

/** Realtime refresh for one room. Returns an unsubscribe function. */
export function subscribeOnlineRoom(roomId: string, onChange: () => void) {
  if (!isSupabaseConfigured()) return () => {}

  const supabase = getSupabaseBrowserClient()
  const channel = supabase
    .channel(`room-state:${roomId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
      onChange,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'room_players', filter: `room_id=eq.${roomId}` },
      onChange,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'room_rounds', filter: `room_id=eq.${roomId}` },
      onChange,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'room_results', filter: `room_id=eq.${roomId}` },
      onChange,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'room_bot_results', filter: `room_id=eq.${roomId}` },
      onChange,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'room_closures', filter: `room_id=eq.${roomId}` },
      onChange,
    )
    .subscribe()

  return () => {
    void supabase.removeChannel(channel)
  }
}

/** Realtime refresh for the public room list. */
export function subscribeRoomLobby(onChange: () => void) {
  if (!isSupabaseConfigured()) return () => {}

  const supabase = getSupabaseBrowserClient()
  const channel = supabase
    .channel('room-lobby')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'room_players' }, onChange)
    .subscribe()

  return () => {
    void supabase.removeChannel(channel)
  }
}

/** Broadcast channel used for lightweight rival progress during a round. */
export function roomProgressChannel(roomId: string, roundNo: number) {
  if (!isSupabaseConfigured()) return null
  const supabase = getSupabaseBrowserClient()
  return supabase.channel(`room-progress:${roomId}:${roundNo}`, {
    config: { broadcast: { self: false } },
  })
}

export function removeRoomProgressChannel(channel: RealtimeChannel) {
  if (!isSupabaseConfigured()) return
  const supabase = getSupabaseBrowserClient()
  void supabase.removeChannel(channel)
}
