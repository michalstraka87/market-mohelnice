'use client'

import { useEffect } from 'react'
import { startInstallPromptCapture } from '@/lib/pwa-install'

export default function InstallPromptCapture() {
  useEffect(() => {
    startInstallPromptCapture()
  }, [])

  return null
}
