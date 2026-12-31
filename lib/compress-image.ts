import { isHeicLike } from '@/lib/uploads'

export type CompressKind = 'listing' | 'avatar'

export class ImageCompressError extends Error {
  readonly userMessage: string

  constructor(userMessage: string) {
    super(userMessage)
    this.name = 'ImageCompressError'
    this.userMessage = userMessage
  }
}

const LISTING_MAX_SIDE = 1600
const AVATAR_MAX_SIDE = 512
const START_QUALITY = 0.8
const TARGET_BYTES = 300 * 1024
const STEP_DOWN_BYTES = 500 * 1024
const QUALITY_STEPS = [0.8, 0.72, 0.64, 0.56, 0.48, 0.4]

const HEIC_MESSAGE =
  'Fotku ve formátu HEIC se nepodařilo načíst. Na iPhonu zvol formát Nejkompatibilnější, nebo soubor ulož jako JPEG.'
const DECODE_MESSAGE =
  'Fotku se nepodařilo zpracovat. Zkus jiný soubor ve formátu JPG, PNG nebo WEBP.'

type Drawable = ImageBitmap | HTMLImageElement

let webpSupport: Promise<boolean> | null = null

function maxSideFor(kind: CompressKind): number {
  return kind === 'avatar' ? AVATAR_MAX_SIDE : LISTING_MAX_SIDE
}

function outputName(originalName: string, ext: 'webp' | 'jpg'): string {
  const base = originalName.replace(/\.[^.]+$/, '') || 'foto'
  return `${base}.${ext}`
}

function fitInside(width: number, height: number, maxSide: number): { width: number; height: number } {
  const longest = Math.max(width, height)
  if (longest <= maxSide) {
    return { width: Math.max(1, width), height: Math.max(1, height) }
  }
  const scale = maxSide / longest
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

function sourceSize(source: Drawable): { width: number; height: number } {
  if ('naturalWidth' in source) {
    return { width: source.naturalWidth, height: source.naturalHeight }
  }
  return { width: source.width, height: source.height }
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise(resolve => {
    canvas.toBlob(blob => resolve(blob), type, quality)
  })
}

async function detectWebpSupport(): Promise<boolean> {
  if (!webpSupport) {
    webpSupport = (async () => {
      const canvas = document.createElement('canvas')
      canvas.width = 1
      canvas.height = 1
      const blob = await canvasToBlob(canvas, 'image/webp', START_QUALITY)
      return Boolean(blob && blob.type === 'image/webp')
    })()
  }
  return webpSupport
}

async function decodeWithBitmap(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    return await createImageBitmap(file)
  }
}

function decodeWithImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('decode'))
    }
    img.src = url
  })
}

async function decodeImage(file: File): Promise<Drawable> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await decodeWithBitmap(file)
    } catch {
      // Safari and some Android browsers fail createImageBitmap on certain files.
    }
  }

  try {
    return await decodeWithImageElement(file)
  } catch {
    throw new ImageCompressError(isHeicLike(file) ? HEIC_MESSAGE : DECODE_MESSAGE)
  }
}

function releaseDrawable(source: Drawable) {
  if ('close' in source && typeof source.close === 'function') {
    source.close()
  }
}

async function encodeCanvas(
  canvas: HTMLCanvasElement,
  quality: number,
  preferWebp: boolean,
): Promise<{ blob: Blob; mime: 'image/webp' | 'image/jpeg'; ext: 'webp' | 'jpg' }> {
  if (preferWebp) {
    const webp = await canvasToBlob(canvas, 'image/webp', quality)
    if (webp && webp.type === 'image/webp' && webp.size > 0) {
      return { blob: webp, mime: 'image/webp', ext: 'webp' }
    }
  }

  const jpeg = await canvasToBlob(canvas, 'image/jpeg', quality)
  if (!jpeg || jpeg.size <= 0) {
    throw new ImageCompressError(DECODE_MESSAGE)
  }
  return { blob: jpeg, mime: 'image/jpeg', ext: 'jpg' }
}

function drawToCanvas(source: Drawable, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new ImageCompressError(DECODE_MESSAGE)
  }
  ctx.drawImage(source, 0, 0, width, height)
  return canvas
}

export async function compressImage(file: File, kind: CompressKind): Promise<File> {
  const source = await decodeImage(file)

  try {
    const original = sourceSize(source)
    if (!original.width || !original.height) {
      throw new ImageCompressError(isHeicLike(file) ? HEIC_MESSAGE : DECODE_MESSAGE)
    }

    const preferWebp = await detectWebpSupport()
    let maxSide = maxSideFor(kind)
    let fitted = fitInside(original.width, original.height, maxSide)
    let canvas = drawToCanvas(source, fitted.width, fitted.height)

    let encoded = await encodeCanvas(canvas, START_QUALITY, preferWebp)

    if (encoded.blob.size > TARGET_BYTES) {
      for (const quality of QUALITY_STEPS) {
        if (quality >= START_QUALITY) continue
        encoded = await encodeCanvas(canvas, quality, preferWebp)
        if (encoded.blob.size <= TARGET_BYTES) break
        if (encoded.blob.size <= STEP_DOWN_BYTES && quality <= 0.64) break
      }
    }

    if (encoded.blob.size > STEP_DOWN_BYTES) {
      maxSide = Math.max(kind === 'avatar' ? 320 : 1280, Math.round(maxSide * 0.85))
      fitted = fitInside(original.width, original.height, maxSide)
      canvas = drawToCanvas(source, fitted.width, fitted.height)
      for (const quality of QUALITY_STEPS) {
        encoded = await encodeCanvas(canvas, quality, preferWebp)
        if (encoded.blob.size <= STEP_DOWN_BYTES) break
      }
    }

    return new File([encoded.blob], outputName(file.name, encoded.ext), {
      type: encoded.mime,
      lastModified: Date.now(),
    })
  } finally {
    releaseDrawable(source)
  }
}

export function compressErrorMessage(error: unknown): string {
  if (error instanceof ImageCompressError) return error.userMessage
  return DECODE_MESSAGE
}
