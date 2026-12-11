import type { EventStatus, EventTheme } from '@/lib/events'

export type EventThemeStyle = {
  gradient: string
  glow: string
  border: string
  text: string
  chip: string
  orbA: string
  orbB: string
  swatch: string
}

export const EVENT_THEME_STYLES: Record<EventTheme, EventThemeStyle> = {
  aurora: {
    gradient: 'from-emerald-400/35 via-cyan-400/20 to-sky-500/10',
    glow: 'shadow-[0_0_80px_-20px_rgba(52,211,153,0.55)]',
    border: 'border-emerald-300/25',
    text: 'text-emerald-200',
    chip: 'border-emerald-300/30 bg-emerald-300/10 text-emerald-100',
    orbA: 'bg-emerald-400/30',
    orbB: 'bg-cyan-400/25',
    swatch: 'from-emerald-400 to-cyan-400',
  },
  ember: {
    gradient: 'from-orange-500/40 via-rose-500/20 to-amber-400/10',
    glow: 'shadow-[0_0_80px_-20px_rgba(251,146,60,0.55)]',
    border: 'border-orange-300/25',
    text: 'text-orange-200',
    chip: 'border-orange-300/30 bg-orange-300/10 text-orange-100',
    orbA: 'bg-orange-500/35',
    orbB: 'bg-rose-500/25',
    swatch: 'from-orange-400 to-rose-500',
  },
  frost: {
    gradient: 'from-sky-400/40 via-blue-500/20 to-indigo-500/10',
    glow: 'shadow-[0_0_80px_-20px_rgba(56,189,248,0.55)]',
    border: 'border-sky-300/25',
    text: 'text-sky-200',
    chip: 'border-sky-300/30 bg-sky-300/10 text-sky-100',
    orbA: 'bg-sky-400/35',
    orbB: 'bg-indigo-500/25',
    swatch: 'from-sky-400 to-indigo-500',
  },
  royal: {
    gradient: 'from-violet-500/40 via-fuchsia-500/20 to-indigo-500/10',
    glow: 'shadow-[0_0_80px_-20px_rgba(167,139,250,0.55)]',
    border: 'border-violet-300/25',
    text: 'text-violet-200',
    chip: 'border-violet-300/30 bg-violet-300/10 text-violet-100',
    orbA: 'bg-violet-500/35',
    orbB: 'bg-fuchsia-500/25',
    swatch: 'from-violet-400 to-fuchsia-500',
  },
  neon: {
    gradient: 'from-lime-400/35 via-cyan-400/20 to-fuchsia-500/20',
    glow: 'shadow-[0_0_80px_-20px_rgba(163,230,53,0.5)]',
    border: 'border-lime-300/25',
    text: 'text-lime-200',
    chip: 'border-lime-300/30 bg-lime-300/10 text-lime-100',
    orbA: 'bg-lime-400/30',
    orbB: 'bg-fuchsia-500/25',
    swatch: 'from-lime-400 to-fuchsia-500',
  },
}

export const EVENT_STATUS_STYLES: Record<EventStatus, string> = {
  draft: 'border-line bg-raise text-mute',
  scheduled: 'border-sky-400/25 bg-sky-400/10 text-sky-200',
  live: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200',
  finished: 'border-line bg-raise text-dim',
}
