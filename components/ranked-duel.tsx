'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Clock, Ghost, Lock, ShieldCheck, User, X } from 'lucide-react'

import { AppFrame } from '@/components/AppFrame'
import { FinishWait } from '@/components/finish-wait'
import { RunEcho } from '@/components/run-echo'
import { TypingStage } from '@/components/play/TypingStage'
import { finishMsFor } from '@/lib/game'
import { useLastRun } from '@/app/providers'
import { completeRun } from '@/lib/complete-run'
import { playFinishSound, playLoseSound } from '@/lib/sound'
import { newRunId } from '@/lib/run-id'
import { useTyping, type RunStats } from '@/hooks/use-typing'
import { useGuestName, useSession } from '@/lib/session'
import type { DuelSetup, Opponent } from '@/lib/types'

type Props = {
  setup: DuelSetup
  duration?: number
  initialMode?: 'human' | 'bot'
  humanIntent?: boolean
  challenging?: string
}

type Phase = 'lobby' | 'searching' | 'countdown' | 'racing' | 'waiting' | 'done'
type Mode = 'human' | 'bot'
type BotLevel = 'beginner' | 'easy' | 'medium' | 'hard' | 'expert'

const DURATIONS = [30, 60, 120] as const

const BOT_LEVELS: { id: BotLevel; label: string; note: string; wpm: number }[] = [
  { id: 'beginner', label: 'Beginner', note: 'A calm 20 WPM ghost to build rhythm.', wpm: 20 },
  { id: 'easy', label: 'Easy', note: 'A steady 40 WPM ghost for clean runs.', wpm: 40 },
  { id: 'medium', label: 'Medium', note: 'A balanced 60 WPM ghost.', wpm: 60 },
  { id: 'hard', label: 'Hard', note: 'An 80 WPM ghost that punishes hesitation.', wpm: 80 },
  { id: 'expert', label: 'Expert', note: 'A 103 WPM ghost for a real test.', wpm: 103 },
]

