import type { Metadata } from 'next'

import { AdminDashboard } from '@/components/AdminDashboard'

export const metadata: Metadata = {
  title: 'Profile',
  description: 'Your Keystorm admin identity, role, and account details.',
}

export default function AdminProfilePage() {
  return <AdminDashboard />
}
