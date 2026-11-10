'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Clock, Ghost, ShieldCheck, User, X } from 'lucide-react'

import { AppFrame } from '@/components/AppFrame'
import { Keyboard } from '@/components/Keyboard'
import { TypingText } from '@/components/TypingText'
import { useLastRun } from '@/app/providers'
import { useTyping, type RunStats } from '@/hooks/use-typing'
import type { DuelSetup, Opponent } from '@/lib/types'

type Props = {
  setup: DuelSetup
  duration?: number
  initialMode?: 'human' | 'bot'
  challenging?: string
}

type Phase = 'lobby' | 'searching' | 'countdown' | 'racing' | 'done'
type Mode = 'human' | 'bot'

const DURATIONS = [30, 60, 120] as const

export function RankedDuel({ setup, duration = 60, initialMode = 'human', challenging }: Props) {
  const router = useRouter()
  const { setLast } = useLastRun()
  const [phase, setPhase] = useState<Phase>('lobby')
  const [mode, setMode] = useState<Mode>(initialMode)
  const [limit, setLimit] = useState(duration)
  const [waited, setWaited] = useState(0)
  const [count, setCount] = useState(3)
  const [oppIndex, setOppIndex] = useState(0)
  const [outcome, setOutcome] = useState<'win' | 'loss' | null>(null)
  const raceStart = useRef<number | null>(null)

  const opp = mode === 'bot' ? setup.bot : setup.opponent

  const end = (s: RunStats, forced?: 'win' | 'loss') => {
    if (outcome) return
    const myCorrect = Math.round((s.netCpm * s.seconds) / 60)
    const result = forced ?? (myCorrect >= oppIndex ? 'win' : 'loss')
    setOutcome(result)
    setPhase('done')
    window.setTimeout(() => {
      setLast({ mode: 'duel', stats: s, outcome: result, opponent: opp, duration: limit })
      router.push('/result')
    }, 1400)
  }

  const engine = useTyping(setup.text, {
    enabled: phase === 'racing',
    timeLimit: limit,
    onFinish: (s) => end(s),
  })

  // Queue: widen the rating window; a human is found quickly, otherwise a labelled ghost
  useEffect(() => {
    if (phase !== 'searching') return
    const id = window.setInterval(() => setWaited((w) => w + 0.1), 100)
    return () => window.clearInterval(id)
  }, [phase])

  useEffect(() => {
    if (phase !== 'searching') return
    const threshold = mode === 'bot' ? 1.6 : 2.5
    if (waited >= threshold) setPhase('countdown')
  }, [waited, phase, mode])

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

  const forfeit = () => {
    if (phase !== 'racing') return
    const sec = Math.max(1, engine.elapsed)
    const correct = engine.typed.filter((c, i) => c === engine.chars[i]).length
    end(
      {
        wpm: Math.round(correct / (sec / 60) / 5),
        netCpm: Math.round(correct / (sec / 60)),
        rawCpm: Math.round(engine.typed.length / (sec / 60)),
        accuracy: Math.round(engine.live.accuracy * 10) / 10,
        consistency: 62,
        seconds: Math.round(sec * 10) / 10,
        grid: Array.from({ length: Math.max(1, Math.ceil(sec / 5)) }, () => true),
      },
      'loss',
    )
  }

  const forfeitRef = useRef(forfeit)
  forfeitRef.current = forfeit

  useEffect(() => {
    if (phase !== 'racing') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        forfeitRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase])

  const startQueue = () => {
    engine.reset()
    raceStart.current = null
    setWaited(0)
    setCount(3)
    setOppIndex(0)
    setOutcome(null)
    setPhase('searching')
  }

  const cancelSearch = () => {
    setWaited(0)
    setCount(3)
    setPhase('lobby')
  }

  const racing = phase === 'racing'
  const remaining = Math.max(0, limit - engine.elapsed)

  return (
    <AppFrame active="duel" quiet={racing}>
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {phase === 'lobby' && (
          <Lobby
            me={setup.me}
            mode={mode}
            onMode={setMode}
            limit={limit}
            onLimit={setLimit}
            onStart={startQueue}
            onLeave={() => router.push('/daily')}
            challenging={challenging}
          />
        )}

        {phase === 'searching' && (
          <Searching
            waited={waited}
            mode={mode}
            duration={limit}
            rating={setup.me.rating}
            onCancel={cancelSearch}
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
              <p className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-mute">
                <span>Go — start typing. First to finish wins.</span>
                <span className="flex items-center gap-1.5">
                  <kbd className="rounded border border-line px-1.5 font-mono text-xs">Esc</kbd> forfeits
                </span>
              </p>
            )}
          </div>
        )}
      </main>
    </AppFrame>
  )
}

