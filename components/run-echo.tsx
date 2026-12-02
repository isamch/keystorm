import { Fragment, useEffect, useRef, useState } from 'react'

import { motion } from 'framer-motion'

type Props = {
  /** The race text that was shown. */
  chars: string[]
  /** What the player actually typed, key by key. */
  typed: string[]
  dir?: 'ltr' | 'rtl'
  /** Congratulation line, e.g. "Run complete!" */
  title?: string
  /** Small stat summary shown under the title. */
  summary?: string
  onClose: () => void
}

/**
 * A centered congratulation modal that also replays exactly what the player typed.
 * Correct keys are bright, wrong keys are marked in red, skipped keys are left warm.
 * Dismissed with the OK button, Enter, Esc or a backdrop click.
 */
export function RunEcho({ chars, typed, dir = 'ltr', title = 'Run complete!', summary, onClose }: Props) {
  const [closing, setClosing] = useState(false)
  const okRef = useRef<HTMLButtonElement>(null)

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

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: closing ? 0 : 1 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/70 p-4 backdrop-blur-sm"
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
        className="relative my-auto w-full max-w-lg overflow-hidden rounded-3xl border border-warm/30 bg-panel text-center shadow-[0_30px_90px_-30px_rgba(0,0,0,0.8)]"
      >
        <div className="pointer-events-none absolute -left-16 -top-20 h-56 w-56 rounded-full bg-warm/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 top-1/3 h-52 w-52 rounded-full bg-ok/10 blur-3xl" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-warm/80 to-transparent" />

        <div className="relative p-6 sm:p-7">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-[22px] bg-gradient-to-br from-warm to-[#ff7a00] text-warm-ink shadow-[0_0_46px_rgba(255,176,32,0.5)]">
            <span className="text-3xl font-black">✓</span>
          </div>
          <h2 id="run-echo-title" className="mt-4 text-2xl font-black tracking-tight sm:text-3xl">
            {title}
          </h2>
          {summary && <p className="mt-1.5 text-sm text-mute">{summary}</p>}

          <div className="mt-5 overflow-hidden rounded-2xl border border-line bg-ink/40 text-left">
            <p className="border-b border-line px-4 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-warm">
              What you typed
            </p>
            <div
              dir={dir}
              className={`max-h-[34vh] overflow-y-auto whitespace-pre-wrap break-normal px-4 py-3 font-mono text-sm leading-[1.8] ${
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

          <button
            ref={okRef}
            type="button"
            onClick={close}
            className="mt-5 w-full rounded-xl bg-gradient-to-r from-warm to-[#ff8a00] px-4 py-3.5 text-sm font-black text-warm-ink shadow-[0_10px_30px_-10px_rgba(255,176,32,0.7)] transition-transform duration-100 ease-out active:scale-[0.98]"
          >
            OK
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}
