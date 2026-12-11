'use client'

import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import type { UserEvent, AdminUser, UserProvider, UserRole, UserStatus } from '@/lib/admin-users'
import type { AdminLog, Room } from '@/lib/game'

export type AdminResult = { ok: boolean; error: string | null }

type UserRow = {
  id: string
  name: string
  handle: string
  email: string
  provider: string
  role: UserRole
  status: UserStatus
  joined_at: number
  last_seen: number
  races: number
  wpm: number
  country: string
  flag: string
}

type RoomRow = {
  id: string
  code: string
  visibility: 'public' | 'private'
  host_handle: string
  max_players: number
  rounds: number
  category: Room['category']
  status: Room['status']
  created_at: number
  players: { handle: string; flag: string; ready: boolean; host: boolean }[]
}

type AuditRow = {
  id: string
  actor: string | null
  key: string
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  created_at: string
}

function providerOf(value: string): UserProvider {
  return value === 'google' ? 'google' : 'email'
}

export async function fetchAdminUsers(search?: string): Promise<AdminUser[] | null> {
  if (!isSupabaseConfigured()) return null
  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('admin_list_users', {
      p_search: search?.trim() || null,
      p_limit: 500,
    })
    if (error) return null
    const rows = (data as UserRow[] | null) ?? []
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      handle: row.handle,
      email: row.email,
      provider: providerOf(row.provider),
      role: row.role,
      status: row.status,
      joinedAt: Number(row.joined_at),
      lastSeen: Number(row.last_seen),
      races: Number(row.races),
      wpm: Number(row.wpm),
      country: row.country,
      flag: row.flag,
    }))
  } catch {
    return null
  }
}

export async function setAdminUserRole(userId: string, role: UserRole): Promise<AdminResult> {
  if (!isSupabaseConfigured()) return { ok: true, error: null }
  try {
    const supabase = getSupabaseBrowserClient()
    const { error } = await supabase.rpc('admin_set_user_role', { p_user_id: userId, p_role: role })
    return { ok: !error, error: error?.message ?? null }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Could not change role.' }
  }
}

export async function setAdminUserStatus(userId: string, status: UserStatus): Promise<AdminResult> {
  if (!isSupabaseConfigured()) return { ok: true, error: null }
  try {
    const supabase = getSupabaseBrowserClient()
    const { error } = await supabase.rpc('admin_set_user_status', {
      p_user_id: userId,
      p_status: status,
    })
    return { ok: !error, error: error?.message ?? null }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Could not change status.' }
  }
}

export async function removeAdminUser(userId: string): Promise<AdminResult> {
  if (!isSupabaseConfigured()) return { ok: true, error: null }
  try {
    const supabase = getSupabaseBrowserClient()
    const { error } = await supabase.rpc('admin_remove_user', { p_user_id: userId })
    return { ok: !error, error: error?.message ?? null }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Could not remove the user.' }
  }
}

export async function fetchAdminRooms(): Promise<Room[] | null> {
  if (!isSupabaseConfigured()) return null
  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('admin_list_rooms', { p_limit: 200 })
    if (error) return null
    const rows = (data as RoomRow[] | null) ?? []
    return rows.map((row) => ({
      id: row.id,
      roomCode: row.code,
      visibility: row.visibility,
      hostHandle: row.host_handle,
      players: (row.players ?? []).map((player) => ({
        handle: player.handle,
        flag: player.flag,
        ready: Boolean(player.ready),
        host: Boolean(player.host),
      })),
      maxPlayers: Number(row.max_players),
      rounds: Number(row.rounds),
      category: row.category,
      status: row.status,
      createdAt: Number(row.created_at),
    }))
  } catch {
    return null
  }
}

export async function closeAdminRoom(roomId: string): Promise<AdminResult> {
  if (!isSupabaseConfigured()) return { ok: true, error: null }
  try {
    const supabase = getSupabaseBrowserClient()
    const { error } = await supabase.rpc('admin_close_room', { p_room_id: roomId })
    return { ok: !error, error: error?.message ?? null }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Could not close the room.' }
  }
}

