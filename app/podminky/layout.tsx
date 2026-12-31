import type { Metadata } from 'next'
import { publicPageMetadata } from '@/lib/seo'

export const metadata: Metadata = publicPageMetadata({
  path: '/podminky',
})

export default function PodminkyLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
