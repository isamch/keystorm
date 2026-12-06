'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, Check, Copy, Ghost, History, Lock, Quote, RotateCcw, Swords } from 'lucide-react'

import { AccountGate } from '@/components/auth/account-gate'
import { AppFrame } from '@/components/AppFrame'
import { CurrencyBadge } from '@/components/economy/currency'
import { Keyboard } from '@/components/Keyboard'
import { RunEcho } from '@/components/run-echo'
import { TypingText } from '@/components/TypingText'
import { shareText } from '@/components/ShareCard'
import { useLastRun } from '@/app/providers'
import { useSession } from '@/lib/session'
import { completeRun } from '@/lib/complete-run'
import { randomDailyText } from '@/lib/daily-texts'
import { playFinishSound, playLoseSound } from '@/lib/sound'
import { newRunId } from '@/lib/run-id'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { TEXT_CATEGORY_LABELS, fetchDailyText, type RaceText } from '@/lib/text-corpus'
import type { LastRun, RunReward } from '@/lib/types'
import { useTyping, type RunStats } from '@/hooks/use-typing'
import type { GauntletData, Lang } from '@/lib/types'

type Props = {
  data: GauntletData
  guest?: boolean
  initialLang?: Lang
  initialText?: string
  attemptsUsed?: number
}

const MAX_ATTEMPTS = 3

const PAST_GAUNTLETS = [
  { number: 141, weekday: 'Sunday', kind: 'Pangrams', players: 19_442, bestWpm: 96 },
  { number: 140, weekday: 'Saturday', kind: 'Common words', players: 21_018, bestWpm: 101 },
  { number: 139, weekday: 'Friday', kind: 'Code symbols', players: 17_306, bestWpm: 88 },
  { number: 138, weekday: 'Thursday', kind: 'Arabic poetry', players: 16_721, bestWpm: 74 },
  { number: 137, weekday: 'Wednesday', kind: 'Numbers', players: 20_115, bestWpm: 92 },
  { number: 136, weekday: 'Tuesday', kind: 'Common words', players: 22_340, bestWpm: 105 },
]

