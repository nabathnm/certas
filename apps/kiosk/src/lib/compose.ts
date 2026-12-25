import { PRINT_HEIGHT, PRINT_WIDTH, type Frame, type Session } from '@certamen/shared'
import { sessionDesign, sessionFile } from './api.ts'

export const BRAND = 'Certamen'
const PHOTO_WIDTH = 1800

export interface Sheet {
  frame: Frame
  photos: (ImageBitmap | null)[]
  design: ImageBitmap | null
}

async function loadBitmap(url: string, resizeWidth?: number): Promise<ImageBitmap> {
  const res = await fetch(url)
  if (!res.ok) throw new Error('Foto tidak bisa dibuka')
  // Foto kamera 18 MP diperkecil saat dibuka agar memori komputer kiosk tidak penuh.
  return createImageBitmap(await res.blob(), resizeWidth ? { resizeWidth, resizeQuality: 'high' } : undefined)
}

/** Salinan kecil untuk layar; berkas aslinya tetap utuh di server. */
export async function loadThumbnail(url: string): Promise<string> {
  const bitmap = await loadBitmap(url, 1230)
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0)
  bitmap.close()
  return URL.createObjectURL(await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 }))
}

export async function loadSheet(session: Session): Promise<Sheet> {
  const cache = new Map<string, Promise<ImageBitmap>>()
  const photo = (name: string | null) => {
    if (!name) return null
    if (!cache.has(name)) cache.set(name, loadBitmap(sessionFile(session.id, name), PHOTO_WIDTH))
    return cache.get(name)!
  }
  const designUrl = sessionDesign(session)
  const [photos, design] = await Promise.all([
    Promise.all(session.photos.map(photo)),
    designUrl ? loadBitmap(designUrl) : null,
    document.fonts.load('800 84px Inter'),
  ])
  return { frame: session.frame, photos, design }
}

/** Satu fungsi untuk pratinjau dan berkas cetak, sehingga keduanya selalu sama. */
export function drawSheet(canvas: HTMLCanvasElement, { frame, photos, design }: Sheet, filter: string) {
  canvas.width = PRINT_WIDTH
  canvas.height = PRINT_HEIGHT
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.fillStyle = frame.background
  ctx.fillRect(0, 0, PRINT_WIDTH, PRINT_HEIGHT)
  if (design && !frame.designOnTop) ctx.drawImage(design, 0, 0, PRINT_WIDTH, PRINT_HEIGHT)

  frame.slots.forEach((slot, i) => {
    const photo = photos[i]
    if (!photo) return
    const scale = Math.max(slot.w / photo.width, slot.h / photo.height)
    const sw = slot.w / scale
    const sh = slot.h / scale
    ctx.filter = filter
    ctx.drawImage(photo, (photo.width - sw) / 2, (photo.height - sh) / 2, sw, sh, slot.x, slot.y, slot.w, slot.h)
    ctx.filter = 'none'
  })

  if (design && frame.designOnTop) ctx.drawImage(design, 0, 0, PRINT_WIDTH, PRINT_HEIGHT)
  if (!design) {
    ctx.fillStyle = frame.labelColor
    ctx.font = '800 84px Inter'
    ctx.letterSpacing = '-2.5px'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(BRAND, PRINT_WIDTH / 2, PRINT_HEIGHT * 0.94)
  }
}

export function exportJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Gagal menyiapkan hasil cetak'))), 'image/jpeg', 0.95),
  )
}
