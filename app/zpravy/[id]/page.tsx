'use client'

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useToast } from '@/components/ui/ToastProvider'
import {
  isMissingRelationError,
  mapMessagingError,
  MESSAGE_MAX_LENGTH,
  MESSAGE_POLL_MS,
} from '@/lib/messaging'

type MessageRow = {
  id: string
  sender_id: string
  body: string
  created_at: string
  read_at: string | null
}

type ThreadMeta = {
  listingTitle: string
  listingHref: string | null
  otherName: string
}

export default function ZpravaThreadPage() {
  const params = useParams<{ id: string }>()
  const conversationId = params.id
  const supabase = createClient()
  const router = useRouter()
  const { showToast } = useToast()
  const bottomRef = useRef<HTMLDivElement>(null)

  const [userId, setUserId] = useState<string | null>(null)
  const [meta, setMeta] = useState<ThreadMeta | null>(null)
  const [messages, setMessages] = useState<MessageRow[]>([])
  const [body, setBody] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [missing, setMissing] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [blocked, setBlocked] = useState(false)

  const markRead = useCallback(async () => {
    await supabase.rpc('mark_conversation_read', { p_conversation_id: conversationId })
  }, [conversationId, supabase])

  const loadThread = useCallback(async (opts?: { silent?: boolean }) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      window.location.href = `/prihlaseni?redirect=/zpravy/${conversationId}`
      return
    }
    setUserId(user.id)

    const { data: profile } = await supabase
      .from('users')
      .select('is_blocked')
      .eq('id', user.id)
      .maybeSingle()
    setBlocked(Boolean(profile?.is_blocked))

    const { data: conversation, error } = await supabase
      .from('conversations')
      .select('id, listing_id, buyer_id, seller_id')
      .eq('id', conversationId)
      .maybeSingle()

    if (error) {
      setUnavailable(isMissingRelationError(error))
      setMissing(!isMissingRelationError(error))
      setLoading(false)
      return
    }

    if (!conversation) {
      setMissing(true)
      setLoading(false)
      return
    }

    const otherId = conversation.buyer_id === user.id ? conversation.seller_id : conversation.buyer_id
    const [{ data: other }, listingRes, messagesRes] = await Promise.all([
      supabase.from('users').select('full_name').eq('id', otherId).maybeSingle(),
      conversation.listing_id
        ? supabase.from('listings').select('id, title').eq('id', conversation.listing_id).maybeSingle()
        : Promise.resolve({ data: null }),
      supabase
        .from('messages')
        .select('id, sender_id, body, created_at, read_at')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true }),
    ])

    if (messagesRes.error && isMissingRelationError(messagesRes.error)) {
      setUnavailable(true)
      setLoading(false)
      return
    }

    setMeta({
      listingTitle: listingRes.data?.title ?? 'Inzerát už není dostupný',
      listingHref: listingRes.data ? `/inzerat/${listingRes.data.id}` : null,
      otherName: other?.full_name || 'Uživatel',
    })
    setMessages((messagesRes.data ?? []) as MessageRow[])
    setMissing(false)
    setUnavailable(false)
    setLoading(false)
    await markRead()
    if (!opts?.silent) {
      queueMicrotask(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }))
    }
  }, [conversationId, markRead, supabase])

  useEffect(() => {
    loadThread()
    const timer = window.setInterval(() => loadThread({ silent: true }), MESSAGE_POLL_MS)
    return () => window.clearInterval(timer)
  }, [loadThread])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'auto' })
  }, [messages.length])

  const handleSend = async (event: FormEvent) => {
    event.preventDefault()
    const text = body.trim()
    if (!text || !userId || sending) return
    if (blocked) {
      showToast('Účet je zablokovaný. Zprávy teď nelze posílat.', 'error')
      return
    }

    setSending(true)
    const { error } = await supabase.from('messages').insert({
      conversation_id: conversationId,
      sender_id: userId,
      body: text,
    })
    setSending(false)

    if (error) {
      showToast(mapMessagingError(error), 'error')
      return
    }

    setBody('')
    await loadThread()
  }

  if (loading) {
    return <div className="max-w-2xl mx-auto px-4 py-16 text-center text-gray-400">Načítám konverzaci…</div>
  }

  if (unavailable) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center text-sm text-gray-500">
        Zprávy teď nejsou dostupné. Zkus to prosím později.
      </div>
    )
  }

  if (missing || !meta) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-gray-500">Tuto konverzaci se nepodařilo otevřít.</p>
        <button
          type="button"
          onClick={() => router.push('/zpravy')}
          className="mt-4 text-sm font-medium"
          style={{ color: '#DA251D' }}
        >
          Zpět na zprávy
        </button>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 flex flex-col min-h-[calc(100vh-8rem)]">
      <div className="mb-3">
        <Link href="/zpravy" className="text-sm text-gray-400 hover:text-gray-600">
          ← Zprávy
        </Link>
        <h1 className="text-lg font-bold text-gray-900 mt-1 truncate">{meta.otherName}</h1>
        {meta.listingHref ? (
          <Link href={meta.listingHref} className="text-sm hover:underline" style={{ color: '#DA251D' }}>
            {meta.listingTitle}
          </Link>
        ) : (
          <p className="text-sm text-gray-400">{meta.listingTitle}</p>
        )}
      </div>

      <div className="flex-1 bg-white rounded-xl border border-gray-100 shadow-sm p-3 space-y-2 overflow-y-auto min-h-[40vh]">
        {messages.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-8">
            Napiš první zprávu. Domluvíte se na předání tady.
          </p>
        ) : (
          messages.map(message => {
            const mine = message.sender_id === userId
            return (
              <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap break-words ${
                    mine ? 'text-white' : 'bg-gray-100 text-gray-800'
                  }`}
                  style={mine ? { backgroundColor: '#DA251D' } : undefined}
                >
                  {message.body}
                  <p className={`text-[10px] mt-1 ${mine ? 'text-white/80' : 'text-gray-400'}`}>
                    {new Date(message.created_at).toLocaleString('cs-CZ', {
                      day: 'numeric',
                      month: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              </div>
            )
          })
        )}
        <div ref={bottomRef} />
      </div>

      {blocked ? (
        <p className="mt-3 text-sm text-gray-500 text-center">
          Účet je zablokovaný. Zprávy teď nelze posílat.
        </p>
      ) : (
        <form onSubmit={handleSend} className="mt-3 flex gap-2 items-end">
          <textarea
            value={body}
            onChange={e => setBody(e.target.value.slice(0, MESSAGE_MAX_LENGTH))}
            rows={2}
            maxLength={MESSAGE_MAX_LENGTH}
            placeholder="Napiš zprávu"
            className="flex-1 min-w-0 px-3 py-2.5 border border-gray-200 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:border-transparent"
            style={{ '--tw-ring-color': '#DA251D' } as React.CSSProperties}
          />
          <button
            type="submit"
            disabled={sending || !body.trim()}
            className="brand-fill text-white text-sm font-medium px-4 py-2.5 rounded-xl disabled:opacity-50 flex-shrink-0"
          >
            {sending ? '…' : 'Odeslat'}
          </button>
        </form>
      )}
    </div>
  )
}
