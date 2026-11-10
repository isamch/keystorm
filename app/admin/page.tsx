import type { Metadata } from 'next'

import { AdminDashboard } from '@/components/AdminDashboard'

export const metadata: Metadata = {
  title: 'Owner settings — Keystorm',
  description: 'Mock owner dashboard for game mode and room settings.',
}

export default function AdminPage() {
  return <AdminDashboard />
}
