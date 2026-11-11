'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, RotateCcw } from 'lucide-react'

import { TypingText } from '@/components/TypingText'
import { useLastRun } from '@/app/providers'
import { useTyping, type RunStats } from '@/hooks/use-typing'

const DEMO_TEXT = 'the storm does not ask if you are ready.'

export function TypingDemo() {
  const { setLast } = useLastRun()
  const [active, setActive] = useState(false)
  const [result, setResult] = useState<RunStats | null>(null)

  const engine = useTyping(DEMO_TEXT, {
    enabled: active && !result,
    onFinish: (stats) => {
      setResult(stats)
      setLast({ mode: 'daily', stats })
    },
  })

  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        engine.reset()
        setResult(null)
        setActive(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, engine.reset])

  const restart = () => {
    engine.reset()
    setResult(null)
    setActive(true)
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-panel p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-mute">
          <span className="h-1.5 w-1.5 rounded-full bg-ok" />
          Live demo · the actual engine
        </div>
        <span className="font-mono text-[11px] text-faint">Grapheme-accurate · Arabic-safe</span>
      </div>

      <div className="relative mt-6 rounded-xl border border-line bg-ink/70 p-5 sm:p-7">
        <div className={active && !result ? '' : 'pointer-events-none select-none opacity-70'}>
          <TypingText chars={engine.chars} typed={engine.typed} started={engine.started} size="md" />
        </div>

        {!active && !result && (
          <div className="absolute inset-0 grid place-items-center rounded-xl bg-ink/55 backdrop-blur-[2px]">
            <button
              onClick={() => setActive(true)}
              className="group inline-flex items-center gap-2 rounded-lg bg-warm px-5 py-3 text-sm font-bold text-warm-ink shadow-lg transition-transform duration-100 active:scale-[0.98]"
            >
              Click here, then start typing
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-6 font-mono text-xs text-mute">
          <span className="tabular">
            <span className={engine.started ? 'text-fg' : ''}>{engine.elapsed.toFixed(1)}</span>s
          </span>
          <span className="tabular">{engine.live.accuracy.toFixed(1)}% acc</span>
          <span className="hidden sm:inline">Esc restarts</span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className={`tabular font-mono text-4xl font-bold leading-none ${result || engine.started ? 'text-warm' : 'text-faint'}`}>
            {result ? result.wpm : engine.live.wpm}
          </span>
          <span className="text-xs font-semibold text-mute" title="WPM = net CPM ÷ 5">
            WPM
          </span>
        </div>
      </div>

      <div className="mt-4 h-1 overflow-hidden rounded-full bg-line">
        <div
          className="h-full rounded-full bg-warm transition-[width] duration-150 ease-out"
          style={{ width: `${Math.round(engine.progress * 100)}%` }}
        />
      </div>

      {result ? (
        <div className="mt-6 flex flex-col gap-4 rounded-xl border border-warm/25 bg-warm/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-dim">
            <span className="font-bold text-fg">{result.wpm} WPM</span> · {result.accuracy.toFixed(1)}% accuracy ·{' '}
            {result.seconds}s. That was the real engine — the Gauntlet is the same, with a rank.
          </p>
          <div className="flex shrink-0 gap-2">
            <Link
              href="/play/result"
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-warm px-4 py-2.5 text-sm font-bold text-warm-ink transition-transform active:scale-[0.98]"
            >
              See your card <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              onClick={restart}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-fg transition-colors hover:bg-raise"
            >
              <RotateCcw className="h-4 w-4" /> Again
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-4 text-xs text-mute">
          {active
            ? 'Don’t look at your hands. The clock starts on your first key.'
            : 'A real typing engine, no signup, no timer until you type. Try it on your own keyboard.'}
        </p>
      )}
    </div>
  )
}
