import {
  DAILY_TEXTS,
  DUEL_TEXT,
  GAUNTLET,
  LANGS,
  LEADERBOARD,
  LEAGUE,
  ME,
  OPPONENTS,
  RECENT_RUNS,
  RIVALS,
  SAMPLE_DAILY_RUN,
  WEEKLY_ACC,
  WEEKLY_WPM,
} from './mock-data'
import type {
  DuelSetup,
  GauntletData,
  LeaderboardData,
  Me,
  ProfileData,
  RunStats,
} from './types'

/**
 * Tiny mock API. Every function is async and returns the same shapes a real
 * backend would, so pages can later swap these for `fetch()` without touching
 * the UI. Add latency so loading states are realistic in development.
 */
const LATENCY_MS = process.env.NODE_ENV === 'production' ? 0 : 40

function wait() {
  return LATENCY_MS > 0 ? new Promise((resolve) => setTimeout(resolve, LATENCY_MS)) : Promise.resolve()
}

export async function getGauntlet(): Promise<GauntletData> {
  await wait()
  return {
    meta: GAUNTLET,
    texts: DAILY_TEXTS,
    me: ME,
    langs: LANGS,
  }
}

export async function getLeaderboard(): Promise<LeaderboardData> {
  await wait()
  return {
    rows: LEADERBOARD,
    league: LEAGUE,
    me: ME,
  }
}

export async function getProfile(handle?: string): Promise<ProfileData> {
  await wait()
  const me: Me = handle && handle !== ME.handle ? { ...ME, handle } : ME
  return {
    me,
    weeklyWpm: WEEKLY_WPM,
    weeklyAcc: WEEKLY_ACC,
    recentRuns: RECENT_RUNS,
    rivals: RIVALS,
    joined: 'March 2026',
  }
}

export async function getDuelSetup(kind: 'human' | 'bot' = 'human'): Promise<DuelSetup> {
  await wait()
  return {
    text: DUEL_TEXT,
    me: ME,
    opponent: OPPONENTS[kind],
  }
}

/** Used by the result page when it is opened without a real run in session. */
export async function getFallbackRun(): Promise<RunStats> {
  await wait()
  return SAMPLE_DAILY_RUN
}
