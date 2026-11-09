import type { Metadata } from 'next'

import { LandingPage } from '@/components/landing/landing-page'

export const metadata: Metadata = {
  title: 'Keystorm — Typing is a sport',
  description:
    'Ranked 60-second typing duels, a daily gauntlet the whole world plays, and a coach that tells you exactly which keys cost you milliseconds. Arabic-first, built for the browser.',
}

export default function Page() {
  return <LandingPage />
}
