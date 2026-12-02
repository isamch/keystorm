'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

import { useUserSettings } from '@/lib/user-settings'

type DetectedLayout = 'qwerty' | 'azerty' | 'qwertz'
type KeyboardLayout = DetectedLayout | 'arabic'

type Props = {
  /** The next character the player should type; its key (and Shift, if needed) lights up. */
  next?: string
  /** Use a specific layout, or detect the player's physical keyboard automatically. */
  layout?: 'auto' | KeyboardLayout
  dimmed?: boolean
}

type LayoutDetection = {
  layout: DetectedLayout
  map: Map<string, string> | null
}

/**
 * On-screen keyboard: lights the next key, colours each key by the finger that owns it,
 * and dips every physical key you press — amber when it was right, red when it wasn't.
 * The Latin legends follow the physical keyboard reported by the browser (QWERTY/AZERTY/QWERTZ).
 */
export function Keyboard({ next, layout = 'auto', dimmed = false }: Props) {
  const [pressed, setPressed] = useState<Record<string, 'ok' | 'err'>>({})
  const nextRef = useRef(next)
  nextRef.current = next
  const reduce = useReducedMotion()
  const { settings } = useUserSettings()
  const detected = useDetectedLayout()
  const effective: KeyboardLayout = layout === 'auto' ? detected.layout : layout

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const expected = nextRef.current
      const ok = expected === undefined || e.key === expected || e.key === 'Shift' || e.key === 'Backspace'
      setPressed((p) => ({ ...p, [e.code]: ok ? 'ok' : 'err' }))
    }
    const up = (e: KeyboardEvent) =>
      setPressed((p) => {
        const n = { ...p }
        delete n[e.code]
        return n
      })
    const clear = () => setPressed({})
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
    }
  }, [])

  if (!settings.showKeyboard) return null

  const target = next !== undefined ? keyFor(next, effective, detected.map) : null
  const shiftCode = target?.shift ? (LEFT_HAND.has(target.code) ? 'ShiftRight' : 'ShiftLeft') : null

  return (
    <div
      className={`keyboard-shell select-none rounded-2xl border border-line bg-panel p-2.5 transition-opacity duration-200 ease-out sm:p-4 ${
        dimmed ? 'opacity-30' : 'opacity-100'
      }`}
      aria-hidden
    >
      <div className="flex flex-col gap-1 sm:gap-1.5">
        {ROWS.map((row, r) => (
          <div key={r} className="flex gap-1 sm:gap-1.5">
            {row.map((k) => {
              const isNext = target?.code === k.code || shiftCode === k.code
              const state = pressed[k.code]
              const label = legendFor(k, effective, detected.map)
              const finger = FINGER[k.code]
              return (
                <motion.div
                  key={k.code}
                  style={{ flexGrow: k.w ?? 1, flexBasis: 0 }}
                  animate={reduce ? undefined : { y: state ? 2 : 0, scale: state ? 0.96 : 1 }}
                  transition={{ duration: 0.09, ease: [0.23, 1, 0.32, 1] }}
                  className={`keyboard-key relative flex h-8 min-w-0 items-center justify-center rounded-md border text-[11px] transition-colors duration-150 ease-out sm:h-11 sm:rounded-lg sm:text-sm ${
                    state === 'err'
                      ? 'border-err bg-err/25 text-fg'
                      : state === 'ok'
                        ? 'border-warm bg-warm/30 text-fg'
                        : isNext
                          ? 'border-warm bg-warm font-bold text-warm-ink'
                          : 'border-line bg-raise text-mute'
                  } ${effective === 'arabic' && AR[k.code] ? 'font-arabic text-xs sm:text-base' : 'font-mono'}`}
                >
                  {finger && (
                    <span
                      className="absolute left-1 top-1 h-1 w-1 rounded-full sm:left-1.5 sm:top-1.5 sm:h-1.5 sm:w-1.5"
                      style={{ backgroundColor: FINGERS[finger].color }}
                    />
                  )}
                  <span className="truncate px-1">{label}</span>
                  {(k.code === 'KeyF' || k.code === 'KeyJ') && (
                    <span className={`absolute bottom-1 h-0.5 w-2 rounded-full sm:bottom-1.5 ${isNext ? 'bg-warm-ink/50' : 'bg-faint'}`} />
                  )}
                </motion.div>
              )
            })}
          </div>
        ))}
      </div>

      <div className="keyboard-legend mt-3 hidden flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-mute sm:flex">
        {Object.entries(FINGERS).map(([id, f]) => (
          <span key={id} className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: f.color }} />
            {f.label}
          </span>
        ))}
        <span className="whitespace-nowrap rounded-full border border-line/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-faint">
          Layout · {effective}
        </span>
      </div>
    </div>
  )
}

