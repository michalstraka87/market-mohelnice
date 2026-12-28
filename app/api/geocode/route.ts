import { NextRequest, NextResponse } from 'next/server'

const MAX_QUERY_LENGTH = 200

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q')?.trim() ?? ''
  if (q.length < 2) {
    return NextResponse.json([], { status: 200 })
  }
  if (q.length > MAX_QUERY_LENGTH) {
    return NextResponse.json({ error: 'Query too long' }, { status: 400 })
  }

  const url =
    `https://nominatim.openstreetmap.org/search` +
    `?q=${encodeURIComponent(q)}&format=json&limit=5&countrycodes=cz`

  try {
    const res = await fetch(url, {
      headers: {
        'Accept-Language': 'cs',
        'User-Agent': 'MarketMohelnice/1.0 (community marketplace)',
      },
      next: { revalidate: 60 },
    })

    if (!res.ok) {
      return NextResponse.json([], { status: 200 })
    }

    const data = await res.json()
    return NextResponse.json(data)
  } catch {
    return NextResponse.json([], { status: 200 })
  }
}
