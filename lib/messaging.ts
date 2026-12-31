import type { SupabaseClient } from '@supabase/supabase-js'

export const MESSAGE_MAX_LENGTH = 2000
export const MESSAGE_POLL_MS = 10_000

export function requestMessageNotification(messageId: string) {
  void fetch('/api/notify-message', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ messageId }),
  }).catch(() => {
    // Odeslání zprávy nesmí záviset na e-mailovém upozornění.
  })
}

export function isMissingRelationError(error: { message?: string; code?: string } | null | undefined): boolean {
  if (!error) return false
  const message = (error.message ?? '').toLowerCase()
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    message.includes('does not exist') ||
    message.includes('could not find the table') ||
    message.includes('schema cache')
  )
}

export function mapMessagingError(error: { message?: string } | null | undefined): string {
  const message = error?.message ?? ''
  if (message.includes('RATE_LIMIT')) {
    return 'Posíláš zprávy příliš rychle. Zkus to za chvíli znovu.'
  }
  if (message.includes('USER_BLOCKED')) {
    return 'Účet je zablokovaný. Zprávy teď nelze posílat.'
  }
  if (message.includes('SELLER_BLOCKED') || message.includes('LISTING_NOT_ACTIVE')) {
    return 'Tomuto inzerátu teď nelze napsat.'
  }
  if (message.includes('CANNOT_MESSAGE_OWN_LISTING')) {
    return 'Na vlastní inzerát si napsat nemůžeš.'
  }
  if (isMissingRelationError(error)) {
    return 'Zprávy teď nejsou dostupné. Zkus to prosím později.'
  }
  return 'Zprávu se nepodařilo odeslat. Zkus to znovu.'
}

export async function findConversationId(
  supabase: SupabaseClient,
  listingId: string,
  buyerId: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from('conversations')
    .select('id')
    .eq('listing_id', listingId)
    .eq('buyer_id', buyerId)
    .maybeSingle()

  if (error) throw error
  return data?.id ?? null
}

export async function openOrCreateConversation(
  supabase: SupabaseClient,
  listingId: string,
  buyerId: string,
  sellerId: string,
): Promise<string> {
  const existing = await findConversationId(supabase, listingId, buyerId)
  if (existing) return existing

  const inserted = await supabase
    .from('conversations')
    .insert({
      listing_id: listingId,
      buyer_id: buyerId,
      seller_id: sellerId,
    })
    .select('id')
    .single()

  if (!inserted.error && inserted.data?.id) return inserted.data.id

  const raced = await findConversationId(supabase, listingId, buyerId)
  if (raced) return raced

  throw inserted.error ?? new Error('CONVERSATION_CREATE_FAILED')
}

export type UnreadMessageSummary = {
  count: number
  latestConversationId: string | null
}

const EMPTY_UNREAD_SUMMARY: UnreadMessageSummary = {
  count: 0,
  latestConversationId: null,
}

export async function getUnreadMessageSummary(
  supabase: SupabaseClient,
  userId: string,
): Promise<UnreadMessageSummary> {
  const { data: conversations, error: convError } = await supabase
    .from('conversations')
    .select('id')
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)

  if (convError) return EMPTY_UNREAD_SUMMARY

  const ids = (conversations ?? []).map(row => row.id)
  if (ids.length === 0) return EMPTY_UNREAD_SUMMARY

  const [{ count, error: countError }, latest] = await Promise.all([
    supabase
      .from('messages')
      .select('id', { count: 'exact', head: true })
      .in('conversation_id', ids)
      .neq('sender_id', userId)
      .is('read_at', null),
    supabase
      .from('messages')
      .select('conversation_id')
      .in('conversation_id', ids)
      .neq('sender_id', userId)
      .is('read_at', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])

  if (countError) return EMPTY_UNREAD_SUMMARY

  return {
    count: count ?? 0,
    latestConversationId: latest.data?.conversation_id ?? null,
  }
}

export async function countUnreadMessages(
  supabase: SupabaseClient,
  userId: string,
): Promise<number> {
  const summary = await getUnreadMessageSummary(supabase, userId)
  return summary.count
}

export function listingShowPhone(value: boolean | null | undefined): boolean {
  return value !== false
}

export function isMissingFunctionError(error: { message?: string; code?: string } | null | undefined): boolean {
  if (!error) return false
  const message = (error.message ?? '').toLowerCase()
  return (
    error.code === 'PGRST202' ||
    error.code === '42883' ||
    message.includes('could not find the function') ||
    message.includes('does not exist')
  )
}

/** true/false when the RPC exists, null when it is missing and UI should fall back. */
export async function listingHasVisiblePhone(
  supabase: SupabaseClient,
  listingId: string,
): Promise<boolean | null> {
  const { data, error } = await supabase.rpc('listing_has_visible_phone', {
    p_listing_id: listingId,
  })

  if (error) {
    if (isMissingFunctionError(error) || isMissingRelationError(error)) return null
    return null
  }

  return Boolean(data)
}
