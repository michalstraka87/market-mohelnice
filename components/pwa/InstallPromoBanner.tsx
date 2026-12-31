'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import InstallPromoCard from '@/components/pwa/InstallPromoCard'
import {
  hasPendingInstallPromo,
  hasSeenInstallPromo,
  isStandaloneDisplay,
  markInstallPromoSeen,
} from '@/lib/pwa-device'

// Přežije React Strict Mode remount, ale ne další návštěvu jiné stránky.
let shownOnVisit: string | null = null

export default function InstallPromoBanner() {
  const pathname = usePathname()
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (pathname === '/registrace' || pathname === '/aplikace') {
      shownOnVisit = null
      setVisible(false)
      return
    }

    if (isStandaloneDisplay()) {
      setVisible(false)
      return
    }

    const visitKey = `${pathname}${window.location.search}`

    if (shownOnVisit && shownOnVisit !== visitKey) {
      shownOnVisit = null
    }

    if (shownOnVisit === visitKey) {
      setVisible(true)
      return
    }

    if (hasSeenInstallPromo()) {
      setVisible(false)
      return
    }

    const welcome = new URLSearchParams(window.location.search).get('welcome') === '1'
    if (!welcome && !hasPendingInstallPromo()) {
      setVisible(false)
      return
    }

    shownOnVisit = visitKey
    markInstallPromoSeen()
    setVisible(true)
  }, [pathname])

  if (!visible) return null

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-4">
      <InstallPromoCard
        onDismiss={() => {
          shownOnVisit = null
          markInstallPromoSeen()
          setVisible(false)
        }}
      />
    </div>
  )
}
