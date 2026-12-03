import type { Metadata } from 'next'

import { BattleArena } from '@/components/BattleArena'

export const metadata: Metadata = {
  title: 'Battle Royale lobby — Keystorm',
  description: 'Join the elimination arena lobby and get ready for the next match.',
}

export default function ArenaLobbyPage() {
  return <BattleArena forceLobby />
}
