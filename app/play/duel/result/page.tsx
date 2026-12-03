import type { Metadata } from 'next'

import { ResultCoach } from '@/components/result-coach'

export const metadata: Metadata = {
  title: 'Duel result & coach — Keystorm',
  description: 'Your duel head-to-head, rating change, and the coach that explains the race.',
}

type Props = {
  searchParams: Promise<{ guest?: string }>
}

export default async function DuelResultPage({ searchParams }: Props) {
  const { guest } = await searchParams
  return <ResultCoach guest={guest === '1' || guest === 'true'} modeOverride="duel" />
}
