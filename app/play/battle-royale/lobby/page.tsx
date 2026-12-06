import type { Metadata } from 'next'

import { BattleRoyale } from '@/components/BattleRoyale'

export const metadata: Metadata = {
  title: 'Battle Royale lobby — Keystorm',
  description: 'Ready up, wait for the server countdown, and meet the players before the arena starts.',
}

export default function ArenaLobbyPage() {
  return <BattleRoyale forceLobby />
}
