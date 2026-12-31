import { NextRequest, NextResponse } from 'next/server'

function parseCoord(value: string | null, min: number, max: number): number | null {
  if (!value) return null
  const n = Number(value)
  if (!Number.isFinite(n) || n < min || n > max) return null
  return n
}

export async function GET(request: NextRequest) {
  const lat = parseCoord(request.nextUrl.searchParams.get('lat'), -90, 90)
  const lon = parseCoord(request.nextUrl.searchParams.get('lon'), -180, 180)

  if (lat === null || lon === null) {
    return NextResponse.json({ error: 'Invalid lat/lon' }, { status: 400 })
  }

  const url =
    `https://nominatim.openstreetmap.org/reverse` +
    `?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}&format=json&addressdetails=1`

  try {
    const res = await fetch(url, {
      headers: {
        'Accept-Language': 'cs',
        'User-Agent': 'MarketMohelnice/1.0 (community marketplace)',
      },
    })

    if (!res.ok) {
      return NextResponse.json({ error: 'Geocoding failed' }, { status: 502 })
    }

    const data = await res.json()
    return NextResponse.json(data)
  } catch {
    return NextResponse.json({ error: 'Geocoding failed' }, { status: 502 })
  }
}
