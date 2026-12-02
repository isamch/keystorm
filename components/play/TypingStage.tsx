'use client'

import type { ReactNode } from 'react'

import { Keyboard } from '@/components/Keyboard'
import { TypingText } from '@/components/TypingText'

type Props = {
  chars: string[]
  typed: string[]
  next?: string
  dir?: 'ltr' | 'rtl'
  started?: boolean
  ghostIndex?: number
  layout?: 'auto' | 'qwerty' | 'azerty' | 'qwertz' | 'arabic'
  dimmed?: boolean
  showKeyboard?: boolean
  overlay?: ReactNode
  className?: string
  textClassName?: string
  keyboardClassName?: string
}

/** Full-height typing surface: the text scrolls smoothly, the keyboard stays pinned below it. */
export function TypingStage({
  chars,
  typed,
  next,
  dir = 'ltr',
  started = false,
  ghostIndex,
  layout = 'auto',
  dimmed = false,
  showKeyboard = true,
  overlay,
  className,
  textClassName,
  keyboardClassName,
}: Props) {
  return (
    <div className={`flex min-h-0 flex-1 flex-col ${className ?? ''}`}>
      <div className={`relative min-h-[7rem] flex-1 ${textClassName ?? ''}`}>
        <TypingText
          chars={chars}
          typed={typed}
          dir={dir}
          started={started}
          ghostIndex={ghostIndex}
          scrollable
          scrollClassName="h-full pr-2"
        />
        {overlay}
      </div>
      {showKeyboard && (
        <div className={`shrink-0 pt-4 ${keyboardClassName ?? ''}`}>
          <Keyboard next={next} layout={layout} dimmed={dimmed} />
        </div>
      )}
    </div>
  )
}
