import type { Metadata } from 'next'

import { Leaderboard } from '@/components/leaderboard'
import { getLeaderboard } from '@/lib/mock-api'
import { getLeaderboardData } from '@/lib/server-data'

export const metadata: Metadata = {
  title: 'Leaderboard — Keystorm',
  description: 'Global, Arabic, Arabizi and Morocco boards. Top-100 runs are replay-verified.',
}

type Props = {
  searchParams: Promise<{ scope?: string; mode?: string }>
}

export default async function LeaderboardPage({ searchParams }: Props) {
  const [{ scope, mode }, realData] = await Promise.all([searchParams, getLeaderboardData()])
  const data = realData ?? (await getLeaderboard())
  return <Leaderboard data={data} initialScope={scope} mode={mode} />
}
