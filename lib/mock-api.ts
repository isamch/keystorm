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
  Opponent,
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
  const target = handle?.trim()
  if (!target || target.toLowerCase() === ME.handle.toLowerCase()) {
    return {
      me: ME,
      isMe: true,
      weeklyWpm: WEEKLY_WPM,
      weeklyAcc: WEEKLY_ACC,
      recentRuns: RECENT_RUNS,
      rivals: RIVALS,
      joined: 'March 2026',
    }
  }

  const row = LEADERBOARD.find((r) => r.handle.toLowerCase() === target.toLowerCase())
  const rival = RIVALS.find((r) => r.handle.toLowerCase() === target.toLowerCase())
  const rating = row?.rating ?? rival?.rating ?? 1580
  const accuracy =
    row?.accuracy ?? (rival ? Math.round((96.5 + (rival.rating % 10) / 10) * 10) / 10 : 96.4)
  const bestWpm = row?.bestWpm ?? (rival ? Math.round(rival.rating / 15.2) : 108)
  const record = rival?.record.split('–').map(Number) ?? null
  const shift = Math.round((rating - ME.rating) / 20)

  const me: Me = row
    ? {
        ...ME,
        handle: row.handle,
        name: row.handle,
        country: row.flag,
        flag: row.flag,
        rating: row.rating,
        division: row.division,
        bestWpm: row.bestWpm,
        medianWpm: Math.max(40, row.bestWpm - 12),
        accuracy: row.accuracy,
        streak: 3 + (row.rank % 14),
        season: { ...ME.season, wins: 18 + (row.rank % 17), losses: 9 + (row.rank % 11) },
        globalRank: row.rank,
        countryRank: 1 + (row.rank % 40),
      }
    : {
        ...ME,
        handle: target,
        name: target,
        country: rival?.flag ?? 'MA',
        flag: rival?.flag ?? 'MA',
        rating,
        division: divisionFor(rating),
        bestWpm,
        medianWpm: Math.max(40, bestWpm - 22),
        accuracy,
        streak: rival ? 4 + (rival.rating % 9) : 5,
        season: {
          ...ME.season,
          wins: record?.[0] ?? 19,
          losses: record?.[1] ?? 17,
        },
        globalRank: Math.max(19, ME.globalRank - Math.round((rating - ME.rating) * 2)),
        countryRank: Math.max(1, ME.countryRank - Math.round((rating - ME.rating) / 4)),
      }

  const rivalList = row
    ? LEADERBOARD.filter((r) => r.handle !== row.handle)
        .sort((a, b) => Math.abs(a.rating - row.rating) - Math.abs(b.rating - row.rating))
        .slice(0, 3)
        .map((r) => ({
          handle: r.handle,
          flag: r.flag,
          rating: r.rating,
          gap: r.rating - row.rating,
          record: `${12 + (r.rank % 9)}–${5 + (r.rank % 7)}`,
        }))
    : RIVALS

  const wpmBase = me.medianWpm - WEEKLY_WPM[WEEKLY_WPM.length - 1]
  const accBase = me.accuracy - WEEKLY_ACC[WEEKLY_ACC.length - 1]

  return {
    me,
    isMe: false,
    weeklyWpm: WEEKLY_WPM.map((v) => Math.max(35, Math.round(v + wpmBase))),
    weeklyAcc: WEEKLY_ACC.map((v) =>
      Math.round(Math.min(99.9, Math.max(88, v + accBase)) * 10) / 10,
    ),
    recentRuns: RECENT_RUNS.map((r) => ({
      ...r,
      wpm: Math.max(30, Math.round(r.wpm + shift * 1.4)),
      vs: r.vs === 'amine.k' ? ME.handle : r.vs,
    })),
    rivals: rivalList,
    joined: row ? 'January 2026' : 'March 2026',
  }
}

export async function getDuelSetup(handle?: string): Promise<DuelSetup> {
  await wait()
  const row = handle ? LEADERBOARD.find((r) => r.handle.toLowerCase() === handle.toLowerCase()) : undefined
  const rival = handle ? RIVALS.find((r) => r.handle.toLowerCase() === handle.toLowerCase()) : undefined
  const opponent: Opponent = handle
    ? {
        handle,
        flag: row?.flag ?? rival?.flag ?? 'MA',
        rating: row?.rating ?? rival?.rating ?? ME.rating + 18,
        division: row?.division ?? divisionFor(rival?.rating ?? ME.rating + 18),
        wpm: row
          ? Math.max(60, Math.round(row.bestWpm * 0.85))
          : rival
            ? Math.max(60, Math.round(rival.rating / 16))
            : Math.round(ME.medianWpm * 1.02),
        isBot: false,
        rated: false,
      }
    : OPPONENTS.human
  return {
    text: DUEL_TEXT,
    me: ME,
    opponent,
    bot: OPPONENTS.bot,
  }
}

/** Used by the result page when it is opened without a real run in session. */
export async function getFallbackRun(): Promise<RunStats> {
  await wait()
  return SAMPLE_DAILY_RUN
}

function divisionFor(rating: number) {
  if (rating >= 2400) return 'Grandmaster'
  if (rating >= 2050) return 'Master'
  if (rating >= 1900) return 'Diamond I'
  if (rating >= 1750) return 'Diamond II'
  if (rating >= 1600) return 'Diamond III'
  if (rating >= 1400) return 'Platinum'
  if (rating >= 1200) return 'Gold'
  if (rating >= 900) return 'Silver'
  return 'Bronze'
}
