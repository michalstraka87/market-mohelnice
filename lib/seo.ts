import type { Metadata } from 'next'
import { SITE_URL } from '@/lib/constants'

export const SITE_NAME = 'Market Mohelnice'
export const SITE_DESCRIPTION =
  'Komunitní marketplace pro Mohelnici a okolí. Nabídni nebo najdi věci, služby a zboží od sousedů.'

export function absoluteUrl(path: string): string {
  if (!path || path === '/') return SITE_URL
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`
}

export function truncateMetaDescription(text: string, max = 160): string {
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (normalized.length <= max) return normalized
  return `${normalized.slice(0, max - 1).trimEnd()}…`
}

export function publicPageMetadata({
  path,
  title,
  description,
  image,
}: {
  path: string
  title?: string
  description?: string
  image?: string | null
}): Metadata {
  const url = absoluteUrl(path)

  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    alternates: {
      canonical: path,
    },
    openGraph: {
      ...(title ? { title } : {}),
      ...(description ? { description } : {}),
      url,
      siteName: SITE_NAME,
      locale: 'cs_CZ',
      type: 'website',
      ...(image ? { images: [{ url: image }] } : {}),
    },
  }
}
