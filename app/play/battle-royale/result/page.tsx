import type { Metadata } from 'next'

import { ResultCoach } from '@/components/result-coach'

export const metadata: Metadata = {
  title: 'Battle Royale result & coach — Keystorm',
  description: 'Your placement, your run stats, and the coach that explains the round.',
}

type Props = {
  searchParams: Promise<{ guest?: string }>
}

export default async function BattleRoyaleResultPage({ searchParams }: Props) {
  const { guest } = await searchParams
  return <ResultCoach guest={guest === '1' || guest === 'true'} modeOverride="battle-royale" />
}
