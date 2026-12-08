export type Lang = 'en' | 'ar' | 'fr' | 'arabizi' | 'es' | 'zgh'

export type NavKey =
  | 'play'
  | 'daily'
  | 'duel'
  | 'rooms'
  | 'arena'
  | 'admin'
  | 'store'
  | 'leaderboard'
  | 'profile'

export type Wallet = {
  diamonds: number
  sparks: number
}

export type RunStats = {
  wpm: number
  netCpm: number
  rawCpm: number
  accuracy: number
  consistency: number
  seconds: number
  /** Total wrong keystrokes pressed during the run. */
  mistakes?: number
  /** One flag per 5-second bucket: true = within 10% of your average speed. */
  grid: boolean[]
}

export type RunMode = 'daily' | 'duel' | 'battle-royale' | 'freeplay'

export type Outcome = 'win' | 'loss'

export type RunReward = {
  awarded: boolean
  sparks: number
  diamonds: number
  wallet?: Wallet
  error?: string
}

export type LastRun = {
  runId?: string
  textId?: string
  mode: RunMode
  stats: RunStats
  outcome?: Outcome
  opponent?: Opponent
  duration?: number
  ratingDelta?: number
  reward?: RunReward
  placement?: number
  totalPlayers?: number
  rp?: number
  rpDelta?: number
  myHandle?: string
  myRating?: number
  saved?: boolean
  saveError?: string
}

export type LangMeta = {
  id: Lang
  label: string
  native: string
  dir: 'ltr' | 'rtl'
}

export type LeaderRow = {
  rank: number
  handle: string
  flag: string
  lang: Lang
  division: string
  rating: number
  bestWpm: number
  accuracy: number
  races: number
  trend: number
}

export type LeagueRow = {
  pos: number
  handle: string
  flag: string
  points: number
  me?: boolean
}

export type RivalRow = {
  handle: string
  flag: string
  rating: number
  gap: number
  record: string
}

export type RecentRun = {
  id: string
  mode: string
  vs: string | null
  result: string
  wpm: number
  acc: number
  delta: number | null
  when: string
}

export type GauntletMeta = {
  number: number
  weekday: string
  kind: string
  unlocksIn: string
  playersToday: number
}

export type Opponent = {
  handle: string
  flag: string
  rating: number
  division: string
  wpm: number
  isBot: boolean
  /** True only when the server owns the match and can rate the result. */
  rated: boolean
  /** Real opponent metrics, when the server recorded them. */
  accuracy?: number
  consistency?: number
  netCpm?: number
}

export type Me = {
  handle: string
  name: string
  country: string
  flag: string
  rating: number
  division: string
  streak: number
  bestWpm: number
  medianWpm: number
  accuracy: number
  season: {
    name: string
    week: number
    weeks: number
    daysLeft: number
    wins: number
    losses: number
  }
  globalRank: number
  countryRank: number
  rp?: number
}

export type PastGauntlet = {
  number: number
  date: string
  weekday: string
  category: string
  title: string
}

export type DailyLeaderRow = {
  rank: number
  handle: string
  country: string
  wpm: number
  accuracy: number
}

export type DailyLeaderboardData = {
  date: string
  rows: DailyLeaderRow[]
  me: {
    rank: number
    percentile: number
    total: number
    wpm: number
    accuracy: number
  } | null
}

export type StreakStatus = {
  streak: number
  best: number
  covered: number
  missed: string[]
  cost: number
  diamonds: number
  canRepair: boolean
}

export type GauntletData = {
  meta: GauntletMeta
  texts: Record<Lang, string>
  me: Me
  langs: LangMeta[]
  archive?: PastGauntlet[]
  leaderboard?: DailyLeaderboardData
  streakStatus?: StreakStatus
}

export type LeaderboardData = {
  rows: LeaderRow[]
  league: LeagueRow[]
  me: Me
}

export type ProfileCosmetics = {
  title: string | null
  color: string | null
  frame: string | null
}

export type AppNotification = {
  id: number
  kind: string
  title: string
  body: string
  href: string | null
  readAt: string | null
  createdAt: string
}

export type AchievementTier = 'common' | 'rare' | 'epic' | 'legendary'

export type Achievement = {
  id: string
  name: string
  description: string
  icon: string
  tier: AchievementTier
  current: number
  target: number
  unit: string
  unlocked: boolean
}

export type ProfileData = {
  me: Me
  isMe: boolean
  weeklyWpm: number[]
  weeklyAcc: number[]
  recentRuns: RecentRun[]
  rivals: RivalRow[]
  joined: string
  cosmetics?: ProfileCosmetics
  achievements?: Achievement[]
}

export type ArenaLeaderRow = {
  rank: number
  handle: string
  flag: string
  rp: number
}

export type ArenaSeasonPayout = {
  handle: string
  placement: number
  rp: number
  sparks: number
  diamonds: number
}

export type ArenaSeasonPayoutsData = {
  season: number
  rows: ArenaSeasonPayout[]
}

export type ArenaLeaderboardData = {
  rows: ArenaLeaderRow[]
  me: { handle: string; rp: number; rank: number } | null
  payouts?: ArenaSeasonPayoutsData
}

export type DuelSetup = {
  text: string
  me: Me
  opponent: Opponent
  bot: Opponent
}
