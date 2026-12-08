import type { ArenaSeasonPayout, ArenaSeasonPayoutsData } from '@/lib/types'

function num(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function normalizeRow(value: unknown): ArenaSeasonPayout | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const handle = typeof row.handle === 'string' && row.handle.trim() ? row.handle : null
  if (!handle) return null
  return {
    handle,
    placement: Math.max(1, num(row.placement, 1)),
    rp: Math.max(0, num(row.rp)),
    sparks: Math.max(0, num(row.sparks)),
    diamonds: Math.max(0, num(row.diamonds)),
  }
}

export function normalizeSeasonPayouts(value: unknown): ArenaSeasonPayoutsData | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const season = num(row.season)
  if (season <= 0) return null
  const rows = Array.isArray(row.rows)
    ? row.rows.map(normalizeRow).filter((item): item is ArenaSeasonPayout => item !== null)
    : []
  return rows.length > 0 ? { season, rows } : null
}
