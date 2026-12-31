'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useToast } from '@/components/ui/ToastProvider'
import StepPhotos from './StepPhotos'
import StepDetails from './StepDetails'
import StepPrice from './StepPrice'
import type { PriceType } from '@/lib/supabase/types'
import { imageContentType, isAllowedImage, LISTING_PHOTO_MAX_BYTES, safeImageExtension } from '@/lib/uploads'
import { loadPreferredLocation, savePreferredLocation } from '@/lib/preferred-location'
import { MOHELNICE } from '@/lib/mohelnice'
import { readUserPhone } from '@/lib/phones'

export interface WizardData {
  // Krok 1
  photoFiles: File[]
  photoUrls: string[]  // preview URLs
  // Krok 2
  title: string
  description: string
  category: string
  // Krok 3
  priceType: PriceType
  priceAmount: string
  priceText: string
  transferLocation: string  // Město/místo
  locationLat: number  // GPS
  locationLng: number  // GPS
  saveAsDefault: boolean
  showPhone: boolean
}

const INITIAL_DATA: WizardData = {
  photoFiles: [],
  photoUrls: [],
  title: '',
  description: '',
  category: '',
  priceType: 'free',
  priceAmount: '',
  priceText: '',
  transferLocation: '',
  locationLat: MOHELNICE.lat,
  locationLng: MOHELNICE.lng,
  saveAsDefault: false,
  showPhone: true,
}

const STEPS = ['Fotografie', 'Popis', 'Cena']

