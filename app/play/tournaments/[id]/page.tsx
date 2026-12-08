import type { Metadata } from 'next'

import { TournamentDetail } from '@/components/tournaments'

export const metadata: Metadata = {
  title: 'Tournament — Keystorm',
  description: 'Join the race, post your run, and climb the tournament leaderboard.',
}

export const dynamic = 'force-dynamic'

type Props = {
  params: Promise<{ id: string }>
}

export default async function PlayTournamentPage({ params }: Props) {
  const { id } = await params
  return <TournamentDetail id={id} />
}
