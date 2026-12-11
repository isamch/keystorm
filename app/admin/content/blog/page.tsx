import type { Metadata } from 'next'

import { AdminDashboard } from '@/components/AdminDashboard'

export const metadata: Metadata = {
  title: 'Blog',
  description: 'Owner controls for published articles and blog visibility.',
}

export default function AdminBlogPage() {
  return <AdminDashboard />
}
