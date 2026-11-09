import { DailyGauntlet } from '@/components/daily-gauntlet'
import { getGauntlet } from '@/lib/mock-api'
import type { Lang } from '@/lib/types'

const LANGS: Lang[] = ['en', 'ar', 'fr', 'arabizi']

type Props = {
  searchParams: Promise<{ guest?: string; lang?: string }>
}

export default async function DailyPage({ searchParams }: Props) {
  const [{ guest, lang }, data] = await Promise.all([searchParams, getGauntlet()])
  const initialLang = LANGS.includes(lang as Lang) ? (lang as Lang) : 'en'

  return <DailyGauntlet data={data} guest={guest === '1' || guest === 'true'} initialLang={initialLang} />
}