function useDetectedLayout(): LayoutDetection {
  const [state, setState] = useState<LayoutDetection>({ layout: 'qwerty', map: null })

  useEffect(() => {
    let cancelled = false
    const fallback = () => {
      const language = (navigator.language || '').toLowerCase()
      if (/^(fr|az|be)/.test(language)) return 'azerty' as const
      if (/^de/.test(language)) return 'qwertz' as const
      return 'qwerty' as const
    }

    const keyboard = (navigator as Navigator & {
      keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> }
    }).keyboard

    if (!keyboard?.getLayoutMap) {
      setState({ layout: fallback(), map: null })
      return
    }

    keyboard
      .getLayoutMap()
      .then((map) => {
        if (cancelled) return
        const key = (code: string) => (map.get(code) ?? '').toLowerCase()
        let layout: DetectedLayout = 'qwerty'
        if (key('KeyQ') === 'a' && key('KeyW') === 'z' && key('KeyA') === 'q' && key('KeyZ') === 'w') {
          layout = 'azerty'
        } else if (key('KeyY') === 'z' && key('KeyZ') === 'y') {
          layout = 'qwertz'
        }
        setState({ layout, map })
      })
      .catch(() => {
        if (!cancelled) setState({ layout: fallback(), map: null })
      })

    return () => {
      cancelled = true
    }
  }, [])

  return state
}

function legendFor(key: Key, layout: KeyboardLayout, map: Map<string, string> | null) {
  if (layout === 'arabic') return AR[key.code] ?? key.label
  const actual = map?.get(key.code)
  if (actual && actual.trim()) {
    return /^[a-z]$/i.test(actual) ? actual.toUpperCase() : actual
  }
  if (layout === 'azerty' && AZERTY_LEGEND[key.code]) return AZERTY_LEGEND[key.code]
  if (layout === 'qwertz' && QWERTZ_LEGEND[key.code]) return QWERTZ_LEGEND[key.code]
  return key.label
}

type Key = { code: string; label: string; w?: number }

const ROWS: Key[][] = [
  [
    { code: 'Backquote', label: '`' },
    ...'1234567890'.split('').map((d) => ({ code: `Digit${d}`, label: d })),
    { code: 'Minus', label: '-' },
    { code: 'Equal', label: '=' },
    { code: 'Backspace', label: '⌫', w: 2 },
  ],
  [
    { code: 'Tab', label: 'Tab', w: 1.5 },
    ...'qwertyuiop'.split('').map((c) => ({ code: `Key${c.toUpperCase()}`, label: c.toUpperCase() })),
    { code: 'BracketLeft', label: '[' },
    { code: 'BracketRight', label: ']' },
    { code: 'Backslash', label: '\\', w: 1.5 },
  ],
  [
    { code: 'CapsLock', label: 'Caps', w: 1.75 },
    ...'asdfghjkl'.split('').map((c) => ({ code: `Key${c.toUpperCase()}`, label: c.toUpperCase() })),
    { code: 'Semicolon', label: ';' },
    { code: 'Quote', label: "'" },
    { code: 'Enter', label: '↵', w: 2.25 },
  ],
  [
    { code: 'ShiftLeft', label: '⇧', w: 2.25 },
    ...'zxcvbnm'.split('').map((c) => ({ code: `Key${c.toUpperCase()}`, label: c.toUpperCase() })),
    { code: 'Comma', label: ',' },
    { code: 'Period', label: '.' },
    { code: 'Slash', label: '/' },
    { code: 'ShiftRight', label: '⇧', w: 2.75 },
  ],
  [
    { code: 'ControlLeft', label: 'Ctrl', w: 1.5 },
    { code: 'AltLeft', label: 'Alt', w: 1.5 },
    { code: 'Space', label: '', w: 9 },
    { code: 'AltRight', label: 'Alt', w: 1.5 },
    { code: 'ControlRight', label: 'Ctrl', w: 1.5 },
  ],
]

const FINGERS = {
  lp: { label: 'L pinky', color: '#f06a6a' },
  lr: { label: 'L ring', color: '#f59a3c' },
  lm: { label: 'L middle', color: '#e8c63a' },
  li: { label: 'L index', color: '#5ccf72' },
  th: { label: 'Thumbs', color: '#9aa0a8' },
  ri: { label: 'R index', color: '#45c8e0' },
  rm: { label: 'R middle', color: '#5b8cf0' },
  rr: { label: 'R ring', color: '#a978f0' },
  rp: { label: 'R pinky', color: '#e868b0' },
} as const

const GROUPS: Record<keyof typeof FINGERS, string[]> = {
  lp: ['Backquote', 'Digit1', 'Tab', 'KeyQ', 'CapsLock', 'KeyA', 'ShiftLeft', 'KeyZ', 'ControlLeft'],
  lr: ['Digit2', 'KeyW', 'KeyS', 'KeyX'],
  lm: ['Digit3', 'KeyE', 'KeyD', 'KeyC'],
  li: ['Digit4', 'Digit5', 'KeyR', 'KeyT', 'KeyF', 'KeyG', 'KeyV', 'KeyB'],
  th: ['Space', 'AltLeft', 'AltRight'],
  ri: ['Digit6', 'Digit7', 'KeyY', 'KeyU', 'KeyH', 'KeyJ', 'KeyN', 'KeyM'],
  rm: ['Digit8', 'KeyI', 'KeyK', 'Comma'],
  rr: ['Digit9', 'KeyO', 'KeyL', 'Period'],
  rp: ['Digit0', 'Minus', 'Equal', 'Backspace', 'KeyP', 'BracketLeft', 'BracketRight', 'Backslash', 'Semicolon', 'Quote', 'Enter', 'Slash', 'ShiftRight', 'ControlRight'],
}

