'use client'

import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Check, Swords } from 'lucide-react'

import { ArenaPreview } from './arena-preview'

const ease = [0.23, 1, 0.32, 1] as const

export function Hero() {
  const reduce = useReducedMotion()
  const rise = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 18 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.6, delay, ease },
        }

  return (
    <section className="relative overflow-hidden">
      <div className="landing-grid pointer-events-none absolute inset-0 -z-10" aria-hidden />
      <div className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-warm/[0.07] blur-[120px]" aria-hidden />
      <div className="pointer-events-none absolute -right-40 top-24 -z-10 h-72 w-72 rounded-full bg-cold/10 blur-[100px]" aria-hidden />

      <div className="mx-auto grid w-full max-w-6xl items-center gap-14 px-5 pb-20 pt-14 sm:px-8 sm:pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:pb-28">
        <div className="min-w-0">
          <motion.div {...rise(0)}>
            <Link
              href="/play/daily"
              className="group inline-flex items-center gap-2 rounded-full border border-line bg-panel/70 py-1 pr-3 pl-1.5 text-xs font-medium text-dim backdrop-blur transition-colors hover:border-warm/40 hover:text-fg"
            >
              <span className="flex items-center gap-1.5 rounded-full bg-warm/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-warm">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-warm opacity-60 motion-reduce:animate-none" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-warm" />
                </span>
                Live
              </span>
              Daily Gauntlet #142 · 18,204 played today
              <ArrowRight className="h-3 w-3 text-mute transition-transform group-hover:translate-x-0.5" />
            </Link>
          </motion.div>

          <motion.h1
            {...rise(0.06)}
            className="mt-6 text-5xl font-black leading-[0.92] tracking-[-0.045em] text-balance sm:text-6xl lg:text-7xl"
          >
            <span className="block">Typing is a sport.</span>
            <span className="mt-2 block">
              Keystorm <span className="bg-linear-to-br from-warm via-[#ffc24d] to-[#ff8a00] bg-clip-text italic text-transparent">is its arena.</span>
            </span>
          </motion.h1>

          <motion.p {...rise(0.14)} className="mt-6 max-w-xl text-base leading-relaxed text-dim sm:text-lg">
            60-second ranked duels, a daily text the whole world plays, and a coach that tells you exactly which keys cost
            you milliseconds. Arabic‑first. No signup wall. One minute to your first rank.
          </motion.p>

          <motion.div {...rise(0.22)} className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/play/daily"
              className="group inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-warm px-6 py-3.5 text-sm font-bold text-warm-ink transition-transform duration-100 active:scale-[0.98]"
            >
              Play the Daily Gauntlet
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/play/duel"
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-line px-6 py-3.5 text-sm font-semibold text-fg transition-colors duration-150 hover:bg-raise"
            >
              <Swords className="h-4 w-4" />
              Enter a duel
            </Link>
          </motion.div>

          <ul className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-mute">
            {['No signup to play', 'Arabic included from day one', 'Keyboard-first, desktop-ready'].map((item) => (
              <li key={item} className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-ok" strokeWidth={2.5} />
                {item}
              </li>
            ))}
          </ul>

          <div className="mt-10 grid max-w-md grid-cols-3 gap-5 border-t border-line pt-6">
            <Stat value="18.2k" label="played today" />
            <Stat value="6" label="scripts at launch" />
            <Stat value="60s" label="per ranked duel" />
          </div>
        </div>

        <div className="min-w-0">
          <ArenaPreview />
        </div>
      </div>
    </section>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="tabular font-mono text-2xl font-bold text-fg sm:text-3xl">{value}</p>
      <p className="mt-1 text-[11px] leading-snug text-mute">{label}</p>
    </div>
  )
}
