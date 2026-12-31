export const MOHELNICE = {
  lat: 49.7748,
  lng: 16.9198,
  name: 'Mohelnice',
} as const

/** Nominatim viewbox: min lon, max lat, max lon, min lat (~25 km around Mohelnice). */
export const MOHELNICE_VIEWBOX = {
  minLon: 16.55,
  maxLat: 50.0,
  maxLon: 17.35,
  minLat: 49.55,
} as const

export const MOHELNICE_VIEWBOX_PARAM =
  `${MOHELNICE_VIEWBOX.minLon},${MOHELNICE_VIEWBOX.maxLat},${MOHELNICE_VIEWBOX.maxLon},${MOHELNICE_VIEWBOX.minLat}`

export function isInsideMohelniceViewbox(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lon >= MOHELNICE_VIEWBOX.minLon &&
    lon <= MOHELNICE_VIEWBOX.maxLon &&
    lat >= MOHELNICE_VIEWBOX.minLat &&
    lat <= MOHELNICE_VIEWBOX.maxLat
  )
}
