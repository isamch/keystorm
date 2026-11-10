import Link from 'next/link'
import { Flame } from 'lucide-react'

import { ME } from '@/lib/mock-data'
import type { NavKey } from '@/lib/types'

const NAV: { key: NavKey; label: string; short?: string; href: string }[] = [
  { key: 'play', label: 'Play', href: '/play' },
  { key: 'duel', label: 'Duel', href: '/duel' },
  { key: 'rooms', label: 'Rooms', href: '/rooms' },
  { key: 'leaderboard', label: 'Leaderboard', short: 'Ranks', href: '/leaderboard' },
]

type Props = {
  active: NavKey
  /** During a race the chrome steps back: zero distractions is a promise. */
  quiet?: boolean
  guest?: boolean
}

export function TopBar({ active, quiet = false, guest = false }: Props) {
  return (
    <header
      className={`flex h-14 shrink-0 items-center gap-3 border-b border-line px-3 transition-opacity duration-200 ease-out sm:gap-8 sm:px-8 ${
        quiet ? 'pointer-events-none opacity-15' : 'opacity-100'
      }`}
    >
      <Link href="/" className="shrink-0" aria-label="Keystorm home">
        <Wordmark />
      </Link>
      <nav className="-mx-1 flex min-w-0 items-center gap-1 overflow-x-auto">
        {NAV.map((n) => (
          <Link
            key={n.key}
            href={n.href}
            className={`shrink-0 whitespace-nowrap rounded-md px-2 py-1.5 text-[13px] font-medium transition-colors duration-150 ease-out sm:px-3 sm:text-sm ${
              active === n.key ? 'bg-raise text-fg' : 'text-mute hover:text-fg'
            }`}
          >
            {n.short ? (
              <>
                <span className="sm:hidden">{n.short}</span>
                <span className="hidden sm:inline">{n.label}</span>
              </>
            ) : (
              n.label
            )}
          </Link>
        ))}
      </nav>
      <div className="ml-auto flex shrink-0 items-center gap-2 text-sm sm:gap-4">
        {guest ? (
          <span className="hidden whitespace-nowrap text-mute sm:inline">Playing as guest</span>
        ) : (
          <>
            <span className="hidden items-center gap-1.5 whitespace-nowrap text-dim md:flex">
              <Flame className="h-4 w-4 text-warm" strokeWidth={2.25} />
              <span className="tabular font-semibold text-fg">{ME.streak}</span>
            </span>
            <span className="hidden whitespace-nowrap font-mono text-xs text-mute md:inline">
              {ME.division} · <span className="text-fg">{ME.rating}</span>
            </span>
          </>
        )}
        <Link
          href="/profile/isam"
          className={`grid h-8 w-8 place-items-center rounded-full bg-warm text-xs font-bold text-warm-ink ${
            active === 'profile' ? 'ring-2 ring-warm/70 ring-offset-2 ring-offset-ink' : ''
          }`}
          aria-label="Your profile"
        >
          {guest ? '?' : 'IS'}
        </Link>
      </div>
    </header>
  )
}

export function Wordmark({ size = 'md', onLight = false }: { size?: 'md' | 'lg'; onLight?: boolean }) {
  return (
    <span className={`flex items-baseline font-black tracking-tight ${size === 'lg' ? 'text-3xl' : 'text-lg'}`}>
      <span className={onLight ? 'text-ink' : 'text-fg'}>Key</span>
      <span className="mx-[1px] inline-block h-[0.7em] w-[3px] -skew-x-[20deg] self-center bg-warm" aria-hidden />
      <span className={`italic ${onLight ? 'text-ink' : 'text-warm'}`}>storm</span>
    </span>
  )
}
