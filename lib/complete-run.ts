import { submitRun } from '@/lib/runs'
import type { LastRun, RunReward } from '@/lib/types'
import { awardRun } from '@/lib/wallet'

export async function completeRun(run: LastRun): Promise<LastRun> {
  if (!run.runId) return run

  const mode = run.mode
  const rewardableMode: 'daily' | 'duel' | null = mode === 'daily' || mode === 'duel' ? mode : null
  const [saved, reward] = await Promise.all([
    submitRun(run).catch((error: unknown) => ({ saved: false, error: String(error) })),
    rewardableMode
      ? awardRun(run.runId, rewardableMode, { wpm: run.stats.wpm, accuracy: run.stats.accuracy }).catch(
          (): RunReward => ({ awarded: false, sparks: 0, diamonds: 0 }),
        )
      : Promise.resolve<RunReward>({ awarded: false, sparks: 0, diamonds: 0 }),
  ])

  if (process.env.NODE_ENV !== 'production') {
    if (!saved.saved) console.warn('Run was not saved', saved.error ?? 'no session or duplicate run')
    if (reward.error) console.warn('Reward was not saved', reward.error)
  }

  return { ...run, reward }
}
