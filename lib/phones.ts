import type { SupabaseClient } from '@supabase/supabase-js'

export async function readUserPhone(
  supabase: SupabaseClient,
  userId: string
): Promise<string | null> {
  const fromTable = await supabase
    .from('user_phones')
    .select('phone')
    .eq('user_id', userId)
    .maybeSingle()

  if (!fromTable.error) {
    return fromTable.data?.phone?.trim() || null
  }

  const fallback = await (supabase as SupabaseClient)
    .from('users')
    .select('phone')
    .eq('id', userId)
    .maybeSingle()

  const phone = (fallback.data as { phone?: string | null } | null)?.phone
  return phone?.trim() || null
}

export async function writeUserPhone(
  supabase: SupabaseClient,
  userId: string,
  phone: string | null
): Promise<boolean> {
  const upsert = await supabase
    .from('user_phones')
    .upsert({ user_id: userId, phone }, { onConflict: 'user_id' })

  if (!upsert.error) return true

  const fallback = await (supabase as SupabaseClient)
    .from('users')
    .update({ phone } as never)
    .eq('id', userId)

  return !fallback.error
}
