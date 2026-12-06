import type { Metadata } from 'next'

import { ArenaLeaderboard } from '@/components/arena-leaderboard'
import { getArenaLeaderboardData } from '@/lib/server-data'

export const metadata: Metadata = {
  title: 'Arena RP — Keystorm',
  description: 'Battle Royale rank points ladder.',
}

export default async function ArenaLeaderboardPage() {
  const data = await getArenaLeaderboardData()
  return <ArenaLeaderboard data={data} />
}
