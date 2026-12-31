import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/constants'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/profil',
        '/admin',
        '/pridat',
        '/prihlaseni',
        '/registrace',
        '/reset-hesla',
        '/zapomenute-heslo',
        '/email-confirmation',
        '/api',
        '/auth',
        '/zpravy',
        '/zpravy/',
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
