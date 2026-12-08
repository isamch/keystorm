import { submitRun, type SubmitRunResult } from '@/lib/runs'
import type { LastRun, RunReward } from '@/lib/types'
import { awardRun } from '@/lib/wallet'

export async function completeRun(run: LastRun): Promise<LastRun> {
  if (!run.runId) return run

  const mode = run.mode
  const rewardableMode: 'daily' | 'duel' | null = mode === 'daily' || mode === 'duel' ? mode : null

  // Save first: the reward RPC verifies that the stored run exists and belongs
  // to this user, so awarding before the insert would fail or reward nothing.
  const saved = await submitRun(run).catch(
    (error: unknown): SubmitRunResult => ({ saved: false, error: String(error) }),
  )

  const reward: RunReward = rewardableMode
    ? await awardRun(run.runId, rewardableMode, { wpm: run.stats.wpm, accuracy: run.stats.accuracy }).catch(
        (): RunReward => ({ awarded: false, sparks: 0, diamonds: 0 }),
      )
    : { awarded: false, sparks: 0, diamonds: 0 }

  const stored = saved.saved || Boolean(saved.exists)
  const saveError = stored ? undefined : saved.error ?? 'Run was not saved.'

  if (process.env.NODE_ENV !== 'production') {
    if (!stored) {
      console.warn('Run was not saved', saveError)
    }
    if (reward.error) console.warn('Reward was not saved', reward.error)
  }

  return { ...run, reward, saved: stored, saveError }
}
