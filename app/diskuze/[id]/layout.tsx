import type { Metadata } from 'next'
import { createAnonClient } from '@/lib/supabase/anon'
import { publicPageMetadata, SITE_NAME, truncateMetaDescription } from '@/lib/seo'

interface LayoutProps {
  children: React.ReactNode
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: LayoutProps): Promise<Metadata> {
  const { id } = await params
  const path = `/diskuze/${id}`

  try {
    const supabase = createAnonClient()
    const { data: post } = await supabase
      .from('posts')
      .select('title, text')
      .eq('id', id)
      .single()

    if (!post) {
      return publicPageMetadata({
        path,
        title: `Diskuze | ${SITE_NAME}`,
      })
    }

    return {
      ...publicPageMetadata({
        path,
        title: `${post.title} | ${SITE_NAME}`,
        description: post.text ? truncateMetaDescription(post.text) : undefined,
      }),
      title: { absolute: `${post.title} | ${SITE_NAME}` },
    }
  } catch {
    return publicPageMetadata({
      path,
      title: `Diskuze | ${SITE_NAME}`,
    })
  }
}

export default function DiskuzePostLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
