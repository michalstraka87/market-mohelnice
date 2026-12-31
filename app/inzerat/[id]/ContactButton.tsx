'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { readUserPhone } from '@/lib/phones'
import { listingShowPhone, mapMessagingError, openOrCreateConversation } from '@/lib/messaging'
import { useToast } from '@/components/ui/ToastProvider'

interface ContactButtonProps {
  listingTitle: string
  listingId: string
  sellerId: string
  isOwner: boolean
  showPhone?: boolean | null
}

export default function ContactButton({
  listingTitle,
  listingId,
  sellerId,
  isOwner,
  showPhone,
}: ContactButtonProps) {
  const [revealed, setRevealed] = useState(false)
  const [phone, setPhone] = useState<string | null>(null)
  const [loadingPhone, setLoadingPhone] = useState(false)
  const [openingChat, setOpeningChat] = useState(false)
  const [missingPhone, setMissingPhone] = useState(false)
  const router = useRouter()
  const supabase = createClient()
  const { showToast } = useToast()
  const phoneAllowed = listingShowPhone(showPhone)

  if (isOwner) return null

  const requireLogin = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.push(`/prihlaseni?redirect=/inzerat/${listingId}`)
      return null
    }
    return user
  }

  const handleMessage = async () => {
    setOpeningChat(true)
    try {
      const user = await requireLogin()
      if (!user) return

      const conversationId = await openOrCreateConversation(
        supabase,
        listingId,
        user.id,
        sellerId,
      )
      router.push(`/zpravy/${conversationId}`)
    } catch (error) {
      showToast(mapMessagingError(error as { message?: string }), 'error')
    } finally {
      setOpeningChat(false)
    }
  }

  const handleReveal = async () => {
    setLoadingPhone(true)
    try {
      const user = await requireLogin()
      if (!user) return

      const sellerPhone = await readUserPhone(supabase, sellerId)
      if (!sellerPhone) {
        setMissingPhone(true)
        setRevealed(true)
        return
      }

      setPhone(sellerPhone)
      setRevealed(true)
    } finally {
      setLoadingPhone(false)
    }
  }

  return (
    <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100 space-y-3">
      <button
        type="button"
        onClick={handleMessage}
        disabled={openingChat}
        className="brand-fill w-full text-white font-medium py-3 px-4 rounded-xl transition-colors text-center disabled:opacity-60"
      >
        {openingChat ? 'Otevírám zprávy…' : 'Napsat zprávu'}
      </button>

      {phoneAllowed && !revealed && (
        <button
          type="button"
          onClick={handleReveal}
          disabled={loadingPhone}
          className="w-full border border-gray-200 text-gray-800 font-medium py-3 px-4 rounded-xl transition-colors text-center hover:bg-gray-50 disabled:opacity-60"
        >
          {loadingPhone ? 'Načítám…' : 'Zobrazit telefon'}
        </button>
      )}

      {phoneAllowed && revealed && missingPhone && (
        <p className="text-gray-500 text-sm text-center">
          Prodávající neuvedl telefonní číslo. Napiš mu prosím zprávu.
        </p>
      )}

      {phoneAllowed && revealed && phone && (
        <div className="text-center pt-1">
          <p className="text-sm text-gray-500 mb-2">Telefon prodávajícího:</p>
          <a
            href={`tel:${phone.replace(/\s/g, '')}`}
            className="text-2xl font-bold tracking-wide"
            style={{ color: '#DA251D' }}
          >
            {phone}
          </a>
          <p className="text-xs text-gray-400 mt-2">
            Při kontaktu uveďte: „{listingTitle}"
          </p>
        </div>
      )}

      {!phoneAllowed && (
        <p className="text-xs text-gray-400 text-center">
          Prodávající telefon nezobrazuje. Napiš mu prosím zprávu.
        </p>
      )}
    </div>
  )
}
