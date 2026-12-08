import type { Achievement, AchievementTier } from '@/lib/types'

const TIERS: AchievementTier[] = ['common', 'rare', 'epic', 'legendary']

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null
}

function number(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function normalize(value: unknown): Achievement | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const id = text(row.id)
  const name = text(row.name)
  if (!id || !name) return null
  const target = Math.max(1, number(row.target, 1))
  const current = Math.max(0, number(row.current))
  return {
    id,
    name,
    description: text(row.description) ?? '',
    icon: text(row.icon) ?? 'award',
    tier: TIERS.includes(row.tier as AchievementTier) ? (row.tier as AchievementTier) : 'common',
    current,
    target,
    unit: text(row.unit) ?? '',
    unlocked: row.unlocked === true || current >= target,
  }
}

export function normalizeAchievements(value: unknown): Achievement[] {
  if (!Array.isArray(value)) return []
  return value
    .map(normalize)
    .filter((item): item is Achievement => item !== null)
    .sort((a, b) => Number(b.unlocked) - Number(a.unlocked))
}
