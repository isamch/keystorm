const FALLBACK = '/play'
const BASE = 'https://keystorm.local'

/**
 * Accept only same-origin, root-relative paths. Rejects protocol-relative
 * values such as `//evil.com`, backslash tricks such as `/\evil.com`, and
 * encoded backslashes that some URL parsers normalize into `//`.
 */
export function safeNextPath(value: string | null | undefined, fallback = FALLBACK): string {
  if (!value) return fallback
  const raw = value.trim()
  if (!raw.startsWith('/')) return fallback
  if (raw.startsWith('//')) return fallback
  if (raw.includes('\\') || raw.includes('\u0000')) return fallback
  if (/^\/%5c/i.test(raw)) return fallback

  try {
    const url = new URL(raw, BASE)
    if (url.origin !== BASE) return fallback
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return fallback
  }
}
