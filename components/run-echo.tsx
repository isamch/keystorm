import { useEffect, useRef, useState } from 'react'

import { motion } from 'framer-motion'

import { DiamondIcon, SparkIcon } from '@/components/economy/currency'

export type RunRewardDisplay = {
  sparks: number
  diamonds: number
}

type Props = {
  /** Congratulation line, e.g. "Run complete!" */
  title?: string
  /** Small stat summary shown under the title. */
  summary?: string
  /** Optional sparks/diamonds earned this run. */
  reward?: RunRewardDisplay | null
  /** Win celebrates; loss shows the softer "keep going" treatment. */
  variant?: 'win' | 'loss'
  /** Override the primary button label. */
  cta?: string
  onClose: () => void
}

/**
 * The single finish popup shown when a run ends.
 * Dismissed with the OK button, Enter, Esc or a backdrop click.
 */
export function RunEcho({ title, summary, reward, variant = 'win', cta, onClose }: Props) {
  const [closing, setClosing] = useState(false)
  const okRef = useRef<HTMLButtonElement>(null)
  const win = variant === 'win'

  const close = () => {
    setClosing(true)
    window.setTimeout(onClose, 220)
  }

  useEffect(() => {
    okRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault()
        close()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const hasReward = Boolean(reward && (reward.sparks > 0 || reward.diamonds > 0))
  const heading = title ?? (win ? 'Run complete!' : 'Not quite — keep going')

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: closing ? 0 : 1 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[radial-gradient(60%_60%_at_50%_45%,rgba(255,176,32,0.28),rgba(11,12,14,0.4)_70%)] p-4"
      onClick={close}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={closing ? { opacity: 0, scale: 0.96 } : { opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="run-echo-title"
        className={`relative my-auto w-full max-w-lg overflow-hidden rounded-3xl border bg-panel text-center ${
          win
            ? 'border-warm/40 shadow-[0_0_60px_-6px_rgba(255,176,32,0.45),0_30px_90px_-30px_rgba(0,0,0,0.75)]'
            : 'border-err/40 shadow-[0_0_60px_-6px_rgba(255,90,95,0.35),0_30px_90px_-30px_rgba(0,0,0,0.75)]'
        }`}
      >
        <div
          className={`pointer-events-none absolute -left-16 -top-20 h-56 w-56 rounded-full blur-3xl ${
            win ? 'bg-warm/20' : 'bg-err/15'
          }`}
        />
        <div className="pointer-events-none absolute -right-20 top-1/3 h-52 w-52 rounded-full bg-ok/10 blur-3xl" />
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent ${
            win ? 'via-warm/80' : 'via-err/80'
          }`}
        />

        {win && (
          <>
            <span className="reward-spark pointer-events-none absolute left-10 top-12 h-1.5 w-1.5 rounded-full bg-warm/80" />
            <span
              className="reward-spark pointer-events-none absolute right-12 top-20 h-1 w-1 rounded-full bg-cold/80"
              style={{ animationDelay: '0.4s' }}
            />
            <span
              className="reward-spark pointer-events-none absolute bottom-24 left-14 h-1 w-1 rounded-full bg-warm/60"
              style={{ animationDelay: '0.9s' }}
            />
          </>
        )}

        <div className="relative p-6 sm:p-7">
          <div
            className={`mx-auto grid h-16 w-16 place-items-center rounded-[22px] text-warm-ink ${
              win
                ? 'bg-gradient-to-br from-warm to-[#ff7a00] shadow-[0_0_46px_rgba(255,176,32,0.5)]'
                : 'bg-gradient-to-br from-err to-[#b9383c] shadow-[0_0_46px_rgba(255,90,95,0.4)]'
            }`}
          >
            <span className="text-3xl font-black">{win ? '✓' : '!'}</span>
          </div>
          <h2 id="run-echo-title" className="mt-4 text-2xl font-black tracking-tight sm:text-3xl">
            {heading}
          </h2>
          {summary && <p className="mt-1.5 text-sm text-mute">{summary}</p>}

          {hasReward && reward && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {reward.sparks > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-warm/30 bg-warm/10 px-3 py-1 text-sm font-bold text-warm">
                  <SparkIcon className="h-4 w-4" /> +{reward.sparks} sparks
                </span>
              )}
              {reward.diamonds > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-cold/30 bg-cold/10 px-3 py-1 text-sm font-bold text-cold">
                  <DiamondIcon className="h-4 w-4" /> +{reward.diamonds} diamonds
                </span>
              )}
            </div>
          )}

          <button
            ref={okRef}
            type="button"
            onClick={close}
            className={`mt-5 w-full rounded-xl px-4 py-3.5 text-sm font-black text-warm-ink transition-transform duration-100 ease-out active:scale-[0.98] ${
              win
                ? 'bg-gradient-to-r from-warm to-[#ff8a00] shadow-[0_10px_30px_-10px_rgba(255,176,32,0.7)]'
                : 'bg-gradient-to-r from-err to-[#ff7a7e] shadow-[0_10px_30px_-10px_rgba(255,90,95,0.6)]'
            }`}
          >
            {cta ?? (win ? 'OK' : 'Try again')}
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}
