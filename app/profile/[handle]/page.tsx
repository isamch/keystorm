import type { Metadata } from 'next'

import { Profile } from '@/components/profile'
import { getProfile } from '@/lib/mock-api'
import { getProfileData } from '@/lib/server-data'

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
  const data = (await getProfileData(decoded)) ?? (await getProfile(decoded))
  return <Profile data={data} />
}
