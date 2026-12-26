import { createServerClient } from '@supabase/ssr'
import { type NextRequest, NextResponse } from 'next/server'

import { safeNextPath } from '../safe-redirect'
import { publicOrigin } from '../site'
import { isSupabaseConfigured, supabaseConfig } from './config'

export async function updateSupabaseSession(request: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.next()

  let response = NextResponse.next({ request })
  const { url, anonKey } = supabaseConfig()

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      },
    },
  })

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const path = request.nextUrl.pathname
  const isAdmin = path === '/admin' || path.startsWith('/admin/')
  const isAuth = path === '/login' || path === '/register'
  const isSuspendedPage = path === '/suspended'
  const opponent = request.nextUrl.searchParams.get('opponent')?.toLowerCase()
  const isHumanDuel = path === '/play/duel' && Boolean(opponent && opponent !== 'bot')
  const isAccountOnly =
    path === '/play/rooms' ||
    path.startsWith('/play/rooms/') ||
    path === '/play/battle-royale' ||
    isHumanDuel
  const origin = publicOrigin(request)

  if (isAccountOnly && !user) {
    const redirect = new URL('/login', origin)
    redirect.searchParams.set('next', `${path}${request.nextUrl.search}`)
    return NextResponse.redirect(redirect)
  }

  let profile: { role?: string; status?: string } | null = null
  if (user) {
    const { data } = await supabase.from('profiles').select('role, status').eq('id', user.id).maybeSingle()
    profile = (data as { role?: string; status?: string } | null) ?? null
  }

  if (user && profile?.status === 'suspended' && !isSuspendedPage) {
    return NextResponse.redirect(new URL('/suspended', origin))
  }

  const isMaintenancePage = path === '/maintenance'
  const isStaff = profile?.role === 'owner' || profile?.role === 'admin'
  const { data: settingsData } = await supabase.rpc('get_game_settings')
  const settings = (settingsData ?? {}) as {
    maintenanceMode?: boolean
    maintenanceMessage?: string
    flags?: Record<string, boolean>
  }

  if (
    settingsData &&
    settings.maintenanceMode &&
    !isMaintenancePage &&
    !isSuspendedPage &&
    !isAuth &&
    !isStaff
  ) {
    const redirect = new URL('/maintenance', origin)
    return NextResponse.redirect(redirect)
  }

  const flagForPath = (): string | null => {
    if (path.includes('opengraph-image') || path.endsWith('/result')) return null
    if (path === '/play/battle-royale' || path.startsWith('/play/battle-royale/')) return 'arena'
    if (path === '/play/rooms' || path.startsWith('/play/rooms/')) return 'rooms'
    if (path === '/play/duel') return 'duel'
    if (path === '/play/daily' || path.startsWith('/play/daily/')) return 'daily'
    if (path === '/play/tournaments' || path.startsWith('/play/tournaments/')) return 'tournaments'
    if (path === '/play/free-play' || path.startsWith('/play/free-play/')) return 'practice'
    if (path === '/store') return 'store'
    if (path === '/blog' || path.startsWith('/blog/')) return 'blog'
    return null
  }
  const flag = flagForPath()
  if (settingsData && flag && settings.flags && settings.flags[flag] === false && !isStaff) {
    const redirect = new URL('/play', origin)
    redirect.searchParams.set('disabled', flag)
    return NextResponse.redirect(redirect)
  }

  if (isAdmin) {
    if (!user) {
      const redirect = new URL('/login', origin)
      redirect.searchParams.set('next', `${path}${request.nextUrl.search}`)
      return NextResponse.redirect(redirect)
    }

    if (!profile || (profile.role !== 'owner' && profile.role !== 'admin')) {
      return NextResponse.redirect(new URL('/play?denied=admin', origin))
    }
  }

  if (isAuth && user) {
    const nextParam = safeNextPath(request.nextUrl.searchParams.get('next'))
    return NextResponse.redirect(new URL(nextParam, origin))
  }

  return response
}
