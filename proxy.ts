import type { NextRequest } from 'next/server'

import { updateSupabaseSession } from '@/lib/supabase/middleware'

export async function proxy(request: NextRequest) {
  return updateSupabaseSession(request)
}

export const config = {
  matcher: [
    '/',
    '/admin/:path*',
    '/login',
    '/register',
    '/play',
    '/play/:path*',
    '/store',
    '/leaderboard',
    '/blog',
    '/blog/:path*',
    '/suspended',
    '/maintenance',
  ],
}
