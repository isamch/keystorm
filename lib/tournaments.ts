'use client'

import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { normalizeRaceText, type RaceText } from '@/lib/text-corpus'
import type { Wallet } from '@/lib/types'

export type TournamentStatus = 'scheduled' | 'live' | 'finished' | 'cancelled'

export type TournamentSummary = {
  id: string
  slug: string
  title: string
  description: string
  textId: string
  entryDiamonds: number
  prizeSparks: number
  prizeDiamonds: number
  maxPlayers: number | null
  startsAt: string
  endsAt: string
  cancelledAt: string | null
  settledAt: string | null
  status: TournamentStatus
  entries: number
  submitted: number
  joined: boolean
}

export type TournamentDetailData = {
  tournament: TournamentSummary & { href: string; text: RaceText | null }
  leaderboard: TournamentRow[]
  me: TournamentMe | null
}

export type TournamentRow = {
  rank: number
  handle: string
  displayName: string
  avatarUrl: string | null
  country: string
  wpm: number
  netCpm: number
  accuracy: number
  score: number
  seconds: number
  submittedAt: string | null
  payoutSparks: number
  payoutDiamonds: number
}

export type TournamentMe = {
  entryId: string
  joinedAt: string
  feeDiamonds: number
  wpm: number | null
  netCpm: number | null
  accuracy: number | null
  consistency: number | null
  seconds: number | null
  score: number | null
  submittedAt: string | null
  rank: number | null
  payoutSparks: number
  payoutDiamonds: number
}

export type TournamentInput = {
  id: string | null
  title: string
  slug: string
  description: string
  textId: string
  entryDiamonds: number
  prizeSparks: number
  prizeDiamonds: number
  maxPlayers: number | null
  startsAt: string
  endsAt: string
}

export type TournamentResult = {
  ok: boolean
  error: string | null
  id?: string
  wallet?: Wallet
  score?: number
  refunded?: number
}

const STATUSES: TournamentStatus[] = ['scheduled', 'live', 'finished', 'cancelled']

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null
}

function num(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return fallback
}

function bool(value: unknown): boolean {
  return value === true || value === 'true'
}

function mapTournament(row: Record<string, unknown>): TournamentSummary | null {
  const id = text(row.id)
  const title = text(row.title)
  if (!id || !title) return null

  const status = STATUSES.includes(row.status as TournamentStatus)
    ? (row.status as TournamentStatus)
    : 'scheduled'

  return {
    id,
    slug: text(row.slug) ?? id,
    title,
    description: text(row.description) ?? '',
    textId: text(row.textId) ?? '',
    entryDiamonds: num(row.entryDiamonds),
    prizeSparks: num(row.prizeSparks),
    prizeDiamonds: num(row.prizeDiamonds),
    maxPlayers: row.maxPlayers == null ? null : num(row.maxPlayers),
    startsAt: text(row.startsAt) ?? '',
    endsAt: text(row.endsAt) ?? '',
    cancelledAt: text(row.cancelledAt),
    settledAt: text(row.settledAt),
    status,
    entries: num(row.entries),
    submitted: num(row.submitted),
    joined: bool(row.joined),
  }
}

function mapRow(row: Record<string, unknown>): TournamentRow | null {
  const handle = text(row.handle)
  if (!handle) return null

  return {
    rank: num(row.rank),
    handle,
    displayName: text(row.displayName) ?? handle,
    avatarUrl: text(row.avatarUrl),
    country: text(row.country) ?? 'MA',
    wpm: num(row.wpm),
    netCpm: num(row.netCpm),
    accuracy: num(row.accuracy),
    score: num(row.score),
    seconds: num(row.seconds),
    submittedAt: text(row.submittedAt),
    payoutSparks: num(row.payoutSparks),
    payoutDiamonds: num(row.payoutDiamonds),
  }
}

function mapMe(value: unknown): TournamentMe | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const entryId = text(row.entryId)
  if (!entryId) return null

  return {
    entryId,
    joinedAt: text(row.joinedAt) ?? '',
    feeDiamonds: num(row.feeDiamonds),
    wpm: row.wpm == null ? null : num(row.wpm),
    netCpm: row.netCpm == null ? null : num(row.netCpm),
    accuracy: row.accuracy == null ? null : num(row.accuracy),
    consistency: row.consistency == null ? null : num(row.consistency),
    seconds: row.seconds == null ? null : num(row.seconds),
    score: row.score == null ? null : num(row.score),
    submittedAt: text(row.submittedAt),
    rank: row.rank == null ? null : num(row.rank),
    payoutSparks: num(row.payoutSparks),
    payoutDiamonds: num(row.payoutDiamonds),
  }
}

