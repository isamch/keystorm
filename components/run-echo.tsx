import { Fragment, useEffect, useState } from 'react'

import { motion } from 'framer-motion'

type Props = {
  /** The race text that was shown. */
  chars: string[]
  /** What the player actually typed, key by key. */
  typed: string[]
  dir?: 'ltr' | 'rtl'
  title?: string
  onClose: () => void
}

const DISMISS_MS = 7000

/**
 * A lightweight pop-up that replays exactly what the player typed.
 * Correct keys are bright, wrong keys are marked in red, skipped keys are left dim.
 * It never blocks the result screen and fades away on its own.
 */
export function RunEcho({ chars, typed, dir = 'ltr', title = 'What you typed', onClose }: Props) {
  const [closing, setClosing] = useState(false)

  useEffect(() => {
    const close = window.setTimeout(() => setClosing(true), DISMISS_MS)
    const done = window.setTimeout(onClose, DISMISS_MS + 300)
    return () => {
      window.clearTimeout(close)
      window.clearTimeout(done)
    }
  }, [onClose])

  const dismiss = () => {
    setClosing(true)
    window.setTimeout(onClose, 300)
  }

  if (!typed.length) return null

  return (
    <motion.div
      initial={{ opacity: 0, y: -14, scale: 0.98 }}
      animate={closing ? { opacity: 0, y: -14, scale: 0.98 } : { opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
      className="fixed inset-x-0 top-20 z-50 flex justify-center px-4"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-panel/95 shadow-[0_24px_70px_-24px_rgba(0,0,0,0.65)] backdrop-blur">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-warm">{title}</p>
          <button
            type="button"
            onClick={dismiss}
            className="rounded-md border border-line px-2 py-0.5 text-[11px] font-semibold text-mute transition-colors hover:text-fg"
          >
            Close
          </button>
        </div>
        <div
          dir={dir}
          className={`max-h-[40vh] overflow-y-auto whitespace-pre-wrap break-normal px-4 py-3 font-mono text-sm leading-[1.8] ${
            dir === 'rtl' ? 'font-arabic' : ''
          }`}
        >
          {typed.map((t, i) => {
            const c = chars[i]
            const right = c !== undefined && t === c
            const space = t === ' '
            return (
              <Fragment key={i}>
                <span
                  className={
                    right
                      ? 'text-fg'
                      : c === undefined
                        ? 'text-warm underline decoration-err/70 decoration-2 underline-offset-2'
                        : 'text-err underline decoration-err/70 decoration-2 underline-offset-2'
                  }
                >
                  {space ? '·' : t}
                </span>
              </Fragment>
            )
          })}
        </div>
        <div className="flex items-center gap-4 border-t border-line px-4 py-2 text-[11px] text-mute">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-fg" /> correct
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-err" /> wrong
          </span>
        </div>
      </div>
    </motion.div>
  )
}
