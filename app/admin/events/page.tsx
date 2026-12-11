import type { Metadata } from 'next'

import { AdminDashboard } from '@/components/AdminDashboard'

export const metadata: Metadata = {
  title: 'Events',
  description: 'Owner controls for platform-wide events, banners, and reward multipliers.',
}

export default function AdminEventsPage() {
  return <AdminDashboard />
}
