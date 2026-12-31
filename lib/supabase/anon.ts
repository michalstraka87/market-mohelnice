import { createClient } from '@supabase/supabase-js'
import type { Database } from './types'

/** Cookie-less anon client for public reads that must respect RLS. */
export function createAnonClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || supabaseUrl === 'your-supabase-project-url' || !supabaseKey) {
    throw new Error('Supabase URL a klíč musí být nastaveny')
  }

  return createClient<Database>(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}
