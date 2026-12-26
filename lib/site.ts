export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://keystorm.isamchajia.dev'
export const SITE_NAME = 'Keystorm'
export const SITE_TAGLINE = 'Typing is a sport.'

const INTERNAL_HOST = /^(0\.0\.0\.0|127\.0\.0\.1|localhost)(?::\d+)?$/i

export function publicOrigin(request: Request): string {
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim()
  if (forwardedHost && !INTERNAL_HOST.test(forwardedHost)) {
    const proto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim()
    return `${proto === 'http' ? 'http' : 'https'}://${forwardedHost}`
  }
  if (process.env.NODE_ENV === 'development') return new URL(request.url).origin
  return SITE_URL.replace(/\/+$/, '')
}
