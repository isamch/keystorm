'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'

import { Keyboard } from '@/components/Keyboard'
import { TopBar } from '@/components/TopBar'
import { TypingText } from '@/components/TypingText'
import { useLastRun } from '@/app/providers'
import { useTyping, type RunStats } from '@/hooks/use-typing'
import type { DuelSetup, Opponent } from '@/lib/types'

type Props = {
  setup: DuelSetup
  duration?: number
}

type Phase = 'searching' | 'countdown' | 'racing' | 'done'

export function RankedDuel({ setup, duration = 60 }: Props) {
  const router = useRouter()
  const { setLast } = useLastRun()
  const opp = setup.opponent
  const [phase, setPhase] = useState<Phase>('searching')
  const [waited, setWaited] = useState(0)
  const [count, setCount] = useState(3)
  const [oppIndex, setOppIndex] = useState(0)
  const [outcome, setOutcome] = useState<'win' | 'loss' | null>(null)
  const raceStart = useRef<number | null>(null)

  const engine = useTyping(setup.text, {
    enabled: phase === 'racing',
    timeLimit: duration,
    onFinish: (s) => end(s),
  })

  const end = (s: RunStats, forced?: 'win' | 'loss') => {
    if (outcome) return
    const result = forced ?? (engine.typed.length + 1 >= oppIndex ? 'win' : 'loss')
    setOutcome(result)
    setPhase('done')
    window.setTimeout(() => {
      setLast({ mode: 'duel', stats: s, outcome: result })
      router.push('/result')
    }, 900)
  }

  // Queue: widen the rating window; a human is found at 2.5s, otherwise a labelled ghost
  useEffect(() => {
    if (phase !== 'searching') return
    const id = window.setInterval(() => setWaited((w) => w + 0.1), 100)
    return () => window.clearInterval(id)
  }, [phase])
  useEffect(() => {
    if (phase === 'searching' && waited >= (opp.isBot ? 4 : 2.5)) setPhase('countdown')
  }, [waited, phase, opp.isBot])

  // Synchronised countdown
  useEffect(() => {
    if (phase !== 'countdown') return
    if (count === 0) {
      setPhase('racing')
      raceStart.current = performance.now()
      return
    }
    const id = window.setTimeout(() => setCount((c) => c - 1), 800)
    return () => window.clearTimeout(id)
  }, [phase, count])

  // Opponent ghost advances at its WPM
  useEffect(() => {
    if (phase !== 'racing') return
    if (raceStart.current === null) raceStart.current = performance.now()
    const cps = (opp.wpm * 5) / 60
    const id = window.setInterval(() => {
      const t = (performance.now() - (raceStart.current ?? 0)) / 1000
      setOppIndex(Math.min(engine.chars.length, Math.floor(t * cps)))
    }, 100)
    return () => window.clearInterval(id)
  }, [phase, opp.wpm, engine.chars.length])

  useEffect(() => {
    if (phase === 'racing' && oppIndex >= engine.chars.length && engine.typed.length < engine.chars.length) {
      const sec = Math.max(1, engine.elapsed)
      const correct = engine.typed.filter((c, i) => c === engine.chars[i]).length
      end(
        {
          wpm: Math.round(correct / (sec / 60) / 5),
          netCpm: Math.round(correct / (sec / 60)),
          rawCpm: Math.round(engine.typed.length / (sec / 60)),
          accuracy: Math.round(engine.live.accuracy * 10) / 10,
          consistency: 78,
          seconds: Math.round(sec * 10) / 10,
          grid: Array.from({ length: Math.ceil(sec / 5) }, (_, i) => i % 4 !== 3),
        },
        'loss',
      )
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oppIndex])

  const racing = phase === 'racing'
  const remaining = Math.max(0, duration - engine.elapsed)

  return (
    <div className="flex h-screen flex-col bg-ink text-fg">
      <TopBar active="duel" quiet={racing} />

      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {phase === 'searching' && (
          <Searching
            waited={waited}
            isBot={opp.isBot}
            duration={duration}
            rating={setup.me.rating}
            onCancel={() => router.push('/daily')}
          />
        )}

        {phase === 'countdown' && <Countdown count={count} opp={opp} me={setup.me} />}

        {(phase === 'racing' || phase === 'done') && (
          <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-10">
            <div className="flex flex-col gap-3">
              <Track
                label={`${setup.me.handle} · you`}
                tone="warm"
                progress={engine.progress}
                wpm={engine.live.wpm}
              />
              <Track
                label={`${opp.handle}${opp.isBot ? ' · not rated' : ''}`}
                tone="cold"
                progress={engine.chars.length ? oppIndex / engine.chars.length : 0}
                wpm={phase === 'racing' && oppIndex > 0 ? opp.wpm : 0}
              />
            </div>

            <div className="mt-10 flex items-end justify-between border-b border-line pb-4">
              <span className="tabular font-mono text-sm text-mute">
                <span className="text-fg">{remaining.toFixed(0)}</span>s left · {engine.live.accuracy.toFixed(1)}% acc
              </span>
              <span className="flex items-baseline gap-2">
                <span className="tabular font-mono text-5xl font-bold leading-none text-warm">{engine.live.wpm}</span>
                <span className="text-sm font-semibold text-mute">WPM</span>
              </span>
            </div>

            <div className="relative mt-8">
              <TypingText
                chars={engine.chars}
                typed={engine.typed}
                started={engine.started}
                ghostIndex={oppIndex}
              />
              <AnimatePresence>
                {phase === 'done' && outcome && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                    className="absolute inset-0 grid place-items-center bg-ink/85"
                  >
                    <p className={`text-5xl font-black tracking-tight ${outcome === 'win' ? 'text-warm' : 'text-cold'}`}>
                      {outcome === 'win' ? 'You win' : `${opp.handle} wins`}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="mt-8">
              <Keyboard next={racing ? engine.chars[engine.index] : undefined} dimmed={phase === 'done'} />
            </div>

            {racing && !engine.started && (
              <p className="mt-6 text-sm text-mute">Go — start typing. First to finish wins.</p>
            )}
          </div>
        )}
      </main>
    </div>
  )
}

function Searching({
  waited,
  isBot,
  duration,
  rating,
  onCancel,
}: {
  waited: number
  isBot: boolean
  duration: number
  rating: number
  onCancel: () => void
}) {
  const range = Math.min(400, 100 + Math.floor(waited / 1.25) * 100)
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-12 sm:px-8">
      <p className="text-sm font-medium text-mute">Ranked · {duration}s · English</p>
      <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Finding your opponent</h1>
      <div className="mt-10 flex items-baseline gap-3">
        <span className="tabular font-mono text-6xl font-bold text-warm">{waited.toFixed(1)}</span>
        <span className="text-mute">seconds in queue</span>
      </div>

      <div className="mt-8 border-t border-line pt-6">
        <div className="flex justify-between text-sm">
          <span className="text-dim">Rating window</span>
          <span className="tabular font-mono">
            {rating - range} – {rating + range}
          </span>
        </div>
        <div className="relative mt-3 h-1.5 rounded-full bg-line">
          <motion.span
            className="absolute inset-y-0 rounded-full bg-warm"
            animate={{ left: `${50 - range / 8}%`, right: `${50 - range / 8}%` }}
            transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
          />
          <span className="absolute -top-1 left-1/2 h-3.5 w-0.5 -translate-x-1/2 bg-fg" />
        </div>
        <p className="mt-4 text-sm text-mute">
          {isBot && waited > 2.5
            ? 'No human found — matching you with a pacing ghost at 94% of your speed. Not rated.'
            : 'Widens every 5 seconds. If no one is found in 12s, you race a labelled pacing ghost — never an empty lobby.'}
        </p>
      </div>

      <button
        onClick={onCancel}
        className="mt-10 flex items-center gap-2 self-start whitespace-nowrap rounded-lg border border-line px-4 py-2.5 text-sm font-semibold transition-colors duration-150 ease-out hover:bg-raise"
      >
        <X className="h-4 w-4" /> Leave queue
      </button>
    </div>
  )
}

function Countdown({
  count,
  opp,
  me,
}: {
  count: number
  opp: Opponent
  me: DuelSetup['me']
}) {
  return (
    <div className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 items-center gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1fr_auto_1fr]">
      <Player handle={me.handle} country={me.country} division={me.division} rating={me.rating} tone="warm" />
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
      <Player
        handle={opp.handle}
        country={opp.flag}
        division={opp.division}
        rating={opp.isBot ? null : opp.rating}
        tone="cold"
        alignEnd
      />
    </div>
  )
}

