'use client'

import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'

export type EventTheme = 'aurora' | 'ember' | 'frost' | 'royal' | 'neon'
export type EventKind = 'seasonal' | 'challenge' | 'community' | 'tournament'
export type EventStatus = 'draft' | 'scheduled' | 'live' | 'finished'

export type PlatformEvent = {
  id: string
  slug: string
  title: string
  tagline: string
  description: string
  theme: EventTheme
  kind: EventKind
  startsAt: string
  endsAt: string
  ctaLabel: string
  ctaHref: string
  rewardMultiplier: number
  published: boolean
  featured: boolean
  status: EventStatus
}

export type EventFeed = {
  now: number
  events: PlatformEvent[]
}

export type EventDetail = {
  now: number
  event: PlatformEvent | null
}

export type AdminEventPage = {
  now: number
  rows: PlatformEvent[]
  total: number
}

export type EventInput = {
  id: string | null
  slug: string
  title: string
  tagline: string
  description: string
  theme: EventTheme
  kind: EventKind
  startsAt: string
  endsAt: string
  ctaLabel: string
  ctaHref: string
  rewardMultiplier: number
  published: boolean
  featured: boolean
}

export type EventResult = { ok: boolean; error: string | null; id?: string }

type EventRow = {
  id: string
  slug: string
  title: string
  tagline: string
  description: string
  theme: EventTheme
  kind: EventKind
  startsAt: string
  endsAt: string
  ctaLabel: string
  ctaHref: string
  rewardMultiplier: number | string
  published: boolean
  featured: boolean
  status: EventStatus
}

export const EVENT_THEME_LABELS: Record<EventTheme, string> = {
  aurora: 'Aurora',
  ember: 'Ember',
  frost: 'Frost',
  royal: 'Royal',
  neon: 'Neon',
}

export const EVENT_KIND_LABELS: Record<EventKind, string> = {
  seasonal: 'Seasonal',
  challenge: 'Challenge',
  community: 'Community',
  tournament: 'Tournament',
}

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  draft: 'Draft',
  scheduled: 'Scheduled',
  live: 'Live',
  finished: 'Finished',
}

export function slugifyEventTitle(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

export function eventRemaining(endsAt: string, now: number) {
  const distance = Math.max(0, new Date(endsAt).getTime() - now)
  const totalSeconds = Math.floor(distance / 1000)
  return {
    distance,
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  }
}

export function formatEventRemaining(endsAt: string, now: number): string {
  const remaining = eventRemaining(endsAt, now)
  if (remaining.distance <= 0) return 'Ended'
  if (remaining.days > 0) return `${remaining.days}d ${remaining.hours}h left`
  if (remaining.hours > 0) return `${remaining.hours}h ${remaining.minutes}m left`
  if (remaining.minutes > 0) return `${remaining.minutes}m ${remaining.seconds}s left`
  return `${remaining.seconds}s left`
}

export function formatEventDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}

function toNow(value: unknown): number {
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value).getTime()
    if (Number.isFinite(parsed)) return parsed
  }
  return Date.now()
}

function normalizeEvent(row: EventRow): PlatformEvent {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    tagline: row.tagline,
    description: row.description,
    theme: row.theme,
    kind: row.kind,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    ctaLabel: row.ctaLabel,
    ctaHref: row.ctaHref,
    rewardMultiplier: Number(row.rewardMultiplier) || 1,
    published: row.published,
    featured: row.featured,
    status: row.status,
  }
}

export async function fetchPlatformEvents(limit = 30): Promise<EventFeed | null> {
  if (!isSupabaseConfigured()) return null

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('get_platform_events', { p_limit: limit })
    if (error || !data) return null

    const payload = data as { now?: unknown; events?: EventRow[] }
    return {
      now: toNow(payload.now),
      events: Array.isArray(payload.events) ? payload.events.map(normalizeEvent) : [],
    }
  } catch {
    return null
  }
}

export async function fetchPlatformEvent(slug: string): Promise<EventDetail | null> {
  if (!isSupabaseConfigured()) return null

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('get_platform_event', { p_slug: slug })
    if (error || !data) return null

    const payload = data as { now?: unknown; event?: EventRow | null }
    return {
      now: toNow(payload.now),
      event: payload.event ? normalizeEvent(payload.event) : null,
    }
  } catch {
    return null
  }
}

export async function fetchAdminEvents(
  search: string,
  status: EventStatus | 'all',
  limit: number,
  offset: number,
): Promise<AdminEventPage | null> {
  if (!isSupabaseConfigured()) return null

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('admin_list_events', {
      p_search: search.trim() || null,
      p_status: status === 'all' ? null : status,
      p_limit: limit,
      p_offset: offset,
    })
    if (error || !data) return null

    const payload = data as { now?: unknown; rows?: EventRow[]; total?: number }
    return {
      now: toNow(payload.now),
      rows: Array.isArray(payload.rows) ? payload.rows.map(normalizeEvent) : [],
      total: Number(payload.total) || 0,
    }
  } catch {
    return null
  }
}

export async function saveAdminEvent(input: EventInput): Promise<EventResult> {
  if (!isSupabaseConfigured()) return { ok: false, error: 'Supabase is not configured.' }

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('admin_upsert_event', {
      p_id: input.id,
      p_slug: input.slug,
      p_title: input.title,
      p_tagline: input.tagline,
      p_description: input.description,
      p_theme: input.theme,
      p_kind: input.kind,
      p_starts_at: input.startsAt,
      p_ends_at: input.endsAt,
      p_cta_label: input.ctaLabel,
      p_cta_href: input.ctaHref,
      p_reward_multiplier: input.rewardMultiplier,
      p_published: input.published,
      p_featured: input.featured,
    })
    if (error) return { ok: false, error: error.message }

    const payload = data as { ok?: boolean; id?: string } | null
    return { ok: true, error: null, id: payload?.id }
  } catch {
    return { ok: false, error: 'Could not save the event.' }
  }
}

export async function deleteAdminEvent(id: string): Promise<EventResult> {
  if (!isSupabaseConfigured()) return { ok: false, error: 'Supabase is not configured.' }

  try {
    const supabase = getSupabaseBrowserClient()
    const { error } = await supabase.rpc('admin_delete_event', { p_id: id })
    return error ? { ok: false, error: error.message } : { ok: true, error: null }
  } catch {
    return { ok: false, error: 'Could not delete the event.' }
  }
}
