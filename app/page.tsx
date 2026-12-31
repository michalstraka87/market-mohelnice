export const dynamic = 'force-dynamic'

import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import ListingCard, { ListingCardSkeleton } from '@/components/listings/ListingCard'
import CategoryFilter from '@/components/listings/CategoryFilter'
import SearchBar from '@/components/listings/SearchBar'
import { Suspense } from 'react'
import type { ListingRow } from '@/lib/supabase/types'
import { sanitizeSearchQuery } from '@/lib/search'
import { applyPriceFilter, hasActiveListingFilters, parsePriceFilter } from '@/lib/price-filter'
import { isOldestListingSort, parseListingSort } from '@/lib/listing-sort'
import Link from 'next/link'
import { publicPageMetadata, SITE_DESCRIPTION, SITE_NAME } from '@/lib/seo'

export const metadata: Metadata = {
  ...publicPageMetadata({
    path: '/',
    description: SITE_DESCRIPTION,
  }),
  title: { absolute: SITE_NAME },
}

interface PageProps {
  searchParams: Promise<{ kategorie?: string; q?: string; cena?: string; razeni?: string }>
}

async function ListingsGrid({
  category,
  query,
  price,
  sort,
}: {
  category?: string
  query?: string
  price?: string
  sort: ReturnType<typeof parseListingSort>
}) {
  const supabase = await createClient()

  const nowIso = new Date().toISOString()
  const safeQuery = sanitizeSearchQuery(query)
  const filtersActive = hasActiveListingFilters({ kategorie: category, q: query, cena: price })

  const runQuery = (withBlockFlag: boolean) => {
    let req = supabase
      .from('listings')
      .select(withBlockFlag ? '*, users(full_name, city, is_blocked)' : '*, users(full_name, city)')
      .eq('is_active', true)
      .eq('is_sold', false)
      .gt('expires_at', nowIso)
      .order('created_at', { ascending: isOldestListingSort(sort) })
      .limit(48)

    if (category) req = req.eq('category', category)
    if (safeQuery) {
      req = req.or(`title.ilike.%${safeQuery}%,description.ilike.%${safeQuery}%`)
    }
    req = applyPriceFilter(req, price)
    return req
  }

  const primary = await runQuery(true)
  const result = primary.error ? await runQuery(false) : primary
  const listings = ((result.data ?? []) as Array<ListingRow & { users?: { full_name: string; city: string; is_blocked?: boolean } }>)
    .filter(l => !l.users?.is_blocked)
  const error = result.error

  if (error) {
    return (
      <p className="text-center text-primary py-12">
        Chyba při načítání inzerátů. Zkuste to znovu.
      </p>
    )
  }

  if (!listings || listings.length === 0) {
    return (
      <div className="text-center py-16 px-4">
        <p className="text-5xl mb-4">{filtersActive ? '🔎' : '📭'}</p>
        <p className="text-gray-700 text-lg font-medium">
          {filtersActive
            ? 'Těmto filtrům teď nic neodpovídá.'
            : 'Zatím tu nejsou žádné inzeráty.'}
        </p>
        <p className="text-gray-400 text-sm mt-2 max-w-md mx-auto">
          {filtersActive
            ? 'Zkus jinou kategorii, cenu nebo hledání. Filtry můžeš zrušit odkazem výše.'
            : 'Buď první, kdo sem něco nabídne sousedům.'}
        </p>
        <Link
          href="/pridat"
          className="brand-fill inline-flex mt-5 text-white text-sm font-medium px-4 py-2 rounded-full"
        >
          Přidat inzerát
        </Link>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {(listings as (ListingRow & { users?: { full_name: string; city: string } })[]).map((listing) => (
        <ListingCard key={listing.id} listing={listing} />
      ))}
    </div>
  )
}

function ListingsSkeletonGrid() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: 9 }).map((_, i) => (
        <ListingCardSkeleton key={i} />
      ))}
    </div>
  )
}

export default async function HomePage({ searchParams }: PageProps) {
  const params = await searchParams
  const category = params.kategorie
  const query    = params.q
  const price    = parsePriceFilter(params.cena)
  const sort     = parseListingSort(params.razeni)

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      {/* Hero */}
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Místní market pro Mohelnici a okolí
        </h1>
        <p className="text-gray-500">
          Nakupuj a prodávej od sousedů, bez poplatků a bez prostředníků
        </p>
      </div>

      <Suspense fallback={<div className="h-24 mb-6" />}>
        <SearchBar defaultValue={query} />
        <CategoryFilter activeCategory={category} activePrice={price} activeSort={sort} />
      </Suspense>

      <Suspense key={`${category}-${query}-${price}-${sort}`} fallback={<ListingsSkeletonGrid />}>
        <ListingsGrid category={category} query={query} price={price} sort={sort} />
      </Suspense>
    </div>
  )
}
