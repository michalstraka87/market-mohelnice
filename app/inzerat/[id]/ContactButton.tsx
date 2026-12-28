'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

interface ContactButtonProps {
  listingTitle: string
  listingId: string
}

export default function ContactButton({ listingTitle, listingId }: ContactButtonProps) {
  const [revealed, setRevealed] = useState(false)
  const [phone, setPhone] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [missingPhone, setMissingPhone] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const handleReveal = async () => {
    setLoading(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push(`/prihlaseni?redirect=/inzerat/${listingId}`)
        return
      }

      const { data: listing } = await supabase
        .from('listings')
        .select('user_id')
        .eq('id', listingId)
        .single() as { data: { user_id: string } | null }

      if (!listing?.user_id) {
        setMissingPhone(true)
        setRevealed(true)
        return
      }

      const { data: seller } = await supabase
        .from('users')
        .select('phone')
        .eq('id', listing.user_id)
        .single() as { data: { phone: string | null } | null }

      const sellerPhone = seller?.phone?.trim() || null
      if (!sellerPhone) {
        setMissingPhone(true)
        setRevealed(true)
        return
      }

      setPhone(sellerPhone)
      setRevealed(true)
    } finally {
      setLoading(false)
    }
  }

  if (revealed && missingPhone) {
    return (
      <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100 text-center">
        <p className="text-gray-400 text-sm">Prodávající neuvedl telefonní číslo.</p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
      {!revealed ? (
        <button
          onClick={handleReveal}
          disabled={loading}
          className="w-full text-white font-medium py-3 px-4 rounded-xl transition-colors text-center disabled:opacity-60"
          style={{ backgroundColor: '#E84040' }}
        >
          {loading ? 'Načítám…' : '📞 Mám zájem — zobrazit telefon'}
        </button>
      ) : (
        <div className="text-center">
          <p className="text-sm text-gray-500 mb-2">Telefon prodávajícího:</p>
          <a
            href={`tel:${(phone ?? '').replace(/\s/g, '')}`}
            className="text-2xl font-bold tracking-wide"
            style={{ color: '#E84040' }}
          >
            {phone}
          </a>
          <p className="text-xs text-gray-400 mt-2">
            Při kontaktu uveďte: „{listingTitle}"
          </p>
        </div>
      )}
    </div>
  )
}
