import type { Metadata } from 'next'

import { RankedDuel } from '@/components/ranked-duel'
import { getDuelSetup } from '@/lib/mock-api'

export const metadata: Metadata = {
  title: 'Ranked Duel — Keystorm',
  description: 'One text, one clock. Pick 30, 60, or 120 seconds, find an opponent, and type for rating.',
}

type Props = {
  searchParams: Promise<{ opponent?: string; duration?: string }>
}

export default async function DuelPage({ searchParams }: Props) {
  const { opponent, duration } = await searchParams
  const parsed = Number(duration)
  const timeLimit = [30, 60, 120].includes(parsed) ? parsed : 60
  const requested = opponent?.trim()
  const normalized = requested?.toLowerCase()
  const isBot = normalized === 'bot'
  const isHumanMode = normalized === 'human' || normalized === 'random'
  const handle = requested && !isBot && !isHumanMode ? decodeURIComponent(requested) : null
  const setup = await getDuelSetup(handle ?? undefined)

  return (
    <RankedDuel
      setup={setup}
      duration={timeLimit}
      initialMode={isBot ? 'bot' : 'human'}
      humanIntent={isHumanMode || Boolean(handle)}
      challenging={handle ?? undefined}
    />
  )
}
