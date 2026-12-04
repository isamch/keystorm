'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Clock, Ghost, Lock, ShieldCheck, User, X } from 'lucide-react'

import { AppFrame } from '@/components/AppFrame'
import { RaceCountdown, RaceTrack } from '@/components/race-ui'
import { TypingStage } from '@/components/play/TypingStage'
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

/** Minimum accuracy for a duel finish to count as a win. */
const MIN_ACCURACY = 80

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
  const [endStats, setEndStats] = useState<RunStats | null>(null)
  const [meFinished, setMeFinished] = useState(false)
  const [raceElapsed, setRaceElapsed] = useState(0)
  const [botLevel, setBotLevel] = useState<BotLevel>('medium')
  const raceStart = useRef<number | null>(null)
  const meStatsRef = useRef<RunStats | null>(null)
  const meDoneAtRef = useRef<number | null>(null)
  const lastStatsRef = useRef<RunStats | null>(null)
  const finalizedRef = useRef(false)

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

  const buildMyStats = (sec: number): RunStats => {
    const seconds = Math.max(sec, 0.5)
    const correct = engine.typed.filter((c, i) => c === engine.chars[i]).length
    return {
      wpm: Math.round(correct / (seconds / 60) / 5),
      netCpm: Math.round(correct / (seconds / 60)),
      rawCpm: Math.round(engine.typed.length / (seconds / 60)),
      accuracy: Math.round(engine.live.accuracy * 10) / 10,
      mistakes: engine.live.mistakes,
      consistency: 72,
      seconds: Math.round(seconds * 10) / 10,
      grid: [],
    }
  }

  const finalize = (forced?: 'win' | 'loss') => {
    if (finalizedRef.current) return
    finalizedRef.current = true
    const stats = meStatsRef.current ?? lastStatsRef.current ?? buildMyStats(raceElapsed)
    const oppDone = oppIndex >= engine.chars.length
    const myDoneAt = meDoneAtRef.current ?? raceElapsed
    const oppCps = (opp.wpm * 5) / 60
    const oppDoneAt = oppCps > 0 ? engine.chars.length / oppCps : Number.POSITIVE_INFINITY
    // A finish only counts if the run stayed reasonably accurate; mistakes decide ties.
    const cleanEnough = stats.accuracy >= MIN_ACCURACY
    let result: 'win' | 'loss'
    if (forced) {
      result = forced
    } else if (meFinished) {
      result = cleanEnough && (!oppDone || myDoneAt <= oppDoneAt) ? 'win' : 'loss'
    } else if (oppDone) {
      result = 'loss'
    } else {
      const myCorrect = Math.round((stats.netCpm * stats.seconds) / 60)
      result = myCorrect >= oppIndex ? 'win' : 'loss'
    }
    setOutcome(result)
    setEndStats(stats)
    setPhase('done')
    if (result === 'win') playFinishSound()
    else playLoseSound()
    const run = { mode: 'duel' as const, stats, outcome: result, opponent: opp, duration: limit, runId: newRunId() }
    setLast(run)
    if (signedIn) {
      void completeRun(run)
        .then(setLast)
        .catch(() => {})
    }
  }

  const engine = useTyping(setup.text, {
    enabled: phase === 'racing',
    timeLimit: limit,
    onFinish: (s) => {
      lastStatsRef.current = s
    },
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

  // Race clock keeps running after the player finishes so the time limit still applies
  useEffect(() => {
    if (phase !== 'racing') return
    const tick = () => {
      const t = Math.max(0, (performance.now() - (raceStart.current ?? performance.now())) / 1000)
      setRaceElapsed(t)
    }
    tick()
    const id = window.setInterval(tick, 100)
    return () => window.clearInterval(id)
  }, [phase])

  // Capture the player's own result the moment they finish — the race keeps going
  useEffect(() => {
    if (phase !== 'racing' || meFinished) return
    if (engine.progress >= 1) {
      const sec = Math.max(0.5, (performance.now() - (raceStart.current ?? performance.now())) / 1000)
      meStatsRef.current = buildMyStats(sec)
      meDoneAtRef.current = sec
      setMeFinished(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, meFinished, engine.progress])

  // Reveal only when both racers finish, or when the clock runs out
  useEffect(() => {
    if (phase !== 'racing' || finalizedRef.current) return
    const oppDone = oppIndex >= engine.chars.length
    if ((meFinished && oppDone) || raceElapsed >= limit) finalize()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, meFinished, oppIndex, raceElapsed, limit, engine.chars.length])

  const forfeit = () => {
    if (phase !== 'racing') return
    finalize(meFinished ? undefined : 'loss')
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
    setMeFinished(false)
    setRaceElapsed(0)
    meStatsRef.current = null
    meDoneAtRef.current = null
    lastStatsRef.current = null
    finalizedRef.current = false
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
    setMeFinished(false)
    setRaceElapsed(0)
    meStatsRef.current = null
    meDoneAtRef.current = null
    lastStatsRef.current = null
    finalizedRef.current = false
    setPhase('lobby')
  }

  const racing = phase === 'racing'
  const remaining = Math.max(0, limit - raceElapsed)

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

        {phase === 'countdown' && (
          <RaceCountdown
            count={count}
            me={{
              handle: myHandle,
              flag: signedIn ? setup.me.country : 'Guest',
              division: signedIn ? setup.me.division : 'Unrated',
              rating: signedIn ? setup.me.rating : null,
              tone: 'warm',
            }}
            rivals={[
              {
                handle: opp.handle,
                flag: opp.flag,
                division: opp.division,
                rating: opp.isBot ? null : opp.rating,
                tone: 'cold',
              },
            ]}
          />
        )}

        {(phase === 'racing' || phase === 'done') && (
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

            {racing && (
              <>
                <div className="flex shrink-0 flex-col gap-3">
                  <RaceTrack
                    label={`${myHandle} · you`}
                    tone="warm"
                    progress={engine.progress}
                    wpm={engine.live.wpm}
                    danger={engine.started && engine.live.accuracy < 60}
                  />
                  <RaceTrack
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
                  next={engine.chars[engine.index]}
                  showKeyboard
                />

                {meFinished && oppIndex < engine.chars.length && (
                  <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-ok/30 bg-ok/[0.06] px-4 py-3 text-sm">
                    <span className="font-semibold text-ok">You finished.</span>
                    {engine.live.accuracy < MIN_ACCURACY ? (
                      <span className="text-err">Accuracy is below {MIN_ACCURACY}% — this run will not win.</span>
                    ) : (
                      <span className="text-mute">
                        Watching {opp.handle} finish — result in {Math.max(1, Math.ceil(remaining))}s or when they cross the line.
                      </span>
                    )}
                  </div>
                )}

                {!engine.started && (
                  <p className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-mute">
                    <span>Go — start typing. First to finish wins.</span>
                    <span className="flex items-center gap-1.5">
                      <kbd className="rounded border border-line px-1.5 font-mono text-xs">Esc</kbd> forfeits
                    </span>
                    <span className="text-warm">Finish with {MIN_ACCURACY}%+ accuracy to win.</span>
                  </p>
                )}
              </>
            )}

            {phase === 'done' && endStats && (
              <DuelResultView
                outcome={outcome ?? 'loss'}
                stats={endStats}
                opp={opp}
                myHandle={myHandle}
                mode={mode}
                limit={limit}
                onRematch={startQueue}
                onLobby={backToLobby}
                onSeeResult={() => router.push('/play/duel/result')}
              />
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

function DuelResultView({
  outcome,
  stats,
  opp,
  myHandle,
  mode,
  limit,
  onRematch,
  onLobby,
  onSeeResult,
}: {
  outcome: 'win' | 'loss'
  stats: RunStats
  opp: Opponent
  myHandle: string
  mode: 'human' | 'bot'
  limit: number
  onRematch: () => void
  onLobby: () => void
  onSeeResult: () => void
}) {
  const win = outcome === 'win'
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
      className={`relative overflow-hidden rounded-3xl border bg-panel/60 p-6 sm:p-8 ${win ? 'border-warm/40' : 'border-line'}`}
    >
      <div
        aria-hidden
        className={`pointer-events-none absolute -left-20 -top-24 h-56 w-56 rounded-full blur-3xl ${
          win ? 'bg-warm/20' : 'bg-cold/10'
        }`}
      />
      <div className="relative">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">Duel result</p>
            <h1 className={`mt-1 text-4xl font-black tracking-tight sm:text-5xl ${win ? 'text-warm' : 'text-fg'}`}>
              {win ? 'Victory!' : 'Defeat'}
            </h1>
            <p className="mt-2 text-sm text-mute">
              vs {opp.handle}
              {opp.isBot ? ` · ${opp.division}` : ''} · {mode === 'bot' ? 'practice' : 'ranked'} · {limit}s
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${
              win ? 'border-warm/30 bg-warm/10 text-warm' : 'border-line bg-ink/40 text-mute'
            }`}
          >
            {win ? 'Win' : 'Loss'}
          </span>
        </div>

        {!win && stats.accuracy < MIN_ACCURACY && (
          <p className="mt-4 rounded-xl border border-err/30 bg-err/10 px-3 py-2 text-sm text-err">
            Accuracy was {stats.accuracy.toFixed(1)}% — a duel win needs {MIN_ACCURACY}% or higher.
          </p>
        )}

        <div className="mt-6 flex items-end justify-between gap-4 border-b border-line pb-4">
          <div className="flex items-baseline gap-2">
            <span
              className={`tabular font-mono text-6xl font-black leading-none tracking-tighter sm:text-7xl ${
                win ? 'text-warm' : 'text-fg'
              }`}
            >
              {stats.wpm}
            </span>
            <span className="text-sm font-semibold text-mute">WPM</span>
          </div>
          <span className="tabular pb-1.5 font-mono text-xs text-mute">{stats.netCpm} net CPM</span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <ResultStat label="Accuracy" value={`${stats.accuracy.toFixed(1)}%`} tone={stats.accuracy < 60 ? 'err' : undefined} />
          <ResultStat label="Wrong keys" value={`${stats.mistakes ?? 0}`} tone={(stats.mistakes ?? 0) > 0 ? 'err' : undefined} />
          <ResultStat label="Consistency" value={`${stats.consistency ?? 0}%`} />
          <ResultStat label="Time" value={`${stats.seconds.toFixed(1)}s`} />
        </div>

        <div className="mt-5 rounded-2xl border border-line bg-panel/70 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">Head to head</p>
          <div className="mt-3 space-y-2">
            <DuelRow label={`${myHandle} · you`} wpm={stats.wpm} note={`${stats.accuracy.toFixed(1)}% accuracy`} winner={win} me />
            <DuelRow
              label={`${opp.handle}${opp.isBot ? ` · ${opp.division}` : ''}`}
              wpm={opp.wpm}
              note={opp.isBot ? 'ghost pace' : 'opponent'}
              winner={!win}
            />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onRematch}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-warm to-[#ff8a00] px-4 py-2.5 text-sm font-bold text-warm-ink"
          >
            Rematch
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onSeeResult}
            className="inline-flex items-center rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-dim transition-colors hover:bg-raise hover:text-fg"
          >
            Full result
          </button>
          <button
            type="button"
            onClick={onLobby}
            className="inline-flex items-center rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-dim transition-colors hover:bg-raise hover:text-fg"
          >
            Lobby
          </button>
        </div>
      </div>
    </motion.div>
  )
}

function ResultStat({ label, value, tone }: { label: string; value: string; tone?: 'err' }) {
  return (
    <div className="rounded-xl border border-line bg-ink/40 px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-mute">{label}</p>
      <p className={`tabular mt-0.5 font-mono text-lg font-bold ${tone === 'err' ? 'text-err' : 'text-fg'}`}>{value}</p>
    </div>
  )
}

function DuelRow({
  label,
  wpm,
  note,
  winner,
  me = false,
}: {
  label: string
  wpm: number
  note: string
  winner: boolean
  me?: boolean
}) {
  return (
    <div
      className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
        me ? 'border-warm/40 bg-warm/5' : 'border-line bg-ink/40'
      }`}
    >
      <span
        className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-black ${
          winner ? 'bg-warm text-warm-ink' : 'bg-raise text-mute'
        }`}
      >
        {winner ? '1' : '2'}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`truncate text-sm font-semibold ${me ? 'text-fg' : 'text-dim'}`}>{label}</p>
        <p className="text-[11px] text-mute">{note}</p>
      </div>
      <span className="tabular font-mono text-sm font-bold text-fg">
        {wpm} <span className="text-[10px] text-mute">WPM</span>
      </span>
    </div>
  )
}
