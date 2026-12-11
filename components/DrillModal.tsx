'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Check, RotateCcw, X } from 'lucide-react'

import { TypingText } from '@/components/TypingText'
import { useTyping, type RunStats } from '@/hooks/use-typing'

const DRILL_TEXT =
  'think through the thunder of a thousand thresholds. the thread of thought runs through every other word: three breaths, then three more. rather than forcing the pace, let the rhythm gather under your hands. the earth does not hurry, and neither should you. breathe, reach, return. the path through the storm is made of small, even steps, and every step is a word you already know.'

export function DrillModal({ onClose }: { onClose: () => void }) {
  const [stats, setStats] = useState<RunStats | null>(null)
  const engine = useTyping(DRILL_TEXT, { timeLimit: 90, onFinish: (s) => setStats(s) })
  const remaining = Math.max(0, 90 - engine.elapsed)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const restart = () => {
    setStats(null)
    engine.reset()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drill-title"
    >
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
        className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-y-auto rounded-2xl border border-line bg-panel p-5 shadow-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-warm">Coach drill · 90s</p>
            <h2 id="drill-title" className="mt-1 text-2xl font-black tracking-tight">
              Slow pairs, clean rhythm
            </h2>
            <p className="mt-1 text-sm text-mute">
              Built from this run:{' '}
              <span className="font-mono text-dim">
                th · ou · ea · <span className="font-arabic">ي→ة</span>
              </span>
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close drill"
            className="relative grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line text-mute transition-colors duration-150 ease-out after:absolute after:-inset-1.5 after:content-[''] hover:bg-raise hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 flex items-end justify-between gap-4 border-b border-line pb-3">
          <span className="tabular font-mono text-sm text-mute">
            <span className="text-fg">{remaining.toFixed(0)}s</span> left · {engine.live.accuracy.toFixed(1)}% acc
          </span>
          <span className="flex items-baseline gap-2">
            <span className="tabular font-mono text-4xl font-bold leading-none text-warm">
              {stats ? stats.wpm : engine.live.wpm}
            </span>
            <span className="text-xs font-semibold text-mute">WPM</span>
          </span>
        </div>

        <div className="mt-5">
          <div className={`transition-opacity duration-200 ease-out ${stats ? 'opacity-40' : ''}`}>
            <TypingText chars={engine.chars} typed={engine.typed} started={engine.started} />
          </div>
        </div>

        <div className="mt-5 min-h-[52px]" aria-live="polite">
          {stats ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span className="flex items-center gap-1.5 font-semibold text-ok">
                <Check className="h-4 w-4" /> Drill complete
              </span>
              <span className="text-mute">
                {stats.netCpm} CPM · {stats.accuracy.toFixed(1)}% acc · {stats.consistency}% consistency
              </span>
            </div>
          ) : (
            <p className="text-sm text-mute">Type the text above. The timer stops when you finish. Esc closes.</p>
          )}
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            onClick={restart}
            className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-fg transition-colors duration-150 ease-out hover:bg-raise"
          >
            <RotateCcw className="h-4 w-4" /> Restart drill
          </button>
          <button
            onClick={onClose}
            className="whitespace-nowrap rounded-lg bg-warm px-4 py-2.5 text-sm font-bold text-warm-ink transition-transform duration-100 ease-out active:scale-[0.98]"
          >
            Back to result
          </button>
        </div>
      </motion.div>
    </div>
  )
}
