import type { Metadata } from 'next'

import { EventDetailView } from '@/components/events/event-detail'
import { getPlatformEventServer } from '@/lib/events-server'

export const dynamic = 'force-dynamic'

type Props = {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const detail = await getPlatformEventServer(slug)
  const event = detail?.event
  if (!event) {
    return {
      title: 'Event — Keystorm',
      description: 'A limited-time Keystorm platform event.',
    }
  }

  return {
    title: `${event.title} — Keystorm event`,
    description: event.tagline || 'A limited-time Keystorm platform event. Check the clock, join the run, and claim the boost.',
    openGraph: {
      title: event.title,
      description: event.tagline,
      type: 'website',
    },
  }
}

export default async function EventPage({ params }: Props) {
  const { slug } = await params
  const detail = await getPlatformEventServer(slug)
  return <EventDetailView slug={slug} initialDetail={detail ?? undefined} />
}
