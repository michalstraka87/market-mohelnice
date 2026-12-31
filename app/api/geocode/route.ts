import { NextRequest, NextResponse } from 'next/server'
import {
  isInsideMohelniceViewbox,
  MOHELNICE_VIEWBOX_PARAM,
} from '@/lib/mohelnice'

const MAX_QUERY_LENGTH = 200
const RESULT_LIMIT = 6
const NOMINATIM_HEADERS = {
  'Accept-Language': 'cs',
  'User-Agent': 'MarketMohelnice/1.0 (community marketplace)',
}

type NominatimAddress = {
  city?: string
  town?: string
  village?: string
  municipality?: string
}

type NominatimResult = {
  place_id?: number
  display_name?: string
  lat?: string
  lon?: string
  address?: NominatimAddress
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

function placeName(result: NominatimResult): string {
  return (result.display_name ?? '').split(',')[0]?.trim().toLowerCase() ?? ''
}

function dedupeKeys(result: NominatimResult): string[] {
  const lat = Number(result.lat).toFixed(3)
  const lon = Number(result.lon).toFixed(3)
  const name = placeName(result)
  const keys = [`geo:${name}|${lat}|${lon}`]
  if (result.place_id != null) keys.push(`id:${result.place_id}`)
  return keys
}

async function nominatimSearch(query: string): Promise<NominatimResult[]> {
  const url =
    `https://nominatim.openstreetmap.org/search` +
    `?q=${encodeURIComponent(query)}` +
    `&format=json&limit=${RESULT_LIMIT}&countrycodes=cz` +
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
    const keys = dedupeKeys(result)
    if (keys.some(key => seen.has(key))) continue
    keys.forEach(key => seen.add(key))
    merged.push(result)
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
