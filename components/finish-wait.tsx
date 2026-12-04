'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, Loader2, SkipForward, X } from 'lucide-react'

export type WaitPlayer = {
  label: string
  flag?: string
  isMe?: boolean
  /** `typing` players flip to `finished` after `finishInMs`. */
  state: 'finished' | 'typing' | 'eliminated'
  wpm?: number
  /** Milliseconds from mount until this player finishes (simulated). */
  finishInMs?: number
}

type Props = {
  /** Small label above the headline. */
  eyebrow?: string
  /** Headline copy; defaults to "You finished first". */
  headline?: string
  /** Your net WPM, shown as the hero number. */
  myWpm: number
  players: WaitPlayer[]
  /** Called once every racer has finished (or after the safety timeout). */
  onDone: () => void
  onSkip: () => void
  /** Extra delay after all finish before revealing results. */
  revealDelayMs?: number
}

/**
 * Quiz-style waiting room: shows you finished, then watches the other racers
 * finish in (simulated) real time before revealing results. Always skippable.
 */
export function FinishWait({
  eyebrow = 'Waiting for others',
  headline = 'You finished first',
  myWpm,
  players,
  onDone,
  onSkip,
  revealDelayMs = 900,
}: Props) {
  const reduce = useReducedMotion()
  const [finished, setFinished] = useState<Set<string>>(
    () => new Set(players.filter((p) => p.state !== 'typing').map((p) => p.label)),
  )
  const doneRef = useRef(false)

  const sig = useMemo(
    () => players.map((p) => `${p.label}:${p.state}:${p.finishInMs ?? ''}`).join('|'),
    [players],
  )

  useEffect(() => {
    const start = performance.now()
    const id = window.setInterval(() => {
      const t = performance.now() - start
      setFinished((prev) => {
        let changed = false
        const next = new Set(prev)
        players.forEach((p) => {
          if (p.state === 'typing' && p.finishInMs != null && t >= p.finishInMs && !next.has(p.label)) {
            next.add(p.label)
            changed = true
          }
        })
        return changed ? next : prev
      })
    }, 110)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig])

  const racers = players.filter((p) => p.state !== 'eliminated')
  const doneCount = racers.filter((p) => finished.has(p.label)).length
  const allDone = racers.length > 0 && doneCount >= racers.length

  useEffect(() => {
    if (!allDone || doneRef.current) return
    doneRef.current = true
    const id = window.setTimeout(onDone, revealDelayMs)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allDone])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault()
        onSkip()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="finish-wait-title"
      className="relative mx-auto w-full max-w-md overflow-hidden rounded-2xl border border-line bg-panel/90 p-5 shadow-[0_20px_60px_-24px_rgba(0,0,0,0.8)] backdrop-blur-md sm:p-6"
    >
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ok/15 text-ok">
          <Check className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-mute">{eyebrow}</p>
          <h2 id="finish-wait-title" className="mt-0.5 text-lg font-black tracking-tight">
            {headline}
          </h2>
          <p className="mt-0.5 text-sm text-mute">
            <span className="tabular font-mono font-bold text-warm">{myWpm}</span> WPM · waiting for the rest to finish
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between text-xs font-semibold text-mute">
        <span>
          {doneCount} of {racers.length} finished
        </span>
        {allDone && <span className="text-ok">All racers in — revealing results…</span>}
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
        <motion.span
          className={`block h-full rounded-full ${allDone ? 'bg-ok' : 'bg-warm'}`}
          animate={{ width: `${racers.length ? (doneCount / racers.length) * 100 : 0}%` }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
        />
      </div>

      <ul className="mt-4 space-y-1.5">
        <AnimatePresence initial={false}>
          {players.map((p) => {
            const isDone = finished.has(p.label)
            const eliminated = p.state === 'eliminated'
            return (
              <motion.li
                key={p.label}
                layout
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2 }}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-sm ${
                  p.isMe ? 'border-warm/40 bg-warm/10 font-semibold' : 'border-line bg-ink/40'
                }`}
              >
                <span
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                    p.isMe ? 'bg-warm/20 text-warm' : 'bg-raise text-cold'
                  }`}
                >
                  {p.flag ?? p.label.slice(0, 2).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  {p.label}
                  {p.isMe && <span className="ml-1.5 text-[10px] uppercase tracking-wider text-warm">you</span>}
                </span>
                {eliminated ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-err">
                    <X className="h-3.5 w-3.5" /> Out
                  </span>
                ) : isDone ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-ok">
                    <Check className="h-3.5 w-3.5" />
                    {p.wpm != null ? `${p.wpm} WPM` : 'Done'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-mute">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Typing…
                  </span>
                )}
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ul>

      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={onSkip}
          autoFocus
          className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-dim transition-colors hover:bg-raise hover:text-fg"
        >
          <SkipForward className="h-3.5 w-3.5" />
          Skip to results
        </button>
      </div>
    </motion.div>
  )
}
