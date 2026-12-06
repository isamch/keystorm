'use client'

import Link from 'next/link'
import { ArrowLeft, Trophy } from 'lucide-react'

import { AppFrame } from '@/components/AppFrame'
import type { ArenaLeaderboardData } from '@/lib/types'

export function ArenaLeaderboard({ data }: { data: ArenaLeaderboardData | null }) {
  return (
    <AppFrame active="leaderboard">
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8 sm:py-12">
          <Link
            href="/leaderboard"
            className="inline-flex items-center gap-2 text-sm text-mute transition-colors hover:text-fg"
          >
            <ArrowLeft className="h-4 w-4" /> Ladder
          </Link>

          <h1 className="mt-4 flex items-center gap-2 text-3xl font-black tracking-tight sm:text-4xl">
            <Trophy className="h-7 w-7 text-warm" /> Arena RP
          </h1>
          <p className="mt-2 text-sm text-mute">
            Battle Royale placements. Winner +30, top half +10, bottom half −10.
          </p>

          {!data || data.rows.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-line bg-panel/60 p-8 text-center text-sm text-mute">
              No arena ranks yet. Finish a Battle Royale to put your name on the ladder.
            </div>
          ) : (
            <>
              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                {data.rows.slice(0, 3).map((row) => (
                  <div
                    key={row.handle}
                    className={`rounded-2xl border p-4 ${
                      row.rank === 1 ? 'border-warm/40 bg-warm/10' : 'border-line bg-panel/60'
                    }`}
                  >
                    <p className="text-xs font-semibold uppercase tracking-wider text-mute">#{row.rank}</p>
                    <Link
                      href={`/profile/${encodeURIComponent(row.handle)}`}
                      className="mt-1 block truncate text-lg font-bold hover:underline"
                    >
                      {row.handle}
                    </Link>
                    <p className="tabular mt-1 font-mono text-2xl font-black text-warm">
                      {row.rp.toLocaleString('en-US')} <span className="text-xs text-mute">RP</span>
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-8 overflow-x-auto">
                <table className="w-full min-w-[420px] text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-xs text-mute">
                      <th className="w-14 py-3 font-medium">#</th>
                      <th className="py-3 font-medium">Player</th>
                      <th className="py-3 text-right font-medium">Arena RP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.rows.map((row) => (
                      <tr
                        key={row.handle}
                        className={`border-b border-line/60 ${
                          row.handle === data.me?.handle ? 'bg-warm/10' : ''
                        }`}
                      >
                        <td className={`tabular py-3 font-mono ${row.rank <= 3 ? 'font-bold text-warm' : 'text-dim'}`}>
                          {row.rank}
                        </td>
                        <td className="py-3">
                          <Link
                            href={`/profile/${encodeURIComponent(row.handle)}`}
                            className="flex items-center gap-3 outline-none focus-visible:underline"
                          >
                            <span className="w-6 font-mono text-xs text-mute">{row.flag}</span>
                            <span className="font-semibold">{row.handle}</span>
                          </Link>
                        </td>
                        <td className="tabular py-3 text-right font-mono font-semibold">
                          {row.rp.toLocaleString('en-US')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {data.me && !data.rows.some((row) => row.handle === data.me?.handle) && (
                <p className="mt-4 text-sm text-mute">
                  You have {data.me.rp.toLocaleString('en-US')} RP · rank #{data.me.rank.toLocaleString('en-US')}.
                </p>
              )}
            </>
          )}
        </div>
      </main>
    </AppFrame>
  )
}
