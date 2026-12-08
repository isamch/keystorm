import type { Metadata } from 'next'
import Link from 'next/link'

import { AppFrame } from '@/components/AppFrame'
import { Leaderboard } from '@/components/leaderboard'
import { getLeaderboard } from '@/lib/mock-api'
import { getLeaderboardData } from '@/lib/server-data'
import { isSupabaseConfigured } from '@/lib/supabase/config'

export const metadata: Metadata = {
  title: 'Leaderboard — Keystorm',
  description: 'Global, Arabic, Arabizi and Morocco boards. Top-100 runs are replay-verified.',
}

type Props = {
  searchParams: Promise<{ scope?: string; mode?: string }>
}

export default async function LeaderboardPage({ searchParams }: Props) {
  const [{ scope, mode }, realData] = await Promise.all([searchParams, getLeaderboardData()])

  if (realData) return <Leaderboard data={realData} initialScope={scope} mode={mode} real />
  if (isSupabaseConfigured()) return <LeaderboardEmpty />

  const data = await getLeaderboard()
  return <Leaderboard data={data} initialScope={scope} mode={mode} />
}

function LeaderboardEmpty() {
  return (
    <AppFrame active="leaderboard">
      <main className="grid flex-1 place-items-center px-5 py-16">
        <div className="max-w-md text-center">
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">No ranked runs yet</h1>
          <p className="mt-3 text-sm leading-relaxed text-mute">
            The ladder fills up as players finish duels and daily runs. Play a match to put the first name on the
            board.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/play/duel" className="rounded-lg bg-warm px-4 py-2.5 text-sm font-bold text-warm-ink">
              Find a duel
            </Link>
            <Link
              href="/play/daily"
              className="rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-fg transition-colors hover:bg-raise"
            >
              Daily Gauntlet
            </Link>
          </div>
        </div>
      </main>
    </AppFrame>
  )
}
