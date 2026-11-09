'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Ghost, RotateCcw, Swords } from 'lucide-react'

import { Keyboard } from '@/components/Keyboard'
import { TopBar } from '@/components/TopBar'
import { TypingText } from '@/components/TypingText'
import { useLastRun } from '@/app/providers'
import { useTyping, type RunStats } from '@/hooks/use-typing'
import type { GauntletData, Lang } from '@/lib/types'

type Props = {
  data: GauntletData
  guest?: boolean
  initialLang?: Lang
  attemptsUsed?: number
}

export function DailyGauntlet({ data, guest = false, initialLang = 'en', attemptsUsed = 0 }: Props) {
  const router = useRouter()
  const { setLast } = useLastRun()
  const [lang, setLang] = useState<Lang>(initialLang)
  const [result, setResult] = useState<RunStats | null>(null)
  const [runs, setRuns] = useState(attemptsUsed)

  const meta = data.langs.find((l) => l.id === lang)!
  const outOfAttempts = runs >= 3 && !result
  const engine = useTyping(data.texts[lang], {
    enabled: !result && !outOfAttempts,
    onFinish: (s) => {
      setResult(s)
      setRuns((r) => Math.min(3, r + 1))
      setLast({ mode: 'daily', stats: s })
    },
  })

  const restart = () => {
    setResult(null)
    engine.reset()
  }

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') restart()
    }
    window.addEventListener('keydown', onEsc)
    return () => window.removeEventListener('keydown', onEsc)
  })

  const racing = engine.started && !result
  const left = 3 - runs
  const percentile = result ? Math.max(1, Math.min(99, Math.round(100 - result.wpm * 0.85))) : 0

  return (
    <div className="flex h-screen flex-col bg-ink text-fg">
      <TopBar active="daily" quiet={racing} guest={guest} />

      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
          {/* Heading group */}
          <div
            className={`flex flex-col gap-5 transition-opacity duration-200 ease-out sm:flex-row sm:items-end sm:justify-between ${
              racing ? 'opacity-20' : 'opacity-100'
            }`}
          >
            <div className="min-w-0">
              <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
                Daily Gauntlet <span className="text-warm">#{data.meta.number}</span>
              </h1>
              <p className="mt-2 text-sm text-mute">
                {data.meta.weekday} · {data.meta.kind} · the same text for{' '}
                <span className="tabular text-dim">{data.meta.playersToday.toLocaleString('en-US')}</span> players today
              </p>
            </div>
            <div className="flex shrink-0 rounded-lg border border-line p-1" role="tablist" aria-label="Language">
              {data.langs.map((l) => (
                <button
                  key={l.id}
                  role="tab"
                  aria-selected={lang === l.id}
                  onClick={() => {
                    setLang(l.id)
                    setResult(null)
                  }}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-semibold transition-colors duration-150 ease-out ${
                    l.id === 'ar' ? 'font-arabic' : ''
                  } ${lang === l.id ? 'bg-fg text-ink' : 'text-mute hover:text-fg'}`}
                >
                  {l.native}
                </button>
              ))}
            </div>
          </div>

          {/* Live readout */}
          <div className="mt-8 flex items-end justify-between gap-6 border-b border-line pb-4 sm:mt-10">
            <div className="flex items-center gap-5 font-mono text-sm text-mute">
              <span className="tabular">
                <span className={racing ? 'text-fg' : ''}>{engine.elapsed.toFixed(1)}</span>s
              </span>
              <span className="tabular">{engine.live.accuracy.toFixed(1)}% acc</span>
              <Attempts used={runs} />
            </div>
            <div className="flex items-baseline gap-2">
              <span
                className={`tabular font-mono text-5xl font-bold leading-none sm:text-6xl ${
                  engine.started || result ? 'text-warm' : 'text-faint'
                }`}
              >
                {result ? result.wpm : engine.live.wpm}
              </span>
              <span className="text-sm font-semibold text-mute" title="WPM = net characters per minute ÷ 5">
                WPM
              </span>
            </div>
          </div>

          {/* The text is the game */}
          <div className="relative mt-8">
            <div className={`transition-opacity duration-200 ease-out ${result || outOfAttempts ? 'opacity-30' : ''}`}>
              <TypingText chars={engine.chars} typed={engine.typed} dir={meta.dir} started={engine.started} />
            </div>
            {lang === 'ar' && !racing && !result && (
              <p className="mt-4 text-xs text-mute">
                Layout: Arabic AZERTY (Morocco) · tashkeel off · scored in CPM, shown as WPM = CPM ÷ 5
              </p>
            )}
          </div>

          <div className="mt-8">
            <Keyboard
              next={result || outOfAttempts ? undefined : engine.chars[engine.index]}
              layout={lang === 'ar' ? 'arabic' : 'qwerty'}
              dimmed={!!result || outOfAttempts}
            />
          </div>

          {/* Below the text: hint, or the outcome */}
          <div className="mt-6 min-h-[96px]">
            {result ? (
              <Finished
                stats={result}
                percentile={percentile}
                left={left}
                guest={guest}
                onViewResult={() => router.push('/result')}
                onRetry={restart}
              />
            ) : outOfAttempts ? (
              <p className="text-sm text-dim">
                All three attempts used. Your best counts — the next Gauntlet unlocks in {data.meta.unlocksIn}.
              </p>
            ) : (
              <div className={`flex flex-col gap-1 transition-opacity duration-200 ease-out ${racing ? 'opacity-0' : ''}`}>
                <p className="text-base font-medium text-dim">
                  Start typing — the clock starts on your first key.
                </p>
                <p className="text-sm text-mute">
                  Don&apos;t look at your hands.{' '}
                  <kbd className="rounded border border-line px-1.5 font-mono text-xs">Esc</kbd> restarts. Attempt{' '}
                  {runs + 1} of 3, best one counts.
                </p>
              </div>
            )}
          </div>

          {/* Other ways in, out of the way during a race */}
          {!racing && (
            <div className="mt-auto flex flex-col gap-3 border-t border-line pt-6 text-sm sm:flex-row sm:items-center sm:gap-8">
              <button
                onClick={() => router.push('/duel')}
                className="flex items-center gap-2 whitespace-nowrap font-semibold text-fg transition-colors duration-150 ease-out hover:text-warm"
              >
                <Swords className="h-4 w-4" /> Duel now · 60s ranked
              </button>
              <button className="flex items-center gap-2 whitespace-nowrap text-dim transition-colors duration-150 ease-out hover:text-fg">
                <Ghost className="h-4 w-4" /> Ghost race your best ({data.me.bestWpm} WPM)
              </button>
              <span className="text-mute sm:ml-auto">
                Streak <span className="tabular font-semibold text-fg">{data.me.streak}</span> · 1 freeze left this week
              </span>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

function Attempts({ used }: { used: number }) {
  return (
    <span className="flex items-center gap-1.5" aria-label={`${used} of 3 attempts used`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={`h-1.5 w-4 rounded-full ${i < used ? 'bg-warm' : 'bg-line'}`} />
      ))}
    </span>
  )
}

function Finished({
  stats,
  percentile,
  left,
  guest,
  onViewResult,
  onRetry,
}: {
  stats: RunStats
  percentile: number
  left: number
  guest: boolean
  onViewResult?: () => void
  onRetry: () => void
}) {
  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-xl font-bold sm:text-2xl">
          {stats.netCpm} CPM — faster than {100 - percentile}% of players in Morocco.
        </p>
        <p className="mt-1.5 text-sm text-mute">
          {stats.accuracy.toFixed(1)}% accuracy · {stats.consistency}% consistency · {stats.seconds}s
          {guest && ' · Want a rank? Create an account after you share.'}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        <button
          onClick={onViewResult}
          className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-warm px-5 py-3 text-sm font-bold text-warm-ink transition-transform duration-100 ease-out active:scale-[0.98]"
        >
          See your card <ArrowRight className="h-4 w-4" />
        </button>
        {left > 0 && (
          <button
            onClick={onRetry}
            className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-line px-4 py-3 text-sm font-semibold transition-colors duration-150 ease-out hover:bg-raise"
          >
            <RotateCcw className="h-4 w-4" /> Retry · {left} left
          </button>
        )}
      </div>
    </div>
  )
}
