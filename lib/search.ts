/** Strip characters that would break PostgREST `or()` / `ilike` filters. */
export function sanitizeSearchQuery(raw: string | undefined): string {
  if (!raw) return ''
  return raw
    .replace(/[%_,.()"'\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
}

export function listingExpiryIso(from = new Date()): string {
  const expires = new Date(from)
  expires.setDate(expires.getDate() + 30)
  return expires.toISOString()
}

export function isListingExpired(expiresAt: string | null | undefined): boolean {
  if (!expiresAt) return false
  return new Date(expiresAt).getTime() <= Date.now()
}
