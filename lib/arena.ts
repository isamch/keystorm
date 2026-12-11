'use client'

import { useEffect, useState } from 'react'

import { SESSION_EVENT } from '@/lib/session'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { normalizeRaceText, type RaceText } from '@/lib/text-corpus'
import type { RunReward } from '@/lib/types'

export type ArenaStatus = 'waiting' | 'live' | 'round_end' | 'finished' | 'cancelled'

export type ArenaEntry = {
  id: string
  handle: string
  country: string
  rating: number
  isBot: boolean
  isMe: boolean
  progress: number
  progressWpm: number
  totalScore: number
  eliminatedRound: number | null
  botWpm: number
}

export type ArenaScore = {
  entryId: string
  netWpm: number
  accuracy: number
  finishMs: number
  seconds: number
}

export type ArenaMatch = {
  id: string
  status: ArenaStatus
  round: number
  rounds: number
  roundSeconds: number
  maxPlayers: number
  minPlayers: number
  lobbySeconds: number
  roundStartsAt: string | null
  roundEndsAt: string | null
  nextRoundAt: string | null
  lobbyEndsAt: string | null
  serverNow: string
  createdAt: string
  startedAt: string | null
  finishedAt: string | null
  winnerEntry: string | null
  winnerHandle: string | null
  plan: number[]
  meEntryId: string
  isHost: boolean
  meEliminatedRound: number | null
  text: RaceText | null
  entries: ArenaEntry[]
  scores: ArenaScore[]
}

export type ArenaStats = {
  netWpm: number
  accuracy: number
  rawCpm: number
  consistency: number
  seconds: number
}

export type ArenaResponse = {
  match: ArenaMatch | null
  error: string | null
}

const STATUSES: ArenaStatus[] = ['waiting', 'live', 'round_end', 'finished', 'cancelled']

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null
}

function number(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function iso(value: unknown): string | null {
  const valueText = text(value)
  return valueText && Number.isFinite(Date.parse(valueText)) ? valueText : null
}

function normalizeEntry(value: unknown): ArenaEntry | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const id = text(row.id)
  const handle = text(row.handle)
  if (!id || !handle) return null
  const eliminated = row.eliminatedRound
  return {
    id,
    handle,
    country: text(row.country) ?? '',
    rating: Math.round(number(row.rating, 1000)),
    isBot: row.isBot === true,
    isMe: row.isMe === true,
    progress: Math.max(0, Math.round(number(row.progress, 0))),
    progressWpm: Math.max(0, Math.round(number(row.progressWpm, 0))),
    totalScore: Math.round(number(row.totalScore, 0)),
    eliminatedRound: typeof eliminated === 'number' ? eliminated : null,
    botWpm: Math.max(0, Math.round(number(row.botWpm, 0))),
  }
}

function normalizeScore(value: unknown): ArenaScore | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const entryId = text(row.entryId)
  if (!entryId) return null
  return {
    entryId,
    netWpm: number(row.netWpm, 0),
    accuracy: number(row.accuracy, 0),
    finishMs: Math.max(0, Math.round(number(row.finishMs, 0))),
    seconds: Math.max(0, number(row.seconds, 0)),
  }
}

export function normalizeArenaMatch(value: unknown): ArenaMatch | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const id = text(row.id)
  const meEntryId = text(row.meEntryId)
  if (!id || !meEntryId) return null

  const status = STATUSES.includes(row.status as ArenaStatus) ? (row.status as ArenaStatus) : 'waiting'
  const entries = Array.isArray(row.entries)
    ? row.entries.map(normalizeEntry).filter((entry): entry is ArenaEntry => entry !== null)
    : []
  const scores = Array.isArray(row.scores)
    ? row.scores.map(normalizeScore).filter((score): score is ArenaScore => score !== null)
    : []
  const plan = Array.isArray(row.plan)
    ? row.plan.map((value) => Math.max(0, Math.round(number(value, 0))))
    : []
  const eliminated = row.meEliminatedRound

  return {
    id,
    status,
    round: Math.max(0, Math.round(number(row.round, 0))),
    rounds: Math.max(1, Math.round(number(row.rounds, 3))),
    roundSeconds: Math.max(10, Math.round(number(row.roundSeconds, 30))),
    maxPlayers: Math.max(2, Math.round(number(row.maxPlayers, 5))),
    minPlayers: Math.max(1, Math.round(number(row.minPlayers, 2))),
    lobbySeconds: Math.max(5, Math.round(number(row.lobbySeconds, 15))),
    roundStartsAt: iso(row.roundStartsAt),
    roundEndsAt: iso(row.roundEndsAt),
    nextRoundAt: iso(row.nextRoundAt),
    lobbyEndsAt: iso(row.lobbyEndsAt),
    serverNow: iso(row.serverNow) ?? new Date().toISOString(),
    createdAt: iso(row.createdAt) ?? new Date().toISOString(),
    startedAt: iso(row.startedAt),
    finishedAt: iso(row.finishedAt),
    winnerEntry: text(row.winnerEntry),
    winnerHandle: text(row.winnerHandle),
    plan,
    meEntryId,
    isHost: row.isHost === true,
    meEliminatedRound: typeof eliminated === 'number' ? eliminated : null,
    text: normalizeRaceText(row.text),
    entries,
    scores,
  }
}

