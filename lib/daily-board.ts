import type { DailyLeaderboardData, DailyLeaderRow } from '@/lib/types'

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null
}

function int(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback
}

function decimal(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function normalizeRow(value: unknown): DailyLeaderRow | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const handle = text(row.handle)
  if (!handle) return null
  return {
    rank: int(row.rank, 1),
    handle,
    country: text(row.country) ?? '',
    wpm: int(row.wpm),
    accuracy: decimal(row.accuracy),
  }
}

export function normalizeDailyLeaderboard(value: unknown): DailyLeaderboardData | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const rows = Array.isArray(row.rows)
    ? row.rows.map(normalizeRow).filter((entry): entry is DailyLeaderRow => entry !== null)
    : []
  const date = text(row.date)
  if (!date) return null

  let me: DailyLeaderboardData['me'] = null
  if (row.me && typeof row.me === 'object') {
    const mine = row.me as Record<string, unknown>
    me = {
      rank: int(mine.rank, 1),
      percentile: int(mine.percentile, 100),
      total: int(mine.total, 1),
      wpm: int(mine.wpm),
      accuracy: decimal(mine.accuracy),
    }
  }

  return { date, rows, me }
}
