'use client'

import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

import { playCountdownSound } from '@/lib/sound'

export type RaceSide = {
  handle: string
  flag: string
  division: string
  rating?: number | null
  tone: 'warm' | 'cold'
  alignEnd?: boolean
  compact?: boolean
}

export function RacePlayer({ handle, flag, division, rating, tone, alignEnd, compact = false }: RaceSide) {
  return (
    <div className={`min-w-0 ${alignEnd ? 'md:text-right' : ''}`}>
      <div className={`h-1 w-16 ${tone === 'warm' ? 'bg-warm' : 'bg-cold'} ${alignEnd ? 'md:ml-auto' : ''}`} />
      <p
        className={`mt-4 truncate font-black tracking-tight ${compact ? 'text-2xl sm:text-3xl' : 'text-4xl'} ${
          tone === 'warm' ? 'text-warm' : 'text-cold'
        }`}
      >
        {handle}
      </p>
      <p className="mt-2 text-sm text-dim">
        <span className="font-mono text-mute">{flag}</span> · {division}
      </p>
      {rating !== null && rating !== undefined && <p className="tabular mt-1 font-mono text-2xl font-bold">{rating}</p>}
    </div>
  )
}

export function RaceCountdown({ count, me, rivals }: { count: number; me: RaceSide; rivals: RaceSide[] }) {
  const compact = rivals.length > 2

  useEffect(() => {
    if (count < 0 || count > 3) return
    playCountdownSound(count)
  }, [count])

  return (
    <div className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 items-center gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1fr_auto_1fr]">
      <RacePlayer {...me} compact={compact} />
      <div className="grid h-32 w-32 place-items-center justify-self-center">
        <AnimatePresence mode="popLayout">
          <motion.span
            key={count}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
            className="tabular font-mono text-8xl font-bold"
          >
            {count || 'GO'}
          </motion.span>
        </AnimatePresence>
      </div>
      <div className={`flex min-w-0 flex-col gap-6 ${rivals.length > 1 ? 'md:items-end' : ''}`}>
        {rivals.map((rival) => (
          <RacePlayer key={rival.handle} {...rival} compact={compact} alignEnd />
        ))}
      </div>
    </div>
  )
}

export function RaceTrack({
  label,
  tone,
  progress,
  wpm,
  danger = false,
}: {
  label: string
  tone: 'warm' | 'cold'
  progress: number
  wpm: number
  danger?: boolean
}) {
  return (
    <div className="flex items-center gap-4">
      <span
        className={`w-36 shrink-0 truncate text-sm font-semibold transition-colors sm:w-44 ${
          danger ? 'text-err' : tone === 'warm' ? 'text-warm' : 'text-cold'
        }`}
      >
        {label}
      </span>
      <span className="relative h-1.5 flex-1 rounded-full bg-line">
        <motion.span
          className={`absolute inset-y-0 left-0 rounded-full transition-colors ${
            danger ? 'bg-err' : tone === 'warm' ? 'bg-warm' : 'bg-cold'
          }`}
          animate={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
        />
      </span>
      <span className={`tabular w-16 shrink-0 text-right font-mono text-sm ${danger ? 'text-err' : 'text-dim'}`}>
        {wpm} wpm
      </span>
    </div>
  )
}

export function RaceStat({ label, value, tone }: { label: string; value: string; tone?: 'err' }) {
  return (
    <div className="rounded-xl border border-line bg-ink/40 px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-mute">{label}</p>
      <p className={`tabular mt-0.5 font-mono text-lg font-bold ${tone === 'err' ? 'text-err' : 'text-fg'}`}>{value}</p>
    </div>
  )
}
