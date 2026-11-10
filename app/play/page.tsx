import type { Metadata } from 'next'

import { PlayHub } from '@/components/PlayHub'

export const metadata: Metadata = {
  title: 'Play — Keystorm',
  description: 'Choose Duel, Battle Royale, custom rooms, the Daily Gauntlet, and more.',
}

export default function PlayPage() {
  return <PlayHub />
}
