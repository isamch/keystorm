'use client'

import { useState } from 'react'
import { Check, Copy, Share2 } from 'lucide-react'

import { Wordmark } from './TopBar'

type Props = {
  number: number
  country: string
  wpm: number
  accuracy: number
  percentile: number
  streak: number
  grid: boolean[]
}

const SHARE_HOST = 'keystorm.isamchajia.dev'

export function shareText({ number, country, wpm, accuracy, percentile, streak, grid }: Props) {
  const bar = grid.map((g) => (g ? '▰' : '▱')).join('')
  return `Keystorm #${number}  ${country}\n${bar}   ${wpm} WPM\nAccuracy ${accuracy.toFixed(1)}%   Top ${percentile}%\nStreak ${streak}\n${SHARE_HOST}/d/${number}`
}

export function ShareCard(props: Props) {
  const [copied, setCopied] = useState(false)
  const text = shareText(props)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {}
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-2xl bg-fg p-6 text-ink">
        <div className="flex items-center justify-between font-mono text-xs font-medium text-ink/60">
          <span>Keystorm #{props.number}</span>
          <span>{props.country}</span>
        </div>
        <div className="mt-6 flex items-end gap-2">
          <span className="tabular text-7xl font-black leading-none tracking-tight">{props.wpm}</span>
          <span className="pb-1.5 text-sm font-bold">WPM</span>
        </div>
        <div className="mt-5 flex gap-1" aria-label="Consistency per 5 seconds">
          {props.grid.map((g, i) => (
            <span key={i} className={`h-3 flex-1 rounded-[3px] ${g ? 'bg-ink' : 'border border-ink/25'}`} />
          ))}
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2 text-sm">
          <Stat label="Accuracy" value={`${props.accuracy.toFixed(1)}%`} />
          <Stat label="Percentile" value={`Top ${props.percentile}%`} />
          <Stat label="Streak" value={`${props.streak} days`} />
        </div>
        <div className="mt-6 flex items-center justify-between border-t border-ink/15 pt-4">
          <span className="font-mono text-xs text-ink/60">
            {SHARE_HOST}/d/{props.number}
          </span>
          <Wordmark onLight />
        </div>
      </div>

      <pre className="overflow-x-auto rounded-lg border border-line bg-panel p-3 font-mono text-[12px] leading-relaxed text-dim">
        {text}
      </pre>

      <div className="flex gap-2">
        <button
          onClick={copy}
          className="flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-warm px-4 py-2.5 text-sm font-bold text-warm-ink transition-transform duration-100 ease-out active:scale-[0.98]"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? 'Copied to clipboard' : 'Copy card'}
        </button>
        <button className="flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-fg transition-colors duration-150 ease-out hover:bg-raise">
          <Share2 className="h-4 w-4" />
          Story PNG
        </button>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] font-medium text-ink/55">{label}</div>
      <div className="tabular font-bold">{value}</div>
    </div>
  )
}
