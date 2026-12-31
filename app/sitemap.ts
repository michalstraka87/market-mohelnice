import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/constants'
import { createAnonClient } from '@/lib/supabase/anon'

export const revalidate = 3600

const STATIC_PATHS = [
  '/',
  '/o-nas',
  '/diskuze',
  '/aplikace',
  '/podminky',
  '/ochrana-udaju',
] as const

function staticEntries(): MetadataRoute.Sitemap {
  return STATIC_PATHS.map((path) => ({
    url: path === '/' ? SITE_URL : `${SITE_URL}${path}`,
    lastModified: new Date(),
    changeFrequency: path === '/' || path === '/diskuze' ? 'hourly' : 'weekly',
    priority: path === '/' ? 1 : 0.7,
  }))
}

type ListingSitemapRow = {
  id: string
  created_at: string
  users?: { is_blocked?: boolean } | { is_blocked?: boolean }[] | null
}

function sellerBlocked(users: ListingSitemapRow['users']): boolean {
  if (!users) return false
  if (Array.isArray(users)) return Boolean(users[0]?.is_blocked)
  return Boolean(users.is_blocked)
}

async function listingEntries(): Promise<MetadataRoute.Sitemap> {
  const supabase = createAnonClient()
  const nowIso = new Date().toISOString()

  const primary = await supabase
    .from('listings')
    .select('id, created_at, users(is_blocked)')
    .eq('is_active', true)
    .eq('is_sold', false)
    .gt('expires_at', nowIso)
    .order('created_at', { ascending: false })

  const fallback = primary.error
    ? await supabase
        .from('listings')
        .select('id, created_at')
        .eq('is_active', true)
        .eq('is_sold', false)
        .gt('expires_at', nowIso)
        .order('created_at', { ascending: false })
    : null

  const result = fallback ?? primary

  if (result.error) {
    throw result.error
  }

  return ((result.data ?? []) as unknown as ListingSitemapRow[])
    .filter((listing) => !sellerBlocked(listing.users))
    .map((listing) => ({
      url: `${SITE_URL}/inzerat/${listing.id}`,
      lastModified: listing.created_at,
      changeFrequency: 'daily' as const,
      priority: 0.8,
    }))
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = staticEntries()

  try {
    const listings = await listingEntries()
    return [...pages, ...listings]
  } catch {
    return pages
  }
}
