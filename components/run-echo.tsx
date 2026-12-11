import { useEffect, useRef, useState } from 'react'

import { motion, useReducedMotion } from 'framer-motion'

import { DiamondIcon, SparkIcon } from '@/components/economy/currency'

export type RunRewardDisplay = {
  sparks: number
  diamonds: number
}

export type RunEchoAction = {
  label: string
  onClick: () => void
  variant?: 'primary' | 'secondary'
}

export type RunEchoStats = {
  wpm: number
  accuracy: number
  mistakes?: number
  consistency?: number
  netCpm?: number
}

type Props = {
  /** Headline, e.g. "Run complete!" or "Victory!" */
  title?: string
  /** Small stat summary shown under the title (fallback when no stats card). */
  summary?: string
  /** Structured stats rendered as chips + a hero number. */
  stats?: RunEchoStats
  /** Optional sparks/diamonds earned this run. */
  reward?: RunRewardDisplay | null
  /** Win celebrates; loss keeps the calm "keep going" tone. */
  variant?: 'win' | 'loss'
  /** Which finish experience this is — tunes the framing copy. */
  mode?: 'solo' | 'duel' | 'arena'
  /** Ordered placements (1st, 2nd…). Rendered as a mini leaderboard. */
  placement?: { place: number; label: string; me?: boolean }[]
  /** Primary/secondary buttons. Falls back to a single "Continue" button. */
  actions?: RunEchoAction[]
  onClose: () => void
}

const MODE_EYEBROW: Record<NonNullable<Props['mode']>, string> = {
  solo: 'Solo run',
  duel: 'Duel result',
  arena: 'Arena result',
}

/**
 * Professional finish dialog. Centered on desktop, a bottom sheet on mobile.
 * Blocks the page while open and closes with a button, Esc, or a backdrop tap.
 */
