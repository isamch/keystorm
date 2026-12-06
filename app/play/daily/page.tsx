import type { Metadata } from 'next'

import { DailyGauntlet } from '@/components/daily-gauntlet'
import { randomDailyText } from '@/lib/daily-texts'
import { getGauntlet } from '@/lib/mock-api'
import type { Lang } from '@/lib/types'

const LANGS: Lang[] = ['en', 'ar', 'fr', 'arabizi', 'es', 'zgh']

export const metadata: Metadata = {
  title: 'Daily Gauntlet — Keystorm',
  description: 'The same short text for everyone today, three attempts, and rewards based on your result. Today unlocks in a few hours.',
}

type Props = {
  searchParams: Promise<{ guest?: string; lang?: string }>
}

export default async function DailyPage({ searchParams }: Props) {
  const [{ guest, lang }, data] = await Promise.all([searchParams, getGauntlet()])
  const initialLang = LANGS.includes(lang as Lang) ? (lang as Lang) : 'en'

  return (
    <DailyGauntlet
      data={data}
      guest={guest === '1' || guest === 'true'}
      initialLang={initialLang}
      initialText={randomDailyText(initialLang)}
    />
  )
}
