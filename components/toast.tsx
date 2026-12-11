'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertTriangle, BellRing, CheckCircle2, Info, X } from 'lucide-react'

import {
  playClaimSound,
  playFinishSound,
  playJoinSound,
  playLoseSound,
  playNotificationSound,
  playReadySound,
  playStartSound,
} from '@/lib/sound'

export type ToastTone = 'info' | 'success' | 'warn' | 'error'
export type ToastSound = 'ready' | 'ring' | 'join' | 'claim' | 'finish' | 'start' | 'lose' | 'none'

export type ToastInput = {
  title: string
  description?: string
  tone?: ToastTone
  sound?: ToastSound
  duration?: number
}

type ToastItem = ToastInput & {
  id: string
  tone: ToastTone
  duration: number
}

type ToastContextValue = {
  toast: (input: ToastInput) => string
  dismiss: (id: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const SOUNDS: Record<ToastSound, (() => void) | null> = {
  ready: playReadySound,
  ring: playNotificationSound,
  join: playJoinSound,
  claim: playClaimSound,
  finish: playFinishSound,
  start: playStartSound,
  lose: playLoseSound,
  none: null,
}

const TONE_STYLES: Record<
  ToastTone,
  { icon: typeof Info; iconClass: string; border: string; glow: string; bar: string }
> = {
  info: {
    icon: Info,
    iconClass: 'border-cold/35 bg-cold/10 text-cold',
    border: 'border-cold/30',
    glow: 'bg-cold/15',
    bar: 'bg-cold',
  },
  success: {
    icon: CheckCircle2,
    iconClass: 'border-ok/35 bg-ok/10 text-ok',
    border: 'border-ok/30',
    glow: 'bg-ok/15',
    bar: 'bg-ok',
  },
  warn: {
    icon: BellRing,
    iconClass: 'border-warm/35 bg-warm/10 text-warm',
    border: 'border-warm/30',
    glow: 'bg-warm/15',
    bar: 'bg-warm',
  },
  error: {
    icon: AlertTriangle,
    iconClass: 'border-err/35 bg-err/10 text-err',
    border: 'border-err/30',
    glow: 'bg-err/15',
    bar: 'bg-err',
  },
}

let nextId = 0

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const dismiss = useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id))
  }, [])

  const toast = useCallback((input: ToastInput) => {
    nextId += 1
    const id = `toast-${Date.now()}-${nextId}`
    const tone = input.tone ?? 'info'
    const item: ToastItem = {
      ...input,
      id,
      tone,
      duration: input.duration ?? (tone === 'error' ? 6500 : 4600),
    }

    setItems((current) => [...current.filter((entry) => entry.id !== id), item].slice(-4))
    SOUNDS[input.sound ?? 'none']?.()
    return id
  }, [])

  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed left-4 right-4 top-[6.5rem] z-[100] flex flex-col items-stretch gap-2 sm:left-auto sm:right-5 sm:w-full sm:max-w-sm"
      >
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <ToastCard key={item.id} item={item} onDismiss={dismiss} />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside <ToastProvider>')
  return context
}

function ToastCard({ item, onDismiss }: { item: ToastItem; onDismiss: (id: string) => void }) {
  const reduce = useReducedMotion()
  const styles = TONE_STYLES[item.tone]
  const Icon = styles.icon

  useEffect(() => {
    if (item.duration <= 0) return
    const timer = window.setTimeout(() => onDismiss(item.id), item.duration)
    return () => window.clearTimeout(timer)
  }, [item.duration, item.id, onDismiss])

  return (
    <motion.div
      layout
      role={item.tone === 'error' ? 'alert' : 'status'}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
      transition={{ duration: reduce ? 0 : 0.22, ease: [0.23, 1, 0.32, 1] }}
      className={`pointer-events-auto relative overflow-hidden rounded-2xl border bg-panel/95 shadow-2xl shadow-black/45 backdrop-blur-xl ${styles.border}`}
    >
      <span aria-hidden className={`pointer-events-none absolute -right-12 -top-16 h-40 w-40 rounded-full blur-3xl ${styles.glow}`} />
      <div className="relative flex items-start gap-3 px-4 py-3.5">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${styles.iconClass}`}>
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-fg">{item.title}</p>
          {item.description && (
            <p className="mt-0.5 text-xs leading-relaxed text-mute">{item.description}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => onDismiss(item.id)}
          aria-label="Dismiss notification"
          className="relative grid h-7 w-7 shrink-0 place-items-center rounded-lg text-mute transition-colors after:absolute after:-inset-2 after:content-[''] hover:bg-raise hover:text-fg"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      {item.duration > 0 && (
        <motion.span
          aria-hidden
          initial={{ scaleX: 1 }}
          animate={{ scaleX: 0 }}
          transition={{ duration: item.duration / 1000, ease: 'linear' }}
          className={`absolute inset-x-0 bottom-0 h-0.5 origin-left ${styles.bar}`}
        />
      )}
    </motion.div>
  )
}