export function RunEcho({
  title,
  summary,
  stats,
  reward,
  variant = 'win',
  mode = 'solo',
  placement,
  actions,
  onClose,
}: Props) {
  const [closing, setClosing] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  const primaryRef = useRef<HTMLButtonElement>(null)
  const reduce = useReducedMotion()
  const win = variant === 'win'

  const close = () => {
    setClosing(true)
    window.setTimeout(onClose, 160)
  }

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null
    primaryRef.current?.focus()

    const focusables = () => {
      const root = cardRef.current
      if (!root) return [] as HTMLElement[]
      return Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null)
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
        return
      }
      if (e.key !== 'Tab') return
      const list = focusables()
      if (!list.length) return
      const first = list[0]
      const last = list[list.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      previouslyFocused?.focus?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const hasReward = Boolean(reward && (reward.sparks > 0 || reward.diamonds > 0))
  const heading = title ?? (win ? 'Run complete!' : 'Keep going')
  const buttons: RunEchoAction[] = actions?.length
    ? actions
    : [{ label: 'Continue', onClick: close, variant: 'primary' }]

  let primaryAssigned = false

  const chips: { label: string; value: string; tone?: 'warm' | 'err' }[] = stats
    ? [
        { label: 'WPM', value: `${stats.wpm}`, tone: 'warm' },
        { label: 'Accuracy', value: `${stats.accuracy.toFixed(1)}%`, tone: stats.accuracy < 60 ? 'err' : undefined },
        { label: 'Wrong', value: `${stats.mistakes ?? 0}`, tone: (stats.mistakes ?? 0) > 0 ? 'err' : undefined },
        ...(stats.consistency != null ? [{ label: 'Consistency', value: `${stats.consistency}%` }] : []),
      ]
    : []

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: closing ? 0 : 1 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/70 backdrop-blur-md sm:items-center sm:p-6"
      onClick={close}
      role="presentation"
    >
      <motion.div
        ref={cardRef}
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 36, scale: 0.98 }}
        animate={closing ? { opacity: 0, y: 24, scale: 0.98 } : { opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="run-echo-title"
        aria-describedby={summary ? 'run-echo-summary' : undefined}
        className={`relative max-h-[calc(100dvh-2rem)] w-full overflow-y-auto rounded-t-3xl border bg-panel/95 shadow-[0_24px_80px_-28px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:max-h-[calc(100dvh-3rem)] sm:max-w-lg sm:rounded-3xl ${
          win ? 'border-warm/40' : 'border-line'
        }`}
      >
        {/* Ambient glow */}
        <div
          aria-hidden
          className={`pointer-events-none absolute -left-16 -top-24 h-56 w-56 rounded-full blur-3xl ${
            win ? 'bg-warm/25' : 'bg-cold/15'
          }`}
        />
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent ${
            win ? 'via-warm/80' : 'via-line'
          }`}
        />
        {win && (
          <span
            aria-hidden
            className="reward-spark pointer-events-none absolute right-8 top-6 h-1.5 w-1.5 rounded-full bg-warm/80"
          />
        )}

        <button
          type="button"
          onClick={close}
          aria-label="Dismiss"
          className="absolute right-3 top-3 z-10 grid h-8 w-8 place-items-center rounded-lg text-mute transition-colors after:absolute after:-inset-1.5 after:content-[''] hover:bg-raise hover:text-fg"
        >
          ✕
        </button>

        <div className="relative px-5 pb-5 pt-6 sm:px-7 sm:pt-7">
          {/* Header */}
          <div className="flex items-start gap-3 pr-12">
            <span
              aria-hidden
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-xl font-black ${
                win
                  ? 'bg-gradient-to-br from-warm to-[#ff7a00] text-warm-ink shadow-[0_0_30px_rgba(255,176,32,0.45)]'
                  : 'bg-gradient-to-br from-cold to-[#2b9cff] text-ink shadow-[0_0_24px_rgba(61,156,255,0.3)]'
              }`}
            >
              {win ? '✓' : '→'}
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-mute">{MODE_EYEBROW[mode]}</p>
              <h2 id="run-echo-title" className="mt-0.5 text-xl font-black leading-tight tracking-tight sm:text-2xl">
                {heading}
              </h2>
              {summary && (
                <p id="run-echo-summary" className="mt-1 text-sm leading-snug text-mute">
                  {summary}
                </p>
              )}
            </div>
          </div>

          {/* Hero + stat chips */}
          {stats && (
            <div className="mt-5">
              <div className="flex items-end justify-between gap-4 border-b border-line pb-4">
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
                {stats.netCpm != null && (
                  <span className="tabular pb-1.5 font-mono text-xs text-mute">{stats.netCpm} net CPM</span>
                )}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {chips.slice(1).map((chip) => (
                  <Chip key={chip.label} label={chip.label} value={chip.value} tone={chip.tone} />
                ))}
              </div>
            </div>
          )}

          {/* Placement */}
          {placement && placement.length > 0 && (
            <ol className="mt-5 space-y-1.5" aria-label="Final placement">
              {placement.map((p) => (
                <li
                  key={`${p.place}-${p.label}`}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-sm ${
                    p.me ? 'border-warm/40 bg-warm/10 font-semibold text-fg' : 'border-line bg-ink/40 text-dim'
                  }`}
                >
                  <span
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-black ${
                      p.place === 1 ? 'bg-warm text-warm-ink' : 'bg-raise text-mute'
                    }`}
                  >
                    {p.place}
                  </span>
                  <span className="truncate">{p.label}</span>
                  {p.me && <span className="ml-auto text-[10px] uppercase tracking-wider text-warm">you</span>}
                </li>
              ))}
            </ol>
          )}

          {/* Reward */}
          {hasReward && reward && (
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              {reward.sparks > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-warm/30 bg-warm/10 px-2.5 py-1 text-xs font-bold text-warm">
                  <SparkIcon className="h-3.5 w-3.5" /> +{reward.sparks}
                </span>
              )}
              {reward.diamonds > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-cold/30 bg-cold/10 px-2.5 py-1 text-xs font-bold text-cold">
                  <DiamondIcon className="h-3.5 w-3.5" /> +{reward.diamonds}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="relative flex gap-2 border-t border-line/70 px-4 py-4 sm:px-7">
          {buttons.map((action, i) => {
            const isPrimary = action.variant ? action.variant === 'primary' : !primaryAssigned
            if (isPrimary) primaryAssigned = true
            return (
              <button
                key={`${action.label}-${i}`}
                ref={isPrimary ? primaryRef : undefined}
                type="button"
                onClick={() => {
                  close()
                  action.onClick()
                }}
                className={`flex-1 rounded-xl px-4 py-3 text-sm font-bold transition-transform duration-100 ease-out active:scale-[0.98] ${
                  isPrimary
                    ? 'bg-gradient-to-r from-warm to-[#ff8a00] text-warm-ink shadow-[0_10px_28px_-12px_rgba(255,176,32,0.75)]'
                    : 'border border-line bg-raise text-dim hover:text-fg'
                }`}
              >
                {action.label}
              </button>
            )
          })}
        </div>
      </motion.div>
    </motion.div>
  )
}

function Chip({ label, value, tone }: { label: string; value: string; tone?: 'warm' | 'err' }) {
  return (
    <div className="rounded-xl border border-line bg-ink/40 px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-mute">{label}</p>
      <p
        className={`tabular mt-0.5 font-mono text-lg font-bold ${
          tone === 'err' ? 'text-err' : tone === 'warm' ? 'text-warm' : 'text-fg'
        }`}
      >
        {value}
      </p>
    </div>
  )
}
