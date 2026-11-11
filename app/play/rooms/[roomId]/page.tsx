import type { Metadata } from 'next'

import { RoomLobby } from '@/components/room-lobby'

export const metadata: Metadata = {
  title: 'Room — Keystorm',
  description: 'Room lobby and 3-round custom race.',
}

type Props = {
  params: Promise<{ roomId: string }>
}

export default async function RoomPage({ params }: Props) {
  const { roomId } = await params
  return <RoomLobby roomCode={roomId} />
}
