import type { Metadata } from 'next'

import { RoomsBrowser } from '@/components/RoomsBrowser'

export const metadata: Metadata = {
  title: 'Rooms — Keystorm',
  description: 'Create or join a public or private typing room.',
}

export default function RoomsPage() {
  return <RoomsBrowser />
}
