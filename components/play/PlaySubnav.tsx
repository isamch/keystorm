'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Lock } from 'lucide-react'

import { useSession } from '@/lib/session'

const MODES = [
  { label: 'Hub', href: '/play', exact: true },
  { label: 'Battle Royale', href: '/play/battle-royale/lobby', account: true },
  { label: 'Duel', href: '/play/duel' },
  { label: 'Rooms', href: '/play/rooms', account: true },
  { label: 'Daily', href: '/play/daily' },
  { label: 'Tournaments', href: '/play/tournaments' },
  { label: 'Free Play', href: '/play/free-play' },
]

export function PlaySubnav({ quiet = false }: { quiet?: boolean }) {
  const pathname = usePathname()
  const { session } = useSession()
  const signedIn = Boolean(session)

  if (!pathname.startsWith('/play') || /result$/.test(pathname)) return null

  return (
    <div
      aria-hidden={quiet}
      className={`shrink-0 border-b border-line/70 bg-ink/45 backdrop-blur-sm transition-opacity duration-200 ${
        quiet ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <nav
        aria-label="Play modes"
        className="mx-auto flex w-full max-w-6xl items-center gap-1 overflow-x-auto px-4 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:px-8"
      >
        {MODES.map((mode) => {
          const active = mode.exact ? pathname === mode.href : pathname === mode.href || pathname.startsWith(`${mode.href}/`)
          const locked = mode.account && !signedIn
          return (
            <Link
              key={mode.href}
              href={mode.href}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors ${
                active ? 'bg-fg text-ink' : 'text-mute hover:bg-raise hover:text-fg'
              }`}
            >
              {mode.label}
              {locked && <Lock className="h-3 w-3 opacity-60" aria-label="Account required" />}
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
