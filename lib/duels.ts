'use client'

import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { normalizeRaceText, type RaceText, type TextCategory } from '@/lib/text-corpus'
import type { Lang } from '@/lib/types'

export type DuelStatus = 'waiting' | 'live' | 'finished' | 'cancelled'
export type DuelRole = 'host' | 'guest'

export type DuelPlayer = {
  id: string
  handle: string
  country: string
  rating: number
}

export type DuelSideResult = {
  wpm: number
  accuracy: number
  seconds: number
  netCpm: number
  rawCpm: number
  consistency: number
  mistakes: number
  finished: boolean
}

export type DuelMyResult = DuelSideResult & {
  runId: string
  ratingDelta: number
}

export type DuelProgress = {
  index: number
  wpm: number
  at: string | null
}

export type DuelMatch = {
  id: string
  code: string
  status: DuelStatus
  duration: number
  lang: Lang
  category: TextCategory | null
  rated: boolean
  startsAt: string | null
  endsAt: string | null
  serverNow: string
  createdAt: string
  finishedAt: string | null
  winnerId: string | null
  role: DuelRole
  text: RaceText
  me: DuelPlayer
  opponent: DuelPlayer | null
  hostResult: DuelSideResult | null
  guestResult: DuelSideResult | null
  myResult: DuelMyResult | null
  opponentResult: DuelSideResult | null
  myProgress: DuelProgress | null
  opponentProgress: DuelProgress | null
  myRunId: string | null
}

export type DuelStats = {
  wpm: number
  netCpm: number
  rawCpm: number
  accuracy: number
  consistency: number
  seconds: number
  mistakes?: number
}

export type DuelResponse = {
  match: DuelMatch | null
  error: string | null
}

const LANGS: Lang[] = ['en', 'ar', 'fr', 'arabizi', 'es', 'zgh']
const CATEGORIES: TextCategory[] = ['common', 'prose', 'code', 'science', 'history', 'quotes']
const STATUSES: DuelStatus[] = ['waiting', 'live', 'finished', 'cancelled']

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

function normalizePlayer(value: unknown): DuelPlayer | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const id = text(row.id)
  const handle = text(row.handle)
  if (!id || !handle) return null
  return {
    id,
    handle,
    country: text(row.country) ?? '',
    rating: Math.round(number(row.rating, 1000)),
  }
}

function normalizeSideResult(value: unknown): DuelSideResult | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  return {
    wpm: Math.round(number(row.wpm, 0)),
    accuracy: number(row.accuracy, 0),
    seconds: number(row.seconds, 0),
    netCpm: Math.round(number(row.netCpm, 0)),
    rawCpm: Math.round(number(row.rawCpm, 0)),
    consistency: Math.round(number(row.consistency, 0)),
    mistakes: Math.round(number(row.mistakes, -1)),
    finished: row.finished === true,
  }
}

function normalizeProgress(value: unknown): DuelProgress | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  return {
    index: Math.max(0, Math.round(number(row.index, 0))),
    wpm: Math.max(0, Math.round(number(row.wpm, 0))),
    at: iso(row.at),
  }
}

function normalizeMyResult(value: unknown): DuelMyResult | null {
  const side = normalizeSideResult(value)
  if (!side) return null
  const row = value as Record<string, unknown>
  return {
    ...side,
    runId: text(row.runId) ?? '',
    ratingDelta: Math.round(number(row.ratingDelta, 0)),
  }
}

export function normalizeDuelMatch(value: unknown): DuelMatch | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const id = text(row.id)
  const code = text(row.code)
  const me = normalizePlayer(row.me)
  const raceText = normalizeRaceText(row.text)
  if (!id || !code || !me || !raceText) return null

  const status = STATUSES.includes(row.status as DuelStatus) ? (row.status as DuelStatus) : 'waiting'
  const lang = LANGS.includes(row.lang as Lang) ? (row.lang as Lang) : 'en'
  const category = CATEGORIES.includes(row.category as TextCategory)
    ? (row.category as TextCategory)
    : null

  return {
    id,
    code,
    status,
    duration: Math.round(number(row.duration, 60)),
    lang,
    category,
    rated: row.rated === true,
    startsAt: iso(row.startsAt),
    endsAt: iso(row.endsAt),
    serverNow: iso(row.serverNow) ?? new Date().toISOString(),
    createdAt: iso(row.createdAt) ?? new Date().toISOString(),
    finishedAt: iso(row.finishedAt),
    winnerId: text(row.winnerId),
    role: row.role === 'guest' ? 'guest' : 'host',
    text: raceText,
    me,
    opponent: normalizePlayer(row.opponent),
    hostResult: normalizeSideResult(row.hostResult),
    guestResult: normalizeSideResult(row.guestResult),
    myResult: normalizeMyResult(row.myResult),
    opponentResult: normalizeSideResult(row.opponentResult),
    myProgress: normalizeProgress(row.myProgress),
    opponentProgress: normalizeProgress(row.opponentProgress),
    myRunId: text(row.myRunId),
  }
}

