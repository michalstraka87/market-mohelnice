export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import type { PostWithUser } from '@/lib/supabase/types'
import DiskuzeClient from './DiskuzeClient'

export default async function DiskuzePage() {
  let posts: PostWithUser[] = []

  try {
    const supabase = await createClient()
    const { data } = await supabase
      .from('posts')
      .select('*, users(full_name, avatar_url), replies(count)')
      .order('created_at', { ascending: false })
      .limit(50)
    posts = (data ?? []) as unknown as PostWithUser[]
  } catch {
    posts = []
  }

  return <DiskuzeClient initialPosts={posts} />
}
