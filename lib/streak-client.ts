import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { normalizeStreakStatus } from '@/lib/streak'
import type { StreakStatus } from '@/lib/types'

export type StreakRepairResult =
  | { ok: true; status: StreakStatus; repaired: string; paid: number }
  | { ok: false; error: string }

export async function repairStreakDay(day: string): Promise<StreakRepairResult> {
  if (!isSupabaseConfigured()) return { ok: false, error: 'Online play is not configured.' }

  const supabase = getSupabaseBrowserClient()
  const { data, error } = await supabase.rpc('repair_streak', { p_day: day })
  if (error) return { ok: false, error: error.message }

  const status = normalizeStreakStatus(data)
  if (!status) return { ok: false, error: 'Could not read the repaired streak.' }
  const row = (data ?? {}) as { repaired?: string; paid?: number }
  return {
    ok: true,
    status,
    repaired: row.repaired ?? day,
    paid: Math.max(0, Number(row.paid ?? status.cost)),
  }
}
