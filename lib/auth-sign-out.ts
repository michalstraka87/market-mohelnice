import type { SupabaseClient } from '@supabase/supabase-js'

export async function completeSignOut(supabase: SupabaseClient): Promise<void> {
  try {
    const { error } = await supabase.auth.signOut()
    if (error) {
      await supabase.auth.signOut({ scope: 'local' })
    }
  } catch {
    try {
      await supabase.auth.signOut({ scope: 'local' })
    } catch {
      // Přesměrování proběhne i tak; další načtení ukáže aktuální stav.
    }
  }
}