export function DailyGauntlet({
  data,
  guest = false,
  initialLang = 'en',
  initialText,
  attemptsUsed = 0,
}: Props) {
  const router = useRouter()
  const { setLast } = useLastRun()
  const { session, ready: sessionReady } = useSession()
  const signedIn = Boolean(session)
  const [lang, setLang] = useState<Lang>(initialLang)
  const [text, setText] = useState(() => initialText ?? randomDailyText(initialLang))
  const [raceText, setRaceText] = useState<RaceText | null>(null)
  const [textLoading, setTextLoading] = useState(() => isSupabaseConfigured())
  const [result, setResult] = useState<RunStats | null>(null)
  const [reward, setReward] = useState<RunReward | null>(null)
  const [echoOpen, setEchoOpen] = useState(false)
  const [finishReady, setFinishReady] = useState(false)
  const [runs, setRuns] = useState(attemptsUsed)
  const [best, setBest] = useState<number | null>(null)
  const resultRef = useRef<HTMLDivElement>(null)
  const echoOpenedRef = useRef(false)

  const storageKey = `keystorm:daily:${data.meta.number}`

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey)
      if (raw) {
        const saved = JSON.parse(raw) as { used?: number; best?: number | null }
        if (typeof saved.used === 'number') setRuns(Math.max(attemptsUsed, Math.min(MAX_ATTEMPTS, saved.used)))
        if (typeof saved.best === 'number') setBest(saved.best)
      }
    } catch {}
  }, [storageKey, attemptsUsed])

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setRaceText(null)
      setTextLoading(false)
      return
    }

    let active = true
    setTextLoading(true)

    fetchDailyText(lang)
      .then(({ text: next }) => {
        if (!active) return
        if (next) {
          setRaceText(next)
          setText(next.content)
        } else {
          setRaceText(null)
        }
      })
      .catch(() => {
        if (active) setRaceText(null)
      })
      .finally(() => {
        if (active) setTextLoading(false)
      })

    return () => {
      active = false
    }
  }, [lang])

  const meta = data.langs.find((l) => l.id === lang)!
  const outOfAttempts = runs >= MAX_ATTEMPTS && !result
  const engine = useTyping(text, {
    enabled: signedIn && !result && !outOfAttempts && !textLoading,
    onFinish: (s) => {
      const nextRuns = Math.min(MAX_ATTEMPTS, runs + 1)
      const nextBest = best === null ? s.wpm : Math.max(best, s.wpm)
      setResult(s)
      setReward(null)
      setRuns(nextRuns)
      setBest(nextBest)
      echoOpenedRef.current = false
      setFinishReady(guest)
      const run: LastRun = { mode: 'daily', stats: s, runId: newRunId() }
      setLast(run)
      if (!guest) {
        void completeRun(run)
          .then((completed) => {
            setLast(completed)
            setReward(completed.reward ?? null)
          })
          .catch(() => {})
          .finally(() => setFinishReady(true))
      }
      try {
        window.localStorage.setItem(storageKey, JSON.stringify({ used: nextRuns, best: nextBest }))
      } catch {}
    },
  })

  useEffect(() => {
    if (!result || !finishReady || echoOpenedRef.current) return
    const id = window.setTimeout(() => {
      echoOpenedRef.current = true
      if (result.accuracy > 60) playFinishSound()
      else playLoseSound()
      setEchoOpen(true)
    }, 950)
    return () => window.clearTimeout(id)
  }, [result, finishReady])

  const restart = () => {
    setResult(null)
    setReward(null)
    setEchoOpen(false)
    setFinishReady(false)
    echoOpenedRef.current = false
    if (!raceText) setText((current) => randomDailyText(lang, current))
    engine.reset()
  }

  const resetDaily = () => {
    setRuns(0)
    setBest(null)
    setResult(null)
    setReward(null)
    setEchoOpen(false)
    setFinishReady(false)
    echoOpenedRef.current = false
    if (!raceText) setText((current) => randomDailyText(lang, current))
    engine.reset()
    try {
      window.localStorage.removeItem(storageKey)
    } catch {}
  }

  useEffect(() => {
    if (!result || !window.matchMedia('(max-width: 640px)').matches) return
    resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [result])

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && engine.started && !result) {
        e.preventDefault()
        restart()
      }
    }
    window.addEventListener('keydown', onEsc)
    return () => window.removeEventListener('keydown', onEsc)
  })

  const racing = engine.started && !result
  const left = MAX_ATTEMPTS - runs
  const percentile = result ? Math.max(1, Math.min(99, Math.round(100 - result.wpm * 0.85))) : 0

  if (sessionReady && !signedIn) {
    return (
      <AppFrame active="daily" guest={guest}>
        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <AccountGate
            title="The Daily Gauntlet needs an account"
            description="Daily runs are ranked, counted in your streak, and pay out rewards. Create a free account to play today's text — or keep practising in Free Play."
            next="/play/daily"
          />
        </main>
      </AppFrame>
    )
  }

  return (
    <AppFrame active="daily" quiet={racing} guest={guest}>
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-5 py-5 sm:px-8 sm:py-8">
          {/* Heading group */}
          <div className="flex shrink-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
                Daily Gauntlet <span className="text-warm">#{data.meta.number}</span>
              </h1>
              <p className="mt-1.5 text-xs text-mute sm:text-sm">
                {data.meta.weekday} ·{' '}
                {raceText ? TEXT_CATEGORY_LABELS[raceText.category] : data.meta.kind} ·{' '}
                {raceText ? 'the same text for everyone today' : 'a fresh short text every run'} ·{' '}
                <span className="tabular text-dim">{data.meta.playersToday.toLocaleString('en-US')}</span> players today
              </p>
            </div>
            <div
              className="flex max-w-full shrink-0 overflow-x-auto rounded-lg border border-line p-0.5"
              role="tablist"
              aria-label="Language"
            >
              {data.langs.map((l) => (
                <button
                  key={l.id}
                  role="tab"
                  aria-selected={lang === l.id}
                  onClick={() => {
                    setLang(l.id)
                    setText((current) => randomDailyText(l.id, current))
                    setRaceText(null)
                    if (isSupabaseConfigured()) setTextLoading(true)
                    setResult(null)
                    setReward(null)
                    setEchoOpen(false)
                    setFinishReady(false)
                    echoOpenedRef.current = false
                  }}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-colors duration-150 ease-out sm:text-sm ${
                    l.id === 'ar' ? 'font-arabic' : ''
                  } ${lang === l.id ? 'bg-fg text-ink' : 'text-mute hover:text-fg'} ${
                    racing ? 'pointer-events-none opacity-40' : ''
                  }`}
                  disabled={racing}
                >
                  {l.native}
                </button>
              ))}
            </div>
          </div>

          {/* Live readout */}
          <div className="mt-5 flex shrink-0 items-end justify-between gap-6 border-b border-line pb-3 sm:mt-6">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-sm text-mute">
              <span className="tabular">
                <span className={racing ? 'text-fg' : ''}>{engine.elapsed.toFixed(1)}</span>s
              </span>
              <span className={`tabular ${racing && engine.live.accuracy < 60 ? 'text-err' : ''}`}>
                {engine.live.accuracy.toFixed(1)}% acc
              </span>
              {racing && engine.live.mistakes > 0 && (
                <span className="tabular text-err">{engine.live.mistakes} wrong</span>
              )}
              <Attempts used={runs} />
              {best !== null && <span className="tabular text-xs">best {best} wpm</span>}
              <button
                type="button"
                onClick={() => router.push('/play')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-mute transition-colors hover:text-fg"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Exit
              </button>
            </div>
            <div className="flex items-baseline gap-2">
              <span
                className={`tabular font-mono text-4xl font-bold leading-none sm:text-5xl ${
                  engine.started || result ? 'text-warm' : 'text-faint'
                }`}
              >
                {result ? result.wpm : engine.live.wpm}
              </span>
              <span className="text-sm font-semibold text-mute" title="WPM = net characters per minute ÷ 5">
                WPM
              </span>
            </div>
          </div>

          {/* The text is the game */}
          <div className="relative mt-4 flex shrink-0 flex-col">
            {raceText && (
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-mute">
                {raceText.title} · {TEXT_CATEGORY_LABELS[raceText.category]}
              </p>
            )}
            <div
              className={`flex h-[min(34vh,20rem)] min-h-[7rem] items-center transition-opacity duration-200 ease-out ${
                result || outOfAttempts ? 'opacity-30' : ''
              }`}
            >
              <TypingText
                chars={engine.chars}
                typed={engine.typed}
                dir={raceText?.dir ?? meta.dir}
                started={engine.started}
                scrollable
                scrollClassName="max-h-full w-full pr-2"
              />
            </div>
            {lang === 'ar' && !racing && !result && (
              <p className="mt-4 text-xs text-mute">
                Layout: Arabic AZERTY (Morocco) · tashkeel off · scored in CPM, shown as WPM = CPM ÷ 5
              </p>
            )}
            {lang === 'zgh' && !racing && !result && (
              <p className="mt-4 text-xs text-mute">
                Layout: Latin Tamazight · standard keys · the same engine, no special keyboard
              </p>
            )}
          </div>

          {!result && !outOfAttempts && !textLoading && (
            <div className="mt-4 shrink-0">
              <Keyboard
                next={engine.chars[engine.index]}
                layout={lang === 'ar' ? 'arabic' : 'auto'}
              />
            </div>
          )}

          {/* Below the text: hint, or the outcome */}
          <div ref={resultRef} className={racing ? 'hidden' : 'mt-4 shrink-0'} aria-live="polite">
            {result ? (
              <Finished
                stats={result}
                percentile={percentile}
                left={left}
                best={best}
                guest={guest}
                number={data.meta.number}
                country={data.me.country}
                streak={data.me.streak}
                reward={reward}
                onViewResult={() => router.push('/play/daily/result')}
                onRetry={restart}
                onEcho={() => setEchoOpen(true)}
              />
            ) : outOfAttempts ? (
              <div>
                <p className="text-sm text-dim">
                  All three attempts used.{best !== null && ` Best today: ${best} WPM.`} Your best counts — the next
                  Gauntlet unlocks in {data.meta.unlocksIn}.
                </p>
                {process.env.NODE_ENV !== 'production' && (
                  <button
                    type="button"
                    onClick={resetDaily}
                    className="mt-3 text-xs font-semibold text-warm transition-colors hover:text-fg"
                  >
                    Reset daily for testing
                  </button>
                )}
              </div>
            ) : textLoading ? (
              <div className="flex flex-col gap-1">
                <p className="text-base font-medium text-dim">Loading today&apos;s text…</p>
                <p className="text-sm text-mute">One text, the same for everyone playing today.</p>
              </div>
            ) : (
              <div className={`flex flex-col gap-1 transition-opacity duration-200 ease-out ${racing ? 'opacity-0' : ''}`}>
                <p className="text-base font-medium text-dim">
                  Start typing — the clock starts on your first key.
                </p>
                <p className="text-sm text-mute">
                  Don&apos;t look at your hands.{' '}
                  <kbd className="rounded border border-line px-1.5 font-mono text-xs">Esc</kbd> restarts. Attempt{' '}
                  {runs + 1} of {MAX_ATTEMPTS}, best one counts.
                </p>
              </div>
            )}
            {result && raceText && <LearningCard text={raceText} />}
          </div>

          {/* Archive, out of the way during a race */}
          {!racing && <Archive />}

          {/* Other ways in */}
          {!racing && (
            <div className="mt-auto flex flex-col gap-3 border-t border-line pt-6 text-sm sm:flex-row sm:items-center sm:gap-8">
              <button
                onClick={() => router.push('/play/duel')}
                className="flex items-center gap-2 whitespace-nowrap font-semibold text-fg transition-colors duration-150 ease-out hover:text-warm"
              >
                <Swords className="h-4 w-4" /> Duel now · 60s
              </button>
              <button
                onClick={() => router.push('/play/duel?opponent=bot')}
                className="flex items-center gap-2 whitespace-nowrap text-dim transition-colors duration-150 ease-out hover:text-fg"
              >
                <Ghost className="h-4 w-4" /> Ghost race your best ({data.me.bestWpm} WPM)
              </button>
              <span className="text-mute sm:ml-auto">
                Streak <span className="tabular font-semibold text-fg">{data.me.streak}</span> · 1 freeze left this week
              </span>
            </div>
          )}
        </div>
      </main>

      {result && echoOpen && (
        <RunEcho
          mode="solo"
          title={result.accuracy > 60 ? 'Gauntlet complete!' : 'Keep going'}
          summary={
            result.accuracy > 60
              ? `Daily Gauntlet · ${result.accuracy.toFixed(1)}% accuracy`
              : 'Under 60% accuracy — slow down a little and try again.'
          }
          stats={result}
          variant={result.accuracy > 60 ? 'win' : 'loss'}
          reward={
            result.accuracy > 60 && reward?.awarded ? { sparks: reward.sparks, diamonds: reward.diamonds } : null
          }
          actions={
            left > 0
              ? [
                  { label: 'Try again', onClick: restart, variant: 'primary' },
                  { label: 'Full result', onClick: () => router.push('/play/daily/result') },
                ]
              : [{ label: 'Full result', onClick: () => router.push('/play/daily/result'), variant: 'primary' }]
          }
          onClose={() => setEchoOpen(false)}
        />
      )}

    </AppFrame>
  )
}

function Attempts({ used }: { used: number }) {
  return (
    <span className="flex items-center gap-1.5" aria-label={`${used} of ${MAX_ATTEMPTS} attempts used`}>
      {Array.from({ length: MAX_ATTEMPTS }, (_, i) => (
        <span key={i} className={`h-1.5 w-4 rounded-full ${i < used ? 'bg-warm' : 'bg-line'}`} />
      ))}
    </span>
  )
}

function LearningCard({ text }: { text: RaceText }) {
  return (
    <details className="mt-6 rounded-xl border border-line bg-raise/30 px-5 py-4">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-4">
        <span>
          <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-warm">Learning card</span>
          <span className="mt-1 block text-sm font-semibold">{text.title}</span>
        </span>
        <span className="shrink-0 text-right text-xs text-mute">
          {TEXT_CATEGORY_LABELS[text.category]} · {text.difficulty}/5
        </span>
      </summary>
      <div className="mt-4 space-y-4 border-t border-line pt-4 text-sm text-dim">
        {text.summary && <p>{text.summary}</p>}
        {text.takeaways.length > 0 && (
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-mute">Takeaways</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {text.takeaways.map((item, i) => (
                <li key={`${item.text}-${i}`}>{item.text}</li>
              ))}
            </ul>
          </div>
        )}
        {text.glossary.length > 0 && (
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-mute">Glossary</p>
            <dl className="mt-2 grid gap-2 sm:grid-cols-2">
              {text.glossary.map((item, i) => (
                <div key={`${item.term}-${i}`} className="rounded-lg border border-line bg-panel/60 px-3 py-2">
                  <dt className="font-semibold text-fg">{item.term}</dt>
                  <dd className="mt-0.5 text-xs text-mute">{item.definition}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        {text.codeLang && (
          <p className="text-xs text-mute">
            {text.codeLang}
            {text.codeNotes ? ` · ${text.codeNotes}` : ''}
          </p>
        )}
        <p className="text-[11px] text-mute">
          Source: {text.sourceName ?? 'Keystorm original'} · {text.license}
          {text.author ? ` · ${text.author}` : ''}
        </p>
      </div>
    </details>
  )
}

function Archive() {
  return (
    <section className="mt-12 border-t border-line pt-8">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <History className="h-4 w-4 text-mute" /> Past Gauntlets
          </h2>
          <p className="mt-1 text-sm text-mute">Six days of texts, still scoreable — every attempt is archived.</p>
        </div>
        <span className="hidden text-xs text-mute sm:block">Read-only · results kept forever</span>
      </div>
      <ul className="mt-4 divide-y divide-line border-y border-line">
        {PAST_GAUNTLETS.map((g) => (
          <li key={g.number} className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-3 py-3 sm:gap-4">
            <span className="font-mono text-xs text-mute">#{g.number}</span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">
                {g.weekday} · {g.kind}
              </span>
              <span className="tabular block text-xs text-mute">
                {g.players.toLocaleString('en-US')} players
              </span>
            </span>
            <span className="flex items-center gap-3">
              <span className="tabular hidden font-mono text-xs text-dim sm:inline">
                top {g.bestWpm} WPM
              </span>
              <Lock className="h-3.5 w-3.5 text-faint" aria-label="Closed" />
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Finished({
  stats,
  percentile,
  left,
  best,
  guest,
  number,
  country,
  streak,
  reward,
  onViewResult,
  onRetry,
  onEcho,
}: {
  stats: RunStats
  percentile: number
  left: number
  best: number | null
  guest: boolean
  number: number
  country: string
  streak: number
  reward: RunReward | null
  onViewResult?: () => void
  onRetry: () => void
  onEcho: () => void
}) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        shareText({ number, country, wpm: stats.wpm, accuracy: stats.accuracy, percentile, streak, grid: stats.grid }),
      )
    } catch {}
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-xl font-bold sm:text-2xl">
          {stats.netCpm} CPM — faster than {100 - percentile}% of players in Morocco.
        </p>
        <p className="mt-1.5 text-sm text-mute">
          {stats.accuracy.toFixed(1)}% accuracy · {stats.consistency}% consistency ·{' '}
          <span className={stats.accuracy < 60 ? 'text-err' : ''}>{stats.mistakes ?? 0} wrong keys</span> · {stats.seconds}s
          {best !== null && best > stats.wpm && ` · best today ${best} WPM`}
          {guest && ' · Want a rank? Create an account after you share.'}
        </p>
        {reward?.awarded && (
          <div className="mt-3 flex flex-wrap gap-2">
            <CurrencyBadge kind="sparks" value={`+${reward.sparks}`} />
            {reward.diamonds > 0 && <CurrencyBadge kind="diamonds" value={`+${reward.diamonds}`} />}
          </div>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <button
          onClick={onViewResult}
          className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-warm px-5 py-3 text-sm font-bold text-warm-ink transition-transform duration-100 ease-out active:scale-[0.98]"
        >
          See your card <ArrowRight className="h-4 w-4" />
        </button>
        <button
          onClick={copy}
          className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-line px-4 py-3 text-sm font-semibold transition-colors duration-150 ease-out hover:bg-raise"
        >
          {copied ? <Check className="h-4 w-4 text-ok" /> : <Copy className="h-4 w-4" />}
          {copied ? 'Copied' : 'Share'}
        </button>
        <button
          onClick={onEcho}
          className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-line px-4 py-3 text-sm font-semibold transition-colors duration-150 ease-out hover:bg-raise"
        >
          <Quote className="h-4 w-4" /> What you typed
        </button>
        {left > 0 && (
          <button
            onClick={onRetry}
            className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-line px-4 py-3 text-sm font-semibold transition-colors duration-150 ease-out hover:bg-raise"
          >
            <RotateCcw className="h-4 w-4" /> Retry · {left} left
          </button>
        )}
      </div>
    </div>
  )
}
