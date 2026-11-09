import { ResultCoach } from '@/components/result-coach'

type Props = {
  searchParams: Promise<{ guest?: string }>
}

export default async function ResultPage({ searchParams }: Props) {
  const { guest } = await searchParams
  return <ResultCoach guest={guest === '1' || guest === 'true'} />
}
