import type { Metadata } from 'next'

import { FreePlay } from '@/components/FreePlay'

export const metadata: Metadata = {
  title: 'Free Play — practice typing at your pace | Keystorm',
  description:
    'Practise typing with a timer, word count, quote, or your own text. No rating, no pressure, guest friendly — or race the bot when you want a little competition.',
}

export default function PracticePage() {
  return <FreePlay />
}
