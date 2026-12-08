import type { Metadata } from 'next'

import { RankedDuel } from '@/components/ranked-duel'
import { getDuelSetup } from '@/lib/mock-api'

export const metadata: Metadata = {
  title: 'Ranked Duel — Keystorm',
  description: 'One text, one clock. Pick 30, 60, or 120 seconds, find an opponent, and type for rating.',
}

type Props = {
  searchParams: Promise<{ opponent?: string; duration?: string; match?: string; ranked?: string }>
}

export default async function DuelPage({ searchParams }: Props) {
  const { opponent, duration, match, ranked } = await searchParams
  const parsed = Number(duration)
  const timeLimit = [30, 60, 120].includes(parsed) ? parsed : 60
  const initialRanked = ranked !== '0'
  const requested = opponent?.trim()
  const normalized = requested?.toLowerCase()
  const isBot = normalized === 'bot'
  const isHumanMode = normalized === 'human' || normalized === 'random'
  const rawHandle = requested && !isBot && !isHumanMode ? requested : null
  let handle: string | null = null
  if (rawHandle) {
    try {
      handle = decodeURIComponent(rawHandle)
    } catch {
      handle = rawHandle
    }
  }
  const setup = await getDuelSetup(handle ?? undefined)
  const matchCode = match?.trim() || undefined

  return (
    <RankedDuel
      setup={setup}
      duration={timeLimit}
      initialMode={isBot && !matchCode ? 'bot' : 'human'}
      humanIntent={isHumanMode || Boolean(handle) || Boolean(matchCode)}
      challenging={handle ?? undefined}
      matchCode={matchCode}
      initialRanked={initialRanked}
    />
  )
}
