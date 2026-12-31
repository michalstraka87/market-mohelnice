'use client'

import { useEffect, useState } from 'react'
import InstallPromoCard from '@/components/pwa/InstallPromoCard'
import {
  hasSeenInstallPromo,
  isStandaloneDisplay,
  markInstallPromoPending,
  markInstallPromoSeen,
} from '@/lib/pwa-device'

export default function RegistrationInstallPromo() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    markInstallPromoPending()
    if (isStandaloneDisplay() || hasSeenInstallPromo()) return
    setVisible(true)
  }, [])

  if (!visible) return null

  return (
    <div className="mt-6 text-left">
      <InstallPromoCard
        onDismiss={() => {
          markInstallPromoSeen()
          setVisible(false)
        }}
      />
    </div>
  )
}
