import type { Metadata } from 'next'
import { publicPageMetadata } from '@/lib/seo'

export const metadata: Metadata = publicPageMetadata({
  path: '/ochrana-udaju',
})

export default function OchranaUdajuLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
