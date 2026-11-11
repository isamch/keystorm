import type { Metadata } from 'next'

import { BattleArena } from '@/components/BattleArena'

export const metadata: Metadata = {
  title: 'Battle Royale — Keystorm',
  description: 'A five-player, three-round elimination typing arena.',
}

export default function ArenaPage() {
  return <BattleArena />
}
