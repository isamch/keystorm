import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { Profile } from '@/components/profile'
import { getProfile } from '@/lib/mock-api'
import { getProfileData } from '@/lib/server-data'
import { isSupabaseConfigured } from '@/lib/supabase/config'

type Props = {
  params: Promise<{ handle: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params
  const decoded = decodeURIComponent(handle)
  return {
    title: `@${decoded} — Keystorm`,
    description: `Speed, accuracy, rivals and recent runs for @${decoded}.`,
  }
}

export default async function ProfilePage({ params }: Props) {
  const { handle } = await params
  const decoded = decodeURIComponent(handle)

  const real = await getProfileData(decoded)
  if (real) return <Profile data={real} />

  // With a real backend, an unknown handle is a genuine 404, not a fabricated
  // profile. The mock profile stays for the backend-less demo.
  if (isSupabaseConfigured()) notFound()

  const data = await getProfile(decoded)
  return <Profile data={data} />
}
