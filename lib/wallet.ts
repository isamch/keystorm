'use client'

import { DEFAULT_SETTINGS, loadSettings } from '@/lib/game'
import { calculateDailyReward } from '@/lib/rewards'
import { DEMO_WALLET } from '@/lib/mock-data'
import { SESSION_EVENT, loadSession, saveSession } from '@/lib/session'
import { playClaimSound } from '@/lib/sound'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import type { RunReward, Wallet } from '@/lib/types'

export type RunRewardMode = 'daily' | 'duel'

export type RewardResult = RunReward

const LOCAL_CLAIM_KEY = 'keystorm:wallet-runs:v1'

type SupabaseReward = {
  awarded?: boolean
  sparks?: number
  diamonds?: number
  wallet?: Partial<Wallet>
}

export async function awardRun(
  runId: string,
  mode: RunRewardMode,
  stats?: { wpm: number; accuracy: number },
): Promise<RewardResult> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('award_run', {
      p_run_id: runId,
      p_mode: mode,
      p_wpm: Math.max(0, Math.round(stats?.wpm ?? 0)),
      p_accuracy: Math.max(0, Math.min(100, Number((stats?.accuracy ?? 0).toFixed(2)))),
    })

    if (error) {
      return { awarded: false, sparks: 0, diamonds: 0, error: error.message }
    }

    const payload = (data ?? {}) as SupabaseReward
    window.dispatchEvent(new Event(SESSION_EVENT))
    if (payload.awarded) playClaimSound()

    return {
      awarded: Boolean(payload.awarded),
      sparks: Number(payload.sparks ?? 0),
      diamonds: Number(payload.diamonds ?? 0),
      wallet: {
        diamonds: Math.max(0, Number(payload.wallet?.diamonds ?? 0)),
        sparks: Math.max(0, Number(payload.wallet?.sparks ?? 0)),
      },
    }
  }

  const session = loadSession()
  if (!session) {
    return { awarded: false, sparks: 0, diamonds: 0 }
  }

  if (!claimLocalRun(runId)) {
    return { awarded: false, sparks: 0, diamonds: 0, wallet: session.wallet }
  }

  const settings = loadSettings()
  const reward =
    mode === 'daily'
      ? calculateDailyReward(
          stats?.wpm ?? 0,
          stats?.accuracy ?? 0,
          settings.sparksPerRace ?? DEFAULT_SETTINGS.sparksPerRace,
          settings.dailyDiamonds ?? DEFAULT_SETTINGS.dailyDiamonds,
        )
      : { sparks: settings.sparksPerRace ?? DEFAULT_SETTINGS.sparksPerRace, diamonds: 0 }

  const wallet = {
    diamonds: session.wallet.diamonds + reward.diamonds,
    sparks: session.wallet.sparks + reward.sparks,
  }
  saveSession({ ...session, wallet })
  playClaimSound()

  return { awarded: true, ...reward, wallet }
}

function claimLocalRun(runId: string): boolean {
  if (typeof window === 'undefined') return false
  try {
    const raw = window.localStorage.getItem(LOCAL_CLAIM_KEY)
    const claimed = raw ? (JSON.parse(raw) as string[]) : []
    if (claimed.includes(runId)) return false
    window.localStorage.setItem(LOCAL_CLAIM_KEY, JSON.stringify([runId, ...claimed].slice(0, 120)))
    return true
  } catch {
    return false
  }
}

export { DEMO_WALLET }