export function divisionFor(rating: number) {
  if (rating >= 2400) return 'Grandmaster'
  if (rating >= 2050) return 'Master'
  if (rating >= 1900) return 'Diamond I'
  if (rating >= 1750) return 'Diamond II'
  if (rating >= 1600) return 'Diamond III'
  if (rating >= 1400) return 'Platinum'
  if (rating >= 1200) return 'Gold'
  if (rating >= 900) return 'Silver'
  return 'Bronze'
}

function unavailable(): DuelResponse {
  return { match: null, error: 'Online duels need a configured backend.' }
}

function failure(error: unknown, fallback: string): DuelResponse {
  return { match: null, error: error instanceof Error ? error.message : fallback }
}

export async function findDuel(
  duration: number,
  lang: Lang,
  category: TextCategory | null = null,
  rated = true,
): Promise<DuelResponse> {
  if (!isSupabaseConfigured()) return unavailable()

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('find_duel', {
      p_duration: duration,
      p_lang: lang,
      p_category: category,
      p_rated: rated,
    })
    if (error) return { match: null, error: error.message }
    const match = normalizeDuelMatch(data)
    return { match, error: match ? null : 'Could not read the duel.' }
  } catch (error) {
    return failure(error, 'Could not find a duel.')
  }
}

export async function createDuelChallenge(
  handle: string,
  duration = 60,
  lang: Lang = 'en',
): Promise<DuelResponse> {
  if (!isSupabaseConfigured()) return unavailable()

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('create_duel_challenge', {
      p_handle: handle,
      p_duration: duration,
      p_lang: lang,
    })
    if (error) return { match: null, error: error.message }
    const match = normalizeDuelMatch(data)
    return { match, error: match ? null : 'Could not read the challenge.' }
  } catch (error) {
    return failure(error, 'Could not send this challenge.')
  }
}

export async function joinDuel(code: string): Promise<DuelResponse> {
  if (!isSupabaseConfigured()) return unavailable()

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('join_duel', { p_code: code.trim() })
    if (error) return { match: null, error: error.message }
    const match = normalizeDuelMatch(data)
    return { match, error: match ? null : 'Could not read the duel.' }
  } catch (error) {
    return failure(error, 'Could not join this duel.')
  }
}

export async function getDuel(matchId: string): Promise<DuelResponse> {
  if (!isSupabaseConfigured()) return unavailable()

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('get_duel', { p_match_id: matchId })
    if (error) return { match: null, error: error.message }
    const match = normalizeDuelMatch(data)
    return { match, error: match ? null : 'Could not read the duel.' }
  } catch (error) {
    return failure(error, 'Could not refresh the duel.')
  }
}

export async function submitDuelResult(
  matchId: string,
  stats: DuelStats,
): Promise<DuelResponse> {
  if (!isSupabaseConfigured()) return unavailable()

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('submit_duel_result', {
      p_match_id: matchId,
      p_wpm: Math.max(0, Math.min(400, Math.round(stats.wpm))),
      p_net_cpm: Math.max(0, Math.min(2000, Math.round(stats.netCpm))),
      p_raw_cpm: Math.max(0, Math.min(2400, Math.round(stats.rawCpm))),
      p_accuracy: Math.max(0, Math.min(100, Number(stats.accuracy.toFixed(2)))),
      p_consistency: Math.max(0, Math.min(100, Math.round(stats.consistency))),
      p_seconds: Math.max(0, Math.min(600, Math.round(stats.seconds))),
      p_mistakes: Math.max(0, Math.min(100000, Math.round(stats.mistakes ?? 0))),
    })
    if (error) return { match: null, error: error.message }
    const match = normalizeDuelMatch(data)
    return { match, error: match ? null : 'Could not read the duel result.' }
  } catch (error) {
    return failure(error, 'Could not submit your run.')
  }
}

export async function cancelDuel(matchId: string): Promise<DuelResponse> {
  if (!isSupabaseConfigured()) return unavailable()

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('cancel_duel', { p_match_id: matchId })
    if (error) return { match: null, error: error.message }
    const match = normalizeDuelMatch(data)
    return { match, error: match ? null : 'Could not read the duel.' }
  } catch (error) {
    return failure(error, 'Could not cancel the duel.')
  }
}

export async function updateDuelProgress(
  matchId: string,
  index: number,
  wpm: number,
): Promise<void> {
  if (!isSupabaseConfigured()) return

  try {
    const supabase = getSupabaseBrowserClient()
    const { error } = await supabase.rpc('update_duel_progress', {
      p_match_id: matchId,
      p_index: Math.max(0, Math.round(index)),
      p_wpm: Math.max(0, Math.min(400, Math.round(wpm))),
    })
    if (error) throw new Error(error.message)
  } catch {
    // Progress is best-effort; the next poll corrects a missed tick.
  }
}

export async function getDuelIdentity(): Promise<{
  identity: DuelPlayer | null
  error: string | null
}> {
  if (!isSupabaseConfigured()) return { identity: null, error: null }

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('get_duel_identity')
    if (error) return { identity: null, error: error.message }
    return { identity: normalizePlayer(data), error: null }
  } catch (error) {
    return {
      identity: null,
      error: error instanceof Error ? error.message : 'Could not load your duel profile.',
    }
  }
}
