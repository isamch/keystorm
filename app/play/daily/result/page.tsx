import type { Metadata } from 'next'

import { ResultCoach } from '@/components/result-coach'

export const metadata: Metadata = {
  title: 'Daily result & coach — Keystorm',
  description: 'Your Gauntlet run, your share card, and the coach that explains where the seconds went.',
}

type Props = {
  searchParams: Promise<{ guest?: string }>
}

export default async function DailyResultPage({ searchParams }: Props) {
  const { guest } = await searchParams
  return <ResultCoach guest={guest === '1' || guest === 'true'} modeOverride="daily" />
}
