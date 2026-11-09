import { RankedDuel } from '@/components/ranked-duel'
import { getDuelSetup } from '@/lib/mock-api'

type Props = {
  searchParams: Promise<{ opponent?: string; duration?: string }>
}

export default async function DuelPage({ searchParams }: Props) {
  const { opponent, duration } = await searchParams
  const setup = await getDuelSetup(opponent === 'bot' ? 'bot' : 'human')
  const parsed = Number(duration)
  const timeLimit = [30, 60, 120].includes(parsed) ? parsed : 60

  return <RankedDuel setup={setup} duration={timeLimit} />
}
