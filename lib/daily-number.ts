const DAILY_EPOCH = Date.UTC(2026, 0, 1)

function toUtcDate(input: string | Date): Date {
  return typeof input === 'string' ? new Date(`${input}T00:00:00Z`) : input
}

export function dailyNumber(input: string | Date = new Date()): number {
  const date = toUtcDate(input)
  const day = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  return Math.max(1, Math.floor((day - DAILY_EPOCH) / 86_400_000) + 1)
}

export function dailyWeekday(input: string | Date = new Date()): string {
  return toUtcDate(input).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })
}

export function todayIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}

export function unlocksInLabel(now: Date = new Date()): string {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
  const totalMinutes = Math.max(0, Math.ceil((next - now.getTime()) / 60_000))
  return `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`
}
