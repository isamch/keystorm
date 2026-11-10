import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { AdminDashboard } from '@/components/AdminDashboard'
import { SETTINGS_SECTIONS, isSettingsSection } from '@/lib/admin-nav'

type Params = { section: string }

export const dynamicParams = false

export function generateStaticParams(): Params[] {
  return SETTINGS_SECTIONS.map((section) => ({ section: section.id }))
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { section } = await params
  const item = SETTINGS_SECTIONS.find((entry) => entry.id === section)
  return {
    title: item ? `${item.label} settings` : 'Game settings',
    description: item?.note ?? 'Owner game settings.',
  }
}

export default async function AdminSettingsSectionPage({ params }: { params: Promise<Params> }) {
  const { section } = await params
  if (!isSettingsSection(section)) notFound()
  return <AdminDashboard />
}
