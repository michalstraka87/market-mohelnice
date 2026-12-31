'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { isStandaloneDisplay } from '@/lib/pwa-device'

const STORAGE_KEY = 'mm-ios-install-hint-seen'

function isIosDevice() {
  const ua = navigator.userAgent
  const iPhoneOrIpad = /iPad|iPhone|iPod/.test(ua)
  const iPadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
  return iPhoneOrIpad || iPadOs
}

export default function IosInstallHint() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) === '1') return
    } catch {
      return
    }

    const mobile = window.matchMedia('(max-width: 768px)').matches
    if (!mobile || !isIosDevice() || isStandaloneDisplay()) return

    setVisible(true)
    try {
      localStorage.setItem(STORAGE_KEY, '1')
    } catch {
      // Soukromé okno může localStorage zablokovat — hint stejně ukážeme jednou v této relaci.
    }
  }, [])

  if (!visible) return null

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden"
      role="status"
    >
      <div className="mx-auto flex max-w-lg items-start gap-3 rounded-2xl border border-red-100 bg-white p-4 shadow-lg">
        <div
          className="mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl text-lg font-bold text-white"
          style={{ backgroundColor: '#E84040' }}
          aria-hidden="true"
        >
          M
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-gray-900">Přidej Market na plochu</p>
          <p className="mt-1 text-sm leading-snug text-gray-600">
            V Safari klepni na <span className="font-medium text-gray-800">Sdílet</span>
            {' '}a potom na <span className="font-medium text-gray-800">Přidat na plochu</span>.
          </p>
          <Link
            href="/aplikace"
            onClick={() => setVisible(false)}
            className="mt-2 inline-block text-sm font-medium text-primary"
          >
            Více
          </Link>
        </div>
        <button
          type="button"
          onClick={() => setVisible(false)}
          className="rounded-lg px-2 py-1 text-sm font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-800"
          aria-label="Zavřít nápovědu"
        >
          Zavřít
        </button>
      </div>
    </div>
  )
}
