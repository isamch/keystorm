'use client'

import { useState } from 'react'
import { Check, Copy, Download } from 'lucide-react'

import { Wordmark } from './TopBar'

type Props = {
  number: number
  country?: string
  wpm: number
  accuracy: number
  consistency: number
  streak?: number
  grid: boolean[]
}

const SHARE_HOST = 'keystorm.isamchajia.dev'

export function shareText({ number, country, wpm, accuracy, consistency, streak, grid }: Props) {
  const bar = grid.map((g) => (g ? '▰' : '▱')).join('')
  const lines = [
    `Keystorm #${number}${country ? `  ${country}` : ''}`,
    `${bar}   ${wpm} WPM`,
    `Accuracy ${accuracy.toFixed(1)}%   Consistency ${consistency}%`,
  ]
  if (streak != null && streak > 0) lines.push(`Streak ${streak}`)
  lines.push(`${SHARE_HOST}/d/${number}`)
  return lines.join('\n')
}

export function ShareCard(props: Props) {
  const [copied, setCopied] = useState(false)
  const [saved, setSaved] = useState(false)
  const text = shareText(props)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {}
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  const download = () => {
    const canvas = document.createElement('canvas')
    canvas.width = 1080
    canvas.height = 1350
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = '#0b0c0e'
    ctx.fillRect(0, 0, 1080, 1350)

    const glow = ctx.createRadialGradient(540, 120, 30, 540, 120, 880)
    glow.addColorStop(0, 'rgba(255,176,32,0.20)')
    glow.addColorStop(1, 'rgba(255,176,32,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 1080, 980)

    ctx.fillStyle = '#7d838d'
    ctx.font = '500 26px "JetBrains Mono", monospace'
    ctx.fillText(`KEYSTORM #${props.number}`, 80, 110)
    if (props.country) {
      ctx.textAlign = 'right'
      ctx.fillText(props.country, 1000, 110)
      ctx.textAlign = 'left'
    }

    ctx.fillStyle = '#ffb020'
    ctx.font = '900 260px Archivo, sans-serif'
    ctx.fillText(`${props.wpm}`, 72, 460)

    ctx.fillStyle = '#b4b8bf'
    ctx.font = '700 42px Archivo, sans-serif'
    ctx.fillText('WPM', 80, 525)

    ctx.fillStyle = '#eceded'
    ctx.font = '700 40px Archivo, sans-serif'
    ctx.fillText(`Accuracy ${props.accuracy.toFixed(1)}%`, 80, 640)
    ctx.fillStyle = '#7d838d'
    ctx.font = '500 30px Archivo, sans-serif'
    ctx.fillText(
      `Consistency ${props.consistency}%${props.streak ? ` · ${props.streak} day streak` : ''}`,
      80,
      690,
    )

    const gap = 10
    const total = 920
    const n = Math.max(1, props.grid.length)
    const bw = (total - gap * (n - 1)) / n
    props.grid.forEach((g, i) => {
      const x = 80 + i * (bw + gap)
      if (g) {
        ctx.fillStyle = '#eceded'
        ctx.fillRect(x, 760, bw, 42)
      } else {
        ctx.strokeStyle = '#3a3f47'
        ctx.lineWidth = 2
        ctx.strokeRect(x, 760, bw, 42)
      }
    })

    ctx.strokeStyle = '#262a31'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(80, 1180)
    ctx.lineTo(1000, 1180)
    ctx.stroke()

    ctx.fillStyle = '#ffb020'
    ctx.font = '900 38px Archivo, sans-serif'
    ctx.fillText('Keystorm', 80, 1270)
    ctx.fillStyle = '#7d838d'
    ctx.font = '500 24px "JetBrains Mono", monospace'
    ctx.textAlign = 'right'
    ctx.fillText(`${SHARE_HOST}/d/${props.number}`, 1000, 1270)
    ctx.textAlign = 'left'

    canvas.toBlob((blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `keystorm-${props.number}-${props.wpm}wpm.png`
      a.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    }, 'image/png')

    setSaved(true)
    window.setTimeout(() => setSaved(false), 1600)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-2xl bg-fg p-6 text-ink">
        <div className="flex items-center justify-between font-mono text-xs font-medium text-ink/60">
          <span>Keystorm #{props.number}</span>
          {props.country && <span>{props.country}</span>}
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
        <div
          className={`mt-5 grid gap-2 text-sm ${props.streak != null ? 'grid-cols-3' : 'grid-cols-2'}`}
        >
          <Stat label="Accuracy" value={`${props.accuracy.toFixed(1)}%`} />
          <Stat label="Consistency" value={`${props.consistency}%`} />
          {props.streak != null && <Stat label="Streak" value={`${props.streak} days`} />}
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
        <button
          onClick={download}
          className="flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-fg transition-colors duration-150 ease-out hover:bg-raise"
        >
          {saved ? <Check className="h-4 w-4 text-ok" /> : <Download className="h-4 w-4" />}
          {saved ? 'Saved PNG' : 'Story PNG'}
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
