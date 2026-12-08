import type { Metadata } from 'next'

import { TournamentsPage } from '@/components/tournaments'

export const metadata: Metadata = {
  title: 'Tournaments — Keystorm',
  description: 'Scheduled typing tournaments with shared texts, live leaderboards, and prize pools.',
}

export default function PlayTournamentsPage() {
  return <TournamentsPage />
}
