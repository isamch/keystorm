'use client'

import { DEFAULT_SETTINGS } from '@/lib/game'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'

export type RunRewards = {
  sparks: number
  dailyDiamonds: number
}

export function calculateDailyReward(wpm: number, accuracy: number, baseSparks: number, maxDiamonds: number) {
  const speedBonus = Math.floor(Math.max(0, wpm) / 25)
  const accuracyBonus = Math.floor(Math.max(0, Math.min(100, accuracy)) / 20)
  const diamondTier =
    Math.max(0, Math.floor((wpm - 20) / 20)) + Math.max(0, Math.floor((accuracy - 85) / 5))

  return {
    sparks: Math.max(0, baseSparks) + speedBonus + accuracyBonus,
    diamonds: Math.max(0, Math.min(maxDiamonds, diamondTier)),
  }
}

type RewardRow = {
  mode: string
  sparks: number
  diamonds: number
}

export async function fetchRunRewards(): Promise<RunRewards | null> {
  if (!isSupabaseConfigured()) return null
  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.from('run_rewards').select('mode, sparks, diamonds')
    if (error || !data) return null
    const rows = data as RewardRow[]
    const daily = rows.find((row) => row.mode === 'daily')
    const duel = rows.find((row) => row.mode === 'duel')
    return {
      sparks: Number(daily?.sparks ?? duel?.sparks ?? DEFAULT_SETTINGS.sparksPerRace),
      dailyDiamonds: Number(daily?.diamonds ?? DEFAULT_SETTINGS.dailyDiamonds),
    }
  } catch {
    return null
  }
}

export async function saveRunRewards(sparks: number, dailyDiamonds: number): Promise<{ saved: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { saved: false }
  try {
    const supabase = getSupabaseBrowserClient()
    const { error } = await supabase.rpc('set_run_rewards', {
      p_sparks: sparks,
      p_daily_diamonds: dailyDiamonds,
    })
    if (error) return { saved: false, error: error.message }
    return { saved: true }
  } catch (error) {
    return { saved: false, error: error instanceof Error ? error.message : 'Could not sync rewards.' }
  }
}