export function RankedDuel({ setup, duration = 60, initialMode = 'human', humanIntent = false, challenging }: Props) {
  const router = useRouter()
  const { session, ready: sessionReady } = useSession()
  const { name: guestName, setName: setGuestName, ready: guestReady } = useGuestName()
  const { setLast } = useLastRun()
  const [phase, setPhase] = useState<Phase>('lobby')
  const [mode, setMode] = useState<Mode>(initialMode)
  const [limit, setLimit] = useState(duration)
  const [waited, setWaited] = useState(0)
  const [count, setCount] = useState(3)
  const [oppIndex, setOppIndex] = useState(0)
  const [outcome, setOutcome] = useState<'win' | 'loss' | null>(null)
  const [echoOpen, setEchoOpen] = useState(false)
  const [endStats, setEndStats] = useState<RunStats | null>(null)
  const [oppEtaMs, setOppEtaMs] = useState(0)
  const [botLevel, setBotLevel] = useState<BotLevel>('medium')
  const raceStart = useRef<number | null>(null)

  const selectedBot = BOT_LEVELS.find((level) => level.id === botLevel) ?? BOT_LEVELS[2]
  const botOpponent: Opponent = {
    ...setup.bot,
    wpm: selectedBot.wpm,
    division: `${selectedBot.label} bot`,
  }
  const opp = mode === 'bot' ? botOpponent : setup.opponent
  const identityReady = sessionReady && guestReady
  const signedIn = Boolean(session)
  const isGuest = identityReady && !signedIn
  const myHandle = session?.handle ?? (guestName.trim() || 'Guest')
  const humanLocked = isGuest
  const requiresAccount = humanLocked && mode === 'human'
  const canStart = identityReady && !requiresAccount && (signedIn || guestName.trim().length >= 2)
  const nextPath = challenging ? `/play/duel?opponent=${encodeURIComponent(challenging)}` : '/play/duel?opponent=human'

  useEffect(() => {
    if (!identityReady || signedIn || humanIntent) return
    if (mode === 'human') setMode('bot')
  }, [identityReady, signedIn, humanIntent, mode])

  const reveal = (result: 'win' | 'loss') => {
    setPhase('done')
    setEchoOpen(true)
    if (result === 'win') playFinishSound()
    else playLoseSound()
  }

  const end = (s: RunStats, forced?: 'win' | 'loss') => {
    if (outcome) return
    const myCorrect = Math.round((s.netCpm * s.seconds) / 60)
    const result = forced ?? (myCorrect >= oppIndex ? 'win' : 'loss')
    setOutcome(result)
    setEndStats(s)
    const run = { mode: 'duel' as const, stats: s, outcome: result, opponent: opp, duration: limit, runId: newRunId() }
    setLast(run)
    if (signedIn) {
      void completeRun(run)
        .then(setLast)
        .catch(() => {})
    }

    // If the ghost is still typing, hold on a "waiting for opponent" beat first.
    const len = engine.chars.length
    const remainingChars = Math.max(0, len - oppIndex)
    const etaMs = finishMsFor(opp.wpm, len, oppIndex, 5000)
    const completedText = engine.progress >= 1
    if (result === 'win' && completedText && remainingChars > 2 && etaMs > 400) {
      setOppEtaMs(etaMs)
      setPhase('waiting')
    } else {
      reveal(result)
    }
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
    if (!canStart) return
    engine.reset()
    raceStart.current = null
    setWaited(0)
    setCount(3)
    setOppIndex(0)
    setOutcome(null)
    setEndStats(null)
    setOppEtaMs(0)
    setEchoOpen(false)
    setPhase('searching')
  }

  const cancelSearch = () => {
    setWaited(0)
    setCount(3)
    setPhase('lobby')
  }

  const backToLobby = () => {
    engine.reset()
    raceStart.current = null
    setWaited(0)
    setCount(3)
    setOppIndex(0)
    setOutcome(null)
    setEndStats(null)
    setOppEtaMs(0)
    setEchoOpen(false)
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
            challenging={challenging}
            signedIn={signedIn}
            identityReady={identityReady}
            guestName={guestName}
            onGuestName={setGuestName}
            humanLocked={humanLocked}
            canStart={canStart}
            nextPath={nextPath}
            myHandle={myHandle}
            botLevel={botLevel}
            onBotLevel={setBotLevel}
            botWpm={botOpponent.wpm}
          />
        )}

        {phase === 'searching' && (
          <Searching
            waited={waited}
            mode={mode}
            duration={limit}
            rating={setup.me.rating}
            onCancel={cancelSearch}
            botLabel={selectedBot.label}
            botWpm={botOpponent.wpm}
          />
        )}

        {phase === 'countdown' && <Countdown count={count} opp={opp} me={setup.me} myHandle={myHandle} signedIn={signedIn} />}

        {(phase === 'racing' || phase === 'waiting' || phase === 'done') && (
          <div className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-10">
            <div className="mb-4 flex shrink-0 items-center justify-between gap-3">
              <Link
                href="/play"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-mute transition-colors hover:text-fg"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Exit
              </Link>
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-mute">
                {mode === 'bot' ? 'Bot duel' : 'Ranked duel'}
              </span>
            </div>
            <div className="flex shrink-0 flex-col gap-3">
              <Track
                label={`${myHandle} · you`}
                tone="warm"
                progress={engine.progress}
                wpm={engine.live.wpm}
                danger={engine.started && engine.live.accuracy < 60}
              />
              <Track
                label={`${opp.handle}${opp.isBot ? ` · ${opp.division}` : ''}`}
                tone="cold"
                progress={engine.chars.length ? oppIndex / engine.chars.length : 0}
                wpm={phase === 'racing' && oppIndex > 0 ? opp.wpm : 0}
              />
            </div>

            <div className="mt-10 flex shrink-0 items-end justify-between border-b border-line pb-4">
              <span className="tabular font-mono text-sm text-mute">
                <span className="text-fg">{remaining.toFixed(0)}</span>s left ·{' '}
                <span className={engine.started && engine.live.accuracy < 60 ? 'text-err' : ''}>
                  {engine.live.accuracy.toFixed(1)}% acc
                </span>
                {engine.started && engine.live.mistakes > 0 && (
                  <span className="text-err"> · {engine.live.mistakes} wrong</span>
                )}
              </span>
              <span className="flex items-baseline gap-2">
                <span className="tabular font-mono text-5xl font-bold leading-none text-warm">{engine.live.wpm}</span>
                <span className="text-sm font-semibold text-mute">WPM</span>
              </span>
            </div>

            <TypingStage
              className="mt-8"
              chars={engine.chars}
              typed={engine.typed}
              started={engine.started}
              ghostIndex={oppIndex}
              next={racing ? engine.chars[engine.index] : undefined}
              showKeyboard={phase === 'racing'}
            />

            {phase === 'waiting' && endStats && (
              <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/70 px-4 backdrop-blur-md">
                <FinishWait
                  eyebrow="Duel · waiting for opponent"
                  myWpm={endStats.wpm}
                  players={[
                    { label: `${myHandle} · you`, isMe: true, state: 'finished', wpm: endStats.wpm },
                    { label: opp.handle, flag: opp.flag, state: 'typing', wpm: opp.wpm, finishInMs: oppEtaMs },
                  ]}
                  onDone={() => reveal(outcome ?? 'loss')}
                  onSkip={() => reveal(outcome ?? 'loss')}
                />
              </div>
            )}

            {phase === 'done' && echoOpen && endStats && (
              <RunEcho
                mode="duel"
                title={outcome === 'win' ? 'Victory!' : 'Defeat'}
                summary={mode === 'bot' ? `vs ${opp.handle} · practice` : `vs ${opp.handle} · ranked`}
                stats={endStats}
                variant={outcome === 'win' ? 'win' : 'loss'}
                placement={
                  outcome === 'win'
                    ? [
                        { place: 1, label: myHandle, me: true },
                        { place: 2, label: opp.handle },
                      ]
                    : [
                        { place: 1, label: opp.handle },
                        { place: 2, label: myHandle, me: true },
                      ]
                }
                actions={[
                  { label: 'See result', onClick: () => router.push('/play/duel/result'), variant: 'primary' },
                  { label: 'Rematch', onClick: startQueue },
                  { label: 'Lobby', onClick: backToLobby },
                ]}
                onClose={() => setEchoOpen(false)}
              />
            )}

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
  challenging,
  signedIn,
  identityReady,
  guestName,
  onGuestName,
  humanLocked,
  canStart,
  nextPath,
  myHandle,
  botLevel,
  onBotLevel,
  botWpm,
}: {
  me: DuelSetup['me']
  mode: Mode
  onMode: (m: Mode) => void
  limit: number
  onLimit: (d: number) => void
  onStart: () => void
  challenging?: string
  signedIn: boolean
  identityReady: boolean
  guestName: string
  onGuestName: (value: string) => void
  humanLocked: boolean
  canStart: boolean
  nextPath: string
  myHandle: string
  botLevel: BotLevel
  onBotLevel: (level: BotLevel) => void
  botWpm: number
}) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-5 py-12 sm:px-8">
      <p className="text-sm font-medium text-mute">Ranked arena · English text</p>
      <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Choose your duel</h1>
      <p className="mt-3 max-w-lg text-base leading-relaxed text-dim">
        {signedIn ? (
          <>
            One text, one clock, no excuses. You&apos;re <span className="font-semibold text-fg">@{myHandle}</span> at{' '}
            <span className="tabular font-mono text-fg">{me.rating}</span> · {me.division}.
          </>
        ) : (
          <>
            One text, one clock, no excuses.{' '}
            {myHandle === 'Guest' ? (
              <>You&apos;re playing as a guest · unranked.</>
            ) : (
              <>
                You&apos;re playing as <span className="font-semibold text-fg">{myHandle}</span> · guest · unrated.
              </>
            )}
          </>
        )}
      </p>
      {challenging && (
        <p className="mt-2 text-sm font-semibold text-cold">
          Challenge: @{challenging}
        </p>
      )}

      {identityReady && !signedIn && (
        <div className="mt-6 rounded-xl border border-line bg-panel/70 p-4">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wider text-mute">Guest display name</span>
            <input
              value={guestName}
              onChange={(event) => onGuestName(event.target.value)}
              maxLength={20}
              placeholder="Choose the name on the track"
              className="mt-2 h-10 w-full rounded-lg border border-line bg-ink px-3 text-sm text-fg outline-none placeholder:text-faint focus:border-warm/60"
            />
          </label>
          <p className="mt-2 text-xs text-mute">Stored only on this device. An account keeps your real rank instead.</p>
        </div>
      )}

      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <ModeCard
          selected={mode === 'human'}
          onClick={() => onMode('human')}
          icon={<User className="h-4 w-4" />}
          title="Human"
          line="Ranked · rating on the line"
          note="Closest rating. Window widens every 5s."
          locked={humanLocked}
        />
        <ModeCard
          selected={mode === 'bot'}
          onClick={() => onMode('bot')}
          icon={<Ghost className="h-4 w-4" />}
          title="Pacing ghost"
          line="Practice · unrated"
          note="Pick from five ghost speeds. No rating change."
        />
      </div>

      {mode === 'bot' && (
        <div className="mt-3 rounded-xl border border-line bg-panel/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-mute">Bot level</p>
              <p className="mt-1 text-sm font-semibold text-dim">{BOT_LEVELS.find((level) => level.id === botLevel)?.note}</p>
            </div>
            <span className="rounded-full border border-cold/30 bg-cold/[0.06] px-2.5 py-1 font-mono text-[10px] font-semibold text-cold">
              {botWpm} WPM ghost
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5" role="group" aria-label="Bot difficulty">
            {BOT_LEVELS.map((level) => (
              <button
                key={level.id}
                type="button"
                onClick={() => onBotLevel(level.id)}
                aria-pressed={botLevel === level.id}
                className={`rounded-lg border px-2 py-2 text-center text-xs font-bold transition-colors ${
                  botLevel === level.id
                    ? 'border-cold/60 bg-cold/10 text-cold'
                    : 'border-line bg-ink/30 text-mute hover:text-fg'
                }`}
              >
                <span className="block">{level.label}</span>
                <span className="mt-0.5 block font-mono text-[10px] font-medium opacity-70">{level.wpm} WPM</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {humanLocked && (
        <div className="mt-3 flex flex-col gap-3 rounded-xl border border-warm/25 bg-warm/[0.06] p-4 sm:flex-row sm:items-center">
          <Lock className="h-4 w-4 shrink-0 text-warm" />
          <p className="flex-1 text-xs leading-relaxed text-dim">
            Human duels and random human matches need an account. Guests can still race the pacing ghost.
          </p>
          <div className="flex shrink-0 gap-2">
            <Link href={`/login?next=${encodeURIComponent(nextPath)}`} className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-fg hover:bg-raise">
              Log in
            </Link>
            <Link href={`/register?next=${encodeURIComponent(nextPath)}`} className="rounded-lg bg-warm px-3 py-2 text-xs font-bold text-warm-ink">
              Create account
            </Link>
          </div>
        </div>
      )}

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
          disabled={!canStart}
          className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-warm px-5 py-3 text-sm font-bold text-warm-ink transition-transform duration-100 ease-out active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {mode === 'bot' ? 'Start ghost race' : 'Find opponent'} <ArrowRight className="h-4 w-4" />
        </button>
        <span className="text-xs text-mute sm:ml-auto">
          {!signedIn && guestName.trim().length < 2
            ? 'Add a guest name to start.'
            : requiresAccountMessage(mode, humanLocked) ?? 'Esc forfeits once the race starts'}
        </span>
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
  locked = false,
}: {
  selected: boolean
  onClick: () => void
  icon: React.ReactNode
  title: string
  line: string
  note: string
  locked?: boolean
}) {
  return (
    <button
      onClick={onClick}
      disabled={locked}
      aria-pressed={selected}
      className={`rounded-xl border p-4 text-left transition-colors duration-150 ease-out ${
        locked
          ? 'cursor-not-allowed border-line opacity-55'
          : selected
            ? 'border-warm bg-warm/[0.07]'
            : 'border-line hover:bg-raise'
      }`}
    >
      <span className="flex items-center justify-between">
        <span className={`flex items-center gap-2 text-sm font-bold ${selected && !locked ? 'text-warm' : 'text-fg'}`}>
          {icon}
          {title}
        </span>
        {locked ? (
          <Lock className="h-3.5 w-3.5 text-mute" />
        ) : (
          <span className={`h-2 w-2 rounded-full ${selected ? 'bg-warm' : 'border border-line'}`} />
        )}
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
  botLabel,
  botWpm,
}: {
  waited: number
  mode: Mode
  duration: number
  rating: number
  onCancel: () => void
  botLabel: string
  botWpm: number
}) {
  const range = Math.min(400, 100 + Math.floor(waited / 1.25) * 100)
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-12 sm:px-8">
      <p className="text-sm font-medium text-mute">
        {mode === 'bot' ? 'Practice' : 'Ranked'} · {duration}s · English
      </p>
      <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">
        {mode === 'bot' ? 'Warming up your ghost' : 'Finding your opponent'}
      </h1>
      <div className="mt-10 flex items-baseline gap-3">
        <span className="tabular font-mono text-6xl font-bold text-warm">{waited.toFixed(1)}</span>
        <span className="text-mute">seconds in queue</span>
      </div>

      <div className="mt-8 border-t border-line pt-6">
        <div className="flex justify-between text-sm">
          <span className="text-dim">{mode === 'bot' ? 'Ghost pace' : 'Rating window'}</span>
          <span className="tabular font-mono">
            {mode === 'bot' ? `${botWpm} WPM` : `${rating - range} – ${rating + range}`}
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
            ? `Matching you with a ${botLabel.toLowerCase()} pacing ghost at ${botWpm} WPM. Not rated.`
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

function requiresAccountMessage(mode: Mode, humanLocked: boolean) {
  if (!humanLocked) return null
  return mode === 'human' ? 'Account required for human duels.' : null
}

function Countdown({
  count,
  opp,
  me,
  myHandle,
  signedIn,
}: {
  count: number
  opp: Opponent
  me: DuelSetup['me']
  myHandle: string
  signedIn: boolean
}) {
  return (
    <div className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 items-center gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1fr_auto_1fr]">
      <Player
        handle={myHandle}
        country={signedIn ? me.country : 'Guest'}
        division={signedIn ? me.division : 'Unrated'}
        rating={signedIn ? me.rating : null}
        tone="warm"
      />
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

function Track({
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
        <span
          className={`absolute inset-y-0 left-0 rounded-full transition-colors ${
            danger ? 'bg-err' : tone === 'warm' ? 'bg-warm' : 'bg-cold'
          }`}
          style={{ width: `${progress * 100}%` }}
        />
      </span>
      <span className={`tabular w-16 shrink-0 text-right font-mono text-sm ${danger ? 'text-err' : 'text-dim'}`}>
        {wpm} wpm
      </span>
    </div>
  )
}
