import { Leaderboard } from '@/components/leaderboard'
import { getLeaderboard } from '@/lib/mock-api'

type Props = {
  searchParams: Promise<{ scope?: string; mode?: string }>
}

export default async function LeaderboardPage({ searchParams }: Props) {
  const [{ scope, mode }, data] = await Promise.all([searchParams, getLeaderboard()])
  return <Leaderboard data={data} initialScope={scope} mode={mode} />
}
