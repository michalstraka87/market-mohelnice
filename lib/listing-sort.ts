export const SORT_PARAM = 'razeni'

export const LISTING_SORTS = [
  { id: 'nejnovejsi', label: 'Nejnovější' },
  { id: 'nejstarsi', label: 'Nejstarší' },
] as const

export type ListingSortId = (typeof LISTING_SORTS)[number]['id']

export const DEFAULT_LISTING_SORT: ListingSortId = 'nejnovejsi'

const LISTING_SORT_IDS = new Set<string>(LISTING_SORTS.map(sort => sort.id))

/** Unknown or missing values fall back to newest listings first. */
export function parseListingSort(raw: string | undefined): ListingSortId {
  if (!raw) return DEFAULT_LISTING_SORT
  return LISTING_SORT_IDS.has(raw) ? (raw as ListingSortId) : DEFAULT_LISTING_SORT
}

export function isOldestListingSort(sort: ListingSortId): boolean {
  return sort === 'nejstarsi'
}
