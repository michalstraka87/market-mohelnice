import type { SupabaseClient } from '@supabase/supabase-js'
import { MOHELNICE } from '@/lib/mohelnice'

export type PreferredLocation = {
  name: string
  lat: number
  lng: number
}

type PreferredRow = {
  preferred_transfer_location?: string | null
  preferred_transfer_lat?: number | string | null
  preferred_transfer_lng?: number | string | null
}

function toCoord(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

export function preferredFromProfile(profile: PreferredRow | null | undefined): PreferredLocation {
  const name = profile?.preferred_transfer_location?.trim() || MOHELNICE.name
  const lat = toCoord(profile?.preferred_transfer_lat) ?? MOHELNICE.lat
  const lng = toCoord(profile?.preferred_transfer_lng) ?? MOHELNICE.lng
  return { name, lat, lng }
}

export async function loadPreferredLocation(
  supabase: SupabaseClient,
  userId: string
): Promise<PreferredLocation> {
  const full = await supabase
    .from('users')
    .select('preferred_transfer_location, preferred_transfer_lat, preferred_transfer_lng')
    .eq('id', userId)
    .maybeSingle()

  if (!full.error) {
    return preferredFromProfile(full.data as PreferredRow | null)
  }

  const fallback = await supabase
    .from('users')
    .select('preferred_transfer_location')
    .eq('id', userId)
    .maybeSingle()

  if (!fallback.error) {
    return preferredFromProfile(fallback.data as PreferredRow | null)
  }

  return { name: MOHELNICE.name, lat: MOHELNICE.lat, lng: MOHELNICE.lng }
}

export async function savePreferredLocation(
  supabase: SupabaseClient,
  userId: string,
  location: PreferredLocation
): Promise<boolean> {
  const name = location.name.trim() || MOHELNICE.name
  const withCoords = await supabase
    .from('users')
    .update({
      preferred_transfer_location: name,
      preferred_transfer_lat: location.lat,
      preferred_transfer_lng: location.lng,
    })
    .eq('id', userId)

  if (!withCoords.error) return true

  const textOnly = await supabase
    .from('users')
    .update({ preferred_transfer_location: name })
    .eq('id', userId)

  return !textOnly.error
}