function Player({
  handle,
  country,
  division,
  rating,
  tone,
  alignEnd,
}: {
  handle: string
  country: string
  division: string
  rating: number | null
  tone: 'warm' | 'cold'
  alignEnd?: boolean
}) {
  return (
    <div className={`min-w-0 ${alignEnd ? 'md:text-right' : ''}`}>
      <div className={`h-1 w-16 ${tone === 'warm' ? 'bg-warm' : 'bg-cold'} ${alignEnd ? 'md:ml-auto' : ''}`} />
      <p className={`mt-4 truncate text-4xl font-black tracking-tight ${tone === 'warm' ? 'text-warm' : 'text-cold'}`}>
        {handle}
      </p>
      <p className="mt-2 text-sm text-dim">
        <span className="font-mono text-mute">{country}</span> · {division}
      </p>
      {rating !== null && <p className="tabular mt-1 font-mono text-2xl font-bold">{rating}</p>}
    </div>
  )
}

function Track({ label, tone, progress, wpm }: { label: string; tone: 'warm' | 'cold'; progress: number; wpm: number }) {
  return (
    <div className="flex items-center gap-4">
      <span className={`w-36 shrink-0 truncate text-sm font-semibold sm:w-44 ${tone === 'warm' ? 'text-warm' : 'text-cold'}`}>
        {label}
      </span>
      <span className="relative h-1.5 flex-1 rounded-full bg-line">
        <span
          className={`absolute inset-y-0 left-0 rounded-full ${tone === 'warm' ? 'bg-warm' : 'bg-cold'}`}
          style={{ width: `${progress * 100}%` }}
        />
      </span>
      <span className="tabular w-16 shrink-0 text-right font-mono text-sm text-dim">{wpm} wpm</span>
    </div>
  )
}
