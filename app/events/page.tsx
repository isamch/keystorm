import type { Metadata } from 'next'

import { EventsIndex } from '@/components/events/events-index'
import { getPlatformEventsServer } from '@/lib/events-server'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Events — Keystorm',
  description: 'Live typing events, seasonal challenges, and limited-time reward boosts.',
}

export default async function EventsPage() {
  const feed = await getPlatformEventsServer(60)
  return <EventsIndex initialFeed={feed} />
}
