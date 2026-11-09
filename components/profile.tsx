'use client'

import { useRouter } from 'next/navigation'
import { Flame, Swords } from 'lucide-react'

import { TopBar } from '@/components/TopBar'
import type { ProfileData } from '@/lib/types'

type Props = {
  data: ProfileData
}

export function Profile({ data }: Props) {
  const router = useRouter()
  const { me, weeklyWpm, weeklyAcc, recentRuns, rivals, joined } = data
  const handle = me.handle
  const gain = weeklyWpm[weeklyWpm.length - 1] - weeklyWpm[0]

  return (
    <div className="flex h-screen flex-col bg-ink text-fg">
      <TopBar active="profile" />
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
          {/* Identity */}
          <header className="flex flex-col gap-6 border-b border-line pb-8 md:flex-row md:items-end md:justify-between">
            <div className="flex items-center gap-5">
              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-warm text-xl font-black text-warm-ink sm:h-20 sm:w-20 sm:text-2xl">
                {handle.slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-3xl font-black tracking-tight sm:text-4xl">@{handle}</h1>
                <p className="mt-1 text-sm text-mute">
                  <span className="font-mono">{me.country}</span> · {me.name} · joined {joined}
                </p>
              </div>
            </div>
            <dl className="flex flex-wrap gap-x-10 gap-y-4">
              <div>
                <dt className="text-xs text-mute">{me.division}</dt>
                <dd className="tabular font-mono text-4xl font-bold text-warm">{me.rating}</dd>
              </div>
              <div>
                <dt className="text-xs text-mute">Season record</dt>
                <dd className="tabular mt-1.5 font-mono text-2xl font-bold">
                  {me.season.wins}–{me.season.losses}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-mute">Streak</dt>
                <dd className="mt-1.5 flex items-center gap-1.5 font-mono text-2xl font-bold">
                  <Flame className="h-5 w-5 text-warm" /> {me.streak}
                </dd>
              </div>
            </dl>
          </header>

          <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section className="min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-bold">Speed, weekly median</h2>
                <p className="text-sm text-dim">
                  <span className="font-semibold text-ok">+{gain} WPM</span> in 14 weeks
                </p>
              </div>
              <LineChart values={weeklyWpm} />
              <div className="mt-2 flex justify-between font-mono text-xs text-mute">
                <span>Aug 3</span>
                <span>Sep 14</span>
                <span>This week</span>
              </div>

              <dl className="mt-8 grid grid-cols-3 border-y border-line py-5">
                <Small label="Best WPM" value={me.bestWpm} />
                <Small label="Median WPM" value={me.medianWpm} />
                <Small label="Accuracy" value={`${weeklyAcc[weeklyAcc.length - 1]}%`} />
              </dl>

              <h2 className="mt-12 text-lg font-bold">Recent runs</h2>
              <ul className="mt-4 divide-y divide-line border-y border-line text-sm">
                {recentRuns.map((r) => (
                  <li key={r.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-4 py-3 sm:grid-cols-[1fr_5rem_5rem_4rem_6rem]">
                    <span className="min-w-0 truncate">
                      <span className="font-medium">{r.mode}</span>
                      {r.vs && <span className="text-mute"> vs {r.vs}</span>}
                    </span>
                    <span
                      className={`font-mono text-xs font-semibold ${
                        r.result === 'W' ? 'text-ok' : r.result === 'L' ? 'text-err' : 'text-dim'
                      }`}
                    >
                      {r.result === 'W' ? 'Win' : r.result === 'L' ? 'Loss' : r.result}
                    </span>
                    <span className="tabular text-right font-mono">{r.wpm} wpm</span>
                    <span
                      className={`tabular hidden text-right font-mono sm:block ${
                        r.delta === null ? 'text-faint' : r.delta > 0 ? 'text-ok' : 'text-err'
                      }`}
                    >
                      {r.delta === null ? '—' : r.delta > 0 ? `+${r.delta}` : `−${Math.abs(r.delta)}`}
                    </span>
                    <span className="hidden text-right text-xs text-mute sm:block">{r.when}</span>
                  </li>
                ))}
              </ul>
            </section>

            <aside className="min-w-0">
              <h2 className="text-lg font-bold">Rivals</h2>
              <p className="mt-1 text-sm text-mute">Closest-rated friends, head to head this season.</p>
              <ul className="mt-5 flex flex-col gap-1">
                {rivals.map((r) => (
                  <li key={r.handle} className="flex items-center gap-3 border-b border-line py-3">
                    <span className="w-6 font-mono text-xs text-mute">{r.flag}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-cold">{r.handle}</span>
                      <span className="tabular block font-mono text-xs text-mute">
                        {r.rating} · {r.gap > 0 ? `${r.gap} above you` : `${Math.abs(r.gap)} below you`}
                      </span>
                    </span>
                    <span className="tabular font-mono text-sm font-semibold">{r.record}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-sm text-dim">
                You and <span className="text-cold">{rivals[0]?.handle}</span> are {Math.abs(rivals[0]?.gap ?? 0)} rating
                apart.
              </p>
              <button
                onClick={() => router.push('/duel')}
                className="mt-4 flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-warm px-4 py-2.5 text-sm font-bold text-warm-ink transition-transform duration-100 ease-out active:scale-[0.98]"
              >
                <Swords className="h-4 w-4" /> Challenge {rivals[0]?.handle}
              </button>
            </aside>
          </div>
        </div>
      </main>
    </div>
  )
}

function Small({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-mute">{label}</dt>
      <dd className="tabular mt-1 font-mono text-xl font-bold">{value}</dd>
    </div>
  )
}

function LineChart({ values }: { values: number[] }) {
  const w = 640
  const h = 200
  const min = Math.min(...values) - 4
  const max = Math.max(...values) + 4
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - ((v - min) / (max - min)) * h] as const)
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const [lx, ly] = pts[pts.length - 1]
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-6 h-auto w-full overflow-visible">
      {[0.25, 0.5, 0.75].map((f) => (
        <line key={f} x1={0} x2={w} y1={h * f} y2={h * f} stroke="var(--color-line)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      ))}
      <path d={d} fill="none" stroke="var(--color-warm)" strokeWidth={2.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <circle cx={lx} cy={ly} r={4} fill="var(--color-warm)" />
      <text x={lx - 8} y={ly - 12} textAnchor="end" fill="var(--color-fg)" fontSize={14} fontFamily="JetBrains Mono" fontWeight={700}>
        {values[values.length - 1]}
      </text>
    </svg>
  )
}
