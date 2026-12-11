'use client'

import { useEffect, useRef } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { X } from 'lucide-react'

type Tone = 'warm' | 'danger'

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'warm',
  busy = false,
  icon,
  onConfirm,
  onClose,
  children,
}: {
  open: boolean
  title: string
  description?: string
  confirmLabel: string
  cancelLabel?: string
  tone?: Tone
  busy?: boolean
  icon?: React.ReactNode
  onConfirm: () => void
  onClose: () => void
  children?: React.ReactNode
}) {
  const reduce = useReducedMotion()
  const confirmRef = useRef<HTMLButtonElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) closeRef.current()
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    const timer = window.setTimeout(() => confirmRef.current?.focus(), 50)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
      window.clearTimeout(timer)
    }
  }, [open, busy])

  const toneClass =
    tone === 'danger'
      ? 'border-err/40 bg-err/10 text-err'
      : 'border-warm/40 bg-warm/10 text-warm'

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="scrollbar-elegant fixed inset-0 z-[80] flex items-end justify-center overflow-x-hidden overflow-y-auto overscroll-contain bg-ink/75 p-3 backdrop-blur-sm sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.18 }}
          onClick={() => {
            if (!busy) onClose()
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            aria-describedby={description ? 'confirm-dialog-description' : undefined}
            className="relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-line bg-panel shadow-2xl shadow-black/50 sm:max-h-[calc(100dvh-3rem)] sm:rounded-2xl"
            initial={reduce ? false : { opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: reduce ? 0 : 0.22, ease: [0.23, 1, 0.32, 1] }}
            onClick={(event) => event.stopPropagation()}
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -right-16 -top-20 h-44 w-44 rounded-full bg-warm/10 blur-3xl"
            />

            <div className="relative flex shrink-0 items-start gap-3 border-b border-line/60 px-5 py-4 sm:px-6 sm:py-5">
              {icon && (
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${toneClass}`}>
                  {icon}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <h2 id="confirm-dialog-title" className="break-words text-lg font-bold leading-snug text-fg">
                  {title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                aria-label="Close dialog"
                className="relative grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line text-mute transition-colors after:absolute after:-inset-1.5 after:content-[''] hover:bg-raise hover:text-fg disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="scrollbar-elegant min-h-0 flex-1 touch-pan-y overflow-x-hidden overflow-y-auto overscroll-contain px-5 py-4 sm:px-6 sm:py-5">
              {description && (
                <p
                  id="confirm-dialog-description"
                  className="break-words text-sm leading-relaxed text-mute"
                >
                  {description}
                </p>
              )}
              {children && <div className={description ? 'mt-4' : ''}>{children}</div>}
            </div>

            <div className="shrink-0 border-t border-line/60 bg-panel/95 px-5 py-4 sm:px-6 sm:py-5">
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={busy}
                  className="w-full rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-dim transition-colors hover:bg-raise hover:text-fg disabled:opacity-40 sm:w-auto"
                >
                  {cancelLabel}
                </button>
                <button
                  ref={confirmRef}
                  type="button"
                  onClick={onConfirm}
                  disabled={busy}
                  className={`w-full rounded-lg px-4 py-2.5 text-sm font-bold transition-transform active:scale-[0.98] disabled:cursor-wait disabled:opacity-60 sm:w-auto ${
                    tone === 'danger'
                      ? 'bg-err text-white'
                      : 'bg-gradient-to-r from-warm to-[#ff8a00] text-warm-ink'
                  }`}
                >
                  {confirmLabel}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
