const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
const ALLOWED_EXT = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif'])

export const LISTING_PHOTO_MAX_BYTES = 10 * 1024 * 1024
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024
export const LISTING_PHOTO_MAX_COUNT = 8

export function isAllowedImage(file: File, maxBytes: number): boolean {
  if (!ALLOWED_MIME.has(file.type)) return false
  if (file.size <= 0 || file.size > maxBytes) return false
  return true
}

export function safeImageExtension(file: File): string | null {
  const fromName = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (ALLOWED_EXT.has(fromName)) {
    return fromName === 'jpeg' ? 'jpg' : fromName
  }

  switch (file.type) {
    case 'image/jpeg':
      return 'jpg'
    case 'image/png':
      return 'png'
    case 'image/webp':
      return 'webp'
    case 'image/gif':
      return 'gif'
    default:
      return null
  }
}
