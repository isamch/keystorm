'use client'

import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import type { LastRun } from '@/lib/types'

export async function submitRun(run: LastRun): Promise<{ saved: boolean; error?: string }> {
  if (!isSupabaseConfigured() || !run.runId) return { saved: false }

  const supabase = getSupabaseBrowserClient()
  const {
    data: { session },
  } = await supabase.auth.getSession()
  if (!session) return { saved: false }

  const { stats } = run
  const { data, error } = await supabase.rpc('submit_run', {
    p_run_id: run.runId,
    p_mode: run.mode,
    p_wpm: Math.max(0, Math.round(stats.wpm)),
    p_net_cpm: Math.max(0, Math.round(stats.netCpm)),
    p_raw_cpm: Math.max(0, Math.round(stats.rawCpm)),
    p_accuracy: Math.max(0, Math.min(100, Number(stats.accuracy.toFixed(2)))),
    p_consistency: Math.max(0, Math.min(100, Math.round(stats.consistency))),
    p_seconds: Math.max(1, Math.round(stats.seconds)),
    p_outcome: run.outcome ?? null,
    p_opponent: run.opponent?.handle ?? null,
    p_rated: run.mode === 'duel' && Boolean(run.outcome) && !run.opponent?.isBot,
  })

  if (error) return { saved: false, error: error.message }
  return { saved: Boolean((data as { saved?: boolean } | null)?.saved) }
}