export type SeasonResetResult = AdminResult & {
  season: number | null
  snapshotCount: number
  payoutCount: number
  payoutSparks: number
  payoutDiamonds: number
}

export async function resetArenaSeason(): Promise<SeasonResetResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.', season: null, snapshotCount: 0, payoutCount: 0, payoutSparks: 0, payoutDiamonds: 0 }
  }
  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('admin_reset_arena_season')
    if (error) return { ok: false, error: error.message, season: null, snapshotCount: 0, payoutCount: 0, payoutSparks: 0, payoutDiamonds: 0 }
    const payload = (data ?? {}) as {
      season?: number
      snapshotCount?: number
      payoutCount?: number
      payoutSparks?: number
      payoutDiamonds?: number
    }
    return {
      ok: true,
      error: null,
      season: payload.season ?? null,
      snapshotCount: payload.snapshotCount ?? 0,
      payoutCount: payload.payoutCount ?? 0,
      payoutSparks: payload.payoutSparks ?? 0,
      payoutDiamonds: payload.payoutDiamonds ?? 0,
    }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Could not reset the season.',
      season: null,
      snapshotCount: 0,
      payoutCount: 0,
      payoutSparks: 0,
      payoutDiamonds: 0,
    }
  }
}

function describeAudit(row: AuditRow): AdminLog | UserEvent {
  const at = Date.parse(row.created_at)

  if (row.key === 'game_settings') {
    return {
      id: row.id,
      key: row.key,
      before: (row.before as unknown as AdminLog['before']) ?? null,
      after: (row.after as unknown as AdminLog['after']) ?? ({} as AdminLog['after']),
      at,
    }
  }

  const before = row.before ?? {}
  const after = row.after ?? {}
  const action =
    row.key === 'user.role'
      ? 'Role changed'
      : row.key === 'user.status'
        ? 'Account status changed'
        : row.key === 'user.removed'
          ? 'Account removed'
          : row.key === 'room.closed'
            ? 'Room closed'
            : row.key === 'arena_season_reset'
              ? 'Arena season reset'
              : row.key === 'event_create'
                ? 'Event created'
                : row.key === 'event_update'
                  ? 'Event updated'
                  : row.key === 'event_delete'
                    ? 'Event deleted'
                    : row.key
  const target = String(
    after.handle ??
      before.handle ??
      after.code ??
      before.code ??
      after.email ??
      after.title ??
      before.title ??
      '',
  )
  let detail = ''
  if (row.key === 'user.role') detail = `${before.role ?? '—'} → ${after.role ?? '—'}`
  else if (row.key === 'user.status') detail = `${before.status ?? '—'} → ${after.status ?? '—'}`
  else if (row.key === 'user.removed') detail = String(before.email ?? before.handle ?? '')
  else if (row.key === 'room.closed') detail = `${before.status ?? '—'} → finished`
  else if (row.key === 'arena_season_reset')
    detail = `Season ${before.season ?? '—'} → ${after.season ?? '—'} · ${after.snapshots ?? 0} snapshots`
  else if (row.key.startsWith('event_')) {
    const multiplier = Number(after.rewardMultiplier)
    detail = `${after.slug ? `/events/${after.slug}` : 'Event'} · ${after.status ?? 'draft'}${multiplier > 1 ? ` · ×${multiplier}` : ''}`
  }

  return { id: row.id, actor: 'owner', target, action, detail, at }
}

export async function fetchAdminAudit(limit = 40): Promise<(AdminLog | UserEvent)[] | null> {
  if (!isSupabaseConfigured()) return null
  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('list_admin_audit_log', { p_limit: limit })
    if (error) return null
    const rows = (data as AuditRow[] | null) ?? []
    return rows.map(describeAudit)
  } catch {
    return null
  }
}

