export const dynamic = 'force-dynamic'

import type { Metadata, Viewport } from 'next'
import './globals.css'
import { ToastProvider } from '@/components/ui/ToastProvider'
import Navbar from '@/components/layout/Navbar'
import { UnreadMessagesProvider } from '@/components/messages/UnreadMessagesProvider'
import IosInstallHint from '@/components/pwa/IosInstallHint'
import InstallPromptCapture from '@/components/pwa/InstallPromptCapture'
import InstallPromoBanner from '@/components/pwa/InstallPromoBanner'
import { PRIMARY_COLOR, SITE_URL } from '@/lib/constants'
import { SITE_DESCRIPTION, SITE_NAME } from '@/lib/seo'

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      name: SITE_NAME,
      alternateName: 'marketmohelnice.cz',
      url: SITE_URL,
    },
    {
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/icons/icon-192.png`,
    },
  ],
}

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  keywords: 'mohelnice, bazar, marketplace, prodej, koupě, výměna',
  applicationName: SITE_NAME,
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    siteName: SITE_NAME,
    locale: 'cs_CZ',
    type: 'website',
  },
  verification: {
    google: '7cm43nqKKGwHlvhzfBvJLZGejS2Mwy_agGPQUqVyIO0',
  },
  appleWebApp: {
    capable: true,
    title: 'Market Mohelnice',
    statusBarStyle: 'default',
  },
  other: {
    'apple-mobile-web-app-capable': 'yes',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: PRIMARY_COLOR,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="cs" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-gray-50">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
          }}
        />
        <ToastProvider>
          <UnreadMessagesProvider>
            <InstallPromptCapture />
            <Navbar />
            <InstallPromoBanner />
            <main className="flex-1">
              {children}
            </main>
            <IosInstallHint />
            <footer className="bg-white border-t border-gray-200 py-6 mt-12">
              <div className="max-w-6xl mx-auto px-4 text-center text-sm text-gray-500 space-y-2">
                <div className="flex justify-center gap-4 flex-wrap">
                  <a href="/" className="hover:text-gray-700 transition-colors">Marketplace</a>
                  <a href="/o-nas" className="hover:text-gray-700 transition-colors">O nás</a>
                  <a href="/aplikace" className="hover:text-gray-700 transition-colors">📱 Aplikace do mobilu</a>
                  <a href="/podminky" className="hover:text-gray-700 transition-colors">Podmínky</a>
                  <a href="/ochrana-udaju" className="hover:text-gray-700 transition-colors">Ochrana údajů</a>
                </div>
                <p>© 2026 Market Mohelnice. <a href="/o-nas" className="hover:text-gray-700 transition-colors">Komunitní</a> bazar pro Mohelnici a okolí</p>
                <p className="text-xs text-gray-400">
                  Používáme jen nezbytné cookies pro přihlášení. Podrobnosti jsou v{' '}
                  <a href="/ochrana-udaju" className="underline hover:text-gray-600">zásadách ochrany údajů</a>.
                </p>
              </div>
            </footer>
          </UnreadMessagesProvider>
        </ToastProvider>
      </body>
    </html>
  )
}
