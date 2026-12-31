'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useToast } from '@/components/ui/ToastProvider'
import { CATEGORIES } from '@/lib/constants'
import { readUserPhone } from '@/lib/phones'
import { listingShowPhone } from '@/lib/messaging'
import ShowPhoneField from '@/components/listings/ShowPhoneField'
import type { PriceType } from '@/lib/supabase/types'

export default function UpravitInzeratPage() {
  const params = useParams<{ id: string }>()
  const listingId = params.id
  const router = useRouter()
  const supabase = createClient()
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [hasPhone, setHasPhone] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('')
  const [priceType, setPriceType] = useState<PriceType>('free')
  const [priceAmount, setPriceAmount] = useState('')
  const [priceText, setPriceText] = useState('')
  const [showPhone, setShowPhone] = useState(true)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        window.location.href = `/prihlaseni?redirect=/inzerat/${listingId}/upravit`
        return
      }

      const { data: listing } = await supabase
        .from('listings')
        .select('*')
        .eq('id', listingId)
        .maybeSingle()

      if (cancelled) return
      if (!listing || listing.user_id !== user.id) {
        router.replace(`/inzerat/${listingId}`)
        return
      }

      const phone = await readUserPhone(supabase, user.id)
      if (cancelled) return

      setHasPhone(Boolean(phone))
      setTitle(listing.title)
      setDescription(listing.description)
      setCategory(listing.category)
      setPriceType(listing.price_type)
      setPriceAmount(listing.price_amount != null ? String(listing.price_amount) : '')
      setPriceText(listing.price_text ?? '')
      setShowPhone(listingShowPhone(listing.show_phone))
      setLoading(false)
    })()
    return () => { cancelled = true }
  }, [listingId, router, supabase])

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!title.trim() || !description.trim() || !category) {
      showToast('Vyplň název, popis a kategorii.', 'error')
      return
    }

    setSaving(true)
    const payload = {
      title: title.trim(),
      description: description.trim(),
      category,
      price_type: priceType,
      price_amount: priceType === 'fixed' && priceAmount ? parseFloat(priceAmount) : null,
      price_text: ['symbolic', 'negotiable'].includes(priceType) ? priceText.trim() || null : null,
      show_phone: showPhone,
    }

    let { error } = await supabase.from('listings').update(payload).eq('id', listingId)
    if (error && String(error.message ?? '').toLowerCase().includes('show_phone')) {
      const { show_phone: _ignored, ...withoutPhoneFlag } = payload
      const fallback = await supabase.from('listings').update(withoutPhoneFlag).eq('id', listingId)
      error = fallback.error
    }

    setSaving(false)
    if (error) {
      showToast('Inzerát se nepodařilo uložit.', 'error')
      return
    }

    showToast('Inzerát uložen', 'success')
    router.push(`/inzerat/${listingId}`)
  }

  const inputClass = `w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm
    focus:outline-none focus:ring-2 focus:border-transparent placeholder-gray-400`
  const ringStyle = { '--tw-ring-color': '#DA251D' } as React.CSSProperties

  if (loading) {
    return <div className="max-w-2xl mx-auto px-4 py-16 text-center text-gray-400">Načítám inzerát…</div>
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <Link href={`/inzerat/${listingId}`} className="text-sm text-gray-400 hover:text-gray-600">
        ← Zpět na inzerát
      </Link>
      <h1 className="text-2xl font-bold text-gray-900 mt-3 mb-6">Upravit inzerát</h1>

      <form onSubmit={handleSave} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Název</label>
          <input
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            maxLength={100}
            className={inputClass}
            style={ringStyle}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Popis</label>
          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            maxLength={2000}
            rows={6}
            className={`${inputClass} resize-none`}
            style={ringStyle}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Kategorie</label>
          <select
            value={category}
            onChange={e => setCategory(e.target.value)}
            className={inputClass}
            style={ringStyle}
          >
            {CATEGORIES.map(item => (
              <option key={item.id} value={item.id}>{item.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Typ ceny</label>
          <select
            value={priceType}
            onChange={e => setPriceType(e.target.value as PriceType)}
            className={inputClass}
            style={ringStyle}
          >
            <option value="free">Zdarma</option>
            <option value="symbolic">Symbolická cena</option>
            <option value="fixed">Pevná cena</option>
            <option value="negotiable">Dohodou</option>
          </select>
        </div>

        {priceType === 'fixed' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Cena v Kč</label>
            <input
              type="number"
              min="1"
              value={priceAmount}
              onChange={e => setPriceAmount(e.target.value)}
              className={inputClass}
              style={ringStyle}
            />
          </div>
        )}

        {(priceType === 'symbolic' || priceType === 'negotiable') && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              {priceType === 'symbolic' ? 'Symbolická odměna' : 'Poznámka k ceně'}
            </label>
            <input
              type="text"
              value={priceText}
              onChange={e => setPriceText(e.target.value)}
              className={inputClass}
              style={ringStyle}
            />
          </div>
        )}

        <ShowPhoneField
          hasPhone={hasPhone}
          checked={showPhone}
          onChange={setShowPhone}
        />

        <button
          type="submit"
          disabled={saving}
          className="brand-fill w-full text-white font-medium py-3 rounded-xl disabled:opacity-60"
        >
          {saving ? 'Ukládám…' : 'Uložit změny'}
        </button>
      </form>
    </div>
  )
}
