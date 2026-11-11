'use client'

import { useEffect, useState } from 'react'
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js'

import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'

export type SessionRole = 'owner' | 'admin' | 'player'

export type SessionUser = {
  name: string
  handle: string
  email: string
  provider: 'google' | 'email'
  role: SessionRole
  createdAt: number
}

const SESSION_KEY = 'keystorm:session:v1'
const SESSION_EVENT = 'keystorm:session'
const GUEST_NAME_KEY = 'keystorm:guest-name:v1'
const GUEST_NAME_EVENT = 'keystorm:guest-name'

export function loadSession(): SessionUser | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as SessionUser
    return { ...parsed, role: parsed.role ?? 'player' }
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
        const { data } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
        if (!active) return
        setSession({
          ...mapped,
          role: (data?.role as SessionRole | undefined) ?? 'player',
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

      return () => {
        active = false
        subscription.unsubscribe()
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
    name,
    handle: String(metadata.handle ?? handleFromEmail(email)),
    email,
    provider: user.app_metadata?.provider === 'google' ? 'google' : 'email',
    role: 'player',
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
