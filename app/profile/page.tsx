import { redirect } from 'next/navigation'

import { getSupabaseServerClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'

export default async function ProfileIndexPage() {
  if (!isSupabaseConfigured()) redirect('/profile/isam')

  const supabase = await getSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/login?next=/profile')

  const { data } = await supabase.from('profiles').select('handle').eq('id', user.id).maybeSingle()
  const handle = (data as { handle?: string } | null)?.handle

  redirect(handle ? `/profile/${encodeURIComponent(handle)}` : '/login?next=/profile')
}
