import { SITE_URL } from '@/lib/constants'

/**
 * Allow only same-origin relative paths. Blocks open redirects such as
 * `https://evil.example`, `//evil.example`, and `/\\evil.example`.
 */
export function safeInternalPath(value: string | null | undefined, fallback = '/'): string {
  if (!value) return fallback

  const trimmed = value.trim()
  if (!trimmed.startsWith('/')) return fallback
  if (trimmed.startsWith('//')) return fallback
  if (trimmed.includes('\\')) return fallback
  if (trimmed.includes('://')) return fallback

  try {
    const url = new URL(trimmed, SITE_URL)
    if (url.origin !== new URL(SITE_URL).origin) return fallback
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return fallback
  }
}
