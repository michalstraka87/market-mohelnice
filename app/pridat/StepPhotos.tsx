'use client'

import Image from 'next/image'
import { useCallback, useRef, useState } from 'react'
import type { WizardData } from './page'
import CameraCapture, { useMobilePhotoDevice } from './CameraCapture'
import { compressErrorMessage, compressImage } from '@/lib/compress-image'
import {
  IMAGE_INPUT_ACCEPT,
  isAllowedImageInput,
  LISTING_PHOTO_MAX_COUNT,
  LISTING_PHOTO_MAX_INPUT_BYTES,
} from '@/lib/uploads'

interface Props {
  data: WizardData
  update: (partial: Partial<WizardData>) => void
  onProcessingChange?: (processing: boolean) => void
}

export default function StepPhotos({ data, update, onProcessingChange }: Props) {
  const [dragOver, setDragOver] = useState(false)
  const [processing, setProcessing] = useState(false)
  const processingRef = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const isMobile = useMobilePhotoDevice()

  const MAX_PHOTOS = LISTING_PHOTO_MAX_COUNT
  const MAX_FILE_SIZE = LISTING_PHOTO_MAX_INPUT_BYTES

  const setProcessingState = (value: boolean) => {
    processingRef.current = value
    setProcessing(value)
    onProcessingChange?.(value)
  }

  const addFiles = useCallback(async (files: FileList | File[]) => {
    if (processingRef.current) return

    const arr = Array.from(files)
    const allowed = arr.filter(f => {
      if (!isAllowedImageInput(f, MAX_FILE_SIZE)) {
        if (f.size > MAX_FILE_SIZE) {
          alert(`Soubor "${f.name}" je příliš velký. Maximální velikost je 25 MB.`)
        } else {
          alert(`Soubor "${f.name}" není podporovaný obrázek. Povolené formáty: JPG, PNG, WEBP, GIF, HEIC.`)
        }
        return false
      }
      return true
    })
    const remaining = MAX_PHOTOS - data.photoFiles.length
    const toAdd = allowed.slice(0, remaining)

    if (toAdd.length === 0) return

    setProcessingState(true)
    const compressed: File[] = []
    try {
      for (const file of toAdd) {
        try {
          compressed.push(await compressImage(file, 'listing'))
        } catch (error) {
          alert(compressErrorMessage(error))
        }
      }

      if (compressed.length === 0) return

      const newUrls = compressed.map(f => URL.createObjectURL(f))
      update({
        photoFiles: [...data.photoFiles, ...compressed],
        photoUrls:  [...data.photoUrls, ...newUrls],
      })
    } finally {
      setProcessingState(false)
    }
  }, [data.photoFiles, data.photoUrls, onProcessingChange, update])

  const removePhoto = (index: number) => {
    URL.revokeObjectURL(data.photoUrls[index])
    update({
      photoFiles: data.photoFiles.filter((_, i) => i !== index),
      photoUrls:  data.photoUrls.filter((_, i) => i !== index),
    })
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    if (!processing) addFiles(e.dataTransfer.files)
  }

  return (
    <div>
      <h2 className="text-lg font-semibold text-gray-900 mb-1">Fotografie</h2>
      <p className="text-sm text-gray-400 mb-5">
        Přidej až {MAX_PHOTOS} fotek.{' '}
        {isMobile
          ? 'Vyber z galerie nebo vyfoť přímo.'
          : 'Přetáhni soubory nebo klikni pro výběr.'}
      </p>

      {processing && (
        <p className="mb-4 text-sm font-medium text-gray-700">Zpracovávám fotky…</p>
      )}

      {/* Drop zóna */}
      {data.photoFiles.length < MAX_PHOTOS && (
        <div
          onDragOver={e => { e.preventDefault(); if (!processing) setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => { if (!processing) inputRef.current?.click() }}
          className={`
            border-2 border-dashed rounded-xl p-8 text-center cursor-pointer
            transition-all duration-150
            ${processing ? 'pointer-events-none opacity-60' : ''}
            ${dragOver
              ? 'border-primary bg-primary-light'
              : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
            }
          `}
        >
          <div className="text-4xl mb-3">📸</div>
          <p className="text-sm font-medium text-gray-700">
            Přetáhni fotky sem nebo <span style={{ color: '#DA251D' }}>klikni pro výběr</span>
          </p>
          <p className="text-xs text-gray-400 mt-1">
            JPG, PNG, WEBP, HEIC · max 25 MB na soubor · zbývá {MAX_PHOTOS - data.photoFiles.length} míst
          </p>
          <input
            ref={inputRef}
            type="file"
            accept={IMAGE_INPUT_ACCEPT}
            multiple
            className="hidden"
            disabled={processing}
            onChange={e => {
              if (e.target.files) addFiles(e.target.files)
              e.target.value = ''
            }}
          />
        </div>
      )}

      {data.photoFiles.length < MAX_PHOTOS && (
        <CameraCapture disabled={processing} onCapture={file => addFiles([file])} />
      )}

      {/* Náhled fotek */}
      {data.photoUrls.length > 0 && (
        <div className="mt-4 grid grid-cols-4 gap-2">
          {data.photoUrls.map((url, i) => (
            <div key={i} className="relative aspect-square rounded-lg overflow-hidden bg-gray-100 group">
              <Image
                src={url}
                alt={`Foto ${i + 1}`}
                fill
                sizes="128px"
                className="object-cover"
              />
              {i === 0 && (
                <div className="absolute top-1 left-1 bg-black/60 text-white text-xs px-1.5 py-0.5 rounded">
                  Hlavní
                </div>
              )}
              <button
                onClick={() => removePhoto(i)}
                className="absolute top-1 right-1 bg-black/60 text-white rounded-full w-6 h-6
                           flex items-center justify-center text-xs opacity-0 group-hover:opacity-100
                           transition-opacity"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      {data.photoFiles.length === 0 && !processing && (
        <p className="text-center text-sm text-gray-400 mt-4">
          ℹ️ Inzeráty s fotkami se prodávají 3× rychleji
        </p>
      )}
    </div>
  )
}
