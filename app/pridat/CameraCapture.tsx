'use client'

import { useEffect, useRef, useState } from 'react'

interface CameraCaptureProps {
  disabled?: boolean
  onCapture: (file: File) => void
}

export function isMobilePhotoDevice(): boolean {
  if (typeof window === 'undefined') return false

  const coarsePointer = window.matchMedia('(pointer: coarse)').matches
  const ua = navigator.userAgent || ''
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua)
  const iPadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1

  return coarsePointer || mobileUa || iPadOs
}

export function useMobilePhotoDevice() {
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const update = () => setIsMobile(isMobilePhotoDevice())
    update()

    const coarseQuery = window.matchMedia('(pointer: coarse)')
    coarseQuery.addEventListener('change', update)
    return () => coarseQuery.removeEventListener('change', update)
  }, [])

  return isMobile
}

export default function CameraCapture({ disabled = false, onCapture }: CameraCaptureProps) {
  const isMobile = useMobilePhotoDevice()
  const inputRef = useRef<HTMLInputElement>(null)

  if (!isMobile) return null

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled}
        className="brand-fill mt-3 w-full rounded-xl px-4 py-2.5 text-sm font-medium text-white
                   disabled:cursor-not-allowed disabled:opacity-40 transition-colors"
      >
        📷 Vyfotit
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={e => {
          const file = e.target.files?.[0]
          if (file) onCapture(file)
          e.target.value = ''
        }}
      />
    </>
  )
}
