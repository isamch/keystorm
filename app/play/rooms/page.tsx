import type { Metadata } from 'next'

import { RoomsBrowser } from '@/components/RoomsBrowser'
import { OnlineRoomsBrowser } from '@/components/online-rooms-browser'
import { isSupabaseConfigured } from '@/lib/supabase/config'

export const metadata: Metadata = {
  title: 'Rooms — Keystorm',
  description: 'Create or join a public or private typing room.',
}

export const dynamic = 'force-dynamic'

export default function RoomsPage() {
  if (isSupabaseConfigured()) return <OnlineRoomsBrowser />
  return <RoomsBrowser />
}