export async function fetchTournaments(limit = 50): Promise<TournamentSummary[] | null> {
  if (!isSupabaseConfigured()) return null
  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('get_tournaments', { p_limit: limit })
    if (error) return null
    if (!Array.isArray(data)) return []
    return (data as Record<string, unknown>[])
      .map(mapTournament)
      .filter((row): row is TournamentSummary => row !== null)
  } catch {
    return null
  }
}

export async function fetchTournament(id: string): Promise<TournamentDetailData | null> {
  if (!isSupabaseConfigured()) return null
  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('get_tournament', { p_id: id })
    if (error || !data || typeof data !== 'object') return null

    const payload = data as {
      tournament?: Record<string, unknown>
      leaderboard?: Record<string, unknown>[]
      me?: unknown
    }
    const tournament = payload.tournament ? mapTournament(payload.tournament) : null
    if (!tournament) return null

    return {
      tournament: {
        ...tournament,
        href: text(payload.tournament?.href) ?? `/play/tournaments/${tournament.id}`,
        text: normalizeRaceText(payload.tournament?.text),
      },
      leaderboard: (payload.leaderboard ?? [])
        .map(mapRow)
        .filter((row): row is TournamentRow => row !== null),
      me: mapMe(payload.me),
    }
  } catch {
    return null
  }
}

export async function joinTournament(id: string): Promise<TournamentResult> {
  if (!isSupabaseConfigured()) return { ok: false, error: 'Supabase is not configured.' }
  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('join_tournament', { p_id: id })
    if (error) return { ok: false, error: error.message }
    const payload = (data ?? {}) as { wallet?: { sparks?: number; diamonds?: number } }
    return {
      ok: true,
      error: null,
      wallet: payload.wallet
        ? { sparks: num(payload.wallet.sparks), diamonds: num(payload.wallet.diamonds) }
        : undefined,
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Could not join the tournament.' }
  }
}

export async function submitTournamentRun(
  tournamentId: string,
  stats: {
    wpm: number
    netCpm: number
    rawCpm: number
    accuracy: number
    consistency: number
    seconds: number
    mistakes: number
  },
): Promise<TournamentResult> {
  if (!isSupabaseConfigured()) return { ok: false, error: 'Supabase is not configured.' }
  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('submit_tournament_run', {
      p_tournament_id: tournamentId,
      p_wpm: stats.wpm,
      p_net_cpm: stats.netCpm,
      p_raw_cpm: stats.rawCpm,
      p_accuracy: stats.accuracy,
      p_consistency: stats.consistency,
      p_seconds: Math.max(1, Math.round(stats.seconds)),
      p_mistakes: Math.max(0, Math.round(stats.mistakes)),
    })
    if (error) return { ok: false, error: error.message }
    const payload = (data ?? {}) as { score?: number }
    return { ok: true, error: null, score: num(payload.score) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Could not submit the run.' }
  }
}

export async function saveTournament(input: TournamentInput): Promise<TournamentResult> {
  if (!isSupabaseConfigured()) return { ok: false, error: 'Supabase is not configured.' }
  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('admin_upsert_tournament', {
      p_id: input.id,
      p_title: input.title,
      p_slug: input.slug,
      p_description: input.description,
      p_text_id: input.textId,
      p_entry_diamonds: input.entryDiamonds,
      p_prize_sparks: input.prizeSparks,
      p_prize_diamonds: input.prizeDiamonds,
      p_max_players: input.maxPlayers,
      p_starts_at: input.startsAt,
      p_ends_at: input.endsAt,
    })
    if (error) return { ok: false, error: error.message }
    const payload = (data ?? {}) as { id?: string }
    return { ok: true, error: null, id: payload.id }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Could not save the tournament.' }
  }
}

export async function cancelTournament(id: string): Promise<TournamentResult> {
  if (!isSupabaseConfigured()) return { ok: false, error: 'Supabase is not configured.' }
  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('admin_cancel_tournament', { p_id: id })
    if (error) return { ok: false, error: error.message }
    const payload = (data ?? {}) as { refunded?: number }
    return { ok: true, error: null, refunded: num(payload.refunded) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Could not cancel the tournament.' }
  }
}
