'use client'

import { useEffect, useState } from 'react'
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js'

import { DEMO_WALLET } from '@/lib/mock-data'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import type { Wallet } from '@/lib/types'

export type SessionRole = 'owner' | 'admin' | 'player'

export type SessionUser = {
  /** Supabase auth user id. Present only for real, server-backed sessions. */
  id?: string
  name: string
  handle: string
  email: string
  provider: 'google' | 'email'
  role: SessionRole
  wallet: Wallet
  createdAt: number
}

const SESSION_KEY = 'keystorm:session:v1'
export const SESSION_EVENT = 'keystorm:session'
const GUEST_NAME_KEY = 'keystorm:guest-name:v1'
const GUEST_NAME_EVENT = 'keystorm:guest-name'

export function loadSession(): SessionUser | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<SessionUser>
    const wallet = parsed.wallet ?? DEMO_WALLET
    return {
      ...(parsed as SessionUser),
      role: parsed.role ?? 'player',
      wallet: {
        diamonds: Math.max(0, Number(wallet.diamonds ?? 0)),
        sparks: Math.max(0, Number(wallet.sparks ?? 0)),
      },
    }
  } catch {
    return null
  }
}

export function saveSession(user: SessionUser) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(user))
    window.dispatchEvent(new Event(SESSION_EVENT))
  } catch {}
}

export function refreshSession() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(SESSION_EVENT))
}

export function clearSession() {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(SESSION_KEY)
    window.dispatchEvent(new Event(SESSION_EVENT))
  } catch {}
}

export function useSession() {
  const [session, setSession] = useState<SessionUser | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseBrowserClient()
      let active = true

      const apply = async (user: User | null) => {
        if (!active) return
        if (!user) {
          setSession(null)
          setReady(true)
          return
        }
        const mapped = sessionFromUser(user)
        if (!mapped) {
          setReady(true)
          return
        }
        const { data, error } = await supabase
          .from('profiles')
          .select('role, diamonds, sparks')
          .eq('id', user.id)
          .maybeSingle()

        let profile = data as { role?: SessionRole; diamonds?: number; sparks?: number } | null
        if (error) {
          const fallback = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
          profile = fallback.data ? (fallback.data as { role?: SessionRole }) : null
        }
        if (!active) return
        setSession({
          ...mapped,
          role: profile?.role ?? 'player',
          wallet: {
            diamonds: Math.max(0, Number(profile?.diamonds ?? 0)),
            sparks: Math.max(0, Number(profile?.sparks ?? 0)),
          },
        })
        setReady(true)
      }

      supabase.auth
        .getSession()
        .then(({ data }: { data: { session: Session | null } }) => apply(data.session?.user ?? null))
        .catch(() => {
          if (active) setReady(true)
        })

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, next: Session | null) => {
        void apply(next?.user ?? null)
      })

      const refresh = () => {
        void supabase.auth.getUser().then(({ data }: { data: { user: User | null } }) => apply(data.user))
      }
      window.addEventListener(SESSION_EVENT, refresh)

      return () => {
        active = false
        subscription.unsubscribe()
        window.removeEventListener(SESSION_EVENT, refresh)
      }
    }

    const sync = () => {
      setSession(loadSession())
      setReady(true)
    }
    sync()
    window.addEventListener(SESSION_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(SESSION_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  return { session, ready }
}

function sessionFromUser(user: User | null): SessionUser | null {
  if (!user) return null
  const metadata = user.user_metadata ?? {}
  const email = user.email ?? ''
  const name = String(metadata.name ?? metadata.full_name ?? email.split('@')[0] ?? 'Player')
  return {
    id: user.id,
    name,
    handle: String(metadata.handle ?? handleFromEmail(email)),
    email,
    provider: user.app_metadata?.provider === 'google' ? 'google' : 'email',
    role: 'player',
    wallet: { diamonds: 0, sparks: 0 },
    createdAt: user.created_at ? new Date(user.created_at).getTime() : Date.now(),
  }
}

export function loadGuestName(): string {
  if (typeof window === 'undefined') return ''
  try {
    return window.localStorage.getItem(GUEST_NAME_KEY) ?? ''
  } catch {
    return ''
  }
}

export function saveGuestName(name: string) {
  if (typeof window === 'undefined') return
  try {
    const clean = name.trim().slice(0, 20)
    if (clean) window.localStorage.setItem(GUEST_NAME_KEY, clean)
    else window.localStorage.removeItem(GUEST_NAME_KEY)
    window.dispatchEvent(new Event(GUEST_NAME_EVENT))
  } catch {}
}

export function useGuestName() {
  const [name, setNameState] = useState('')
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const sync = () => {
      setNameState(loadGuestName())
      setReady(true)
    }
    sync()
    window.addEventListener(GUEST_NAME_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(GUEST_NAME_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const setName = (next: string) => {
    setNameState(next)
    saveGuestName(next)
  }

  return { name, setName, ready }
}

export function handleFromEmail(email: string) {
  return email.split('@')[0]?.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 20) || 'player'
}
