import type { Metadata } from 'next'

import { AdminDashboard } from '@/components/AdminDashboard'

export const metadata: Metadata = {
  title: 'Rooms',
  description: 'Owner controls for live rooms and room policy.',
}

export default function AdminRoomsPage() {
  return <AdminDashboard />
}
