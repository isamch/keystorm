import { ME } from '@/lib/mock-data'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import type {
  ArenaLeaderboardData,
  ArenaLeaderRow,
  LeaderRow,
  LeaderboardData,
  Me,
  ProfileData,
  RecentRun,
  RivalRow,
} from '@/lib/types'

type PlayerRow = {
  id: string
  handle: string
  display_name: string
  country: string
  created_at: string
  rating: number
  best_wpm: number
  median_wpm: number
  accuracy: number
  races: number
  wins: number
  losses: number
  last_run_at: string | null
}

type RunRow = {
  id: string
  mode: 'daily' | 'duel'
  wpm: number
  accuracy: number
  rating_delta: number
  outcome: 'win' | 'loss' | null
  opponent: string | null
  created_at: string
}

type ArenaHistoryRow = {
  matchId: string
  finishedAt: string
  rounds: number
  placement: number
  totalPlayers: number
  totalScore: number
  won: boolean
  accuracy: number
}

export async function getLeaderboardData(): Promise<LeaderboardData | null> {
  if (!isSupabaseConfigured()) return null

  try {
    const supabase = await getSupabaseServerClient()
    const { data, error } = await supabase
      .from('player_leaderboard')
      .select('*')
      .gt('races', 0)
      .order('rating', { ascending: false })
      .limit(100)

    if (error || !data?.length) return null

    const players = data as PlayerRow[]
    const mappedRows: LeaderRow[] = players.map((player, index) => ({
      rank: index + 1,
      handle: player.handle,
      flag: player.country,
      lang: 'en',
      division: divisionFor(Number(player.rating)),
      rating: Number(player.rating),
      bestWpm: Number(player.best_wpm),
      accuracy: Number(player.accuracy),
      races: Number(player.races),
      trend: 0,
    }))

    const {
      data: { user },
    } = await supabase.auth.getUser()

    let me = ME
    if (user) {
      let mine = players.find((player) => player.id === user.id) ?? null
      if (!mine) {
        const { data: own } = await supabase.from('player_leaderboard').select('*').eq('id', user.id).maybeSingle()
        mine = (own as PlayerRow | null) ?? null
      }
      if (mine) {
        const globalRank = mappedRows.find((row) => row.handle === mine?.handle)?.rank ?? (await rankFor(supabase, mine)) + 1
        const { count: countryAbove } = await supabase
          .from('player_leaderboard')
          .select('*', { count: 'exact', head: true })
          .eq('country', mine.country)
          .gt('rating', Number(mine.rating))
        me = buildMe(mine, globalRank, (countryAbove ?? 0) + 1)
      }
    }

    const league = mappedRows.slice(0, 10).map((row) => ({
      pos: row.rank,
      handle: row.handle,
      flag: row.flag,
      points: row.rating,
      me: Boolean(user && row.handle === me.handle),
    }))

    return { rows: mappedRows, league, me }
  } catch {
    return null
  }
}

export async function getArenaLeaderboardData(): Promise<ArenaLeaderboardData | null> {
  if (!isSupabaseConfigured()) return null

  try {
    const supabase = await getSupabaseServerClient()
    const { data, error } = await supabase
      .from('profiles')
      .select('id, handle, country, rp')
      .gt('rp', 0)
      .order('rp', { ascending: false })
      .limit(100)

    if (error || !data?.length) return null

    const players = data as { id: string; handle: string; country: string; rp: number }[]
    const rows: ArenaLeaderRow[] = players.map((player, index) => ({
      rank: index + 1,
      handle: player.handle,
      flag: player.country,
      rp: Number(player.rp),
    }))

    const {
      data: { user },
    } = await supabase.auth.getUser()

    let me: ArenaLeaderboardData['me'] = null
    if (user) {
      const mine = players.find((player) => player.id === user.id)
      if (mine) {
        me = {
          handle: mine.handle,
          rp: Number(mine.rp),
          rank: rows.find((row) => row.handle === mine.handle)?.rank ?? 0,
        }
      } else {
        const { data: own } = await supabase
          .from('profiles')
          .select('handle, rp')
          .eq('id', user.id)
          .maybeSingle()
        if (own) {
          const ownRow = own as { handle: string; rp: number }
          const { count } = await supabase
            .from('profiles')
            .select('*', { count: 'exact', head: true })
            .gt('rp', Number(ownRow.rp))
          me = { handle: ownRow.handle, rp: Number(ownRow.rp), rank: (count ?? 0) + 1 }
        }
      }
    }

    return { rows, me }
  } catch {
    return null
  }
}

