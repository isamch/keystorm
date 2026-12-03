'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { playKeyReleaseSound, playKeySound } from '@/lib/sound'
import type { RunStats } from '@/lib/types'

export type { RunStats }

type Options = {
  enabled?: boolean
  timeLimit?: number
  onFinish?: (stats: RunStats) => void
}

/** Split text into user-perceived characters (grapheme clusters), so Arabic and combining marks compare correctly. */
export function graphemes(text: string): string[] {
  const Seg = (Intl as unknown as { Segmenter?: new (locale?: string, options?: { granularity: 'grapheme' }) => { segment: (input: string) => Iterable<{ segment: string }> } }).Segmenter
  if (Seg) {
    const seg = new Seg(undefined, { granularity: 'grapheme' })
    return Array.from(seg.segment(text), (s) => s.segment)
  }
  return Array.from(text)
}

export function useTyping(text: string, { enabled = true, timeLimit, onFinish }: Options = {}) {
  const chars = useMemo(() => graphemes(text), [text])
  const [typed, setTyped] = useState<string[]>([])
  const [startAt, setStartAt] = useState<number | null>(null)
  const [endAt, setEndAt] = useState<number | null>(null)
  const [now, setNow] = useState(0)
  const keystrokes = useRef({ total: 0, correct: 0 })
  const correctTimes = useRef<number[]>([])
  const typedRef = useRef<string[]>([])
  const finishRef = useRef(onFinish)
  finishRef.current = onFinish

  const finished = endAt !== null

  const reset = useCallback(() => {
    typedRef.current = []
    setTyped([])
    setStartAt(null)
    setEndAt(null)
    keystrokes.current = { total: 0, correct: 0 }
    correctTimes.current = []
  }, [])

  useEffect(() => reset(), [text, reset])

  // Display clock only; every metric is derived from the keystroke log.
  useEffect(() => {
    if (startAt === null || finished) return
    const id = window.setInterval(() => setNow(performance.now()), 100)
    return () => window.clearInterval(id)
  }, [startAt, finished])

  const finish = useCallback(
    (at: number, finalTyped: string[]) => {
      setEndAt(at)
      const stats = computeStats(chars, finalTyped, startAt ?? at, at, keystrokes.current, correctTimes.current)
      finishRef.current?.(stats)
    },
    [chars, startAt],
  )

  useEffect(() => {
    if (!timeLimit || startAt === null || finished) return
    if ((now - startAt) / 1000 >= timeLimit) finish(now, typed)
  }, [now, timeLimit, startAt, finished, finish, typed])

  useEffect(() => {
    if (!enabled || finished) return
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Backspace') {
        e.preventDefault()
        if (!e.repeat) playKeySound('backspace')
        const next = typedRef.current.slice(0, -1)
        typedRef.current = next
        setTyped(next)
        return
      }
      const produced = graphemes(e.key)
      if (e.key.length > 2 && produced.length === 1 && e.key !== produced[0]) return
      if (e.key.length > 1 && /^[A-Z][a-zA-Z]+$/.test(e.key)) return // Shift, Enter, ArrowLeft…
      e.preventDefault()
      const t = performance.now()
      const start = startAt ?? t
      if (startAt === null) {
        setStartAt(t)
        setNow(t)
      }
      const next = [...typedRef.current]
      for (const ch of produced) {
        if (next.length >= chars.length) break
        const ok = ch === chars[next.length]
        if (!e.repeat && ch === produced[0] && next.length < chars.length) {
          playKeySound(ok ? (ch === ' ' ? 'space' : 'key') : 'error')
        }
        keystrokes.current.total += 1
        if (ok) {
          keystrokes.current.correct += 1
          correctTimes.current.push(t - start)
        }
        next.push(ch)
      }
      typedRef.current = next
      setTyped(next)
      if (next.length >= chars.length) {
        window.setTimeout(() => {
          setEndAt(t)
          finishRef.current?.(computeStats(chars, next, start, t, keystrokes.current, correctTimes.current))
        }, 0)
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Enter' || e.key === 'Space') {
        playKeyReleaseSound()
      }
    }
    const block = (e: Event) => e.preventDefault()
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('paste', block)
    window.addEventListener('drop', block)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('paste', block)
      window.removeEventListener('drop', block)
    }
  }, [enabled, finished, chars, startAt])

  const elapsed = startAt === null ? 0 : ((endAt ?? now) - startAt) / 1000
  const correctChars = typed.filter((c, i) => c === chars[i]).length
  const minutes = Math.max(elapsed, 1) / 60
  const live = {
    wpm: startAt === null ? 0 : Math.round(correctChars / minutes / 5),
    accuracy: keystrokes.current.total ? (keystrokes.current.correct / keystrokes.current.total) * 100 : 100,
    /** Wrong characters currently sitting in the buffer. */
    wrong: typed.filter((c, i) => c !== chars[i]).length,
    /** Total wrong keystrokes pressed so far. */
    mistakes: keystrokes.current.total - keystrokes.current.correct,
  }

  return {
    chars,
    typed,
    index: typed.length,
    started: startAt !== null,
    finished,
    elapsed,
    progress: chars.length ? typed.length / chars.length : 0,
    live,
    reset,
  }
}

function computeStats(
  chars: string[],
  typed: string[],
  start: number,
  end: number,
  ks: { total: number; correct: number },
  times: number[],
): RunStats {
  const seconds = Math.max((end - start) / 1000, 0.5)
  const correct = typed.filter((c, i) => c === chars[i]).length
  const netCpm = correct / (seconds / 60)
  const rawCpm = typed.length / (seconds / 60)
  const buckets = Math.max(1, Math.ceil(seconds / 5))
  const counts = Array.from({ length: buckets }, () => 0)
  times.forEach((ms) => {
    counts[Math.min(buckets - 1, Math.floor(ms / 5000))] += 1
  })
  const mean = counts.reduce((a, b) => a + b, 0) / buckets
  const sd = Math.sqrt(counts.reduce((a, b) => a + (b - mean) ** 2, 0) / buckets)
  return {
    wpm: Math.round(netCpm / 5),
    netCpm: Math.round(netCpm),
    rawCpm: Math.round(rawCpm),
    accuracy: ks.total ? Math.round((ks.correct / ks.total) * 1000) / 10 : 100,
    mistakes: ks.total - ks.correct,
    consistency: Math.round(Math.max(0, Math.min(1, 1 - (mean ? sd / mean : 0))) * 100),
    seconds: Math.round(seconds * 10) / 10,
    grid: counts.map((c) => mean > 0 && Math.abs(c - mean) / mean <= 0.1),
  }
}
