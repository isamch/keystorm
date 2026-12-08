import type { Metadata } from 'next'

import { AdminDashboard } from '@/components/AdminDashboard'

export const metadata: Metadata = {
  title: 'Tournaments',
  description: 'Owner controls for scheduled tournaments, entries, and prize pools.',
}

export default function AdminTournamentsPage() {
  return <AdminDashboard />
}
