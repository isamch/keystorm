'use client'

import { Fragment, useEffect, useMemo, useRef, useState } from 'react'

type Props = {
  chars: string[]
  typed: string[]
  dir?: 'ltr' | 'rtl'
  started?: boolean
  /** Index the opponent's ghost has reached; drawn as a cold underline. */
  ghostIndex?: number
  size?: 'md' | 'lg'
  /** Keep long texts in a smooth scroll area that follows the caret. */
  scrollable?: boolean
  scrollClassName?: string
}

/**
 * Renders the race text word by word so lines never break mid-word.
 * Letters are compared as grapheme clusters; the caret is a box-shadow so it never breaks Arabic shaping.
 */
export function TypingText({
  chars,
  typed,
  dir = 'ltr',
  started = false,
  ghostIndex,
  size = 'lg',
  scrollable = false,
  scrollClassName,
}: Props) {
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
  const boxRef = useRef<HTMLDivElement>(null)
  const caretRef = useRef<HTMLSpanElement>(null)
  const lastRef = useRef<HTMLSpanElement>(null)
  const lastLineRef = useRef(-1)
  const [edges, setEdges] = useState({ top: true, bottom: false })

  useEffect(() => {
    if (!scrollable) return
    const box = boxRef.current
    const content = box?.firstElementChild
    if (!box || !(content instanceof HTMLElement)) return

    const updateEdges = () => {
      const top = box.scrollTop <= 1
      const bottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 1
      setEdges((current) => (current.top === top && current.bottom === bottom ? current : { top, bottom }))
    }

    const follow = (force = false) => {
      updateEdges()
      const behavior: ScrollBehavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth'

      if (index === 0) {
        box.scrollTo({ top: 0, behavior })
        lastLineRef.current = 0
        return
      }

      const marker = index < chars.length ? caretRef.current : lastRef.current
      if (!marker) return

      const boxRect = box.getBoundingClientRect()
      const markerRect = marker.getBoundingClientRect()
      const lineHeight = Number.parseFloat(window.getComputedStyle(content).lineHeight) || markerRect.height
      if (!lineHeight) return

      const markerTop = markerRect.top - boxRect.top + box.scrollTop
      const line = Math.round(markerTop / lineHeight)
      if (!force && line === lastLineRef.current) return

      lastLineRef.current = line
      const target = Math.max(0, markerTop + lineHeight / 2 - box.clientHeight / 2)
      box.scrollTo({ top: target, behavior })
    }

    const frame = window.requestAnimationFrame(() => follow())
    const observer = new ResizeObserver(() => {
      lastLineRef.current = -1
      follow(true)
    })
    observer.observe(box)
    observer.observe(content)
    const onResize = () => {
      lastLineRef.current = -1
      follow(true)
    }
    window.addEventListener('resize', onResize)
    box.addEventListener('scroll', updateEdges, { passive: true })
    return () => {
      window.cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', onResize)
      box.removeEventListener('scroll', updateEdges)
    }
  }, [scrollable, chars, index])

  const isSpaceCaret = (spaceIndex: number | null | undefined) =>
    spaceIndex !== null && spaceIndex !== undefined && spaceIndex === index

  const renderTrailingCaret = () => (
    <span
      ref={caretRef}
      aria-hidden
      className={`relative -me-px inline-block w-0 align-middle ${started ? '' : 'caret-idle'}`}
    >
      <span className="absolute start-0 top-1/2 h-[1.15em] w-0.5 -translate-y-1/2 rounded-full bg-warm" />
    </span>
  )

  const renderChar = (c: string, i: number) => {
    const t = typed[i]
    const isCaret = i === index
    const wrong = t !== undefined && t !== c
    const ghostHere = ghostIndex !== undefined && i === ghostIndex
    let cls = 'text-faint'
    if (t !== undefined) cls = wrong ? 'text-err underline decoration-2 underline-offset-[6px]' : 'text-fg'

    if (c === ' ') {
      return (
        <span
          key={i}
          ref={i === chars.length - 1 ? lastRef : undefined}
          className={`relative inline-block h-[1lh] w-0 ${cls} ${ghostHere ? 'bg-cold/20' : ''}`}
        >
          {'\u200B'}
          {wrong && (
            <span className="absolute start-0 top-1/2 -translate-y-1/2 text-err" aria-hidden>
              ·
            </span>
          )}
        </span>
      )
    }

    return (
      <span
        key={i}
        ref={isCaret ? caretRef : i === chars.length - 1 ? lastRef : undefined}
        className={`${cls} ${isCaret ? `${caret} ${started ? '' : 'caret-idle'}` : ''} ${
          ghostHere ? 'bg-cold/20' : ''
        }`}
      >
        {c}
      </span>
    )
  }

  const gap = rtl ? '0.3em' : '1ch'
  const lastWord = words[words.length - 1]
  const content = (
    <div
      dir={dir}
      className={`select-none whitespace-pre-wrap break-normal ${
        rtl
          ? `font-arabic ${size === 'lg' ? 'text-3xl leading-[2.1] sm:text-4xl' : 'text-2xl leading-[2]'}`
          : `font-mono ${size === 'lg' ? 'text-2xl leading-[1.75] sm:text-[1.75rem]' : 'text-xl leading-[1.7]'}`
      }`}
    >
      {words.map((w, wi) => {
        const margin = w.space !== null ? { marginInlineEnd: gap } : undefined
        // The trailing space caret stays glued to the end of its word so it waits for the space press.
        const trailingCaret = isSpaceCaret(w.space)
        if (wi === 0) {
          return (
            <span key={w.start} className="whitespace-nowrap" style={margin}>
              {w.chars.map((c, j) => renderChar(c, w.start + j))}
              {trailingCaret && renderTrailingCaret()}
            </span>
          )
        }
        const previous = words[wi - 1]
        return (
          <Fragment key={w.start}>
            <wbr />
            <span className="whitespace-nowrap" style={margin}>
              {previous.space !== null && renderChar(' ', previous.space)}
              {w.chars.map((c, j) => renderChar(c, w.start + j))}
              {trailingCaret && renderTrailingCaret()}
            </span>
          </Fragment>
        )
      })}
      {lastWord?.space !== null && lastWord?.space !== undefined && renderChar(' ', lastWord.space)}
    </div>
  )

  if (!scrollable) return content

  const mask =
    edges.top && edges.bottom
      ? undefined
      : edges.top
        ? 'linear-gradient(to bottom, black 0%, black 90%, transparent 100%)'
        : edges.bottom
          ? 'linear-gradient(to bottom, transparent 0%, black 10%, black 100%)'
          : 'linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%)'

  return (
    <div
      ref={boxRef}
      className={`typing-scroll overflow-y-auto overflow-x-hidden overscroll-contain ${scrollClassName ?? ''}`}
      style={{ maskImage: mask, WebkitMaskImage: mask }}
    >
      {content}
    </div>
  )
}
