import type { Metadata } from 'next'

import { BattleRoyale } from '@/components/BattleRoyale'

export const metadata: Metadata = {
  title: 'Battle Royale — Keystorm',
  description: 'A five-player, three-round elimination typing arena.',
}

export default function ArenaPage() {
  return <BattleRoyale />
}
