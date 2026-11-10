import type { Metadata } from 'next'

import { AdminDashboard } from '@/components/AdminDashboard'

export const metadata: Metadata = {
  title: 'Users',
  description: 'Owner controls for mock users, roles, verification, and account status.',
}

export default function AdminUsersPage() {
  return <AdminDashboard />
}
