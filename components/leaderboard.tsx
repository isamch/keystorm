'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, ShieldCheck } from 'lucide-react'

import { TopBar } from '@/components/TopBar'
import type { LeaderboardData } from '@/lib/types'

type Props = {
  data: LeaderboardData
  initialScope?: string
  mode?: string
}

const SCOPES = [
  { id: 'global', label: 'Global' },
  { id: 'arabic', label: 'Arabic' },
  { id: 'arabizi', label: 'Arabizi' },
  { id: 'morocco', label: 'Morocco' },
]

const MENA = ['MA', 'EG', 'SA', 'JO', 'DZ', 'TN']
const NORTH_AFRICA = ['MA', 'DZ', 'TN', 'EG']

export function Leaderboard({ data, initialScope = 'global', mode = '60s' }: Props) {
  const [active, setActive] = useState(initialScope)
  const { me, league } = data

  const rows =
    active === 'morocco'
      ? data.rows.filter((r) => NORTH_AFRICA.includes(r.flag))
      : active === 'global'
        ? data.rows
        : data.rows.filter((r) => MENA.includes(r.flag))

  return (
    <div className="flex h-screen flex-col bg-ink text-fg">
      <TopBar active="leaderboard" />
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-8 sm:px-8 sm:py-12 lg:grid-cols-[minmax(0,1fr)_300px]">
          <section className="min-w-0">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Leaderboard</h1>
                <p className="mt-2 text-sm text-mute">
                  {me.season.name} · week {me.season.week} of {me.season.weeks} · {me.season.daysLeft} days left · ranked{' '}
                  {mode}
                </p>
              </div>
              <div className="flex rounded-lg border border-line p-1" role="tablist">
                {SCOPES.map((s) => (
                  <button
                    key={s.id}
                    role="tab"
                    aria-selected={active === s.id}
                    onClick={() => setActive(s.id)}
                    className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-semibold transition-colors duration-150 ease-out ${
                      active === s.id ? 'bg-fg text-ink' : 'text-mute hover:text-fg'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-8 overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-mute">
                    <th className="w-14 py-3 font-medium">#</th>
                    <th className="py-3 font-medium">Player</th>
                    <th className="py-3 text-right font-medium">Rating</th>
                    <th className="py-3 text-right font-medium">Best WPM</th>
                    <th className="hidden py-3 text-right font-medium sm:table-cell">Accuracy</th>
                    <th className="hidden py-3 text-right font-medium md:table-cell">Races</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.handle} className="border-b border-line/60">
                      <td className="py-3.5">
                        <span className={`tabular font-mono ${i < 3 ? 'text-lg font-bold text-warm' : 'text-dim'}`}>{i + 1}</span>
                      </td>
                      <td className="py-3.5">
                        <span className="flex items-center gap-3">
                          <span className="w-6 font-mono text-xs text-mute">{r.flag}</span>
                          <span className={`font-semibold ${i < 3 ? 'text-base' : ''}`}>{r.handle}</span>
                          {r.rank <= 3 && <ShieldCheck className="h-3.5 w-3.5 text-mute" aria-label="Replay verified" />}
                          <Trend v={r.trend} />
                        </span>
                      </td>
                      <td className="tabular py-3.5 text-right font-mono font-semibold">{r.rating}</td>
                      <td className="tabular py-3.5 text-right font-mono text-dim">{r.bestWpm}</td>
                      <td className="tabular hidden py-3.5 text-right font-mono text-dim sm:table-cell">{r.accuracy}%</td>
                      <td className="tabular hidden py-3.5 text-right font-mono text-mute md:table-cell">
                        {r.races.toLocaleString('en-US')}
                      </td>
                    </tr>
                  ))}
                  <tr aria-hidden>
                    <td colSpan={6} className="py-2 text-center font-mono text-xs text-faint">
                      ···
                    </td>
                  </tr>
                  <tr className="bg-warm/10">
                    <td className="py-3.5 pl-2">
                      <span className="tabular font-mono text-warm">{me.globalRank.toLocaleString('en-US')}</span>
                    </td>
                    <td className="py-3.5">
                      <span className="flex items-center gap-3">
                        <span className="w-6 font-mono text-xs text-mute">{me.country}</span>
                        <span className="font-semibold text-warm">{me.handle} · you</span>
                        <span className="text-xs text-mute">{me.division}</span>
                      </span>
                    </td>
                    <td className="tabular py-3.5 text-right font-mono font-semibold">{me.rating}</td>
                    <td className="tabular py-3.5 text-right font-mono text-dim">{me.bestWpm}</td>
                    <td className="tabular hidden py-3.5 text-right font-mono text-dim sm:table-cell">{me.accuracy}%</td>
                    <td className="tabular hidden py-3.5 pr-2 text-right font-mono text-mute md:table-cell">
                      {me.season.wins + me.season.losses}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mt-4 flex items-center gap-2 text-xs text-mute">
              <ShieldCheck className="h-3.5 w-3.5" /> Top-100 runs are replay-verified. Sustained speeds above 300 CPM
              wait for review before appearing.
            </p>
          </section>

          <aside className="min-w-0">
            <h2 className="text-lg font-bold">Your weekly league</h2>
            <p className="mt-1 text-sm text-mute">Diamond · 30 players · resets Sunday 23:59</p>
            <ol className="mt-5 text-sm">
              {league.map((l, i) => {
                const promote = l.pos <= 5
                const demote = l.pos >= 26
                return (
                  <li key={l.handle}>
                    {i > 0 && league[i - 1].pos + 1 !== l.pos && (
                      <div className="py-1 text-center font-mono text-xs text-faint">···</div>
                    )}
                    {l.pos === 6 && (
                      <div className="flex items-center gap-2 py-2 text-[11px] font-medium text-ok">
                        <ArrowUp className="h-3 w-3" /> promotion
                        <span className="h-px flex-1 bg-ok/40" />
                      </div>
                    )}
                    {l.pos === 26 && (
                      <div className="flex items-center gap-2 py-2 text-[11px] font-medium text-err">
                        <ArrowDown className="h-3 w-3" /> demotion
                        <span className="h-px flex-1 bg-err/40" />
                      </div>
                    )}
                    <div className={`flex items-center gap-3 rounded-md px-2 py-2 ${l.me ? 'bg-warm/10 text-warm' : ''}`}>
                      <span className={`tabular w-6 font-mono ${promote ? 'text-fg' : demote ? 'text-mute' : 'text-dim'}`}>
                        {l.pos}
                      </span>
                      <span className={`min-w-0 flex-1 truncate ${l.me ? 'font-semibold' : ''}`}>{l.handle}</span>
                      <span className="tabular font-mono text-dim">{l.points}</span>
                    </div>
                  </li>
                )
              })}
            </ol>
          </aside>
        </div>
      </main>
    </div>
  )
}

function Trend({ v }: { v: number }) {
  if (v === 0) return null
  return (
    <span className={`flex items-center font-mono text-xs ${v > 0 ? 'text-ok' : 'text-err'}`}>
      {v > 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
      {Math.abs(v)}
    </span>
  )
}
