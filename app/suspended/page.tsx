'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

import { AppFrame } from '@/components/AppFrame'
import { clearSession } from '@/lib/session'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'

export default function SuspendedPage() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  const signOut = async () => {
    setBusy(true)
    if (isSupabaseConfigured()) {
      await getSupabaseBrowserClient().auth.signOut()
    }
    clearSession()
    router.replace('/login')
  }

  return (
    <AppFrame active="play">
      <main className="grid flex-1 place-items-center px-5 py-16">
        <div className="max-w-md text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-err">Account blocked</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">This account is suspended</h1>
          <p className="mt-3 text-sm leading-relaxed text-mute">
            A Keystorm owner suspended this account. If you think this is a mistake, contact the site owner.
          </p>
          <button
            type="button"
            onClick={signOut}
            disabled={busy}
            className="mt-6 rounded-lg bg-warm px-4 py-2.5 text-sm font-bold text-warm-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </main>
    </AppFrame>
  )
}
