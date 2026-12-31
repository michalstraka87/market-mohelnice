import type { MetadataRoute } from 'next'
import { PRIMARY_COLOR } from '@/lib/constants'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Market Mohelnice',
    short_name: 'Market Mohelnice',
    description: 'Komunitní marketplace pro Mohelnici a okolí. Nabídni nebo najdi věci, služby a zboží od sousedů.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: PRIMARY_COLOR,
    theme_color: PRIMARY_COLOR,
    lang: 'cs',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512-maskable.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
