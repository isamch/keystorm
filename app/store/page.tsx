import type { Metadata } from 'next'

import { Store } from '@/components/store'

export const metadata: Metadata = {
  title: 'Store — Keystorm',
  description: 'Spend sparks and diamonds on titles, name colours, and avatar frames.',
}

export default function StorePage() {
  return <Store />
}