export async function getProfileData(handle: string): Promise<ProfileData | null> {
  if (!isSupabaseConfigured()) return null

  try {
    const supabase = await getSupabaseServerClient()
    const target = handle.trim().toLowerCase()
    const { data, error } = await supabase.from('player_leaderboard').select('*').eq('handle', target).maybeSingle()
    if (error || !data) return null

    const player = data as PlayerRow
    const { data: rankData } = await supabase
      .from('profiles')
      .select('rp')
      .eq('id', player.id)
      .maybeSingle()
    const rp = Number((rankData as { rp?: number } | null)?.rp ?? 0)

    const { data: runData } = await supabase
      .from('runs')
      .select('*')
      .eq('user_id', player.id)
      .order('created_at', { ascending: false })
      .limit(20)
    const runs = (runData as RunRow[] | null) ?? []

    const { data: arenaData } = await supabase.rpc('get_arena_history', {
      p_handle: player.handle,
      p_limit: 8,
    })
    const arenaHistory = (arenaData as ArenaHistoryRow[] | null) ?? []

    const {
      data: { user },
    } = await supabase.auth.getUser()

    const [{ count: globalAbove }, { count: countryAbove }, { data: rivalData }] = await Promise.all([
      supabase
        .from('player_leaderboard')
        .select('*', { count: 'exact', head: true })
        .gt('rating', Number(player.rating)),
      supabase
        .from('player_leaderboard')
        .select('*', { count: 'exact', head: true })
        .eq('country', player.country)
        .gt('rating', Number(player.rating)),
      supabase.from('player_leaderboard').select('*').neq('id', player.id).gt('races', 0).limit(50),
    ])

    const rivals: RivalRow[] = ((rivalData as PlayerRow[] | null) ?? [])
      .sort((a, b) => Math.abs(Number(a.rating) - Number(player.rating)) - Math.abs(Number(b.rating) - Number(player.rating)))
      .slice(0, 3)
      .map((rival) => ({
        handle: rival.handle,
        flag: rival.country,
        rating: Number(rival.rating),
        gap: Number(rival.rating) - Number(player.rating),
        record: `${rival.wins}–${rival.losses}`,
      }))

    const chronological = [...runs].reverse()
    const recent = chronological.slice(-14)
    const weeklyWpm = padSeries(recent.map((run) => Number(run.wpm)), Number(player.median_wpm))
    const weeklyAcc = padSeries(recent.map((run) => Number(run.accuracy)), Number(player.accuracy))

    const me = {
      ...buildMe(player, (globalAbove ?? 0) + 1, (countryAbove ?? 0) + 1, currentStreak(runs)),
      rp,
    }

    type DatedRun = { at: string; row: RecentRun }
    const runRows: DatedRun[] = runs.slice(0, 12).map((run) => ({
      at: run.created_at,
      row: {
        id: run.id,
        mode: run.mode === 'daily' ? 'Daily Gauntlet' : 'Ranked duel',
        vs: run.opponent,
        result: run.outcome === 'win' ? 'W' : run.outcome === 'loss' ? 'L' : '—',
        wpm: Number(run.wpm),
        acc: Number(run.accuracy),
        delta: Number(run.rating_delta) || null,
        when: timeAgo(run.created_at),
      },
    }))
    const arenaRows: DatedRun[] = arenaHistory.map((match) => ({
      at: match.finishedAt,
      row: {
        id: match.matchId,
        mode: 'Battle Royale',
        vs: null,
        result: match.won ? 'W' : '—',
        wpm: Math.round(Number(match.totalScore) / Math.max(1, Number(match.rounds))),
        acc: Number(match.accuracy),
        delta: null,
        when: timeAgo(match.finishedAt),
      },
    }))
    const recentRuns: RecentRun[] = [...runRows, ...arenaRows]
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
      .slice(0, 8)
      .map((entry) => entry.row)

    return {
      me,
      isMe: Boolean(user && user.id === player.id),
      weeklyWpm,
      weeklyAcc,
      recentRuns,
      rivals,
      joined: new Date(player.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    }
  } catch {
    return null
  }
}

function buildMe(player: PlayerRow, globalRank: number, countryRank: number, streak = 0): Me {
  const rating = Number(player.rating)
  return {
    handle: player.handle,
    name: player.display_name,
    country: player.country,
    flag: player.country,
    rating,
    division: divisionFor(rating),
    streak,
    bestWpm: Number(player.best_wpm),
    medianWpm: Number(player.median_wpm),
    accuracy: Number(player.accuracy),
    season: { ...ME.season, wins: Number(player.wins), losses: Number(player.losses) },
    globalRank,
    countryRank,
  }
}

async function rankFor(supabase: Awaited<ReturnType<typeof getSupabaseServerClient>>, player: PlayerRow) {
  const { count } = await supabase
    .from('player_leaderboard')
    .select('*', { count: 'exact', head: true })
    .gt('rating', Number(player.rating))
  return count ?? 0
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

function padSeries(values: number[], fill: number) {
  const clean = values.filter((value) => Number.isFinite(value))
  if (!clean.length) return Array.from({ length: 14 }, () => Math.round(fill * 10) / 10)
  if (clean.length >= 14) return clean.slice(-14)
  return [...Array(14 - clean.length).fill(clean[0]), ...clean]
}

function currentStreak(runs: RunRow[]) {
  let streak = 0
  for (const run of runs) {
    if (!run.outcome) continue
    if (run.outcome === 'win') streak += 1
    else break
  }
  return streak
}

function timeAgo(value: string) {
  const diff = Date.now() - new Date(value).getTime()
  const minutes = Math.max(1, Math.floor(diff / 60_000))
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