function unavailable(): ArenaResponse {
  return { match: null, error: 'Online arenas need a configured backend.' }
}

function failure(error: unknown, fallback: string): ArenaResponse {
  return { match: null, error: error instanceof Error ? error.message : fallback }
}

export async function findArena(maxPlayers = 5, rounds = 3, seconds = 30): Promise<ArenaResponse> {
  if (!isSupabaseConfigured()) return unavailable()

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('find_arena', {
      p_max_players: maxPlayers,
      p_rounds: rounds,
      p_seconds: seconds,
    })
    if (error) return { match: null, error: error.message }
    const match = normalizeArenaMatch(data)
    return { match, error: match ? null : 'Could not read the arena.' }
  } catch (error) {
    return failure(error, 'Could not join the arena.')
  }
}

export async function getActiveArena(): Promise<ArenaResponse> {
  if (!isSupabaseConfigured()) return unavailable()

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('get_active_arena')
    if (error) return { match: null, error: error.message }
    const match = normalizeArenaMatch(data)
    return { match, error: null }
  } catch (error) {
    return failure(error, 'Could not check your arena.')
  }
}

export async function startArenaLobby(): Promise<ArenaResponse> {
  if (!isSupabaseConfigured()) return unavailable()

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('join_arena_lobby')
    if (error) return { match: null, error: error.message }
    const match = normalizeArenaMatch(data)
    return { match, error: match ? null : 'Could not start the arena.' }
  } catch (error) {
    return failure(error, 'Could not start the arena.')
  }
}

