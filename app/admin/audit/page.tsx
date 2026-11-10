import type { Metadata } from 'next'

import { AdminDashboard } from '@/components/AdminDashboard'

export const metadata: Metadata = {
  title: 'Audit log',
  description: 'Owner audit trail for settings and user changes.',
}

export default function AdminAuditPage() {
  return <AdminDashboard />
}
