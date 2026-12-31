'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

type CaptureMode = 'hidden' | 'native' | 'webcam'

interface CameraCaptureProps {
  disabled?: boolean
  onCapture: (file: File) => void
}

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach(track => track.stop())
}

function cameraErrorMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Přístup ke kameře byl zamítnut. Povol kameru v nastavení prohlížeče, nebo vyber fotku ze souboru.'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
    return 'Kamera není dostupná. Vyber fotku ze souboru.'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Kameru teď nelze použít. Zavři jiné aplikace, které ji používají, nebo vyber fotku ze souboru.'
  }
  return 'Kameru se nepodařilo spustit. Zkus to znovu, nebo vyber fotku ze souboru.'
}

async function openCameraStream(): Promise<MediaStream> {
  const media = navigator.mediaDevices
  try {
    return await media.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' } },
    })
  } catch (firstError) {
    try {
      return await media.getUserMedia({ audio: false, video: true })
    } catch {
      throw firstError
    }
  }
}

function snapshotToJpegFile(video: HTMLVideoElement): Promise<File> {
  const width = video.videoWidth
  const height = video.videoHeight
  if (!width || !height) {
    return Promise.reject(new Error('Kamera ještě není připravená.'))
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return Promise.reject(new Error('Fotku se nepodařilo uložit.'))
  }
  ctx.drawImage(video, 0, 0, width, height)

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (!blob) {
        reject(new Error('Fotku se nepodařilo uložit.'))
        return
      }
      resolve(new File([blob], `foto-${Date.now()}.jpg`, { type: 'image/jpeg' }))
    }, 'image/jpeg', 0.92)
  })
}

export default function CameraCapture({ disabled = false, onCapture }: CameraCaptureProps) {
  const [mode, setMode] = useState<CaptureMode>('hidden')
  const [open, setOpen] = useState(false)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [snapping, setSnapping] = useState(false)

  const nativeInputRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const previewUrlRef = useRef<string | null>(null)

  useEffect(() => {
    const coarse = window.matchMedia('(pointer: coarse)').matches
    const touch = navigator.maxTouchPoints > 0
    const hasMedia = typeof navigator.mediaDevices?.getUserMedia === 'function'
    if (coarse || (touch && window.matchMedia('(hover: none)').matches)) {
      setMode('native')
    } else if (hasMedia) {
      setMode('webcam')
    } else {
      setMode('hidden')
    }
  }, [])

  const releaseCamera = useCallback(() => {
    stopStream(streamRef.current)
    streamRef.current = null
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }, [])

  const clearPreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
    setPreviewUrl(null)
    setPendingFile(null)
  }, [])

  const closeModal = useCallback(() => {
    releaseCamera()
    clearPreview()
    setOpen(false)
    setStarting(false)
    setSnapping(false)
    setError('')
  }, [clearPreview, releaseCamera])

  const startCamera = useCallback(async () => {
    setStarting(true)
    setError('')
    releaseCamera()
    try {
      const stream = await openCameraStream()
      streamRef.current = stream
      const video = videoRef.current
      if (video) {
        video.srcObject = stream
        await video.play().catch(() => undefined)
      }
    } catch (err) {
      releaseCamera()
      setError(cameraErrorMessage(err))
    } finally {
      setStarting(false)
    }
  }, [releaseCamera])

  useEffect(() => {
    if (!open) return
    void startCamera()
    return () => {
      releaseCamera()
    }
  }, [open, releaseCamera, startCamera])

  useEffect(() => {
    if (!open || previewUrl) return
    const video = videoRef.current
    const stream = streamRef.current
    if (video && stream && video.srcObject !== stream) {
      video.srcObject = stream
      void video.play().catch(() => undefined)
    }
  }, [open, previewUrl, starting])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeModal()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, closeModal])

  useEffect(() => {
    return () => {
      releaseCamera()
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current)
        previewUrlRef.current = null
      }
    }
  }, [releaseCamera])

  const handleNativeChange = (files: FileList | null) => {
    const file = files?.[0]
    if (file) onCapture(file)
    if (nativeInputRef.current) nativeInputRef.current.value = ''
  }

  const handleButtonClick = () => {
    if (disabled) return
    if (mode === 'native') {
      nativeInputRef.current?.click()
      return
    }
    if (mode === 'webcam') {
      setOpen(true)
    }
  }

  const handleSnap = async () => {
    const video = videoRef.current
    if (!video || snapping) return
    setSnapping(true)
    setError('')
    try {
      const file = await snapshotToJpegFile(video)
      clearPreview()
      const url = URL.createObjectURL(file)
      previewUrlRef.current = url
      setPendingFile(file)
      setPreviewUrl(url)
    } catch {
      setError('Fotku se nepodařilo vyfotit. Zkus to znovu.')
    } finally {
      setSnapping(false)
    }
  }

  const handleUsePhoto = () => {
    if (!pendingFile) return
    onCapture(pendingFile)
    clearPreview()
  }

  const handleRetake = () => {
    clearPreview()
    setError('')
    if (!streamRef.current) {
      void startCamera()
    }
  }

  if (mode === 'hidden') return null

  return (
    <>
      <button
        type="button"
        onClick={handleButtonClick}
        disabled={disabled}
        className="brand-fill mt-3 w-full rounded-xl px-4 py-2.5 text-sm font-medium text-white
                   disabled:cursor-not-allowed disabled:opacity-40 transition-colors"
      >
        📷 Vyfotit
      </button>

      {mode === 'native' && (
        <input
          ref={nativeInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={e => handleNativeChange(e.target.files)}
        />
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="camera-capture-title"
          onClick={closeModal}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
              <h3 id="camera-capture-title" className="text-base font-semibold text-gray-900">
                Vyfotit
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg px-2 py-1 text-sm text-gray-500 hover:bg-gray-50"
              >
                Zavřít
              </button>
            </div>

            {!error && (
              <div className="bg-black">
                {previewUrl ? (
                  // Náhled vyfoceného snímku před přidáním do inzerátu
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewUrl}
                    alt="Náhled vyfocené fotky"
                    className="mx-auto max-h-[60vh] w-full object-contain"
                  />
                ) : (
                  <video
                    ref={videoRef}
                    className="mx-auto max-h-[60vh] w-full object-contain"
                    playsInline
                    muted
                    autoPlay
                  />
                )}
              </div>
            )}

            <div className="space-y-3 p-4">
              {starting && !error && (
                <p className="text-center text-sm text-gray-500">Spouštím kameru…</p>
              )}
              {error && (
                <p className="rounded-xl bg-primary-light px-3 py-2 text-sm text-gray-800">
                  {error}
                </p>
              )}

              {previewUrl ? (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={handleUsePhoto}
                    className="brand-fill flex-1 rounded-xl px-4 py-2.5 text-sm font-medium text-white transition-colors"
                  >
                    Použít fotku
                  </button>
                  <button
                    type="button"
                    onClick={handleRetake}
                    className="flex-1 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                    Vyfotit znovu
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSnap()}
                  disabled={starting || !!error || snapping}
                  className="brand-fill w-full rounded-xl px-4 py-2.5 text-sm font-medium text-white
                             disabled:cursor-not-allowed disabled:opacity-40 transition-colors"
                >
                  {snapping ? 'Ukládám…' : 'Vyfotit'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
