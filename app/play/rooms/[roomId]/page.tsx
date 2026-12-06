import type { Metadata } from 'next'

import { RoomLobby } from '@/components/room-lobby'
import { OnlineRoomLobby } from '@/components/online-room-lobby'
import { isSupabaseConfigured } from '@/lib/supabase/config'

export const metadata: Metadata = {
  title: 'Room — Keystorm',
  description: 'Room lobby and 3-round custom race.',
}

export const dynamic = 'force-dynamic'

type Props = {
  params: Promise<{ roomId: string }>
}

export default async function RoomPage({ params }: Props) {
  const { roomId } = await params
  if (isSupabaseConfigured()) return <OnlineRoomLobby roomCode={roomId} />
  return <RoomLobby roomCode={roomId} />
}
