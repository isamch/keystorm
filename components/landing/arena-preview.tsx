'use client'

import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Flame } from 'lucide-react'

const TEXT =
  'keep your wrists low and your shoulders loose. speed is not a sprint you force, it is a rhythm you find, and the rhythm only shows up when you stop fighting the keys.'

const TYPED = Math.round(TEXT.length * 0.62)

export function ArenaPreview() {
  const reduce = useReducedMotion()
  const [wpm, setWpm] = useState(94)

  useEffect(() => {
    if (reduce) return
    const id = window.setInterval(() => setWpm((w) => (w >= 101 ? 94 : w + 1)), 800)
    return () => window.clearInterval(id)
  }, [reduce])

  return (
    <div className="relative mx-auto w-full max-w-lg">
      {/* glow */}
      <div className="pointer-events-none absolute -inset-10 -z-10 rounded-full bg-warm/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-10 top-1/3 -z-10 h-40 w-40 rounded-full bg-cold/10 blur-3xl" />

      <motion.div
        initial={false}
        animate={reduce ? undefined : { y: [0, -4, 0] }}
        transition={reduce ? undefined : { duration: 9, repeat: Infinity, ease: 'easeInOut' }}
        className="relative overflow-hidden rounded-3xl border border-line bg-panel/90 p-5 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)] backdrop-blur sm:p-6"
      >
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono text-mute">RANKED DUEL · 60s</span>
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-raise px-2 py-0.5 font-mono text-[10px] text-dim">
            <span className="h-1.5 w-1.5 rounded-full bg-ok" />
            live
          </span>
        </div>

        <div className="mt-6 flex flex-col gap-4">
          <Track
            label="isam · you"
            tone="warm"
            wpm={wpm}
            animate={{ width: ['16%', '94%', '16%'] }}
            duration={7}
            reduce={!!reduce}
          />
          <Track
            label="amine.k"
            tone="cold"
            wpm={wpm - 6}
            animate={{ width: ['10%', '80%', '10%'] }}
            duration={7.6}
            reduce={!!reduce}
          />
        </div>

        <div className="mt-6 rounded-xl border border-line bg-ink/70 p-4 font-mono text-[13px] leading-7 sm:text-sm">
          <p className="line-clamp-3">
            <span className="text-fg">{TEXT.slice(0, TYPED)}</span>
            <span className="caret-idle mx-0.5 inline-block h-[1.05em] w-[2px] translate-y-[2px] bg-warm" />
            <span className="text-faint">{TEXT.slice(TYPED)}</span>
          </p>
        </div>

        <div className="mt-5 flex items-end justify-between">
          <div className="flex items-center gap-4 font-mono text-xs text-mute">
            <span className="flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5 text-warm" />
              <span className="tabular font-semibold text-fg">12</span> streak
            </span>
            <span className="tabular">97.4% acc</span>
            <span className="tabular">31s</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="tabular font-mono text-4xl font-bold leading-none text-warm">{wpm}</span>
            <span className="text-[11px] font-semibold text-mute">WPM</span>
          </div>
        </div>
      </motion.div>

      <FloatBadge
        className="-left-4 top-16 sm:-left-8"
        delay={0.6}
        reduce={!!reduce}
        tone="warm"
        text="+14 rating"
        sub="vs amine.k"
      />
      <FloatBadge
        className="-right-3 bottom-16 sm:-right-8"
        delay={0.9}
        reduce={!!reduce}
        tone="cold"
        text="Top 6%"
        sub="daily #142"
      />
    </div>
  )
}

function Track({
  label,
  tone,
  wpm,
  animate,
  duration,
  reduce,
}: {
  label: string
  tone: 'warm' | 'cold'
  wpm: number
  animate: { width: string[] }
  duration: number
  reduce: boolean
}) {
  return (
    <div className="flex items-center gap-3">
      <span className={`w-24 shrink-0 truncate text-xs font-semibold sm:w-28 ${tone === 'warm' ? 'text-warm' : 'text-cold'}`}>
        {label}
      </span>
      <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-line">
        <motion.span
          className={`absolute inset-y-0 left-0 rounded-full ${tone === 'warm' ? 'bg-warm' : 'bg-cold'}`}
          animate={reduce ? { width: tone === 'warm' ? '78%' : '66%' } : animate}
          transition={reduce ? { duration: 0 } : { duration, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
        />
      </span>
      <span className="tabular w-14 shrink-0 text-right font-mono text-xs text-dim">{wpm} wpm</span>
    </div>
  )
}

function FloatBadge({
  className,
  delay,
  reduce,
  tone,
  text,
  sub,
}: {
  className: string
  delay: number
  reduce: boolean
  tone: 'warm' | 'cold'
  text: string
  sub: string
}) {
  return (
    <motion.div
      initial={false}
      animate={reduce ? undefined : { y: [0, -7, 0] }}
      transition={reduce ? undefined : { duration: 5, repeat: Infinity, ease: 'easeInOut', delay }}
      className={`absolute hidden rounded-xl border border-line bg-panel/95 px-3.5 py-2.5 shadow-xl backdrop-blur sm:block ${className}`}
    >
      <p className={`font-mono text-sm font-bold ${tone === 'warm' ? 'text-warm' : 'text-cold'}`}>{text}</p>
      <p className="text-[10px] text-mute">{sub}</p>
    </motion.div>
  )
}
