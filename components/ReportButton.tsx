'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useToast } from '@/components/ui/ToastProvider'

const REASONS = [
  'Podvod nebo klamavý popis',
  'Zakázané nebo nebezpečné zboží',
  'Urážky nebo obtěžování',
  'Spam',
  'Jiný důvod',
] as const

interface Props {
  targetType: 'listing' | 'post'
  targetId: string
  redirectPath: string
}

export default function ReportButton({ targetType, targetId, redirectPath }: Props) {
  const supabase = createClient()
  const router = useRouter()
  const { showToast } = useToast()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState<(typeof REASONS)[number]>(REASONS[0])
  const [details, setDetails] = useState('')
  const [sending, setSending] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSending(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push(`/prihlaseni?redirect=${encodeURIComponent(redirectPath)}`)
        return
      }

      const { error } = await (supabase as any).from('reports').insert({
        reporter_id: user.id,
        target_type: targetType,
        target_id: targetId,
        reason,
        details: details.trim() || null,
      })

      if (error) {
        showToast('Nahlášení se teď nepodařilo uložit. Zkus to později.', 'error')
        return
      }

      showToast('Děkujeme, nahlášení jsme přijali.', 'success')
      setOpen(false)
      setDetails('')
    } finally {
      setSending(false)
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="text-xs text-gray-400 hover:text-red-500 transition-colors"
      >
        Nahlásit
      </button>

      {open && (
        <form onSubmit={submit} className="mt-3 bg-white rounded-xl border border-gray-100 shadow-sm p-4 space-y-3">
          <p className="text-sm font-medium text-gray-900">Nahlásit obsah</p>
          <select
            value={reason}
            onChange={e => setReason(e.target.value as (typeof REASONS)[number])}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
          >
            {REASONS.map(r => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <textarea
            value={details}
            onChange={e => setDetails(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder="Volitelný popis…"
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={sending}
              className="px-4 py-2 rounded-xl text-white text-sm font-medium disabled:opacity-50"
              style={{ backgroundColor: '#E84040' }}
            >
              {sending ? 'Odesílám…' : 'Odeslat'}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600"
            >
              Zrušit
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