/** Live lobby updates for participants. Returns an unsubscribe function. */
export function subscribeArena(matchId: string, onChange: () => void): () => void {
  if (!isSupabaseConfigured()) return () => {}

  try {
    const supabase = getSupabaseBrowserClient()
    const channel = supabase
      .channel(`arena:${matchId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'battle_entries', filter: `match_id=eq.${matchId}` },
        () => onChange(),
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'battle_matches', filter: `id=eq.${matchId}` },
        () => onChange(),
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  } catch {
    return () => {}
  }
}

export async function startArena(matchId: string): Promise<ArenaResponse> {
  if (!isSupabaseConfigured()) return unavailable()

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('start_arena', { p_match_id: matchId })
    if (error) return { match: null, error: error.message }
    const match = normalizeArenaMatch(data)
    return { match, error: match ? null : 'Could not start the arena.' }
  } catch (error) {
    return failure(error, 'Could not start the arena.')
  }
}

export async function getArena(matchId: string): Promise<ArenaResponse> {
  if (!isSupabaseConfigured()) return unavailable()

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('get_arena', { p_match_id: matchId })
    if (error) return { match: null, error: error.message }
    const match = normalizeArenaMatch(data)
    return { match, error: match ? null : 'Could not read the arena.' }
  } catch (error) {
    return failure(error, 'Could not refresh the arena.')
  }
}

export async function updateArenaProgress(
  matchId: string,
  index: number,
  wpm: number,
): Promise<void> {
  if (!isSupabaseConfigured()) return

  try {
    const supabase = getSupabaseBrowserClient()
    const { error } = await supabase.rpc('update_arena_progress', {
      p_match_id: matchId,
      p_index: Math.max(0, Math.round(index)),
      p_wpm: Math.max(0, Math.min(400, Math.round(wpm))),
    })
    if (error) throw new Error(error.message)
  } catch {
    // Progress is best-effort; the next poll corrects a missed tick.
  }
}

export async function leaveArena(matchId: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false

  try {
    const supabase = getSupabaseBrowserClient()
    const { error } = await supabase.rpc('leave_arena', { p_match_id: matchId })
    return !error
  } catch {
    return false
  }
}

export async function forfeitArena(
  matchId: string,
): Promise<{ ok: true; converted: boolean } | { ok: false; error: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: 'Online arenas need a configured backend.' }

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('forfeit_arena', { p_match_id: matchId })
    if (error) return { ok: false, error: error.message }
    const payload = (data ?? {}) as { converted?: boolean }
    return { ok: true, converted: Boolean(payload.converted) }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Could not leave the arena.',
    }
  }
}

export async function awardArena(matchId: string): Promise<RunReward> {
  if (!isSupabaseConfigured()) return { awarded: false, sparks: 0, diamonds: 0 }

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('award_arena', { p_match_id: matchId })
    if (error) return { awarded: false, sparks: 0, diamonds: 0, error: error.message }

    const payload = (data ?? {}) as {
      awarded?: boolean
      sparks?: number
      diamonds?: number
      wallet?: { diamonds?: number; sparks?: number }
    }

    window.dispatchEvent(new Event(SESSION_EVENT))

    return {
      awarded: Boolean(payload.awarded),
      sparks: Number(payload.sparks ?? 0),
      diamonds: Number(payload.diamonds ?? 0),
      wallet: {
        diamonds: Math.max(0, Number(payload.wallet?.diamonds ?? 0)),
        sparks: Math.max(0, Number(payload.wallet?.sparks ?? 0)),
      },
    }
  } catch (error) {
    return {
      awarded: false,
      sparks: 0,
      diamonds: 0,
      error: error instanceof Error ? error.message : 'Could not award the arena.',
    }
  }
}

export type ArenaRpResult = {
  settled: boolean
  rp: number
  rpDelta: number
}

export async function getMyRank(): Promise<{ rp: number }> {
  if (!isSupabaseConfigured()) return { rp: 0 }

  try {
    const supabase = getSupabaseBrowserClient()
    const { data } = await supabase.rpc('get_my_rank')
    const payload = (data ?? {}) as { rp?: number }
    return { rp: Math.max(0, Math.round(Number(payload.rp ?? 0))) }
  } catch {
    return { rp: 0 }
  }
}

export type ArenaSeason = { number: number; startedAt: string | null; endedAt: string | null }

export async function getArenaSeason(): Promise<ArenaSeason> {
  if (!isSupabaseConfigured()) return { number: 1, startedAt: null, endedAt: null }

  try {
    const supabase = getSupabaseBrowserClient()
    const { data } = await supabase.rpc('get_arena_season')
    const payload = (data ?? {}) as {
      number?: number
      startedAt?: string | null
      endedAt?: string | null
    }
    return {
      number: Math.max(1, Math.round(Number(payload.number ?? 1))),
      startedAt: payload.startedAt ?? null,
      endedAt: payload.endedAt ?? null,
    }
  } catch {
    return { number: 1, startedAt: null, endedAt: null }
  }
}

export function useArenaSeason(): ArenaSeason {
  const [season, setSeason] = useState<ArenaSeason>({ number: 1, startedAt: null, endedAt: null })

  useEffect(() => {
    let active = true
    getArenaSeason().then((next) => {
      if (active) setSeason(next)
    })
    return () => {
      active = false
    }
  }, [])

  return season
}

export async function settleArenaRp(matchId: string): Promise<ArenaRpResult> {
  if (!isSupabaseConfigured()) return { settled: false, rp: 0, rpDelta: 0 }

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('settle_arena_rp', { p_match_id: matchId })
    if (error) return { settled: false, rp: 0, rpDelta: 0 }

    const payload = (data ?? {}) as { settled?: boolean; rp?: number; rpDelta?: number }
    return {
      settled: Boolean(payload.settled),
      rp: Math.max(0, Math.round(Number(payload.rp ?? 0))),
      rpDelta: Math.round(Number(payload.rpDelta ?? 0)),
    }
  } catch {
    return { settled: false, rp: 0, rpDelta: 0 }
  }
}

export async function submitArenaRound(
  matchId: string,
  stats: ArenaStats,
  finished: boolean,
): Promise<ArenaResponse> {
  if (!isSupabaseConfigured()) return unavailable()

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('submit_arena_round', {
      p_match_id: matchId,
      p_net_wpm: Math.max(0, Math.min(400, Math.round(stats.netWpm))),
      p_accuracy: Math.max(0, Math.min(100, Number(stats.accuracy.toFixed(2)))),
      p_raw_cpm: Math.max(0, Math.min(2400, Math.round(stats.rawCpm))),
      p_consistency: Math.max(0, Math.min(100, Math.round(stats.consistency))),
      p_seconds: Math.max(0, Math.min(600, Math.round(stats.seconds))),
      p_finished: finished,
    })
    if (error) return { match: null, error: error.message }
    const match = normalizeArenaMatch(data)
    return { match, error: match ? null : 'Could not read the arena result.' }
  } catch (error) {
    return failure(error, 'Could not submit your round.')
  }
}
