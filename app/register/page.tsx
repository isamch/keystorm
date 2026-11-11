import type { Metadata } from 'next'

import { AuthScreen } from '@/components/auth/auth-screen'

export const metadata: Metadata = {
  title: 'Create account — Keystorm',
  description: 'Create a free Keystorm account for ranked duels, daily streaks, and saved coaching.',
  robots: { index: false, follow: false },
}

type Props = { searchParams: Promise<{ next?: string }> }

export default async function RegisterPage({ searchParams }: Props) {
  const { next } = await searchParams
  return <AuthScreen mode="register" next={next} />
}
