import type { StreakStatus } from '@/lib/types'

function num(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function day(value: unknown): string | null {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null
}

export function normalizeStreakStatus(value: unknown): StreakStatus | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const missed = Array.isArray(row.missed)
    ? row.missed.map(day).filter((item): item is string => item !== null)
    : []
  const cost = Math.max(1, num(row.cost, 20))
  const diamonds = Math.max(0, num(row.diamonds))
  return {
    streak: Math.max(0, num(row.streak)),
    best: Math.max(0, num(row.best)),
    covered: Math.max(0, num(row.covered)),
    missed,
    cost,
    diamonds,
    canRepair: row.canRepair === true || (missed.length > 0 && diamonds >= cost),
  }
}
