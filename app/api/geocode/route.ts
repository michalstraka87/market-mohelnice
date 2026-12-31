import { NextRequest, NextResponse } from 'next/server'
import {
  isInsideMohelniceViewbox,
  MOHELNICE_VIEWBOX_PARAM,
} from '@/lib/mohelnice'
import {
  formatPlaceLabel,
  type NominatimAddress,
  type NominatimPlace,
} from '@/lib/place-label'

const MAX_QUERY_LENGTH = 200
const RESULT_LIMIT = 6
const NOMINATIM_LIMIT = 12
const NOMINATIM_HEADERS = {
  'Accept-Language': 'cs',
  'User-Agent': 'MarketMohelnice/1.0 (community marketplace)',
}

type NominatimResult = NominatimPlace & {
  place_id?: number
  lat?: string
  lon?: string
  address?: NominatimAddress
  label?: string
}

function mentionsMohelnice(query: string): boolean {
  return /mohelnice/i.test(query)
}

function isMohelnicePlace(result: NominatimResult): boolean {
  const address = result.address ?? {}
  const parts = [
    address.city,
    address.town,
    address.village,
    address.municipality,
    result.display_name,
  ]
  return parts.some(part => typeof part === 'string' && /(?:^|,\s*)Mohelnice(?:,|$)/i.test(part))
}

function inRegion(result: NominatimResult): boolean {
  return isInsideMohelniceViewbox(Number(result.lat), Number(result.lon))
}

function withLabel(result: NominatimResult): NominatimResult {
  return { ...result, label: formatPlaceLabel(result) }
}

async function nominatimSearch(query: string): Promise<NominatimResult[]> {
  const url =
    `https://nominatim.openstreetmap.org/search` +
    `?q=${encodeURIComponent(query)}` +
    `&format=json&limit=${NOMINATIM_LIMIT}&countrycodes=cz` +
    `&viewbox=${MOHELNICE_VIEWBOX_PARAM}&bounded=1&addressdetails=1`

  const res = await fetch(url, {
    headers: NOMINATIM_HEADERS,
    next: { revalidate: 60 },
  })

  if (!res.ok) return []

  const data = await res.json()
  return Array.isArray(data) ? data as NominatimResult[] : []
}

function mergeResults(primary: NominatimResult[], secondary: NominatimResult[]): NominatimResult[] {
  const seen = new Set<string>()
  const merged: NominatimResult[] = []

  for (const result of [...primary, ...secondary]) {
    if (!result.display_name || !inRegion(result)) continue
    const labeled = withLabel(result)
    const label = labeled.label?.trim() ?? ''
    if (!label) continue
    const key = label.toLocaleLowerCase('cs')
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(labeled)
  }

  merged.sort((a, b) => Number(isMohelnicePlace(b)) - Number(isMohelnicePlace(a)))
  return merged.slice(0, RESULT_LIMIT)
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q')?.trim() ?? ''
  if (q.length < 2) {
    return NextResponse.json([], { status: 200 })
  }
  if (q.length > MAX_QUERY_LENGTH) {
    return NextResponse.json({ error: 'Query too long' }, { status: 400 })
  }

  try {
    // Bounded "Olomoucká" misses Mohelnice's street; "<q>, Mohelnice" finds it.
    const localQuery = mentionsMohelnice(q) ? q : `${q}, Mohelnice`
    const localResults = await nominatimSearch(localQuery)
    const uniqueLocal = mergeResults(localResults, [])

    // "<q>, Mohelnice" misses surrounding towns such as Zábřeh, so fill from
    // the bounded regional query. Skip the extra Nominatim call when the first
    // query already searched q, or already returned a full page of hits.
    const needsRegional = localQuery !== q && uniqueLocal.length < RESULT_LIMIT
    const regionalResults = needsRegional ? await nominatimSearch(q) : []

    return NextResponse.json(mergeResults(localResults, regionalResults))
  } catch {
    return NextResponse.json([], { status: 200 })
  }
}
