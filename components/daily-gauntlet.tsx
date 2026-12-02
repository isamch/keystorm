'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Check, Copy, Ghost, History, Lock, Quote, RotateCcw, Sparkles, Swords } from 'lucide-react'

import { AppFrame } from '@/components/AppFrame'
import { CurrencyBadge, DiamondIcon, SparkIcon } from '@/components/economy/currency'
import { Keyboard } from '@/components/Keyboard'
import { RunEcho } from '@/components/run-echo'
import { TypingText } from '@/components/TypingText'
import { shareText } from '@/components/ShareCard'
import { useLastRun } from '@/app/providers'
import { completeRun } from '@/lib/complete-run'
import { randomDailyText } from '@/lib/daily-texts'
import { playFinishSound, playRewardSound } from '@/lib/sound'
import { newRunId } from '@/lib/run-id'
import type { LastRun, RunReward } from '@/lib/types'
import { useTyping, type RunStats } from '@/hooks/use-typing'
import type { GauntletData, Lang } from '@/lib/types'

type Props = {
  data: GauntletData
  guest?: boolean
  initialLang?: Lang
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

export function DailyGauntlet({ data, guest = false, initialLang = 'en', attemptsUsed = 0 }: Props) {
  const router = useRouter()
  const { setLast } = useLastRun()
  const [lang, setLang] = useState<Lang>(initialLang)
  const [text, setText] = useState(() => randomDailyText(initialLang))
  const [result, setResult] = useState<RunStats | null>(null)
  const [reward, setReward] = useState<RunReward | null>(null)
  const [rewardOpen, setRewardOpen] = useState(false)
  const [echoOpen, setEchoOpen] = useState(false)
  const [runs, setRuns] = useState(attemptsUsed)
  const [best, setBest] = useState<number | null>(null)
  const resultRef = useRef<HTMLDivElement>(null)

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

  const meta = data.langs.find((l) => l.id === lang)!
  const outOfAttempts = runs >= MAX_ATTEMPTS && !result
  const engine = useTyping(text, {
    enabled: !result && !outOfAttempts,
    onFinish: (s) => {
      const nextRuns = Math.min(MAX_ATTEMPTS, runs + 1)
      const nextBest = best === null ? s.wpm : Math.max(best, s.wpm)
      setResult(s)
      setReward(null)
      setRuns(nextRuns)
      playFinishSound()
      setBest(nextBest)
      const run: LastRun = { mode: 'daily', stats: s, runId: newRunId() }
      setLast(run)
      if (!guest) {
        void completeRun(run)
          .then((completed) => {
            setLast(completed)
            setReward(completed.reward ?? null)
            if (completed.reward?.awarded) {
              setRewardOpen(true)
              playRewardSound()
            }
          })
          .catch(() => {})
      }
      try {
        window.localStorage.setItem(storageKey, JSON.stringify({ used: nextRuns, best: nextBest }))
      } catch {}
    },
  })

  useEffect(() => {
    if (result && !rewardOpen) {
      const t = window.setTimeout(() => setEchoOpen(true), 600)
      return () => window.clearTimeout(t)
    }
  }, [result, rewardOpen])

  const restart = () => {
    setResult(null)
    setReward(null)
    setRewardOpen(false)
    setEchoOpen(false)
    setText((current) => randomDailyText(lang, current))
    engine.reset()
  }

  const resetDaily = () => {
    setRuns(0)
    setBest(null)
    setResult(null)
    setReward(null)
    setRewardOpen(false)
    setEchoOpen(false)
    setText((current) => randomDailyText(lang, current))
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
      if (e.key === 'Escape' && rewardOpen) {
        setRewardOpen(false)
        return
      }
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

  return (
    <AppFrame active="daily" quiet={racing} guest={guest}>
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-5 py-5 sm:px-8 sm:py-8">
          {/* Heading group */}
          {!racing && (
            <div className="flex shrink-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
                  Daily Gauntlet <span className="text-warm">#{data.meta.number}</span>
                </h1>
                <p className="mt-1.5 text-xs text-mute sm:text-sm">
                  {data.meta.weekday} · {data.meta.kind} · a fresh short text every run ·{' '}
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
                      setResult(null)
                      setReward(null)
                      setRewardOpen(false)
                      setEchoOpen(false)
                    }}
                    className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-colors duration-150 ease-out sm:text-sm ${
                      l.id === 'ar' ? 'font-arabic' : ''
                    } ${lang === l.id ? 'bg-fg text-ink' : 'text-mute hover:text-fg'}`}
                  >
                    {l.native}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Live readout */}
          <div className="mt-5 flex shrink-0 items-end justify-between gap-6 border-b border-line pb-3 sm:mt-6">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-sm text-mute">
              <span className="tabular">
                <span className={racing ? 'text-fg' : ''}>{engine.elapsed.toFixed(1)}</span>s
              </span>
              <span className="tabular">{engine.live.accuracy.toFixed(1)}% acc</span>
              <Attempts used={runs} />
              {best !== null && <span className="tabular text-xs">best {best} wpm</span>}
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
          <div className="relative mt-4 flex min-h-[7rem] flex-1 flex-col">
            <div
              className={`flex min-h-0 flex-1 items-center transition-opacity duration-200 ease-out ${
                result || outOfAttempts ? 'opacity-30' : ''
              }`}
            >
              <TypingText
                chars={engine.chars}
                typed={engine.typed}
                dir={meta.dir}
                started={engine.started}
                scrollable
                scrollClassName="max-h-[min(34vh,20rem)] w-full pr-2"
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

          {!result && !outOfAttempts && (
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
                onViewResult={() => router.push('/play/result')}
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
                <Swords className="h-4 w-4" /> Duel now · 60s ranked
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
          chars={engine.chars}
          typed={engine.typed}
          dir={meta.dir}
          title="Gauntlet complete!"
          summary={`${result.wpm} WPM · ${result.accuracy.toFixed(1)}% accuracy`}
          onClose={() => setEchoOpen(false)}
        />
      )}

      {rewardOpen && reward?.awarded && (
        <div
          className="fixed inset-0 z-50 grid place-items-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="daily-reward-title"
        >
          <div className="reward-pop relative w-full max-w-[370px] overflow-hidden rounded-[30px] border border-warm/35 bg-panel text-center shadow-[0_28px_90px_-24px_rgba(255,176,32,0.65)]">
            <div className="pointer-events-none absolute -left-20 -top-24 h-56 w-56 rounded-full bg-warm/20 blur-3xl" />
            <div className="pointer-events-none absolute -right-24 top-1/3 h-52 w-52 rounded-full bg-cold/15 blur-3xl" />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-warm/80 to-transparent" />
            <span className="reward-spark pointer-events-none absolute left-8 top-10 h-1.5 w-1.5 rounded-full bg-warm/80" />
            <span
              className="reward-spark pointer-events-none absolute right-10 top-16 h-1 w-1 rounded-full bg-cold/80"
              style={{ animationDelay: '0.4s' }}
            />
            <span
              className="reward-spark pointer-events-none absolute bottom-24 left-12 h-1 w-1 rounded-full bg-warm/60"
              style={{ animationDelay: '0.9s' }}
            />

            <div className="relative p-6 sm:p-7">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-[22px] bg-gradient-to-br from-warm to-[#ff7a00] text-warm-ink shadow-[0_0_46px_rgba(255,176,32,0.5)]">
                <Sparkles className="h-8 w-8" />
              </div>
              <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.28em] text-warm">Daily reward</p>
              <h2 id="daily-reward-title" className="mt-1 text-3xl font-black tracking-tight">
                Run complete
              </h2>
              <p className="mt-2 text-sm text-mute">
                Gauntlet #{data.meta.number} · paid from your result
              </p>

              <div className="mt-5 grid grid-cols-2 gap-2">
                <div className="rounded-2xl border border-warm/25 bg-warm/[0.07] px-3 py-3 text-left">
                  <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-warm/90">
                    <SparkIcon className="h-3.5 w-3.5" /> Sparks
                  </span>
                  <p className="mt-1 font-mono text-2xl font-black text-warm">+{reward.sparks}</p>
                </div>
                {reward.diamonds > 0 ? (
                  <div className="rounded-2xl border border-cold/25 bg-cold/[0.07] px-3 py-3 text-left">
                    <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-cold/90">
                      <DiamondIcon className="h-3.5 w-3.5" /> Diamonds
                    </span>
                    <p className="mt-1 font-mono text-2xl font-black text-cold">+{reward.diamonds}</p>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-line bg-raise/40 px-3 py-3 text-left">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-mute">Accuracy</span>
                    <p className="mt-1 font-mono text-2xl font-black text-fg">{result?.accuracy.toFixed(1) ?? '0.0'}%</p>
                  </div>
                )}
              </div>

              <div className="mt-3 flex items-center justify-center gap-3 rounded-xl border border-line/80 bg-raise/45 px-3 py-2 font-mono text-[11px] text-mute">
                <span>
                  <strong className="text-fg">{result?.wpm ?? 0}</strong> WPM
                </span>
                <span className="h-3 w-px bg-line" />
                <span>
                  <strong className="text-fg">{result?.accuracy.toFixed(1) ?? '0.0'}%</strong> acc
                </span>
                <span className="h-3 w-px bg-line" />
                <span className="inline-flex items-center gap-1 text-ok">
                  <Check className="h-3 w-3" /> Paid
                </span>
              </div>

              <button
                type="button"
                autoFocus
                onClick={() => setRewardOpen(false)}
                className="mt-5 w-full rounded-xl bg-gradient-to-r from-warm to-[#ff8a00] px-4 py-3.5 text-sm font-black text-warm-ink shadow-[0_10px_30px_-10px_rgba(255,176,32,0.7)] transition-transform duration-100 ease-out active:scale-[0.98]"
              >
                OK
              </button>
            </div>
          </div>
        </div>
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
          {stats.accuracy.toFixed(1)}% accuracy · {stats.consistency}% consistency · {stats.seconds}s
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
