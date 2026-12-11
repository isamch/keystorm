import type { Metadata } from 'next'

import { AdminDashboard } from '@/components/AdminDashboard'

export const metadata: Metadata = {
  title: 'Text corpus',
  description: 'Owner controls for the in-game text corpus.',
}

export default function AdminTextCorpusPage() {
  return <AdminDashboard />
}
