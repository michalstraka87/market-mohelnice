import type { Metadata } from 'next'
import { publicPageMetadata } from '@/lib/seo'

export const metadata: Metadata = publicPageMetadata({
  path: '/diskuze',
  title: 'Diskuze | Market Mohelnice',
  description: 'Komunitní diskuze Market Mohelnice. Ptej se sousedů a sdílej zkušenosti z okolí.',
})

export default function DiskuzeLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
