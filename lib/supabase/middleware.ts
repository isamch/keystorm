import { createServerClient } from '@supabase/ssr'
import { type NextRequest, NextResponse } from 'next/server'

import { safeNextPath } from '../safe-redirect'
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
  const opponent = request.nextUrl.searchParams.get('opponent')?.toLowerCase()
  const isHumanDuel = path === '/play/duel' && Boolean(opponent && opponent !== 'bot')
  const isAccountOnly =
    path === '/play/rooms' ||
    path.startsWith('/play/rooms/') ||
    path === '/play/battle-royale' ||
    isHumanDuel

  if (isAccountOnly && !user) {
    const redirect = request.nextUrl.clone()
    redirect.pathname = '/login'
    redirect.search = ''
    redirect.searchParams.set('next', `${path}${request.nextUrl.search}`)
    return NextResponse.redirect(redirect)
  }

  if (isAdmin) {
    if (!user) {
      const redirect = request.nextUrl.clone()
      redirect.pathname = '/login'
      redirect.search = ''
      redirect.searchParams.set('next', `${path}${request.nextUrl.search}`)
      return NextResponse.redirect(redirect)
    }

    const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
    if (!profile || (profile.role !== 'owner' && profile.role !== 'admin')) {
      const redirect = request.nextUrl.clone()
      redirect.pathname = '/play'
      redirect.search = '?denied=admin'
      return NextResponse.redirect(redirect)
    }
  }

  if (isAuth && user) {
    const nextParam = safeNextPath(request.nextUrl.searchParams.get('next'))
    const redirect = request.nextUrl.clone()
    const parsed = new URL(nextParam, request.nextUrl.origin)
    redirect.pathname = parsed.pathname
    redirect.search = parsed.search
    redirect.hash = parsed.hash
    return NextResponse.redirect(redirect)
  }

  return response
}