export default function PridatPage() {
  const [step, setStep]       = useState(0)
  const [data, setData]       = useState<WizardData>(INITIAL_DATA)
  const [loading, setLoading] = useState(false)
  const [photosProcessing, setPhotosProcessing] = useState(false)
  const [locationPrefillReady, setLocationPrefillReady] = useState(false)
  const [hasPhone, setHasPhone] = useState(false)
  const router  = useRouter()
  const { showToast } = useToast()
  const supabase = createClient()

  const update = (partial: Partial<WizardData>) =>
    setData(prev => ({ ...prev, ...partial }))

  useEffect(() => {
    let cancelled = false

    async function prefillPreferredLocation() {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user || cancelled) return

        const preferred = await loadPreferredLocation(supabase, user.id)
        const phone = await readUserPhone(supabase, user.id)
        if (cancelled) return
        setHasPhone(Boolean(phone))

        setData(prev => {
          if (prev.transferLocation) return prev
          return {
            ...prev,
            transferLocation: preferred.name,
            locationLat: preferred.lat,
            locationLng: preferred.lng,
          }
        })
      } catch {
        // Výchozí Mohelnice zůstane, pokud profil nebo sloupce ještě nejsou k dispozici.
      } finally {
        if (!cancelled) setLocationPrefillReady(true)
      }
    }

    prefillPreferredLocation()
    return () => { cancelled = true }
  }, [supabase])

  const handleSubmit = async () => {
    setLoading(true)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/prihlaseni?redirect=/pridat')
        return
      }

      // Zajisti existenci řádku v public.users (pokud chybí, vytvoř ho)
      let { data: existingProfile } = await (supabase as any)
        .from('users')
        .select('id, is_blocked')
        .eq('id', user.id)
        .single()

      if (!existingProfile) {
        const fallback = await (supabase as any)
          .from('users')
          .select('id')
          .eq('id', user.id)
          .single()
        existingProfile = fallback.data
      }

      if (existingProfile?.is_blocked) {
        showToast('Účet je zablokovaný kvůli nízkému hodnocení. Nový inzerát nelze přidat.', 'error')
        return
      }

      if (!existingProfile) {
        const meta = user.user_metadata ?? {}
        await (supabase as any).from('users').insert({
          id:         user.id,
          full_name:  meta.full_name ?? meta.name ?? user.email?.split('@')[0] ?? 'Uživatel',
          avatar_url: meta.avatar_url ?? meta.picture ?? null,
          city:       meta.city ?? '',
        })
        if (meta.phone) {
          await (supabase as any).from('user_phones').upsert({
            user_id: user.id,
            phone: meta.phone,
          })
        }
      }

      // Upload fotek do Storage
      const uploadedUrls: string[] = []
      for (const file of data.photoFiles) {
        if (!isAllowedImage(file, LISTING_PHOTO_MAX_BYTES)) {
          throw new Error('Nepodporovaný nebo příliš velký soubor.')
        }
        const ext = safeImageExtension(file)
        if (!ext) throw new Error('Nepodporovaný formát fotky.')
        const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`

        const contentType = imageContentType(file)
        if (!contentType) throw new Error('Nepodporovaný formát fotky.')

        const { error: uploadError } = await supabase.storage
          .from('listings-photos')
          .upload(path, file, { cacheControl: '3600', upsert: false, contentType })

        if (uploadError) throw uploadError

        const { data: { publicUrl } } = supabase.storage
          .from('listings-photos')
          .getPublicUrl(path)

        uploadedUrls.push(publicUrl)
      }

      // Vytvoř inzerát
      const listingPayload = {
        user_id:      user.id,
        title:        data.title,
        description:  data.description,
        category:     data.category,
        price_type:   data.priceType,
        price_amount: data.priceType === 'fixed' && data.priceAmount ? parseFloat(data.priceAmount) : null,
        price_text:   ['symbolic', 'negotiable'].includes(data.priceType) ? data.priceText || null : null,
        photos:       uploadedUrls,
        transfer_location: data.transferLocation || null,
        location_lat: data.locationLat,
        location_lng: data.locationLng,
        is_active:    true,
        is_sold:      false,
        show_phone:   data.showPhone,
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let { data: listing, error } = await (supabase as any)
        .from('listings')
        .insert(listingPayload)
        .select()
        .single() as { data: { id: string } | null; error: Error | null }

      if (error && String(error.message ?? '').toLowerCase().includes('show_phone')) {
        const { show_phone: _ignored, ...withoutPhoneFlag } = listingPayload
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const fallback = await (supabase as any)
          .from('listings')
          .insert(withoutPhoneFlag)
          .select()
          .single() as { data: { id: string } | null; error: Error | null }
        listing = fallback.data
        error = fallback.error
      }

      if (error) throw error

      if (data.saveAsDefault && data.transferLocation) {
        await savePreferredLocation(supabase, user.id, {
          name: data.transferLocation,
          lat: data.locationLat,
          lng: data.locationLng,
        })
      }

      showToast('Inzerát byl úspěšně přidán! 🎉', 'success')
      router.push(`/inzerat/${listing!.id}`)

    } catch (err: unknown) {
      console.error(err)
      const msg = err instanceof Error ? err.message : JSON.stringify(err)
      showToast(`Chyba: ${msg}`, 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Přidat inzerát</h1>

      {/* Progress bar */}
      <div className="mb-8">
        <div className="flex justify-between mb-2">
          {STEPS.map((label, i) => (
            <div key={i} className="flex-1 flex flex-col items-center">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold mb-1
                  transition-all duration-300
                  ${i <= step ? 'brand-fill text-white' : 'bg-gray-100 text-gray-400'}`}
              >
                {i < step ? '✓' : i + 1}
              </div>
              <span className={`text-xs ${i === step ? 'font-medium text-gray-900' : 'text-gray-400'}`}>
                {label}
              </span>
            </div>
          ))}
        </div>
        <div className="relative h-1.5 bg-gray-100 rounded-full overflow-hidden mt-1">
          <div
            className="brand-fill absolute inset-y-0 left-0 rounded-full transition-all duration-500"
            style={{ width: `${(step / (STEPS.length - 1)) * 100}%` }}
          />
        </div>
      </div>

      {/* Obsah kroku */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        {step === 0 && (
          <StepPhotos
            data={data}
            update={update}
            onProcessingChange={setPhotosProcessing}
          />
        )}
        {step === 1 && <StepDetails data={data} update={update} />}
        {step === 2 && (
          locationPrefillReady
            ? <StepPrice data={data} update={update} hasPhone={hasPhone} />
            : <p className="text-sm text-gray-400">Načítám výchozí místo předání…</p>
        )}
      </div>

      {/* Navigace */}
      <div className="flex justify-between mt-6">
        <button
          onClick={() => setStep(s => s - 1)}
          disabled={step === 0}
          className="px-6 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-600
                     hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          ← Zpět
        </button>

        {step < STEPS.length - 1 ? (
          <button
            onClick={() => setStep(s => s + 1)}
            disabled={
              photosProcessing ||
              (step === 0 && data.photoFiles.length === 0) ||
              (step === 1 && (!data.title || !data.description || !data.category))
            }
            className="brand-fill px-6 py-2.5 rounded-xl text-white text-sm font-medium
                       disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Pokračovat →
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="brand-fill px-6 py-2.5 rounded-xl text-white text-sm font-medium
                       disabled:opacity-60 transition-colors"
          >
            {loading ? 'Nahrávám...' : '✓ Zveřejnit inzerát'}
          </button>
        )}
      </div>
    </div>
  )
}
