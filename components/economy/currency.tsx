import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>

export function DiamondIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden {...props}>
      <path d="M4.8 9.2 8.1 4h7.8l3.3 5.2L12 20.5 4.8 9.2Z" fill="currentColor" opacity="0.16" />
      <path d="M8.1 4 12 20.5 15.9 4M4.8 9.2h14.4M8.1 4l-3.3 5.2M15.9 4l3.3 5.2" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
      <path d="M8.1 4h7.8" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
    </svg>
  )
}

export function SparkIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden {...props}>
      <circle cx="12" cy="12" r="8.4" fill="currentColor" opacity="0.14" />
      <circle cx="12" cy="12" r="8.4" stroke="currentColor" strokeWidth="1.35" />
      <path d="m13.4 5.8-5 7.1h3.5l-1.3 5.3 5-7.1h-3.5l1.3-5.3Z" fill="currentColor" />
    </svg>
  )
}

export type CurrencyKind = 'diamonds' | 'sparks'

const CURRENCY = {
  diamonds: {
    label: 'Diamonds',
    icon: DiamondIcon,
    className: 'border-cold/30 bg-cold/[0.08] text-cold',
  },
  sparks: {
    label: 'Sparks',
    icon: SparkIcon,
    className: 'border-warm/30 bg-warm/[0.08] text-warm',
  },
} as const

export function CurrencyBadge({
  kind,
  value,
  compact = false,
  className = '',
}: {
  kind: CurrencyKind
  value: number | string
  compact?: boolean
  className?: string
}) {
  const currency = CURRENCY[kind]
  const Icon = currency.icon
  const display = typeof value === 'number' ? value.toLocaleString('en-US') : value

  return (
    <span
      title={`${display} ${currency.label.toLowerCase()}`}
      aria-label={`${display} ${currency.label}`}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 font-mono text-[11px] font-bold ${currency.className} ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span className="tabular leading-none">{display}</span>
      {!compact && <span className="font-sans text-[10px] font-semibold opacity-75">{currency.label}</span>}
    </span>
  )
}
