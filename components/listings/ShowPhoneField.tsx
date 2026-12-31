'use client'

import Link from 'next/link'

interface Props {
  hasPhone: boolean
  checked: boolean
  onChange: (checked: boolean) => void
}

export default function ShowPhoneField({ hasPhone, checked, onChange }: Props) {
  if (!hasPhone) {
    return (
      <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
        <p className="text-sm text-gray-600">
          V profilu nemáš telefon. Zájemci ti můžou napsat zprávu.
          Pokud chceš ukazovat i číslo,{' '}
          <Link href="/profil" className="font-medium underline" style={{ color: '#DA251D' }}>
            doplň ho v profilu
          </Link>
          .
        </p>
      </div>
    )
  }

  return (
    <label className="flex items-start gap-2 text-sm text-gray-700">
      <input
        type="checkbox"
        checked={checked}
        onChange={e => onChange(e.target.checked)}
        className="mt-0.5"
      />
      <span>Zobrazit můj telefon u inzerátu</span>
    </label>
  )
}
