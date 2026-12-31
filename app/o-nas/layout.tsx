import type { Metadata } from 'next'
import { publicPageMetadata } from '@/lib/seo'

export const metadata: Metadata = publicPageMetadata({
  path: '/o-nas',
})

export default function ONasLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
