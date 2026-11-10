import type { Metadata } from 'next'

import { AdminDashboard } from '@/components/AdminDashboard'

export const metadata: Metadata = {
  title: 'Overview — Keystorm owner',
  description: 'Owner-only controls for users, rooms, game settings, and content.',
  robots: { index: false, follow: false },
}

export default function AdminPage() {
  return <AdminDashboard />
}
