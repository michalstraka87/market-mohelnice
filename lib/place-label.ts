export type NominatimAddress = {
  road?: string
  pedestrian?: string
  square?: string
  house_number?: string
  city?: string
  town?: string
  village?: string
  municipality?: string
  hamlet?: string
}

export type NominatimPlace = {
  name?: string
  display_name?: string
  class?: string
  type?: string
  addresstype?: string
  address?: NominatimAddress
}

const SETTLEMENT_TYPES = new Set([
  'city',
  'town',
  'village',
  'municipality',
  'hamlet',
])

const STREET_ADDRESS_TYPES = new Set([
  'road',
  'residential',
  'living_street',
  'pedestrian',
  'unclassified',
  'service',
  'primary',
  'secondary',
  'tertiary',
  'trunk',
])

function clean(value: string | undefined): string {
  return value?.trim() ?? ''
}

function sameName(a: string, b: string): boolean {
  return a.localeCompare(b, 'cs', { sensitivity: 'accent' }) === 0
}

/** Town/city first so neighborhood villages such as Podolí-východ are ignored. */
export function settlementFromAddress(address: NominatimAddress | undefined): string {
  if (!address) return ''
  return (
    clean(address.town) ||
    clean(address.city) ||
    clean(address.village) ||
    clean(address.municipality) ||
    clean(address.hamlet)
  )
}

function streetFromAddress(address: NominatimAddress | undefined): string {
  if (!address) return ''
  return clean(address.road) || clean(address.pedestrian) || clean(address.square)
}

function firstDisplayPart(place: NominatimPlace): string {
  return clean(place.display_name).split(',')[0]?.trim() ?? ''
}

function isSettlementPlace(place: NominatimPlace, settlement: string): boolean {
  const addresstype = clean(place.addresstype)
  if (SETTLEMENT_TYPES.has(addresstype)) return true
  if (place.class === 'place' && SETTLEMENT_TYPES.has(clean(place.type))) return true

  const name = clean(place.name)
  return (
    place.class === 'boundary' &&
    place.type === 'administrative' &&
    Boolean(settlement) &&
    Boolean(name) &&
    sameName(name, settlement)
  )
}

function isHousePlace(place: NominatimPlace): boolean {
  if (place.type === 'house') return true
  const houseNumber = clean(place.address?.house_number)
  if (!houseNumber) return false
  const name = clean(place.name)
  return !name || sameName(name, houseNumber)
}

function isStreetPlace(place: NominatimPlace): boolean {
  return place.class === 'highway' || STREET_ADDRESS_TYPES.has(clean(place.addresstype))
}

function withSettlement(primary: string, settlement: string): string {
  if (!primary) return settlement
  if (!settlement || sameName(primary, settlement)) return primary
  return `${primary}, ${settlement}`
}

/**
 * Short handover label:
 * - town/village itself → "Mírov"
 * - street → "Olomoucká, Mohelnice" or "Jiřího z Poděbrad 2, Mohelnice"
 * - named POI → "Lidl, Mohelnice"
 */
export function formatPlaceLabel(place: NominatimPlace): string {
  const address = place.address ?? {}
  const settlement = settlementFromAddress(address)
  const name = clean(place.name)
  const fallbackName = name || firstDisplayPart(place)
  const street = streetFromAddress(address)
  const houseNumber = clean(address.house_number)

  if (isSettlementPlace(place, settlement)) {
    return fallbackName || settlement
  }

  const namedPoi =
    Boolean(name) &&
    !isStreetPlace(place) &&
    !isHousePlace(place) &&
    (!street || !sameName(name, street))

  if (namedPoi) {
    return withSettlement(name, settlement)
  }

  if (street) {
    const streetPart = houseNumber ? `${street} ${houseNumber}` : street
    return withSettlement(streetPart, settlement)
  }

  return withSettlement(fallbackName, settlement)
}
