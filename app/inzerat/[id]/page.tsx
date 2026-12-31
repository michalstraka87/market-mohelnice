import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import type { Metadata } from 'next'
import { categoryLabel } from '@/lib/constants'
import ContactButton from './ContactButton'
import PhotoGallery from './PhotoGallery'
import ListingMap from './ListingMap'
import RatingForm from './RatingForm'
import ReportButton from '@/components/ReportButton'
import type { ListingWithUser } from '@/lib/supabase/types'
import { isListingExpired } from '@/lib/search'
import { publicPageMetadata, SITE_DESCRIPTION, SITE_NAME, truncateMetaDescription } from '@/lib/seo'
import { listingHasVisiblePhone, listingShowPhone } from '@/lib/messaging'

interface PageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  const path = `/inzerat/${id}`

  try {
    const supabase = await createClient()
    const { data: listing } = await supabase
      .from('listings')
      .select('title, description, photos, expires_at, is_active, users(is_blocked)')
      .eq('id', id)
      .single()

    if (!listing) {
      return {
        ...publicPageMetadata({ path, title: `Inzerát | ${SITE_NAME}` }),
        robots: { index: false, follow: false },
      }
    }

    const seller = listing.users as { is_blocked?: boolean } | { is_blocked?: boolean }[] | null
    const blocked = Array.isArray(seller) ? Boolean(seller[0]?.is_blocked) : Boolean(seller?.is_blocked)
    const unavailable = !listing.is_active || isListingExpired(listing.expires_at) || blocked
    const title = `${listing.title} | ${SITE_NAME}`
    const description = listing.description
      ? truncateMetaDescription(listing.description)
      : SITE_DESCRIPTION
    const image = listing.photos?.[0] ?? null

    return {
      ...publicPageMetadata({ path, title, description, image }),
      title: { absolute: title },
      ...(unavailable ? { robots: { index: false, follow: false } } : {}),
    }
  } catch {
    return publicPageMetadata({
      path,
      title: `Inzerát | ${SITE_NAME}`,
      description: SITE_DESCRIPTION,
    })
  }
}

function StarRating({ avg, count }: { avg: number; count: number }) {
  return (
    <div className="flex items-center gap-1.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <span
          key={star}
          className={`text-lg ${star <= Math.round(avg) ? 'text-yellow-400' : 'text-gray-200'}`}
        >
          ★
        </span>
      ))}
      <span className="text-sm text-gray-500 ml-1">
        {count > 0 ? `${avg.toFixed(1)} (${count} hodnocení)` : 'Zatím nehodnoceno'}
      </span>
    </div>
  )
}

function formatPrice(listing: ListingWithUser): { label: string; color: string } {
  switch (listing.price_type) {
    case 'free':
      return { label: 'Zdarma 🎁', color: 'text-green-600' }
    case 'negotiable':
      return { label: 'Dohodou', color: 'text-gray-700' }
    case 'symbolic':
      return { label: listing.price_text || 'Symbolická cena', color: 'text-blue-600' }
    case 'fixed':
      return {
        label: listing.price_amount
          ? `${listing.price_amount.toLocaleString('cs-CZ')} Kč`
          : 'Cena neuvedena',
        color: 'text-gray-900',
      }
    default:
      return { label: '', color: '' }
  }
}

