const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
const ALLOWED_EXT = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif'])

const INPUT_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'image/heic-sequence',
  'image/heif-sequence',
])
const INPUT_EXT = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif'])

export const LISTING_PHOTO_MAX_INPUT_BYTES = 25 * 1024 * 1024
export const AVATAR_MAX_INPUT_BYTES = 25 * 1024 * 1024
export const LISTING_PHOTO_MAX_BYTES = 2 * 1024 * 1024
export const AVATAR_MAX_BYTES = 1 * 1024 * 1024
export const LISTING_PHOTO_MAX_COUNT = 8

export const IMAGE_INPUT_ACCEPT =
  'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.heic,.heif,.jpg,.jpeg,.png,.webp,.gif'

export function fileExtension(file: File): string {
  return file.name.split('.').pop()?.toLowerCase() ?? ''
}

export function isHeicLike(file: File): boolean {
  const mime = file.type.toLowerCase()
  const ext = fileExtension(file)
  return (
    mime === 'image/heic' ||
    mime === 'image/heif' ||
    mime === 'image/heic-sequence' ||
    mime === 'image/heif-sequence' ||
    ext === 'heic' ||
    ext === 'heif'
  )
}

export function isAllowedImageInput(file: File, maxBytes: number): boolean {
  if (file.size <= 0 || file.size > maxBytes) return false

  const mime = file.type.toLowerCase()
  if (mime && INPUT_MIME.has(mime)) return true

  const ext = fileExtension(file)
  if (INPUT_EXT.has(ext)) return true

  // Some phones omit MIME type and extension. Decode later will confirm.
  if (!mime && !ext) return true
  if (mime.startsWith('image/') && !mime.includes('svg')) return true

  return false
}

export function isAllowedImage(file: File, maxBytes: number): boolean {
  if (!ALLOWED_MIME.has(file.type)) return false
  if (file.size <= 0 || file.size > maxBytes) return false
  return true
}

export function safeImageExtension(file: File): string | null {
  const fromName = fileExtension(file)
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

export function imageContentType(file: File): string | null {
  if (ALLOWED_MIME.has(file.type)) return file.type
  const ext = safeImageExtension(file)
  switch (ext) {
    case 'jpg':
      return 'image/jpeg'
    case 'png':
      return 'image/png'
    case 'webp':
      return 'image/webp'
    case 'gif':
      return 'image/gif'
    default:
      return null
  }
}
