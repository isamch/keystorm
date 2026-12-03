import { useEffect, useRef, useState } from 'react'

import { motion } from 'framer-motion'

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

type Props = {
  /** Headline, e.g. "Run complete!" or "Victory!" */
  title?: string
  /** Small stat summary shown under the title. */
  summary?: string
  /** Optional sparks/diamonds earned this run. */
  reward?: RunRewardDisplay | null
  /** Win celebrates; loss keeps the calm "keep going" tone. */
  variant?: 'win' | 'loss'
  /** Ordered placements (1st, 2nd…). Rendered as a mini leaderboard. */
  placement?: { place: number; label: string; me?: boolean }[]
  /** Primary/secondary buttons. Falls back to a single "Continue" button. */
  actions?: RunEchoAction[]
  onClose: () => void
}

/**
 * Compact, non-blocking finish card. It sits toward the bottom of the screen so
 * the real result stays visible behind it. Closed with a button, Esc or a tap
 * on the backdrop.
 */
export function RunEcho({ title, summary, reward, variant = 'win', placement, actions, onClose }: Props) {
  const [closing, setClosing] = useState(false)
  const primaryRef = useRef<HTMLButtonElement>(null)
  const win = variant === 'win'

  const close = () => {
    setClosing(true)
    window.setTimeout(onClose, 180)
  }

  useEffect(() => {
    primaryRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const hasReward = Boolean(reward && (reward.sparks > 0 || reward.diamonds > 0))
  const heading = title ?? (win ? 'Run complete!' : 'Keep going')
  const buttons: RunEchoAction[] = actions?.length
    ? actions
    : [{ label: 'Continue', onClick: close, variant: 'primary' }]

  let primaryAssigned = false

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: closing ? 0 : 1 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 px-3 pb-4 pt-[16vh] backdrop-blur-sm sm:px-4"
      onClick={close}
      role="presentation"
    >
      <motion.div
        initial={{ opacity: 0, y: 28, scale: 0.97 }}
        animate={closing ? { opacity: 0, y: 20, scale: 0.98 } : { opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="false"
        aria-labelledby="run-echo-title"
        className={`pointer-events-auto relative w-full max-w-md overflow-hidden rounded-2xl border bg-panel/95 backdrop-blur-xl ${
          win
            ? 'border-warm/40 shadow-[0_0_50px_-10px_rgba(255,176,32,0.4),0_20px_60px_-24px_rgba(0,0,0,0.8)]'
            : 'border-line shadow-[0_20px_60px_-24px_rgba(0,0,0,0.8)]'
        }`}
      >
        <div
          className={`pointer-events-none absolute -left-12 -top-16 h-40 w-40 rounded-full blur-3xl ${
            win ? 'bg-warm/20' : 'bg-cold/10'
          }`}
        />
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent ${
            win ? 'via-warm/80' : 'via-line'
          }`}
        />
        {win && (
          <span
            className="reward-spark pointer-events-none absolute right-6 top-5 h-1.5 w-1.5 rounded-full bg-warm/80"
            aria-hidden
          />
        )}

        <div className="relative flex items-start gap-3 p-4 sm:p-5">
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg font-black text-warm-ink ${
              win
                ? 'bg-gradient-to-br from-warm to-[#ff7a00] shadow-[0_0_30px_rgba(255,176,32,0.45)]'
                : 'bg-gradient-to-br from-cold to-[#2b9cff] shadow-[0_0_24px_rgba(61,156,255,0.3)]'
            }`}
          >
            {win ? '✓' : '→'}
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="run-echo-title" className="text-lg font-black leading-tight tracking-tight">
              {heading}
            </h2>
            {summary && <p className="mt-0.5 text-xs text-mute">{summary}</p>}
            {placement && placement.length > 0 && (
              <ol className="mt-2.5 space-y-1">
                {placement.map((p) => (
                  <li
                    key={`${p.place}-${p.label}`}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                      p.me
                        ? 'border-warm/40 bg-warm/10 font-semibold text-fg'
                        : 'border-line bg-ink/40 text-dim'
                    }`}
                  >
                    <span
                      className={`grid h-5 w-5 place-items-center rounded-full text-[10px] font-black ${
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
            {hasReward && reward && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {reward.sparks > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-warm/30 bg-warm/10 px-2 py-0.5 text-xs font-bold text-warm">
                    <SparkIcon className="h-3.5 w-3.5" /> +{reward.sparks}
                  </span>
                )}
                {reward.diamonds > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-cold/30 bg-cold/10 px-2 py-0.5 text-xs font-bold text-cold">
                    <DiamondIcon className="h-3.5 w-3.5" /> +{reward.diamonds}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="relative flex gap-2 px-4 pb-4 sm:px-5 sm:pb-5">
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
                className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-bold transition-transform duration-100 ease-out active:scale-[0.98] ${
                  isPrimary
                    ? 'bg-gradient-to-r from-warm to-[#ff8a00] text-warm-ink shadow-[0_8px_24px_-10px_rgba(255,176,32,0.7)]'
                    : 'border border-line bg-raise text-dim hover:text-fg'
                }`}
              >
                {action.label}
              </button>
            )
          })}
          <button
            type="button"
            onClick={close}
            className="rounded-xl border border-line px-3 py-2.5 text-sm font-semibold text-mute hover:text-fg"
            aria-label="Dismiss"
          >
            ✕
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}
