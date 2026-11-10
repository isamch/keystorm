import type { Metadata } from 'next'

import { AdminDashboard } from '@/components/AdminDashboard'

export const metadata: Metadata = {
  title: 'Game settings',
  description: 'Owner controls for game defaults, access, economy, and feature flags.',
}

export default function AdminSettingsPage() {
  return <AdminDashboard />
}
