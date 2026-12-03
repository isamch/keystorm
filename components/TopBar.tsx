'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  DoorOpen,
  Keyboard,
  LayoutGrid,
  LogOut,
  Menu,
  ShieldCheck,
  Swords,
  Trophy,
  UserRound,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'

import { CurrencyBadge } from '@/components/economy/currency'
import { DEMO_WALLET, ME } from '@/lib/mock-data'
import { clearSession, useGuestName, useSession } from '@/lib/session'
import { playKeySound } from '@/lib/sound'
import { useUserSettings } from '@/lib/user-settings'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import type { NavKey } from '@/lib/types'

const NAV = [
  { label: 'Play', href: '/play', match: '/play' },
  { label: 'Leaderboard', href: '/leaderboard', match: '/leaderboard' },
  { label: 'Blog', href: '/blog', match: '/blog' },
]

type PlayMode = {
  label: string
  href: string
  description: string
  icon: typeof LayoutGrid
  requiresAuth?: boolean
}

const PLAY_MODES: PlayMode[] = [
  {
    label: 'Arena hub',
    href: '/play',
    description: 'All modes and the featured arena',
    icon: LayoutGrid,
  },
  {
    label: 'Battle Royale',
    href: '/play/battle-royale/lobby',
    description: 'Survive the elimination rounds',
    icon: Trophy,
    requiresAuth: true,
  },
  {
    label: 'Duel',
    href: '/play/duel',
    description: 'Fast head-to-head race',
    icon: Swords,
  },
  {
    label: 'Daily',
    href: '/play/daily',
    description: 'One text, three attempts',
    icon: CalendarDays,
  },
  {
    label: 'Rooms',
    href: '/play/rooms',
    description: 'Private rooms with friends',
    icon: DoorOpen,
    requiresAuth: true,
  },
  {
    label: 'Free Play',
    href: '/play/free-play',
    description: 'Practise solo or race the bot',
    icon: Keyboard,
  },
]

type Props = {
  active?: NavKey
  quiet?: boolean
  guest?: boolean
}

