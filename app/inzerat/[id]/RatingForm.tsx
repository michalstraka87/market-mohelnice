'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useToast } from '@/components/ui/ToastProvider'

interface Props {
  sellerId: string
  listingId: string
}

export default function RatingForm({ sellerId, listingId }: Props) {
  const supabase = createClient()
  const router = useRouter()
  const { showToast } = useToast()
  const [userId, setUserId] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [comment, setComment] = useState('')
  const [existingId, setExistingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (cancelled) return
      setUserId(user?.id ?? null)
      if (user && user.id !== sellerId) {
        const { data } = await (supabase as any)
          .from('ratings')
          .select('id, score, comment')
          .eq('rater_id', user.id)
          .eq('rated_id', sellerId)
          .maybeSingle()
        if (!cancelled && data) {
          setExistingId(data.id)
          setScore(data.score)
          setComment(data.comment ?? '')
        }
      }
      if (!cancelled) setReady(true)
    })()
    return () => { cancelled = true }
  }, [sellerId, supabase])

  if (!ready || userId === sellerId) return null

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!userId) {
      router.push(`/prihlaseni?redirect=/inzerat/${listingId}`)
      return
    }
    if (score < 1 || score > 5) {
      showToast('Vyber hodnocení 1 až 5 hvězd.', 'error')
      return
    }

    setSaving(true)
    try {
      const payload = {
        rater_id: userId,
        rated_id: sellerId,
        listing_id: listingId,
        score,
        comment: comment.trim() || null,
      }

      const query = existingId
        ? (supabase as any).from('ratings').update({ score, comment: payload.comment, listing_id: listingId }).eq('id', existingId)
        : (supabase as any).from('ratings').insert(payload)

      const { error } = await query
      if (error) {
        showToast('Hodnocení se nepodařilo uložit.', 'error')
        return
      }

      showToast(existingId ? 'Hodnocení upraveno' : 'Děkujeme za hodnocení', 'success')
      router.refresh()
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="bg-white rounded-xl p-5 shadow-sm border border-gray-100 space-y-3">
      <h2 className="font-semibold text-gray-900">Ohodnotit prodávajícího</h2>
      {!userId ? (
        <p className="text-sm text-gray-500">
          Pro hodnocení se{' '}
          <button
            type="button"
            onClick={() => router.push(`/prihlaseni?redirect=/inzerat/${listingId}`)}
            className="font-medium"
            style={{ color: '#E84040' }}
          >
            přihlas
          </button>.
        </p>
      ) : (
        <>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map(star => (
              <button
                key={star}
                type="button"
                onClick={() => setScore(star)}
                className={`text-2xl ${star <= score ? 'text-yellow-400' : 'text-gray-200'}`}
                aria-label={`${star} hvězd`}
              >
                ★
              </button>
            ))}
          </div>
          <textarea
            value={comment}
            onChange={e => setComment(e.target.value)}
            maxLength={400}
            rows={2}
            placeholder="Volitelný komentář"
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none"
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50"
            style={{ backgroundColor: '#E84040' }}
          >
            {saving ? 'Ukládám…' : existingId ? 'Upravit hodnocení' : 'Odeslat hodnocení'}
          </button>
        </>
      )}
    </form>
  )
}
