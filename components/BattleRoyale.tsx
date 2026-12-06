'use client'

import { useSearchParams } from 'next/navigation'

import { BattleArena } from '@/components/BattleArena'
import { OnlineBattleArena } from '@/components/OnlineBattleArena'
import { useSession } from '@/lib/session'
import { isSupabaseConfigured } from '@/lib/supabase/config'

/**
 * Signed-in players join the server-authoritative arena. Guests keep the local
 * demo (including `?guest=1`) so the mode is still playable without an account.
 */
export function BattleRoyale({ forceLobby = false }: { forceLobby?: boolean }) {
  const { session, ready } = useSession()
  const params = useSearchParams()
  const guest = params.get('guest') === '1'

  if (isSupabaseConfigured() && ready && session && !guest) return <OnlineBattleArena />
  return <BattleArena forceLobby={forceLobby} />
}
