export const PRICE_FILTER_PARAM = 'cena'

export const PRICE_FILTERS = [
  { id: 'zdarma', label: 'Zdarma 🎁' },
  { id: 'penize', label: 'Za peníze' },
  { id: 'cokolada', label: 'Čokoláda 🍫' },
  { id: 'kava', label: 'Káva ☕' },
  { id: 'ovoce', label: 'Ovoce 🍎' },
  { id: 'buchta', label: 'Buchta 🍰' },
  { id: 'jina', label: 'Jiná symbolická' },
] as const

export type PriceFilterId = (typeof PRICE_FILTERS)[number]['id']

const SYMBOLIC_PRESET_KEYWORDS: Record<string, readonly string[]> = {
  cokolada: ['čokolád', 'cokolad'],
  // Stem káv matches káva/kávy. Unaccented forms stay specific so kavárna is not a hit.
  kava: ['káv', 'kava', 'kavy', 'kavu', 'kave'],
  ovoce: ['ovoc'],
  buchta: ['buchet', 'buchta', 'buchty'],
}

const PRICE_FILTER_IDS = new Set<string>(PRICE_FILTERS.map(filter => filter.id))

export function parsePriceFilter(raw: string | undefined): PriceFilterId | undefined {
  if (!raw) return undefined
  return PRICE_FILTER_IDS.has(raw) ? (raw as PriceFilterId) : undefined
}

export function hasActiveListingFilters(params: {
  kategorie?: string
  q?: string
  cena?: string
}): boolean {
  return Boolean(params.kategorie || params.q || parsePriceFilter(params.cena))
}

type PriceQuery<T> = {
  eq: (column: string, value: string) => T
  in: (column: string, values: readonly string[]) => T
  or: (filters: string) => T
}

function ilikeAny(column: string, keywords: readonly string[]): string {
  return keywords.map(keyword => `${column}.ilike.%${keyword}%`).join(',')
}

function notIlikeAll(column: string, keywords: readonly string[]): string {
  return keywords.map(keyword => `${column}.not.ilike.%${keyword}%`).join(',')
}

function allPresetKeywords(): string[] {
  return Object.values(SYMBOLIC_PRESET_KEYWORDS).flatMap(keywords => [...keywords])
}

/** Apply the home page price chip to a listings query. */
export function applyPriceFilter<T extends PriceQuery<T>>(req: T, cena: string | undefined): T {
  const filter = parsePriceFilter(cena)
  if (!filter) return req

  if (filter === 'zdarma') return req.eq('price_type', 'free')
  if (filter === 'penize') return req.in('price_type', ['fixed', 'negotiable'])
  if (filter === 'jina') {
    return req
      .eq('price_type', 'symbolic')
      .or(`price_text.is.null,price_text.eq.,and(${notIlikeAll('price_text', allPresetKeywords())})`)
  }

  const keywords = SYMBOLIC_PRESET_KEYWORDS[filter]
  if (!keywords) return req
  return req.eq('price_type', 'symbolic').or(ilikeAny('price_text', keywords))
}
