'use client'

import { motion } from 'framer-motion'

type Props = {
  label: string
  tone: 'warm' | 'cold'
  progress: number
  wpm: number
}

/** A single race lane: who is racing, how far along, and their pace. */
export function Track({ label, tone, progress, wpm }: Props) {
  const clamped = Math.max(0, Math.min(1, progress))
  return (
    <div className="flex items-center gap-3 sm:gap-4">
      <span
        className={`w-24 shrink-0 truncate text-xs font-semibold sm:w-36 sm:text-sm ${
          tone === 'warm' ? 'text-warm' : 'text-cold'
        }`}
      >
        {label}
      </span>
      <span className="relative h-1.5 flex-1 rounded-full bg-line">
        <motion.span
          className={`absolute inset-y-0 left-0 rounded-full ${tone === 'warm' ? 'bg-warm' : 'bg-cold'}`}
          animate={{ width: `${clamped * 100}%` }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
        />
      </span>
      <span className="tabular w-14 shrink-0 text-right font-mono text-xs text-dim sm:w-16 sm:text-sm">{wpm} wpm</span>
    </div>
  )
}
