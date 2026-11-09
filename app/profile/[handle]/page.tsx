import { Profile } from '@/components/profile'
import { getProfile } from '@/lib/mock-api'

type Props = {
  params: Promise<{ handle: string }>
}

export default async function ProfilePage({ params }: Props) {
  const { handle } = await params
  const data = await getProfile(decodeURIComponent(handle))
  return <Profile data={data} />
}
