'use client'

import { normalizeDailyLeaderboard } from '@/lib/daily-board'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import type { DailyLeaderboardData } from '@/lib/types'

export async function getDailyLeaderboard(limit = 20): Promise<DailyLeaderboardData | null> {
  if (!isSupabaseConfigured()) return null

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('get_daily_leaderboard', {
      p_limit: Math.max(1, Math.min(100, Math.round(limit))),
    })
    if (error) return null
    return normalizeDailyLeaderboard(data)
  } catch {
    return null
  }
}