export type AdminText = {
  id: string
  slug: string
  lang: string
  dir: 'ltr' | 'rtl'
  title: string
  category: string
  difficulty: number
  chars: number
  status: 'draft' | 'review' | 'published'
  tags: string[]
  summary: string | null
  author: string | null
  license: string
  sourceName: string | null
  sourceUrl: string | null
  content: string
  takeaways: unknown
  glossary: unknown
  dailyUses: number
  createdAt: string
}

export type AdminTextInput = {
  id: string | null
  slug: string
  lang: string
  dir: 'ltr' | 'rtl'
  title: string
  category: string
  difficulty: number
  content: string
  status: 'draft' | 'review' | 'published'
  tags: string[]
  summary: string | null
  author: string | null
  license: string
  sourceName: string | null
  sourceUrl: string | null
}

type AdminTextRow = {
  id: string
  slug: string
  lang: string
  dir: 'ltr' | 'rtl'
  title: string
  category: string
  difficulty: number
  chars: number
  status: 'draft' | 'review' | 'published'
  tags: string[] | null
  summary: string | null
  author: string | null
  license: string
  source_name: string | null
  source_url: string | null
  content: string
  takeaways: unknown
  glossary: unknown
  daily_uses: number
  created_at: string
}

function mapAdminText(row: AdminTextRow): AdminText {
  return {
    id: row.id,
    slug: row.slug,
    lang: row.lang,
    dir: row.dir,
    title: row.title,
    category: row.category,
    difficulty: Number(row.difficulty),
    chars: Number(row.chars),
    status: row.status,
    tags: Array.isArray(row.tags) ? row.tags : [],
    summary: row.summary,
    author: row.author,
    license: row.license,
    sourceName: row.source_name,
    sourceUrl: row.source_url,
    content: row.content,
    takeaways: row.takeaways,
    glossary: row.glossary,
    dailyUses: Number(row.daily_uses),
    createdAt: row.created_at,
  }
}

export async function fetchAdminTexts(
  search?: string,
  status?: string | null,
  limit = 100,
  offset = 0,
): Promise<{ rows: AdminText[]; total: number } | null> {
  if (!isSupabaseConfigured()) return null
  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('admin_list_texts', {
      p_search: search?.trim() || null,
      p_status: status || null,
      p_limit: limit,
      p_offset: offset,
    })
    if (error) return null
    const payload = (data ?? {}) as { rows?: AdminTextRow[]; total?: number }
    return {
      rows: (payload.rows ?? []).map(mapAdminText),
      total: Number(payload.total ?? 0),
    }
  } catch {
    return null
  }
}

export async function saveAdminText(input: AdminTextInput): Promise<AdminResult & { id?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: 'Supabase is not configured.' }
  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('admin_upsert_text', {
      p_id: input.id,
      p_slug: input.slug,
      p_lang: input.lang,
      p_dir: input.dir,
      p_title: input.title,
      p_category: input.category,
      p_difficulty: input.difficulty,
      p_content: input.content,
      p_status: input.status,
      p_tags: input.tags,
      p_summary: input.summary,
      p_author: input.author,
      p_license: input.license,
      p_source_name: input.sourceName,
      p_source_url: input.sourceUrl,
    })
    if (error) return { ok: false, error: error.message }
    const payload = (data ?? {}) as { id?: string }
    return { ok: true, error: null, id: payload.id }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Could not save the text.' }
  }
}

export async function deleteAdminText(id: string): Promise<AdminResult> {
  if (!isSupabaseConfigured()) return { ok: false, error: 'Supabase is not configured.' }
  try {
    const supabase = getSupabaseBrowserClient()
    const { error } = await supabase.rpc('admin_delete_text', { p_id: id })
    if (error) return { ok: false, error: error.message }
    return { ok: true, error: null }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Could not delete the text.' }
  }
}
