import type { Metadata } from 'next'

import { AuthScreen } from '@/components/auth/auth-screen'

export const metadata: Metadata = {
  title: 'Log in — Keystorm',
  description: 'Log in to keep your rank, streak, coach history, and room records.',
  robots: { index: false, follow: false },
}

type Props = { searchParams: Promise<{ next?: string }> }

export default async function LoginPage({ searchParams }: Props) {
  const { next } = await searchParams
  return <AuthScreen mode="login" next={next} />
}
