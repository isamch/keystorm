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
import {
  cancelDuel,
  createDuelChallenge,
  divisionFor,
  findDuel,
  getDuel,
  getDuelIdentity,
  joinDuel,
  submitDuelResult,
  updateDuelProgress,
  type DuelMatch,
  type DuelPlayer,
} from '@/lib/duels'
import { playFinishSound, playLoseSound } from '@/lib/sound'
import { newRunId } from '@/lib/run-id'
import { useTyping, type RunStats } from '@/hooks/use-typing'
import { useGuestName, useSession } from '@/lib/session'
import type { DuelSetup, Opponent, RunReward } from '@/lib/types'
import { awardRun } from '@/lib/wallet'

type Props = {
  setup: DuelSetup
  duration?: number
  initialMode?: 'human' | 'bot'
  humanIntent?: boolean
  challenging?: string
  matchCode?: string
  initialRanked?: boolean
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

export function RankedDuel({ setup, duration = 60, initialMode = 'human', humanIntent = false, challenging, matchCode, initialRanked = true }: Props) {
  const router = useRouter()
  const { session, ready: sessionReady } = useSession()
  const { name: guestName, setName: setGuestName, ready: guestReady } = useGuestName()
  const { setLast } = useLastRun()
  const [phase, setPhase] = useState<Phase>('lobby')
  const [mode, setMode] = useState<Mode>(initialMode)
  const [ranked, setRanked] = useState(initialRanked)
  const [limit, setLimit] = useState(duration)
  const [waited, setWaited] = useState(0)
  const [count, setCount] = useState(3)
  const [oppIndex, setOppIndex] = useState(0)
  const [outcome, setOutcome] = useState<'win' | 'loss' | null>(null)
  const [endStats, setEndStats] = useState<RunStats | null>(null)
  const [meFinished, setMeFinished] = useState(false)
  const [raceElapsed, setRaceElapsed] = useState(0)
  const [botLevel, setBotLevel] = useState<BotLevel>('medium')
  const [identity, setIdentity] = useState<DuelPlayer | null>(null)
  const [serverDuel, setServerDuel] = useState(false)
  const [match, setMatch] = useState<DuelMatch | null>(null)
  const [matchText, setMatchText] = useState(setup.text)
  const [matchError, setMatchError] = useState<string | null>(null)
  const [serverDelta, setServerDelta] = useState<number | null>(null)
  const [serverRated, setServerRated] = useState(false)
  const [waitingNow, setWaitingNow] = useState(Date.now())
  const [copied, setCopied] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)
  const raceStart = useRef<number | null>(null)
  const meStatsRef = useRef<RunStats | null>(null)
  const meDoneAtRef = useRef<number | null>(null)
  const lastStatsRef = useRef<RunStats | null>(null)
  const finalizedRef = useRef(false)
  const serverStartRef = useRef<number | null>(null)
  const serverEndRef = useRef<number | null>(null)
  const matchRef = useRef<DuelMatch | null>(null)
  const phaseRef = useRef<Phase>('lobby')
  const serverDuelRef = useRef(false)
  const submittedRef = useRef(false)
  const serverFinalizedRef = useRef(false)
  const searchTokenRef = useRef(0)
  const pollFailuresRef = useRef(0)
  const joinedRef = useRef(false)
  const oppProgressRef = useRef<{ index: number; wpm: number; at: number } | null>(null)
  const applyServerUpdateRef = useRef<(next: DuelMatch) => void>(() => {})
  const submitServerResultRef = useRef<(stats: RunStats) => void>(() => {})
  const rewardPromiseRef = useRef<Promise<RunReward> | null>(null)

  matchRef.current = match
  phaseRef.current = phase
  serverDuelRef.current = serverDuel

  const selectedBot = BOT_LEVELS.find((level) => level.id === botLevel) ?? BOT_LEVELS[2]
  const botOpponent: Opponent = {
    ...setup.bot,
    wpm: selectedBot.wpm,
    division: `${selectedBot.label} bot`,
  }
  const serverOpponent: Opponent | null = match?.opponent
    ? {
        handle: match.opponent.handle,
        flag: match.opponent.country,
        rating: match.opponent.rating,
        division: divisionFor(match.opponent.rating),
        wpm:
          match.opponentResult?.wpm ??
          (match.opponentProgress && match.opponentProgress.wpm > 0
            ? match.opponentProgress.wpm
            : Math.max(30, Math.round(match.opponent.rating / 16))),
        isBot: false,
        rated: match.rated,
      }
    : null
  const opp = mode === 'bot' ? botOpponent : serverOpponent ?? setup.opponent
  const identityReady = sessionReady && guestReady
  const signedIn = Boolean(session)
  const isGuest = identityReady && !signedIn
  const myHandle = session?.handle ?? (guestName.trim() || 'Guest')
  const humanLocked = isGuest
  const requiresAccount = humanLocked && mode === 'human'
  const canStart = identityReady && !requiresAccount && (signedIn || guestName.trim().length >= 2)
  const humanLive = signedIn
  const useServerDuel = mode === 'human' && signedIn
  const identityMe = identity
    ? {
        ...setup.me,
        handle: identity.handle,
        name: identity.handle,
        country: identity.country,
        flag: identity.country,
        rating: identity.rating,
        division: divisionFor(identity.rating),
      }
    : setup.me
  const nextPath = matchCode
    ? `/play/duel?match=${encodeURIComponent(matchCode)}`
    : challenging
      ? `/play/duel?opponent=${encodeURIComponent(challenging)}`
      : '/play/duel?opponent=human'

  useEffect(() => {
    if (!identityReady || signedIn || humanIntent || matchCode) return
    if (mode === 'human') setMode('bot')
  }, [identityReady, signedIn, humanIntent, mode, matchCode])

  useEffect(() => {
    if (!signedIn) {
      setIdentity(null)
      return
    }
    let active = true
    void getDuelIdentity().then(({ identity: found }) => {
      if (active && found) setIdentity(found)
    })
    return () => {
      active = false
    }
  }, [signedIn])

  useEffect(() => {
    if (!matchCode || !identityReady || !signedIn || joinedRef.current) return
    joinedRef.current = true
    const token = ++searchTokenRef.current
    setServerDuel(true)
    setMatchError(null)
    setPhase('searching')
    void joinDuel(matchCode).then(({ match: next, error }) => {
      if (token !== searchTokenRef.current) {
        if (next) void cancelDuel(next.id).catch(() => {})
        return
      }
      if (error || !next) {
        setMatchError(error ?? 'Could not join this duel.')
        setPhase('lobby')
        setServerDuel(false)
        return
      }
      applyServerUpdateRef.current(next)
    })
  }, [matchCode, identityReady, signedIn])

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
  }

  const engine = useTyping(matchText, {
    enabled: phase === 'racing',
    timeLimit: serverDuel ? undefined : limit,
    onFinish: (s) => {
      lastStatsRef.current = s
      if (serverDuelRef.current) submitServerResultRef.current(s)
    },
  })
  const engineRef = useRef(engine)
  engineRef.current = engine

  const estimateWpm = (rating: number) => Math.max(30, Math.round(rating / 16))

  const beginServerMatch = (next: DuelMatch) => {
    const offset = Date.parse(next.serverNow) - Date.now()
    const startsAt = next.startsAt ? Date.parse(next.startsAt) - offset : Date.now()
    const endsAt = next.endsAt ? Date.parse(next.endsAt) - offset : startsAt + next.duration * 1000
    serverStartRef.current = startsAt
    serverEndRef.current = endsAt
    if (Date.now() < startsAt) {
      setCount(Math.max(1, Math.ceil((startsAt - Date.now()) / 1000)))
      setPhase('countdown')
      return
    }
    if (Date.now() < endsAt) {
      setPhase('racing')
      raceStart.current = performance.now() - Math.max(0, Date.now() - startsAt)
      return
    }
    setPhase('waiting')
    void getDuel(next.id).then(({ match: finalized }) => {
      if (finalized) applyServerUpdateRef.current(finalized)
    })
  }

  const finishFromServer = (next: DuelMatch) => {
    if (serverFinalizedRef.current) return
    serverFinalizedRef.current = true
    const myResult = next.myResult
    const result: 'win' | 'loss' = next.winnerId && next.me.id === next.winnerId ? 'win' : 'loss'
    const stats: RunStats = myResult
      ? {
          wpm: myResult.wpm,
          netCpm: myResult.netCpm,
          rawCpm: myResult.rawCpm,
          accuracy: myResult.accuracy,
          mistakes: myResult.mistakes,
          consistency: myResult.consistency,
          seconds: myResult.seconds,
          grid: [],
        }
      : meStatsRef.current ?? lastStatsRef.current ?? buildMyStats(Math.max(raceElapsed, 0.5))
    const opponent: Opponent = next.opponent
      ? {
          handle: next.opponent.handle,
          flag: next.opponent.country,
          rating: next.opponent.rating,
          division: divisionFor(next.opponent.rating),
          wpm: next.opponentResult?.wpm ?? estimateWpm(next.opponent.rating),
          accuracy: next.opponentResult?.accuracy,
          consistency: next.opponentResult?.consistency,
          netCpm: next.opponentResult?.netCpm,
          isBot: false,
          rated: next.rated,
        }
      : setup.opponent
    setOutcome(result)
    setEndStats(stats)
    setServerDelta(myResult?.ratingDelta ?? 0)
    setServerRated(next.rated)
    setMeFinished(true)
    setPhase('done')
    if (result === 'win') playFinishSound()
    else playLoseSound()
    const run = {
      mode: 'duel' as const,
      stats,
      outcome: result,
      opponent,
      duration: next.duration,
      runId: myResult?.runId,
      ratingDelta: myResult?.ratingDelta ?? 0,
      myHandle: next.me.handle,
      myRating: next.me.rating,
    }
    setLast(run)
    if (myResult?.runId) {
      const rewardPromise =
        rewardPromiseRef.current ??
        awardRun(myResult.runId, 'duel', { wpm: stats.wpm, accuracy: stats.accuracy }).catch(
          (): RunReward => ({ awarded: false, sparks: 0, diamonds: 0 }),
        )
      rewardPromiseRef.current = rewardPromise
      void rewardPromise.then((reward) => {
        if (reward.awarded) setLast({ ...run, reward })
      })
    }
    if (signedIn) {
      void getDuelIdentity().then(({ identity: found }) => {
        if (found) setIdentity(found)
      })
    }
  }

  const applyServerUpdate = (next: DuelMatch) => {
    if (matchRef.current?.id !== next.id) oppProgressRef.current = null
    setServerDuel(true)
    setMatch(next)
    matchRef.current = next
    setMatchText(next.text.content)
    setServerRated(next.rated)

    const receivedAt = Date.now()
    const serverNow = Date.parse(next.serverNow)
    if (next.opponentResult?.finished) {
      oppProgressRef.current = {
        index: next.text.chars,
        wpm: next.opponentResult.wpm,
        at: receivedAt,
      }
    } else if (next.opponentProgress) {
      const sentAt = next.opponentProgress.at ? Date.parse(next.opponentProgress.at) : serverNow
      const age =
        Number.isFinite(serverNow) && Number.isFinite(sentAt) ? Math.max(0, serverNow - sentAt) : 0
      oppProgressRef.current = {
        index: next.opponentProgress.index,
        wpm: next.opponentProgress.wpm,
        at: receivedAt - age,
      }
    }

    if (next.status === 'cancelled') {
      setServerDuel(false)
      setMatch(null)
      matchRef.current = null
      setMatchText(setup.text)
      setPhase('lobby')
      return
    }

    if (next.status === 'finished') {
      finishFromServer(next)
      return
    }

    if (next.status === 'waiting') {
      if (phaseRef.current !== 'searching') setPhase('searching')
      return
    }

    if (next.myResult) {
      if (phaseRef.current !== 'waiting' && phaseRef.current !== 'done') setPhase('waiting')
      return
    }

    if (phaseRef.current === 'waiting' || phaseRef.current === 'racing' || phaseRef.current === 'countdown') return
    beginServerMatch(next)
  }

  applyServerUpdateRef.current = applyServerUpdate

  const submitServerResult = (stats: RunStats) => {
    if (submittedRef.current) return
    const current = matchRef.current
    if (!current) return
    submittedRef.current = true
    meStatsRef.current = stats
    setMeFinished(true)
    setMatchError(null)
    setPhase('waiting')
    const token = searchTokenRef.current
    void submitDuelResult(current.id, {
      wpm: stats.wpm,
      netCpm: stats.netCpm,
      rawCpm: stats.rawCpm,
      accuracy: stats.accuracy,
      consistency: stats.consistency,
      seconds: stats.seconds,
      mistakes: stats.mistakes ?? 0,
    }).then(({ match: next, error }) => {
      if (!error && next?.myResult?.runId) {
        rewardPromiseRef.current = awardRun(next.myResult.runId, 'duel', {
          wpm: stats.wpm,
          accuracy: stats.accuracy,
        }).catch((): RunReward => ({ awarded: false, sparks: 0, diamonds: 0 }))
      }
      if (token !== searchTokenRef.current) return
      if (error || !next) {
        submittedRef.current = false
        setMatchError(error ?? 'Could not submit your run.')
        return
      }
      applyServerUpdateRef.current(next)
    })
  }

  submitServerResultRef.current = submitServerResult

  const startServerSearch = async () => {
    const token = ++searchTokenRef.current
    pollFailuresRef.current = 0
    setServerDuel(true)
    setMatchError(null)
    setMatch(null)
    matchRef.current = null
    oppProgressRef.current = null
    setMatchText(setup.text)
    setPhase('searching')
    const { match: found, error } = challenging
      ? await createDuelChallenge(challenging, limit, 'en')
      : await findDuel(limit, 'en', null, ranked)
    if (token !== searchTokenRef.current) {
      if (found && found.status === 'waiting') void cancelDuel(found.id).catch(() => {})
      return
    }
    if (error || !found) {
      setMatchError(error ?? (challenging ? 'Could not send this challenge.' : 'Could not find a duel right now.'))
      setPhase('lobby')
      setServerDuel(false)
      return
    }
    applyServerUpdateRef.current(found)
  }

  // Queue: widen the rating window; a human is found quickly, otherwise a labelled ghost
  useEffect(() => {
    if (phase !== 'searching') return
    const id = window.setInterval(() => setWaited((w) => w + 0.1), 100)
    return () => window.clearInterval(id)
  }, [phase])

  useEffect(() => {
    if (phase !== 'searching' || serverDuel) return
    const threshold = mode === 'bot' ? 1.6 : 2.5
    if (waited >= threshold) setPhase('countdown')
  }, [waited, phase, mode, serverDuel])

  // Local countdown (bot / practice challenge)
  useEffect(() => {
    if (serverDuel || phase !== 'countdown') return
    if (count === 0) {
      setPhase('racing')
      raceStart.current = performance.now()
      return
    }
    const id = window.setTimeout(() => setCount((c) => c - 1), 800)
    return () => window.clearTimeout(id)
  }, [phase, count, serverDuel])

  // Server countdown follows the match's startsAt clock.
  useEffect(() => {
    if (!serverDuel || phase !== 'countdown') return
    const start = serverStartRef.current
    if (!start) return
    const tick = () => {
      const left = start - Date.now()
      if (left <= 0) {
        setCount(0)
        setPhase('racing')
        raceStart.current = performance.now() - Math.max(0, Date.now() - start)
        return
      }
      setCount(Math.max(1, Math.ceil(left / 1000)))
    }
    tick()
    const id = window.setInterval(tick, 100)
    return () => window.clearInterval(id)
  }, [serverDuel, phase])

  // Opponent ghost advances at its WPM, corrected by live server progress.
  useEffect(() => {
    if (phase !== 'racing') return
    if (raceStart.current === null) raceStart.current = performance.now()
    const chars = engine.chars.length
    const tick = () => {
      const progress = oppProgressRef.current
      if (serverDuelRef.current && progress) {
        const cps = (progress.wpm * 5) / 60
        const extra = Math.min(2, Math.max(0, (Date.now() - progress.at) / 1000)) * cps
        setOppIndex(Math.min(chars, Math.floor(progress.index + extra)))
        return
      }
      const t = (performance.now() - (raceStart.current ?? 0)) / 1000
      const cps = (opp.wpm * 5) / 60
      setOppIndex(Math.min(chars, Math.floor(t * cps)))
    }
    tick()
    const id = window.setInterval(tick, 100)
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
    if (phase !== 'racing') return
    if (serverDuel) {
      if (raceElapsed >= limit && !submittedRef.current) {
        submitServerResultRef.current(buildMyStats(limit))
      }
      return
    }
    if (finalizedRef.current) return
    const oppDone = oppIndex >= engine.chars.length
    if ((meFinished && oppDone) || raceElapsed >= limit) finalize()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, serverDuel, meFinished, oppIndex, raceElapsed, limit, engine.chars.length])

  // Poll the server while waiting for an opponent, for their result, or for a
  // mid-race forfeit to end the match early.
  useEffect(() => {
    if (!serverDuel || (phase !== 'searching' && phase !== 'waiting' && phase !== 'racing')) return
    const id = match?.id
    if (!id) return
    const token = searchTokenRef.current
    const timer = window.setInterval(() => {
      void getDuel(id).then(({ match: next, error }) => {
        if (token !== searchTokenRef.current) return
        if (error || !next) {
          pollFailuresRef.current += 1
          if (pollFailuresRef.current >= 5) {
            window.clearInterval(timer)
            setMatchError('Lost connection to the duel. Try again.')
            setPhase('lobby')
            setServerDuel(false)
          }
          return
        }
        pollFailuresRef.current = 0
        applyServerUpdateRef.current(next)
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [serverDuel, phase, match?.id])

  // Report our own progress so the opponent's ghost tracks the real race.
  useEffect(() => {
    if (!serverDuel || phase !== 'racing') return
    const id = match?.id
    if (!id) return
    const token = searchTokenRef.current
    const send = () => {
      if (token !== searchTokenRef.current) return
      const current = matchRef.current
      if (!current || current.status !== 'live') return
      const currentEngine = engineRef.current
      void updateDuelProgress(current.id, currentEngine.typed.length, currentEngine.live.wpm)
    }
    send()
    const timer = window.setInterval(send, 750)
    return () => window.clearInterval(timer)
  }, [serverDuel, phase, match?.id])

  // Keep the waiting clock ticking after we have submitted.
  useEffect(() => {
    if (phase !== 'waiting') return
    const id = window.setInterval(() => setWaitingNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [phase])

  const forfeit = () => {
    if (phase !== 'racing') return
    if (serverDuel) {
      const current = matchRef.current
      if (current) {
        void cancelDuel(current.id)
          .then(({ match: next }) => {
            if (next) applyServerUpdateRef.current(next)
          })
          .catch(() => {})
      }
      return
    }
    finalize(meFinished ? undefined : 'loss')
  }

  const exitRace = () => {
    if (serverDuel && phase === 'racing' && !submittedRef.current) {
      const current = matchRef.current
      if (current && current.status === 'live') {
        void cancelDuel(current.id).finally(() => router.push('/play'))
        return
      }
    }
    router.push('/play')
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

  // Leaving the page during a live duel forfeits it, so the opponent wins.
  useEffect(() => {
    if (!serverDuel || phase !== 'racing') return
    const onHide = () => {
      const current = matchRef.current
      if (current) void cancelDuel(current.id)
    }
    window.addEventListener('pagehide', onHide)
    return () => window.removeEventListener('pagehide', onHide)
  }, [serverDuel, phase])

  // Client-side navigation unmounts this component without firing pagehide.
  useEffect(() => {
    return () => {
      if (!serverDuelRef.current || phaseRef.current !== 'racing' || submittedRef.current) return
      const current = matchRef.current
      if (current && current.status === 'live') void cancelDuel(current.id)
    }
  }, [])

  const startQueue = () => {
    if (!canStart) return
    engine.reset()
    raceStart.current = null
    serverStartRef.current = null
    serverEndRef.current = null
    submittedRef.current = false
    serverFinalizedRef.current = false
    setWaited(0)
    setCount(3)
    setOppIndex(0)
    setOutcome(null)
    setEndStats(null)
    setMeFinished(false)
    setRaceElapsed(0)
    setServerDelta(null)
    setServerRated(false)
    setMatchError(null)
    setCopied(false)
    meStatsRef.current = null
    meDoneAtRef.current = null
    lastStatsRef.current = null
    finalizedRef.current = false
    oppProgressRef.current = null
    rewardPromiseRef.current = null
    if (useServerDuel) {
      void startServerSearch()
      return
    }
    setServerDuel(false)
    setMatch(null)
    matchRef.current = null
    setMatchText(setup.text)
    setPhase('searching')
  }

  const cancelSearch = () => {
    searchTokenRef.current += 1
    if (serverDuel && match && match.status === 'waiting') {
      void cancelDuel(match.id).catch(() => {})
    }
    setServerDuel(false)
    setMatch(null)
    matchRef.current = null
    oppProgressRef.current = null
    setMatchText(setup.text)
    setMatchError(null)
    setWaited(0)
    setCount(3)
    setPhase('lobby')
  }

  const backToLobby = () => {
    searchTokenRef.current += 1
    engine.reset()
    raceStart.current = null
    serverStartRef.current = null
    serverEndRef.current = null
    submittedRef.current = false
    serverFinalizedRef.current = false
    setServerDuel(false)
    setMatch(null)
    matchRef.current = null
    oppProgressRef.current = null
    setMatchText(setup.text)
    setMatchError(null)
    setServerDelta(null)
    setServerRated(false)
    setWaited(0)
    setCount(3)
    setOppIndex(0)
    setOutcome(null)
    setEndStats(null)
    setMeFinished(false)
    setRaceElapsed(0)
    setCopied(false)
    meStatsRef.current = null
    meDoneAtRef.current = null
    lastStatsRef.current = null
    finalizedRef.current = false
    setPhase('lobby')
  }

  const racing = phase === 'racing'
  const remaining =
    serverDuel && serverEndRef.current
      ? Math.max(0, (serverEndRef.current - (phase === 'waiting' ? waitingNow : Date.now())) / 1000)
      : Math.max(0, limit - raceElapsed)
  const meDisplay = match?.me
    ? {
        handle: match.me.handle,
        flag: match.me.country,
        division: divisionFor(match.me.rating),
        rating: match.me.rating,
        tone: 'warm' as const,
      }
    : {
        handle: myHandle,
        flag: signedIn ? identityMe.country : 'Guest',
        division: signedIn ? identityMe.division : 'Unrated',
        rating: signedIn ? identityMe.rating : null,
        tone: 'warm' as const,
      }
  const myRaceHandle = match?.me.handle ?? myHandle
  const copyInvite = () => {
    if (!match) return
    const url = `${window.location.origin}/play/duel?match=${match.code}`
    void navigator.clipboard
      .writeText(url)
      .then(() => {
        setCopied(true)
        window.setTimeout(() => setCopied(false), 2000)
      })
      .catch(() => {})
  }
  const copyCode = () => {
    if (!match || match.status !== 'waiting') return
    void navigator.clipboard
      .writeText(match.code)
      .then(() => {
        setCopiedCode(true)
        window.setTimeout(() => setCopiedCode(false), 2000)
      })
      .catch(() => {})
  }
  const joinByCode = (value: string) => {
    const clean = value.replace(/\D/g, '').slice(0, 6)
    if (clean.length !== 6) {
      setMatchError('Enter the 6-digit duel code.')
      return
    }
    setMatchError(null)
    router.push(`/play/duel?match=${clean}`)
  }

  return (
    <AppFrame active="duel" quiet={racing}>
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {phase === 'lobby' && (
          <Lobby
            me={identityMe}
            mode={mode}
            onMode={setMode}
            ranked={ranked}
            onRanked={setRanked}
            limit={limit}
            onLimit={setLimit}
            onStart={startQueue}
            onJoinCode={joinByCode}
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
            live={humanLive}
            error={matchError}
          />
        )}

        {phase === 'searching' && (
          <Searching
            waited={waited}
            mode={mode}
            ranked={match?.rated ?? ranked}
            duration={limit}
            rating={identityMe.rating}
            onCancel={cancelSearch}
            botLabel={selectedBot.label}
            botWpm={botOpponent.wpm}
            live={serverDuel}
            privateChallenge={Boolean(challenging)}
            opponentHandle={match?.opponent?.handle ?? challenging}
            code={match?.status === 'waiting' ? match.code : undefined}
            copied={copied}
            onCopy={copyInvite}
            codeCopied={copiedCode}
            onCopyCode={copyCode}
            error={matchError}
          />
        )}

        {phase === 'waiting' && (
          <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-12 sm:px-8">
            <p className="text-sm font-medium text-mute">
              {serverDuel
                ? (match?.rated ?? ranked)
                  ? 'Live ranked duel'
                  : 'Live casual duel'
                : 'Duel'}{' '}
              · {limit}s · English
            </p>
            <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">
              {matchError ? 'Run not submitted' : 'Run submitted'}
            </h1>
            <p className="mt-3 max-w-md text-base leading-relaxed text-dim">
              {matchError
                ? matchError
                : `Waiting for ${opp.handle} to finish. The server will decide the result.`}
            </p>
            {matchError && (
              <button
                type="button"
                onClick={() => submitServerResultRef.current(meStatsRef.current ?? buildMyStats(limit))}
                className="mt-5 self-start rounded-lg bg-warm px-4 py-2.5 text-sm font-bold text-warm-ink"
              >
                Retry submit
              </button>
            )}
            <div className="mt-8 flex items-baseline gap-3">
              <span className="tabular font-mono text-6xl font-bold text-warm">{Math.max(0, Math.ceil(remaining))}</span>
              <span className="text-mute">seconds left in the match</span>
            </div>
            <p className="mt-6 text-xs text-mute">
              {matchError
                ? 'Your run is not saved yet. Retry, or go back to the lobby.'
                : 'You can close this tab; your run is already saved.'}
            </p>
            <button
              type="button"
              onClick={backToLobby}
              className="mt-6 self-start rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-fg transition-colors hover:bg-raise"
            >
              Back to lobby
            </button>
          </div>
        )}

        {phase === 'countdown' && (
          <RaceCountdown
            count={count}
            me={meDisplay}
            rivals={[
              {
                handle: opp.handle,
                flag: opp.flag,
                division: opp.division,
                rating: opp.rated ? opp.rating : null,
                tone: 'cold',
              },
            ]}
          />
        )}

        {(phase === 'racing' || phase === 'done') && (
          <div className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-10">
            <div className="mb-4 flex shrink-0 items-center justify-between gap-3">
              <button
                type="button"
                onClick={exitRace}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-mute transition-colors hover:text-fg"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Exit
              </button>
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-mute">
                  {mode === 'bot' ? 'Bot duel' : serverDuel ? 'Live duel' : 'Practice challenge'}
                </span>
                {phase === 'racing' && (
                  <button
                    type="button"
                    onClick={forfeit}
                    className="rounded-md border border-line px-2.5 py-1 text-[11px] font-semibold text-mute transition-colors hover:bg-raise hover:text-fg"
                  >
                    Forfeit
                  </button>
                )}
              </div>
            </div>

            {racing && (
              <>
                <div className="flex shrink-0 flex-col gap-3">
                  <RaceTrack
                    label={`${myRaceHandle} · you`}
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
                    {serverDuel ? (
                      <span className="text-mute">Saving your run…</span>
                    ) : engine.live.accuracy < MIN_ACCURACY ? (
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
                    <span>
                      {serverDuel
                        ? 'Go — start typing. The server times both racers.'
                        : 'Go — start typing. First to finish wins.'}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <kbd className="rounded border border-line px-1.5 font-mono text-xs">Esc</kbd> forfeits
                    </span>
                    <span className="text-warm">Finish with {MIN_ACCURACY}%+ accuracy to count.</span>
                  </p>
                )}
              </>
            )}

            {phase === 'done' && endStats && (
              <DuelResultView
                outcome={outcome ?? 'loss'}
                stats={endStats}
                opp={opp}
                myHandle={myRaceHandle}
                mode={mode}
                limit={limit}
                ratingDelta={serverDuel ? serverDelta : null}
                rated={serverDuel ? serverRated : false}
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
  ranked,
  onRanked,
  limit,
  onLimit,
  onStart,
  onJoinCode,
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
  live,
  error,
}: {
  me: DuelSetup['me']
  mode: Mode
  onMode: (m: Mode) => void
  ranked: boolean
  onRanked: (ranked: boolean) => void
  limit: number
  onLimit: (d: number) => void
  onStart: () => void
  onJoinCode: (code: string) => void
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
  live: boolean
  error?: string | null
}) {
  const [code, setCode] = useState('')
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-5 py-12 sm:px-8">
      <p className="text-sm font-medium text-mute">Duel arena · English text</p>
      <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Choose your duel</h1>
      <p className="mt-3 max-w-lg text-base leading-relaxed text-dim">
        {signedIn ? (
          <>
            One text, one clock, no excuses. You&apos;re <span className="font-semibold text-fg">@{me.handle}</span> at{' '}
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
      {error && (
        <p className="mt-3 rounded-xl border border-err/30 bg-err/10 px-3 py-2 text-sm text-err">{error}</p>
      )}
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
          line={
            challenging
              ? 'Private challenge · unrated'
              : live
                ? ranked
                  ? 'Live · ranked'
                  : 'Live · casual'
                : 'Account required'
          }
          note={
            challenging
              ? `Sends a private invite to @${challenging}. No ghost substitution.`
              : live
                ? ranked
                  ? 'Server-matched by rating. Same text, same clock, rating on the line.'
                  : 'Server-matched casual race. Same text, no rating change.'
                : 'Sign in to race real players.'
          }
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

      {mode === 'human' && live && signedIn && !challenging && (
        <div className="mt-3 flex flex-col gap-3 rounded-xl border border-line bg-panel/70 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-mute">Queue type</p>
            <p className="mt-1 text-sm text-dim">
              {ranked
                ? 'Rating is on the line when both racers finish. Matchmaking prefers a close rating.'
                : 'No rating change. Same live matchmaking, lower stakes.'}
            </p>
          </div>
          <div className="flex gap-2" role="group" aria-label="Queue type">
            <button
              type="button"
              onClick={() => onRanked(true)}
              aria-pressed={ranked}
              className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                ranked ? 'border-warm/60 bg-warm/10 text-warm' : 'border-line bg-ink/30 text-mute hover:text-fg'
              }`}
            >
              Ranked
            </button>
            <button
              type="button"
              onClick={() => onRanked(false)}
              aria-pressed={!ranked}
              className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                !ranked ? 'border-warm/60 bg-warm/10 text-warm' : 'border-line bg-ink/30 text-mute hover:text-fg'
              }`}
            >
              Casual
            </button>
          </div>
        </div>
      )}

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
          {mode === 'human'
            ? challenging
              ? 'Private challenge · no rank change'
              : live
                ? ranked
                  ? 'Live ranked queue · rating moves when both finish'
                  : 'Live casual queue · no rank change'
                : 'Account required for human duels'
            : 'Unrated · no rank change'}
        </p>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button
          onClick={onStart}
          disabled={!canStart}
          className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-warm px-5 py-3 text-sm font-bold text-warm-ink transition-transform duration-100 ease-out active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {mode === 'bot'
            ? 'Start ghost race'
            : challenging
              ? 'Send challenge'
              : ranked
                ? 'Find ranked match'
                : 'Find casual match'}{' '}
          <ArrowRight className="h-4 w-4" />
        </button>
        <span className="text-xs text-mute sm:ml-auto">
          {!signedIn && guestName.trim().length < 2
            ? 'Add a guest name to start.'
            : requiresAccountMessage(mode, humanLocked) ??
              (challenging && mode === 'human'
                ? `@${challenging} accepts from notifications.`
                : 'Esc forfeits once the race starts')}
        </span>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault()
          onJoinCode(code)
        }}
        className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-5"
      >
        <label htmlFor="duel-code" className="text-xs font-semibold uppercase tracking-wider text-mute">
          Have a code?
        </label>
        <input
          id="duel-code"
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="123456"
          className="tabular w-32 rounded-lg border border-line bg-ink/40 px-3 py-2 font-mono text-sm tracking-[0.3em] text-fg outline-none focus:border-warm"
        />
        <button
          type="submit"
          disabled={code.length !== 6}
          className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-fg transition-colors hover:bg-raise disabled:cursor-not-allowed disabled:opacity-40"
        >
          Join duel
        </button>
      </form>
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
  ranked,
  duration,
  rating,
  onCancel,
  botLabel,
  botWpm,
  live,
  privateChallenge,
  opponentHandle,
  code,
  copied,
  onCopy,
  codeCopied,
  onCopyCode,
  error,
}: {
  waited: number
  mode: Mode
  ranked: boolean
  duration: number
  rating: number
  onCancel: () => void
  botLabel: string
  botWpm: number
  live: boolean
  privateChallenge?: boolean
  opponentHandle?: string
  code?: string
  copied?: boolean
  onCopy?: () => void
  codeCopied?: boolean
  onCopyCode?: () => void
  error?: string | null
}) {
  const range = Math.min(400, 100 + Math.floor(waited / 1.25) * 100)
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-12 sm:px-8">
      <p className="text-sm font-medium text-mute">
        {live
          ? privateChallenge
            ? 'Private challenge'
            : ranked
              ? 'Live ranked duel'
              : 'Live casual duel'
          : mode === 'bot'
            ? 'Practice'
            : 'Duel'}{' '}
        · {duration}s · English
      </p>
      <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">
        {live
          ? privateChallenge
            ? opponentHandle
              ? `Waiting for @${opponentHandle}`
              : 'Challenge sent'
            : 'Waiting for an opponent'
          : mode === 'bot'
            ? 'Warming up your ghost'
            : 'Finding your opponent'}
      </h1>
      <div className="mt-10 flex items-baseline gap-3">
        <span className="tabular font-mono text-6xl font-bold text-warm">{waited.toFixed(1)}</span>
        <span className="text-mute">seconds in queue</span>
      </div>

      {error && (
        <p className="mt-4 rounded-xl border border-err/30 bg-err/10 px-3 py-2 text-sm text-err">{error}</p>
      )}

      {live ? (
        <div className="mt-8 border-t border-line pt-6">
          <p className="text-sm text-dim">
            {privateChallenge
              ? opponentHandle
                ? `@${opponentHandle} got a notification. Share this code as a backup.`
                : 'Share this code with the player you challenged.'
              : 'Share this code with a friend, or wait for a random opponent.'}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span className="rounded-lg border border-warm/30 bg-warm/10 px-4 py-2 font-mono text-2xl font-bold tracking-[0.3em] text-warm">
              {code ?? '······'}
            </span>
            <button
              type="button"
              onClick={onCopyCode}
              disabled={!code}
              className="rounded-lg border border-warm/40 bg-warm/10 px-3 py-2 text-sm font-bold text-warm transition-colors hover:bg-warm/15 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {codeCopied ? 'Code copied!' : 'Copy code'}
            </button>
            <button
              type="button"
              onClick={onCopy}
              disabled={!code}
              className="rounded-lg border border-line px-3 py-2 text-sm font-semibold text-fg transition-colors hover:bg-raise disabled:cursor-not-allowed disabled:opacity-40"
            >
              {copied ? 'Copied!' : 'Copy invite link'}
            </button>
          </div>
          <p className="mt-4 text-sm text-mute">
            {privateChallenge
              ? 'When they accept, the server starts a 3-second countdown. Same text, same clock.'
              : 'The first player to join starts a 3-second countdown. Same text, same clock.'}
          </p>
        </div>
      ) : (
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
      )}

      <button
        onClick={onCancel}
        className="mt-10 flex items-center gap-2 self-start whitespace-nowrap rounded-lg border border-line px-4 py-2.5 text-sm font-semibold transition-colors duration-150 ease-out hover:bg-raise"
      >
        <X className="h-4 w-4" /> {live ? (privateChallenge ? 'Cancel challenge' : 'Cancel search') : 'Back to lobby'}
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
  ratingDelta,
  rated,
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
  ratingDelta?: number | null
  rated?: boolean
  onRematch: () => void
  onLobby: () => void
  onSeeResult: () => void
}) {
  const win = outcome === 'win'
  const delta = ratingDelta ?? 0
  const deltaTone = !rated ? 'text-mute' : delta > 0 ? 'text-ok' : delta < 0 ? 'text-err' : 'text-mute'
  const mistakes = stats.mistakes ?? -1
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
              {opp.isBot ? ` · ${opp.division}` : ''} · {mode === 'bot' ? 'practice' : rated ? 'rated' : 'unrated'} · {limit}s
            </p>
            {mode !== 'bot' && (
              <p className={`mt-1 text-sm font-semibold ${deltaTone}`}>
                {rated ? `${delta > 0 ? '+' : ''}${delta} rating` : 'Unrated match'}
              </p>
            )}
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
          <ResultStat label="Wrong keys" value={mistakes < 0 ? '—' : `${mistakes}`} tone={mistakes > 0 ? 'err' : undefined} />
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