export function TopBar({ quiet = false, guest = false }: Props) {
  const pathname = usePathname()
  const { session } = useSession()
  const { name: guestName } = useGuestName()
  const { settings: prefs, update: updatePrefs } = useUserSettings()
  const [open, setOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [playOpen, setPlayOpen] = useState(false)
  const soundOn = prefs.soundEnabled
  const accountRef = useRef<HTMLDivElement>(null)
  const signedIn = Boolean(session) && !guest
  const wallet = session?.wallet ?? DEMO_WALLET
  const isAdmin = signedIn && (session?.role === 'owner' || session?.role === 'admin')
  const isAuthPage = pathname === '/login' || pathname === '/register'
  const playModes = PLAY_MODES.map((mode) => ({
    ...mode,
    href: mode.requiresAuth && !signedIn ? `/login?next=${encodeURIComponent(mode.href)}` : mode.href,
  }))

  useEffect(() => {
    setOpen(false)
    setAccountOpen(false)
    setPlayOpen(false)
  }, [pathname])


  useEffect(() => {
    if (!open && !accountOpen && !playOpen) return
    const close = () => {
      setOpen(false)
      setAccountOpen(false)
      setPlayOpen(false)
    }
    window.addEventListener('resize', close)
    return () => window.removeEventListener('resize', close)
  }, [open, accountOpen, playOpen])

  useEffect(() => {
    if (!accountOpen) return
    const closeOnOutside = (event: MouseEvent) => {
      if (!accountRef.current?.contains(event.target as Node)) setAccountOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAccountOpen(false)
    }
    document.addEventListener('mousedown', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [accountOpen])

  useEffect(() => {
    if (!playOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPlayOpen(false)
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [playOpen])

  const next = encodeURIComponent(pathname)
  const logOut = async () => {
    if (isSupabaseConfigured()) {
      await getSupabaseBrowserClient().auth.signOut()
    }
    clearSession()
    setAccountOpen(false)
    setPlayOpen(false)
    setOpen(false)
  }

  return (
    <header
      className={`sticky top-0 z-40 border-b border-line/80 bg-ink/80 backdrop-blur-xl transition-opacity duration-200 ${
        quiet ? 'pointer-events-none opacity-15' : 'opacity-100'
      }`}
    >
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4 sm:px-8">
        <Link href="/" className="shrink-0" aria-label="Keystorm home">
          <Wordmark />
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {NAV.map((item) => {
            const active = pathname === item.match || pathname.startsWith(`${item.match}/`)
            const showPlayMenu =
              item.href === '/play' && pathname !== '/play' && !pathname.startsWith('/play/')

            if (showPlayMenu) {
              return (
                <div
                  key={item.href}
                  className="relative"
                  onMouseEnter={() => {
                    setPlayOpen(true)
                    setAccountOpen(false)
                  }}
                  onMouseLeave={() => setPlayOpen(false)}
                  onFocus={() => setPlayOpen(true)}
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPlayOpen(false)
                  }}
                >
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    aria-haspopup="menu"
                    aria-expanded={playOpen}
                    aria-controls="play-menu"
                    className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                      active || playOpen ? 'bg-raise text-fg' : 'text-mute hover:text-fg'
                    }`}
                  >
                    {item.label}
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-150 ${playOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </Link>

                  <div
                    id="play-menu"
                    role="menu"
                    aria-label="Play modes"
                    className={`absolute left-0 top-full z-50 w-72 pt-2 transition-all duration-150 ${
                      playOpen ? 'visible translate-y-0 opacity-100' : 'invisible -translate-y-1 opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden rounded-xl border border-line bg-ink/95 p-1.5 shadow-2xl shadow-black/40 backdrop-blur-xl">
                      {playModes.map((mode) => {
                        const Icon = mode.icon
                        const modeActive =
                          (!mode.requiresAuth || signedIn) &&
                          (mode.href === '/play'
                            ? pathname === '/play'
                            : pathname === mode.href || pathname.startsWith(`${mode.href}/`))
                        return (
                          <Link
                            key={mode.href}
                            href={mode.href}
                            role="menuitem"
                            aria-current={modeActive ? 'page' : undefined}
                            onClick={() => setPlayOpen(false)}
                            className={`flex items-start gap-3 rounded-lg px-3 py-2.5 transition-colors ${
                              modeActive ? 'bg-raise text-fg' : 'text-dim hover:bg-raise hover:text-fg'
                            }`}
                          >
                            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-ink/60 text-warm">
                              <Icon className="h-4 w-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold">{mode.label}</span>
                              <span className="mt-0.5 block text-[11px] leading-relaxed text-mute">
                                {mode.description}
                              </span>
                            </span>
                          </Link>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  active ? 'bg-raise text-fg' : 'text-mute hover:text-fg'
                }`}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {!isAuthPage && (
            <>
              <button
                type="button"
                onClick={() => {
                  const nextSound = !soundOn
                  updatePrefs({ soundEnabled: nextSound })
                  if (nextSound) playKeySound('key')
                }}
                aria-label={soundOn ? 'Mute sounds' : 'Enable sounds'}
                title={soundOn ? 'Mute sounds' : 'Enable sounds'}
                className="grid h-9 w-9 place-items-center rounded-lg border border-line text-mute transition-colors hover:text-fg"
              >
                {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              {signedIn ? (
                <>
                  <div className="hidden items-center gap-1.5 lg:flex" aria-label="Your wallet">
                    <CurrencyBadge kind="diamonds" value={wallet.diamonds} />
                    <CurrencyBadge kind="sparks" value={wallet.sparks} />
                  </div>
                  <span
                    className="hidden items-center gap-1 font-mono text-xs text-mute xl:inline-flex"
                    title={`${ME.division} · ${ME.rating} rating`}
                  >
                    <span className="text-fg">{ME.rating}</span> RP
                  </span>
                  <div className="relative" ref={accountRef}>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false)
                        setPlayOpen(false)
                        setAccountOpen((value) => !value)
                      }}
                      className="grid h-8 w-8 place-items-center rounded-full bg-warm text-[10px] font-bold text-warm-ink transition-transform active:scale-95"
                      aria-label="Account menu"
                      aria-haspopup="menu"
                      aria-expanded={accountOpen}
                    >
                      {initials(session?.name ?? 'Player')}
                    </button>

                    {accountOpen && (
                      <div
                        role="menu"
                        aria-label="Account menu"
                        className="absolute right-0 top-10 z-50 w-52 overflow-hidden rounded-xl border border-line bg-ink/95 p-1.5 shadow-2xl shadow-black/40 backdrop-blur-xl"
                      >
                        <div className="border-b border-line px-3 py-2.5">
                          <p className="truncate text-sm font-semibold text-fg">{session?.name ?? 'Player'}</p>
                          <p className="truncate text-[11px] text-mute">@{session?.handle ?? 'player'}</p>
                        </div>
                        <Link
                          href={`/profile/${session?.handle ?? 'isam'}`}
                          role="menuitem"
                          onClick={() => setAccountOpen(false)}
                          className="mt-1 flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-dim transition-colors hover:bg-raise hover:text-fg"
                        >
                          <UserRound className="h-4 w-4" />
                          Profile
                        </Link>
                        {isAdmin && (
                          <Link
                            href="/admin"
                            role="menuitem"
                            onClick={() => setAccountOpen(false)}
                            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-warm transition-colors hover:bg-warm/10"
                          >
                            <ShieldCheck className="h-4 w-4" />
                            Admin console
                          </Link>
                        )}
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => void logOut()}
                          className="mt-1 flex w-full items-center gap-2.5 rounded-lg border-t border-line px-3 py-2 text-left text-sm font-medium text-mute transition-colors hover:bg-raise hover:text-fg"
                        >
                          <LogOut className="h-4 w-4" />
                          Log out
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <Link
                    href={`/login?next=${next}`}
                    className="hidden px-2 py-1.5 text-sm font-semibold text-mute transition-colors hover:text-fg sm:inline-flex"
                  >
                    Log in
                  </Link>
                  <Link
                    href="/play/free-play"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-warm px-3 text-sm font-bold text-warm-ink transition-transform active:scale-[0.98]"
                  >
                    Play free
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </>
              )}
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setAccountOpen(false)
              setPlayOpen(false)
              setOpen((value) => !value)
            }}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            className="grid h-9 w-9 place-items-center rounded-lg border border-line text-mute transition-colors hover:text-fg md:hidden"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-line bg-ink/95 px-4 py-3 backdrop-blur-xl md:hidden">
          <nav className="mx-auto flex w-full max-w-6xl flex-col gap-1" aria-label="Mobile">
            {NAV.map((item) => {
              const active = pathname === item.match || pathname.startsWith(`${item.match}/`)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${
                    active ? 'bg-raise text-fg' : 'text-dim hover:bg-raise hover:text-fg'
                  }`}
                >
                  {item.label}
                </Link>
              )
            })}

            {signedIn && (
              <div className="mt-2 flex gap-2 border-t border-line px-3 pt-3" aria-label="Your wallet">
                <CurrencyBadge kind="diamonds" value={wallet.diamonds} />
                <CurrencyBadge kind="sparks" value={wallet.sparks} />
              </div>
            )}

            {!isAuthPage && (
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-line pt-3">
                {signedIn ? (
                  <>
                    {isAdmin && (
                      <Link
                        href="/admin"
                        className="col-span-2 inline-flex items-center justify-center gap-2 rounded-lg border border-warm/30 bg-warm/[0.06] px-3 py-2.5 text-center text-sm font-semibold text-warm"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        Admin console
                      </Link>
                    )}
                    <Link
                      href={`/profile/${session?.handle ?? 'isam'}`}
                      className="rounded-lg border border-line px-3 py-2.5 text-center text-sm font-semibold text-fg"
                    >
                      Profile
                    </Link>
                    <button
                      type="button"
                      onClick={() => void logOut()}
                      className="rounded-lg border border-line px-3 py-2.5 text-center text-sm font-semibold text-mute hover:text-fg"
                    >
                      Log out
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href={`/login?next=${next}`}
                      className="rounded-lg border border-line px-3 py-2.5 text-center text-sm font-semibold text-fg"
                    >
                      Log in
                    </Link>
                    <Link
                      href={`/register?next=${next}`}
                      className="rounded-lg bg-warm px-3 py-2.5 text-center text-sm font-bold text-warm-ink"
                    >
                      Create account
                    </Link>
                  </>
                )}
              </div>
            )}
            {guestName && !signedIn && (
              <p className="px-3 pt-2 text-[11px] text-mute">Guest name · {guestName}</p>
            )}
          </nav>
        </div>
      )}
    </header>
  )
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'P'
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
