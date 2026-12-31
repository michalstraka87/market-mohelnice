'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { isAndroidDevice, isStandaloneDisplay } from '@/lib/pwa-device'
import {
  promptAppInstall,
  startInstallPromptCapture,
  subscribeInstallPrompt,
  type BeforeInstallPromptEvent,
} from '@/lib/pwa-install'

export default function InstallPromoCard({
  onDismiss,
}: {
  onDismiss?: () => void
}) {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [installing, setInstalling] = useState(false)
  const [android, setAndroid] = useState(false)
  const [standalone, setStandalone] = useState(false)

  useEffect(() => {
    startInstallPromptCapture()
    setAndroid(isAndroidDevice())
    setStandalone(isStandaloneDisplay())
    return subscribeInstallPrompt(setInstallEvent)
  }, [])

  if (standalone) return null

  const showInstallButton = android && Boolean(installEvent)

  const handleInstall = async () => {
    if (installing) return
    setInstalling(true)
    try {
      await promptAppInstall()
    } finally {
      setInstalling(false)
    }
  }

  return (
    <div className="rounded-2xl border border-primary/15 bg-white p-4 text-left shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-gray-900">📱 Stáhni si Market Mohelnice do mobilu</p>
          <p className="mt-1 text-sm leading-relaxed text-gray-600">
            Přidej si ho na plochu zdarma, bez obchodu s aplikacemi. Zabere to pár sekund.
          </p>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-lg px-2 py-1 text-sm font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-800"
            aria-label="Zavřít nabídku instalace"
          >
            Zavřít
          </button>
        )}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {showInstallButton && (
          <button
            type="button"
            onClick={handleInstall}
            disabled={installing}
            className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-primary-hover disabled:opacity-60"
          >
            {installing ? 'Otevírám…' : 'Nainstalovat'}
          </button>
        )}
        <Link
          href="/aplikace"
          className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
            showInstallButton
              ? 'border border-gray-200 text-gray-700 hover:bg-gray-50'
              : 'bg-primary text-white hover:bg-primary-hover'
          }`}
        >
          Jak na to
        </Link>
      </div>
    </div>
  )
}
