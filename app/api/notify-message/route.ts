import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/admin'
import {
  DEFAULT_NOTIFY_FROM,
  NOTIFY_MAX_AGE_MS,
  buildMessageNotificationEmail,
  isUuid,
  sendResendEmail,
} from '@/lib/message-notifications'
import { isMissingFunctionError, isMissingRelationError } from '@/lib/messaging'

export const dynamic = 'force-dynamic'

type ClaimRow = {
  claimed: boolean
  claimed_at: string | null
  previous_sent_at: string | null
}

function skip(reason: string, status = 200) {
  console.info(`[notify-message] skip: ${reason}`)
  return NextResponse.json({ ok: true, sent: false }, { status })
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ ok: false }, { status: 401 })
    }

    const resendKey = process.env.RESEND_API_KEY
    const admin = createServiceClient()
    if (!resendKey || !admin) {
      return skip('missing RESEND_API_KEY or SUPABASE_SERVICE_ROLE_KEY')
    }

    let messageId = ''
    try {
      const payload = await request.json() as { messageId?: unknown }
      messageId = typeof payload.messageId === 'string' ? payload.messageId.trim() : ''
    } catch {
      return NextResponse.json({ ok: false }, { status: 400 })
    }

    if (!isUuid(messageId)) {
      return NextResponse.json({ ok: false }, { status: 400 })
    }

    const { data: message, error: messageError } = await admin
      .from('messages')
      .select('id, conversation_id, sender_id, body, created_at, read_at')
      .eq('id', messageId)
      .maybeSingle()

    if (messageError || !message) {
      return skip('message not found')
    }

    if (message.sender_id !== user.id) {
      return skip('sender mismatch')
    }

    const createdAt = new Date(message.created_at).getTime()
    if (!Number.isFinite(createdAt) || Date.now() - createdAt > NOTIFY_MAX_AGE_MS || createdAt - Date.now() > 30_000) {
      return skip('message too old')
    }

    if (message.read_at) {
      return skip('already read')
    }

    const { data: conversation, error: conversationError } = await admin
      .from('conversations')
      .select('id, listing_id, buyer_id, seller_id')
      .eq('id', message.conversation_id)
      .maybeSingle()

    if (conversationError || !conversation) {
      return skip('conversation not found')
    }

    if (user.id !== conversation.buyer_id && user.id !== conversation.seller_id) {
      return skip('caller is not a participant')
    }

    const recipientId = conversation.buyer_id === user.id
      ? conversation.seller_id
      : conversation.buyer_id

    const [{ data: sender }, recipientRes, listingRes] = await Promise.all([
      admin.from('users').select('id, full_name, is_blocked').eq('id', user.id).maybeSingle(),
      admin.from('users').select('id, full_name, is_blocked, email_notifications').eq('id', recipientId).maybeSingle(),
      conversation.listing_id
        ? admin.from('listings').select('title').eq('id', conversation.listing_id).maybeSingle()
        : Promise.resolve({ data: null }),
    ])

    if (recipientRes.error) {
      if (isMissingRelationError(recipientRes.error) || recipientRes.error.message?.includes('email_notifications')) {
        return skip('notification schema missing')
      }
      return skip('recipient lookup failed')
    }

    const recipient = recipientRes.data
    if (!recipient) {
      return skip('recipient not found')
    }

    if (sender?.is_blocked || recipient.is_blocked) {
      return skip('blocked user')
    }

    if (recipient.email_notifications === false) {
      return skip('recipient opted out')
    }

    const { data: authUser, error: authError } = await admin.auth.admin.getUserById(recipientId)
    const recipientEmail = authUser?.user?.email?.trim()
    if (authError || !recipientEmail) {
      return skip('recipient email missing')
    }

    const { data: claimRows, error: claimError } = await admin.rpc('claim_message_notification', {
      p_conversation_id: conversation.id,
      p_recipient_id: recipientId,
    })

    if (claimError) {
      if (isMissingFunctionError(claimError) || isMissingRelationError(claimError)) {
        return skip('notification schema missing')
      }
      console.error('[notify-message] claim failed:', claimError.message)
      return skip('claim failed')
    }

    const claim = (Array.isArray(claimRows) ? claimRows[0] : claimRows) as ClaimRow | null
    if (!claim?.claimed || !claim.claimed_at) {
      return skip('throttled')
    }

    const email = buildMessageNotificationEmail({
      senderName: sender?.full_name || 'Uživatel',
      listingTitle: listingRes.data?.title || 'Inzerát už není dostupný',
      messageBody: message.body,
      conversationId: conversation.id,
    })

    try {
      await sendResendEmail({
        apiKey: resendKey,
        from: process.env.NOTIFY_FROM?.trim() || DEFAULT_NOTIFY_FROM,
        to: recipientEmail,
        subject: email.subject,
        html: email.html,
        text: email.text,
      })
    } catch (error) {
      console.error('[notify-message] send failed:', error instanceof Error ? error.message : error)
      await admin.rpc('release_message_notification', {
        p_conversation_id: conversation.id,
        p_recipient_id: recipientId,
        p_claimed_at: claim.claimed_at,
        p_previous_sent_at: claim.previous_sent_at,
      })
      return skip('send failed')
    }

    return NextResponse.json({ ok: true, sent: true })
  } catch (error) {
    console.error('[notify-message] unexpected:', error instanceof Error ? error.message : error)
    return NextResponse.json({ ok: true, sent: false })
  }
}
