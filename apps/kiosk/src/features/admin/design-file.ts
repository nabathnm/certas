import { PRINT_HEIGHT, PRINT_WIDTH, type Slot } from '@certamen/shared'
import { detectSlots } from './detect-slots.ts'

/** Seperempat ukuran cetak: cukup teliti dan cepat diperiksa. */
const SCAN_WIDTH = PRINT_WIDTH / 4
const SCAN_HEIGHT = PRINT_HEIGHT / 4

export interface DesignFile {
  blob: File
  url: string
  onTop: boolean
  /** Lubang foto yang ditemukan; kosong untuk desain tanpa transparansi. */
  holes: Slot[]
}

/** Memeriksa rasio 4R dan mendeteksi lubang transparan untuk menentukan lapisan desain. */
export async function readDesign(blob: File): Promise<DesignFile> {
  if (!['image/png', 'image/jpeg'].includes(blob.type)) throw new Error('Pilih berkas PNG atau JPG')
  const bitmap = await createImageBitmap(blob).catch(() => {
    throw new Error('Gambar tidak bisa dibuka')
  })
  const { width, height } = bitmap
  if (Math.abs(width / height / (PRINT_WIDTH / PRINT_HEIGHT) - 1) > 0.02) {
    throw new Error(`Ukuran ${width} x ${height} bukan 4R. Pakai rasio 2:3, misalnya ${PRINT_WIDTH} x ${PRINT_HEIGHT}.`)
  }
  const ctx = new OffscreenCanvas(SCAN_WIDTH, SCAN_HEIGHT).getContext('2d')!
  ctx.drawImage(bitmap, 0, 0, SCAN_WIDTH, SCAN_HEIGHT)
  bitmap.close()
  const { data } = ctx.getImageData(0, 0, SCAN_WIDTH, SCAN_HEIGHT)
  let clear = 0
  for (let i = 3; i < data.length; i += 4) if (data[i] < 128) clear++
  const onTop = clear / (SCAN_WIDTH * SCAN_HEIGHT) > 0.05
  return { blob, url: URL.createObjectURL(blob), onTop, holes: onTop ? detectSlots(data, SCAN_WIDTH, SCAN_HEIGHT) : [] }
}
