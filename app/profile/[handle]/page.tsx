import type { Metadata } from 'next'

import { Profile } from '@/components/profile'
import { getProfile } from '@/lib/mock-api'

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
  const data = await getProfile(decodeURIComponent(handle))
  return <Profile data={data} />
}
