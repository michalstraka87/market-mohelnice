'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'
import { isMissingRelationError, MESSAGE_POLL_MS } from '@/lib/messaging'

type ConversationRow = {
  id: string
  listing_id: string | null
  buyer_id: string
  seller_id: string
  last_message_at: string
}

type InboxItem = {
  id: string
  listingTitle: string
  listingPhoto: string | null
  listingHref: string | null
  otherName: string
  preview: string
  lastAt: string
  unread: boolean
}

function formatWhen(iso: string): string {
  const date = new Date(iso)
  const now = new Date()
  const sameDay = date.toDateString() === now.toDateString()
  if (sameDay) {
    return date.toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' })
  }
  return date.toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric' })
}

export default function ZpravyPage() {
  const supabase = createClient()
  const [items, setItems] = useState<InboxItem[]>([])
  const [loading, setLoading] = useState(true)
  const [unavailable, setUnavailable] = useState(false)

  const loadInbox = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      window.location.href = '/prihlaseni?redirect=/zpravy'
      return
    }

    const { data: conversations, error } = await supabase
      .from('conversations')
      .select('id, listing_id, buyer_id, seller_id, last_message_at')
      .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
      .order('last_message_at', { ascending: false })

    if (error) {
      setUnavailable(isMissingRelationError(error))
      setItems([])
      setLoading(false)
      return
    }

    const rows = (conversations ?? []) as ConversationRow[]
    if (rows.length === 0) {
      setItems([])
      setUnavailable(false)
      setLoading(false)
      return
    }

    const listingIds = [...new Set(rows.map(r => r.listing_id).filter(Boolean))] as string[]
    const otherIds = [...new Set(rows.map(r => r.buyer_id === user.id ? r.seller_id : r.buyer_id))]
    const conversationIds = rows.map(r => r.id)

    const [listingsRes, usersRes, messagesRes] = await Promise.all([
      listingIds.length
        ? supabase.from('listings').select('id, title, photos').in('id', listingIds)
        : Promise.resolve({ data: [] as { id: string; title: string; photos: string[] }[] }),
      supabase.from('users').select('id, full_name').in('id', otherIds),
      supabase
        .from('messages')
        .select('conversation_id, body, created_at, sender_id, read_at')
        .in('conversation_id', conversationIds)
        .order('created_at', { ascending: false }),
    ])

    const listingMap = new Map((listingsRes.data ?? []).map(l => [l.id, l]))
    const userMap = new Map((usersRes.data ?? []).map(u => [u.id, u.full_name]))
    const lastByConv = new Map<string, { body: string; sender_id: string; read_at: string | null }>()
    const unreadByConv = new Set<string>()

    for (const message of messagesRes.data ?? []) {
      if (!lastByConv.has(message.conversation_id)) {
        lastByConv.set(message.conversation_id, message)
      }
      if (message.sender_id !== user.id && !message.read_at) {
        unreadByConv.add(message.conversation_id)
      }
    }

    setItems(rows.map(row => {
      const listing = row.listing_id ? listingMap.get(row.listing_id) : undefined
      const otherId = row.buyer_id === user.id ? row.seller_id : row.buyer_id
      const last = lastByConv.get(row.id)
      return {
        id: row.id,
        listingTitle: listing?.title ?? 'Inzerát už není dostupný',
        listingPhoto: listing?.photos?.[0] ?? null,
        listingHref: listing ? `/inzerat/${listing.id}` : null,
        otherName: userMap.get(otherId) || 'Uživatel',
        preview: last?.body ?? 'Zatím žádná zpráva',
        lastAt: row.last_message_at,
        unread: unreadByConv.has(row.id),
      }
    }))
    setUnavailable(false)
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    loadInbox()
    const timer = window.setInterval(loadInbox, MESSAGE_POLL_MS)
    return () => window.clearInterval(timer)
  }, [loadInbox])

  if (loading) {
    return <div className="max-w-2xl mx-auto px-4 py-16 text-center text-gray-400">Načítám zprávy…</div>
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-bold text-gray-900 mb-4">Zprávy</h1>

      {unavailable ? (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-8 text-center text-sm text-gray-500">
          Zprávy teď nejsou dostupné. Zkus to prosím později.
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-8 text-center">
          <p className="text-gray-700 font-medium">Zatím nemáš žádné zprávy.</p>
          <p className="text-sm text-gray-400 mt-2">
            U inzerátu klepni na Napsat zprávu a domluv se s prodávajícím tady.
          </p>
          <Link
            href="/"
            className="brand-fill inline-block mt-4 px-5 py-2.5 rounded-xl text-white text-sm font-medium"
          >
            Procházet inzeráty
          </Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map(item => (
            <li key={item.id}>
              <Link
                href={`/zpravy/${item.id}`}
                className="flex gap-3 items-start bg-white rounded-xl border border-gray-100 shadow-sm p-3 hover:bg-gray-50 transition-colors"
              >
                <div className="w-14 h-14 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0">
                  {item.listingPhoto ? (
                    <Image
                      src={item.listingPhoto}
                      alt=""
                      width={56}
                      height={56}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xl">📦</div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-gray-900 truncate">{item.listingTitle}</p>
                    <span className="text-xs text-gray-400 flex-shrink-0">{formatWhen(item.lastAt)}</span>
                  </div>
                  <p className="text-sm text-gray-500 truncate">{item.otherName}</p>
                  <p className={`text-sm truncate mt-0.5 ${item.unread ? 'text-gray-900 font-medium' : 'text-gray-400'}`}>
                    {item.preview}
                  </p>
                </div>
                {item.unread && (
                  <span
                    className="mt-2 w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: '#DA251D' }}
                    aria-label="Nepřečtené"
                  />
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
