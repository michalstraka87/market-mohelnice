import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Zprávy',
  robots: { index: false, follow: false },
}

export default function ZpravyLayout({ children }: { children: React.ReactNode }) {
  return children
}