const FINGER: Record<string, keyof typeof FINGERS> = Object.fromEntries(
  Object.entries(GROUPS).flatMap(([f, codes]) => codes.map((c) => [c, f])),
) as Record<string, keyof typeof FINGERS>

const LEFT_HAND = new Set([...GROUPS.lp, ...GROUPS.lr, ...GROUPS.lm, ...GROUPS.li])

/** Arabic 101 legends by physical key. */
const AR: Record<string, string> = {
  KeyQ: 'ض', KeyW: 'ص', KeyE: 'ث', KeyR: 'ق', KeyT: 'ف', KeyY: 'غ', KeyU: 'ع', KeyI: 'ه', KeyO: 'خ', KeyP: 'ح',
  BracketLeft: 'ج', BracketRight: 'د',
  KeyA: 'ش', KeyS: 'س', KeyD: 'ي', KeyF: 'ب', KeyG: 'ل', KeyH: 'ا', KeyJ: 'ت', KeyK: 'ن', KeyL: 'م',
  Semicolon: 'ك', Quote: 'ط',
  KeyZ: 'ئ', KeyX: 'ء', KeyC: 'ؤ', KeyV: 'ر', KeyB: 'لا', KeyN: 'ى', KeyM: 'ة', Comma: 'و', Period: 'ز', Slash: 'ظ',
  Backquote: 'ذ',
}
const AR_SHIFT: Record<string, string> = { 'أ': 'KeyH', 'إ': 'KeyY', 'آ': 'KeyN', '،': 'KeyK', '؟': 'Slash' }

const LATIN_PUNCT: Record<string, [string, boolean]> = {
  ',': ['Comma', false], '.': ['Period', false], '/': ['Slash', false], ';': ['Semicolon', false], "'": ['Quote', false],
  '-': ['Minus', false], '=': ['Equal', false], '[': ['BracketLeft', false], ']': ['BracketRight', false],
  '\\': ['Backslash', false], '`': ['Backquote', false], '!': ['Digit1', true], '?': ['Slash', true],
  ':': ['Semicolon', true], '"': ['Quote', true], '(': ['Digit9', true], ')': ['Digit0', true],
}

const AZERTY_PUNCT: Record<string, [string, boolean]> = {
  ',': ['KeyM', false], ';': ['Comma', false], ':': ['Period', true], '!': ['Slash', true], '?': ['Comma', true],
}

const LETTER_CODE: Record<DetectedLayout, Record<string, string>> = {
  qwerty: {},
  azerty: { a: 'KeyQ', z: 'KeyW', q: 'KeyA', w: 'KeyZ', m: 'Semicolon' },
  qwertz: { y: 'KeyZ', z: 'KeyY' },
}

const AZERTY_LEGEND: Record<string, string> = {
  KeyQ: 'A', KeyW: 'Z', KeyA: 'Q', KeyZ: 'W', KeyM: ',', Semicolon: 'M',
  Digit1: '&', Digit2: 'É', Digit3: '"', Digit4: "'", Digit5: '(', Digit6: '-', Digit7: 'È', Digit8: '_', Digit9: 'Ç', Digit0: 'À',
}
const QWERTZ_LEGEND: Record<string, string> = { KeyY: 'Z', KeyZ: 'Y' }

function keyFor(ch: string, layout: KeyboardLayout, map: Map<string, string> | null): { code: string; shift: boolean } | null {
  if (ch === ' ') return { code: 'Space', shift: false }
  if (layout === 'arabic') {
    if (AR_SHIFT[ch]) return { code: AR_SHIFT[ch], shift: true }
    const code = Object.keys(AR).find((c) => AR[c] === ch)
    if (code) return { code, shift: false }
    if (ch === '.') return { code: 'Period', shift: true }
  }

  if (layout !== 'arabic' && map) {
    const lower = ch.toLowerCase()
    for (const [code, value] of map) {
      if (value === ch || value.toLowerCase() === lower) {
        return { code, shift: /^[A-Z]$/.test(ch) }
      }
    }
  }

  if (/^[a-z]$/i.test(ch)) {
    const lower = ch.toLowerCase()
    const code = layout === 'arabic' ? `Key${lower.toUpperCase()}` : LETTER_CODE[layout][lower] ?? `Key${lower.toUpperCase()}`
    return { code, shift: /^[A-Z]$/.test(ch) }
  }
  if (/^[0-9]$/.test(ch)) return { code: `Digit${ch}`, shift: false }

  const punct = layout === 'azerty' ? AZERTY_PUNCT[ch] ?? LATIN_PUNCT[ch] : LATIN_PUNCT[ch]
  return punct ? { code: punct[0], shift: punct[1] } : null
}
