'use client'

import { Fragment, useMemo } from 'react'

type Props = {
  chars: string[]
  typed: string[]
  dir?: 'ltr' | 'rtl'
  started?: boolean
  /** Index the opponent's ghost has reached; drawn as a cold underline. */
  ghostIndex?: number
  size?: 'md' | 'lg'
}

/**
 * Renders the race text word by word so lines never break mid-word.
 * Letters are compared as grapheme clusters; the caret is a box-shadow so it never breaks Arabic shaping.
 */
export function TypingText({ chars, typed, dir = 'ltr', started = false, ghostIndex, size = 'lg' }: Props) {
  const words = useMemo(() => {
    const out: { start: number; chars: string[]; space: number | null }[] = []
    let cur: string[] = []
    let start = 0
    chars.forEach((c, i) => {
      if (c === ' ') {
        out.push({ start, chars: cur, space: i })
        cur = []
        start = i + 1
      } else {
        cur.push(c)
      }
    })
    if (cur.length) out.push({ start, chars: cur, space: null })
    return out
  }, [chars])

  const index = typed.length
  const rtl = dir === 'rtl'
  const caret = rtl ? 'shadow-[inset_-2px_0_0_var(--color-warm)]' : 'shadow-[inset_2px_0_0_var(--color-warm)]'

  const renderChar = (c: string, i: number) => {
    const t = typed[i]
    const isCaret = i === index
    const wrong = t !== undefined && t !== c
    const ghostHere = ghostIndex !== undefined && i === ghostIndex
    let cls = 'text-faint'
    if (t !== undefined) cls = wrong ? 'text-err underline decoration-2 underline-offset-[6px]' : 'text-fg'
    return (
      <span
        key={i}
        className={`${cls} ${isCaret ? `${caret} ${started ? '' : 'caret-idle'}` : ''} ${
          ghostHere ? 'bg-cold/20' : ''
        }`}
      >
        {wrong && c === ' ' ? '·' : c}
      </span>
    )
  }

  return (
    <div
      dir={dir}
      className={`select-none whitespace-pre-wrap break-normal ${
        rtl
          ? `font-arabic ${size === 'lg' ? 'text-3xl leading-[2.1] sm:text-4xl' : 'text-2xl leading-[2]'}`
          : `font-mono ${size === 'lg' ? 'text-2xl leading-[1.75] sm:text-[1.75rem]' : 'text-xl leading-[1.7]'}`
      }`}
    >
      {words.map((w) => (
        <Fragment key={w.start}>
          <span className="whitespace-nowrap">{w.chars.map((c, j) => renderChar(c, w.start + j))}</span>
          {w.space !== null && renderChar(' ', w.space)}
        </Fragment>
      ))}
    </div>
  )
}
