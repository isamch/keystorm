'use client'

import { Play, TrendingDown } from 'lucide-react'

import { BIGRAMS_ERR, BIGRAMS_SLOW, ERROR_TAXONOMY, KEY_HEAT } from '@/lib/mock-data'

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']

const ARABIC = /[\u0600-\u06FF]/

export function CoachPanel({ onDrill }: { onDrill?: () => void }) {
  const maxMs = Math.max(...BIGRAMS_SLOW.map((b) => b.ms))
  return (
    <div className="flex flex-col gap-10 pb-10">
      {/* The one action */}
      <div className="flex flex-col gap-4 rounded-xl bg-raise p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-mute">Your drill, built from this run</p>
          <p className="mt-1 font-mono text-lg font-semibold">
            th · ou · ea · <span className="font-arabic">ي→ة</span>
          </p>
        </div>
        <button
          onClick={onDrill}
          className="flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-fg px-5 py-2.5 text-sm font-bold text-ink transition-transform duration-100 ease-out active:scale-[0.98]"
        >
          <Play className="h-4 w-4" /> Start 90s drill
        </button>
      </div>

      {/* Heatmap */}
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-semibold">Key latency vs your baseline</h3>
          <Legend />
        </div>
        <div className="mt-4 flex flex-col gap-1.5">
          {ROWS.map((row, r) => (
            <div key={row} className="flex gap-1.5" style={{ paddingLeft: `${r * 4}%` }}>
              {row.split('').map((k) => {
                const v = KEY_HEAT[k] ?? 1
                const slow = Math.max(0, Math.min(1, (v - 0.9) / 0.7))
                return (
                  <div
                    key={k}
                    className="relative grid aspect-square min-w-0 max-w-14 flex-1 place-items-center rounded-md border border-line font-mono text-sm"
                    style={{ backgroundColor: `color-mix(in srgb, var(--color-warm) ${Math.round(slow * 85)}%, var(--color-panel))` }}
                    title={`${k}: ${Math.round(v * 100)}% of baseline`}
                  >
                    <span className={slow > 0.55 ? 'font-bold text-warm-ink' : 'text-dim'}>{k}</span>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-10 md:grid-cols-2">
        {/* Slowest pairs */}
        <div>
          <h3 className="font-semibold">Slowest letter pairs</h3>
          <ul className="mt-4 flex flex-col gap-3">
            {BIGRAMS_SLOW.map((b) => (
              <li key={b.pair} className="grid grid-cols-[3.5rem_1fr_4rem] items-center gap-3 text-sm">
                <span className={`font-mono font-semibold ${ARABIC.test(b.pair) ? 'font-arabic' : ''}`}>{b.pair}</span>
                <span className="relative h-2 rounded-full bg-line">
                  <span className="absolute inset-y-0 left-0 rounded-full bg-warm" style={{ width: `${(b.ms / maxMs) * 100}%` }} />
                  <span
                    className="absolute -inset-y-1 w-0.5 bg-dim"
                    style={{ left: `${(b.global / maxMs) * 100}%` }}
                    title="Global median"
                  />
                </span>
                <span className="tabular text-right font-mono text-dim">{b.ms}ms</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-mute">Tick = global median for the same pair.</p>
        </div>

        {/* Errors */}
        <div>
          <h3 className="font-semibold">Where errors happened</h3>
          <ul className="mt-4 divide-y divide-line border-y border-line text-sm">
            {ERROR_TAXONOMY.map((e) => (
              <li key={e.kind} className="flex items-center justify-between py-2.5">
                <span className="text-dim">
                  {e.kind}
                  {e.note && <span className="ml-2 text-xs text-mute">{e.note}</span>}
                </span>
                <span className="tabular font-mono font-semibold">{e.count}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-dim">
            Most error-prone:{' '}
            {BIGRAMS_ERR.slice(0, 3).map((b, i) => (
              <span key={b.pair}>
                <span className={`font-mono text-fg ${ARABIC.test(b.pair) ? 'font-arabic' : ''}`}>{b.pair}</span>{' '}
                <span className="text-mute">{b.rate}%</span>
                {i < 2 ? ', ' : ''}
              </span>
            ))}
          </p>
        </div>
      </div>

      <p className="flex items-start gap-2 border-t border-line pt-5 text-base">
        <TrendingDown className="mt-0.5 h-5 w-5 shrink-0 text-ok" />
        <span>
          Your <span className="font-mono font-semibold">ou</span> latency improved{' '}
          <span className="font-semibold text-ok">18%</span> in 14 days.
        </span>
      </p>
    </div>
  )
}

function Legend() {
  return (
    <span className="flex items-center gap-2 text-xs text-mute">
      faster
      <span className="flex gap-0.5">
        {[0, 25, 50, 85].map((p) => (
          <span
            key={p}
            className="h-2 w-4 rounded-sm border border-line"
            style={{ backgroundColor: `color-mix(in srgb, var(--color-warm) ${p}%, var(--color-panel))` }}
          />
        ))}
      </span>
      slower
    </span>
  )
}