function Lobby({
  me,
  mode,
  onMode,
  limit,
  onLimit,
  onStart,
  onLeave,
  challenging,
}: {
  me: DuelSetup['me']
  mode: Mode
  onMode: (m: Mode) => void
  limit: number
  onLimit: (d: number) => void
  onStart: () => void
  onLeave: () => void
  challenging?: string
}) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-5 py-12 sm:px-8">
      <p className="text-sm font-medium text-mute">Ranked arena · English text</p>
      <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Choose your duel</h1>
      <p className="mt-3 max-w-lg text-base leading-relaxed text-dim">
        One text, one clock, no excuses. You&apos;re <span className="font-semibold text-fg">@{me.handle}</span> at{' '}
        <span className="tabular font-mono text-fg">{me.rating}</span> · {me.division}.
      </p>
      {challenging && (
        <p className="mt-2 text-sm font-semibold text-cold">
          Challenge: @{challenging}
        </p>
      )}

      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <ModeCard
          selected={mode === 'human'}
          onClick={() => onMode('human')}
          icon={<User className="h-4 w-4" />}
          title="Human"
          line="Ranked · rating on the line"
          note="Closest rating. Window widens every 5s."
        />
        <ModeCard
          selected={mode === 'bot'}
          onClick={() => onMode('bot')}
          icon={<Ghost className="h-4 w-4" />}
          title="Pacing ghost"
          line="Practice · unrated"
          note="A ghost at 94% of your speed. No rating change."
        />
      </div>

      <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-line pt-6">
        <div>
          <p className="text-sm font-semibold">Race length</p>
          <div className="mt-2 flex gap-2" role="group" aria-label="Race length">
            {DURATIONS.map((d) => (
              <button
                key={d}
                onClick={() => onLimit(d)}
                aria-pressed={limit === d}
                className={`tabular flex items-center gap-1.5 rounded-lg border px-3 py-2 font-mono text-sm font-semibold transition-colors duration-150 ease-out ${
                  limit === d ? 'border-warm bg-warm/10 text-warm' : 'border-line text-mute hover:bg-raise hover:text-fg'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                {d}s
              </button>
            ))}
          </div>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-mute">
          <ShieldCheck className="h-3.5 w-3.5" />
          {mode === 'human' ? 'Rated · anti-cheat on' : 'Unrated · no rank change'}
        </p>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button
          onClick={onStart}
          className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-warm px-5 py-3 text-sm font-bold text-warm-ink transition-transform duration-100 ease-out active:scale-[0.98]"
        >
          Find opponent <ArrowRight className="h-4 w-4" />
        </button>
        <button
          onClick={onLeave}
          className="whitespace-nowrap rounded-lg border border-line px-4 py-3 text-sm font-semibold text-dim transition-colors duration-150 ease-out hover:bg-raise hover:text-fg"
        >
          Daily Gauntlet
        </button>
        <span className="text-xs text-mute sm:ml-auto">Esc forfeits once the race starts</span>
      </div>
    </div>
  )
}

function ModeCard({
  selected,
  onClick,
  icon,
  title,
  line,
  note,
}: {
  selected: boolean
  onClick: () => void
  icon: React.ReactNode
  title: string
  line: string
  note: string
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={selected}
      className={`rounded-xl border p-4 text-left transition-colors duration-150 ease-out ${
        selected ? 'border-warm bg-warm/[0.07]' : 'border-line hover:bg-raise'
      }`}
    >
      <span className="flex items-center justify-between">
        <span className={`flex items-center gap-2 text-sm font-bold ${selected ? 'text-warm' : 'text-fg'}`}>
          {icon}
          {title}
        </span>
        <span className={`h-2 w-2 rounded-full ${selected ? 'bg-warm' : 'border border-line'}`} />
      </span>
      <span className="mt-2 block text-sm text-dim">{line}</span>
      <span className="mt-1 block text-xs text-mute">{note}</span>
    </button>
  )
}

function Searching({
  waited,
  mode,
  duration,
  rating,
  onCancel,
}: {
  waited: number
  mode: Mode
  duration: number
  rating: number
  onCancel: () => void
}) {
  const range = Math.min(400, 100 + Math.floor(waited / 1.25) * 100)
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-12 sm:px-8">
      <p className="text-sm font-medium text-mute">
        {mode === 'bot' ? 'Practice' : 'Ranked'} · {duration}s · English
      </p>
      <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Finding your opponent</h1>
      <div className="mt-10 flex items-baseline gap-3">
        <span className="tabular font-mono text-6xl font-bold text-warm">{waited.toFixed(1)}</span>
        <span className="text-mute">seconds in queue</span>
      </div>

      <div className="mt-8 border-t border-line pt-6">
        <div className="flex justify-between text-sm">
          <span className="text-dim">{mode === 'bot' ? 'Ghost pace' : 'Rating window'}</span>
          <span className="tabular font-mono">
            {mode === 'bot' ? '94% of your speed' : `${rating - range} – ${rating + range}`}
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
          {mode === 'bot'
            ? 'Matching you with a pacing ghost at 94% of your speed. Not rated.'
            : 'Widens every 5 seconds. If no one is found, you race a labelled pacing ghost — never an empty lobby.'}
        </p>
      </div>

      <button
        onClick={onCancel}
        className="mt-10 flex items-center gap-2 self-start whitespace-nowrap rounded-lg border border-line px-4 py-2.5 text-sm font-semibold transition-colors duration-150 ease-out hover:bg-raise"
      >
        <X className="h-4 w-4" /> Back to lobby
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