export default async function ListingDetailPage({ params }: PageProps) {
  const { id } = await params
  const supabase = await createClient()

  const listingSelect = '*, users(id, full_name, avatar_url, rating_avg, rating_count, city, is_verified, is_blocked)'
  let { data: listing } = await supabase
    .from('listings')
    .select(listingSelect)
    .eq('id', id)
    .single()

  if (!listing) {
    const fallback = await supabase
      .from('listings')
      .select('*, users(id, full_name, avatar_url, rating_avg, rating_count, city, is_verified)')
      .eq('id', id)
      .single()
    listing = fallback.data as typeof listing
  }

  if (!listing) notFound()

  const l = listing as ListingWithUser
  const { data: { user } } = await supabase.auth.getUser()
  const isOwner = user?.id === l.user_id
  const expired = isListingExpired(l.expires_at)

  if ((expired || l.users?.is_blocked) && !isOwner) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <p className="text-gray-500">Tento inzerát už není veřejně dostupný.</p>
        <Link href="/" className="inline-block mt-4 text-sm font-medium" style={{ color: '#DA251D' }}>
          ← Zpět na marketplace
        </Link>
      </div>
    )
  }

  const showPhone = listingShowPhone(l.show_phone)
  const hasVisiblePhone = !isOwner && showPhone
    ? await listingHasVisiblePhone(supabase, l.id)
    : false

  const price = formatPrice(l)
  const seller = l.users
  const placeName = l.transfer_location || l.users?.city || 'Mohelnice'
  const hasMap = Boolean(l.location_lat && l.location_lng)

  const createdDate = new Date(l.created_at).toLocaleDateString('cs-CZ', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      {/* Breadcrumb */}
      <nav className="text-sm text-gray-400 mb-4 flex items-center gap-1">
        <Link href="/" className="hover:text-gray-600">Marketplace</Link>
        <span>/</span>
        <span className="text-gray-600">{categoryLabel(l.category)}</span>
        <span>/</span>
        <span className="text-gray-900 font-medium truncate max-w-[200px]">{l.title}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Levý sloupec: fotky + popis */}
        <div className="lg:col-span-2 space-y-4">
          {/* Galerie fotek */}
          <PhotoGallery photos={l.photos} title={l.title} />

          {/* Název a cena */}
          <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-start justify-between gap-4 mb-3">
              <h1 className="text-2xl font-bold text-gray-900 leading-tight">{l.title}</h1>
              <div className="flex gap-2 flex-shrink-0">
                {expired && (
                  <span className="bg-yellow-100 text-yellow-700 text-sm font-medium px-3 py-1 rounded-full">
                    Vypršel
                  </span>
                )}
                {l.is_sold && (
                  <span className="bg-gray-100 text-gray-600 text-sm font-medium px-3 py-1 rounded-full">
                    Prodáno
                  </span>
                )}
              </div>
            </div>

            <p className={`text-3xl font-bold mb-4 ${price.color}`}>{price.label}</p>

            <div className="flex items-center justify-between gap-3 text-sm text-gray-400 border-t pt-3">
              <span className="min-w-0">📅 {createdDate}</span>
              <span className="shrink-0 whitespace-nowrap bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                {categoryLabel(l.category)}
              </span>
            </div>
          </div>

          {/* Popis */}
          <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
            <h2 className="font-semibold text-gray-900 mb-3">Popis</h2>
            <p className="text-gray-600 whitespace-pre-wrap leading-relaxed text-sm">
              {l.description}
            </p>
          </div>

          {/* Místo předání */}
          <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
            <h2 className={`font-semibold text-gray-900 ${hasMap ? 'mb-3' : ''}`}>
              📍 Místo předání
            </h2>
            {hasMap ? (
              <ListingMap
                lat={Number(l.location_lat)}
                lng={Number(l.location_lng)}
                name={placeName}
              />
            ) : (
              <p className="text-sm text-gray-500 mt-1">{placeName}</p>
            )}
          </div>
        </div>

        {/* Pravý sloupec: prodávající + kontakt */}
        <div className="space-y-4">
          {/* Karta prodávajícího */}
          <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
            <h2 className="font-semibold text-gray-900 mb-4">Prodávající</h2>
            <div className="flex items-center gap-3 mb-4">
              {seller?.avatar_url ? (
                <Image
                  src={seller.avatar_url}
                  alt={seller.full_name}
                  width={48}
                  height={48}
                  className="rounded-full object-cover"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center text-xl">
                  👤
                </div>
              )}
              <div>
                <p className="font-medium text-gray-900">{seller?.full_name}</p>
                <p className="text-sm text-gray-400">{seller?.city}</p>
              </div>
            </div>

            <StarRating
              avg={seller?.rating_avg || 0}
              count={seller?.rating_count || 0}
            />

            {seller?.is_verified && (
              <div className="mt-2 flex items-center gap-1 text-sm text-green-600">
                <span>✓</span>
                <span>Ověřený uživatel</span>
              </div>
            )}
          </div>

          {isOwner && (
            <Link
              href={`/inzerat/${l.id}/upravit`}
              className="block w-full text-center border border-gray-200 text-gray-800 font-medium py-3 px-4 rounded-xl hover:bg-gray-50"
            >
              Upravit inzerát
            </Link>
          )}

          {/* Kontaktní tlačítko */}
          <ContactButton
            listingTitle={l.title}
            listingId={l.id}
            sellerId={l.user_id}
            isOwner={isOwner}
            showPhone={l.show_phone}
            hasVisiblePhone={hasVisiblePhone}
          />

          {seller?.id && (
            <RatingForm sellerId={seller.id} listingId={l.id} />
          )}

          <ReportButton
            targetType="listing"
            targetId={l.id}
            redirectPath={`/inzerat/${l.id}`}
          />

          {/* Varování bezpečnost */}
          <div className="bg-amber-50 border border-amber-100 rounded-xl p-4">
            <p className="text-xs text-amber-700 leading-relaxed">
              <strong>Bezpečný obchod:</strong> Vždy se setkejte osobně na veřejném místě.
              Nikdy neposílejte peníze předem neznámým osobám.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
