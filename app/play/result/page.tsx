import type { Metadata } from 'next'

import { ResultRedirect } from '@/components/result-redirect'

export const metadata: Metadata = {
  title: 'Result & Coach — Keystorm',
  description: 'Your run, your share card, and the coach that explains exactly where the seconds went.',
}

type Props = {
  searchParams: Promise<{ guest?: string }>
}

export default async function ResultPage({ searchParams }: Props) {
  const { guest } = await searchParams
  return <ResultRedirect guest={guest === '1' || guest === 'true'} />
}
