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
    const url = new URL(trimmed, 'https://marketmohelnice.cz')
    if (url.origin !== 'https://marketmohelnice.cz') return fallback
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return fallback
  }
}
