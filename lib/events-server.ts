import { cache } from 'react'

import { getSupabaseServerClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import type { EventDetail, EventFeed, EventKind, EventStatus, EventTheme, PlatformEvent } from '@/lib/events'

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

export const getPlatformEventsServer = cache(async (limit = 30): Promise<EventFeed | null> => {
  if (!isSupabaseConfigured()) return null

  try {
    const supabase = await getSupabaseServerClient()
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
})

export const getPlatformEventServer = cache(async (slug: string): Promise<EventDetail | null> => {
  if (!isSupabaseConfigured()) return null

  try {
    const supabase = await getSupabaseServerClient()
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
})
