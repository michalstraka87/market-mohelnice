export const CATEGORIES = [
  { id: 'elektronika',    label: 'Elektronika',      icon: '💻' },
  { id: 'obleceni',       label: 'Oblečení',          icon: '👕' },
  { id: 'nabytek',        label: 'Nábytek',           icon: '🛋️' },
  { id: 'auto-moto',      label: 'Auto-moto',         icon: '🚗' },
  { id: 'dum-zahrada',    label: 'Dům a zahrada',     icon: '🏡' },
  { id: 'sport',          label: 'Sport',             icon: '⚽' },
  { id: 'deti-hracky',    label: 'Děti a hračky',    icon: '🧸' },
  { id: 'knihy',          label: 'Knihy',             icon: '📚' },
  { id: 'zvirata',        label: 'Zvířata',           icon: '🐾' },
  { id: 'sluzby',         label: 'Služby',            icon: '🔧' },
  { id: 'ostatni',        label: 'Ostatní',           icon: '📦' },
] as const

export type CategoryId = (typeof CATEGORIES)[number]['id']

export function categoryLabel(category: string | null | undefined): string {
  if (!category) return 'Ostatní'
  const match = CATEGORIES.find(c => c.id === category || c.label === category)
  return match?.label ?? category
}

export const LISTING_TTL_DAYS = 30
export const BLOCK_MIN_RATINGS = 3
export const BLOCK_MAX_AVG = 2

export const CITIES = [
  'Mohelnice',
  'Zábřeh',
  'Šumperk',
  'Postřelmov',
  'Úsov',
  'Loštice',
  'Litovel',
  'Moravičany',
  'Mírov',
  'Pavlov',
  'Doubravice',
  'Třeština',
] as const

export type City = (typeof CITIES)[number]

export const SYMBOLIC_OPTIONS = [
  { id: 'cokolada', label: 'Čokoláda 🍫' },
  { id: 'kava',     label: 'Káva ☕' },
  { id: 'lahvac',   label: 'Lahváč 🍺' },
  { id: 'banany',   label: '5 banánů 🍌' },
  { id: 'vlastni',  label: 'Vlastní text ✏️' },
] as const

export const PRICE_TYPE_LABELS: Record<string, string> = {
  free:       'Zdarma',
  symbolic:   'Symbolická cena',
  fixed:      'Pevná cena',
  negotiable: 'Dohodou',
}

export const PRIMARY_COLOR = '#DA251D'
export const PRIMARY_COLOR_HOVER = '#AB0D07'

/** Visible host shown to users (without www). */
export const SITE_HOST = 'marketmohelnice.cz'

const DEFAULT_SITE_URL = 'https://www.marketmohelnice.cz'

/** Canonical absolute origin. Override with NEXT_PUBLIC_SITE_URL for local/dev. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') || DEFAULT_SITE_URL)
