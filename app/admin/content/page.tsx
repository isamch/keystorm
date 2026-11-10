import type { Metadata } from 'next'

import { AdminDashboard } from '@/components/AdminDashboard'

export const metadata: Metadata = {
  title: 'Content',
  description: 'Owner controls for blog visibility and editorial content.',
}

export default function AdminContentPage() {
  return <AdminDashboard />
}
