import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { FILTERS, SLOT_COUNT, type FilterId } from '@certamen/shared'
import type { CameraService } from '../camera/camera-service.ts'
import type { CloudService } from '../cloud/cloud-service.ts'
import type { FrameStore } from '../frames/frame-store.ts'
import { AppError } from '../lib/errors.ts'
import { imageType } from '../lib/image.ts'
import type { Printer } from '../printing/printer.ts'
import type { SessionStore, StoredSession } from './session-store.ts'

const PHOTO_NAME = /^foto-[0-9a-f-]{36}\.jpg$/

export class SessionService {
  readonly #store: SessionStore
  readonly #frames: FrameStore
  readonly #camera: CameraService
  readonly #printer: Printer
  readonly #cloud: CloudService
  readonly #printing = new Set<string>()

  constructor(store: SessionStore, frames: FrameStore, camera: CameraService, printer: Printer, cloud: CloudService) {
    this.#store = store
    this.#frames = frames
    this.#camera = camera
    this.#printer = printer
    this.#cloud = cloud
  }

  start(frameId: string): StoredSession {
    const frame = this.#frames.get(frameId)
    if (!frame.active) throw new AppError('INVALID', 'Frame tidak aktif')
    const source = this.#frames.designPath(frame)
    // Desain disalin supaya perubahan admin tidak memengaruhi sesi berjalan.
    if (frame.design) frame.design = `bingkai${path.extname(frame.design)}`
    const session = this.#store.create(frame)
    if (source && frame.design) fs.copyFileSync(source, path.join(this.#store.dir(session.id), frame.design))
    return session
  }

  /** Memotret tanpa langsung mengisi slot; pengunjung memilih pakai atau retake dulu. */
  async capture(id: string): Promise<string> {
    const session = this.#editable(id)
    const temp = await this.#camera.capture()
    const name = `foto-${randomUUID()}.jpg`
    moveFile(temp, path.join(this.#store.dir(session.id), name))
    return name
  }

  /** Mengunci isi keenam slot sekaligus, lalu membuang foto retake yang tidak dipakai. */
  setPhotos(id: string, photos: unknown): StoredSession {
    const session = this.#editable(id)
    const dir = this.#store.dir(id)
    const valid = (p: unknown): p is string =>
      typeof p === 'string' && PHOTO_NAME.test(p) && fs.existsSync(path.join(dir, p))
    if (!Array.isArray(photos) || photos.length !== SLOT_COUNT || !photos.every(valid)) {
      throw new AppError('INVALID', 'Keenam slot harus berisi foto dari sesi ini')
    }
    session.photos = photos
    this.#store.save(session)
    for (const name of fs.readdirSync(dir)) {
      if (PHOTO_NAME.test(name) && !photos.includes(name)) fs.rmSync(path.join(dir, name), { force: true })
    }
    return session
  }

  /** Menyimpan hasil akhir 4R, lalu menyiapkan QR dan antrean unggah. */
  finish(id: string, jpeg: Buffer, filter: string): StoredSession {
    const session = this.#editable(id)
    if (!session.photos.every(Boolean)) throw new AppError('INVALID', 'Slot foto belum lengkap')
    if (!FILTERS.some((f) => f.id === filter)) throw new AppError('INVALID', 'Filter tidak dikenal')
    if (imageType(jpeg) !== 'jpg') throw new AppError('INVALID', 'Hasil harus JPEG')
    fs.writeFileSync(path.join(this.#store.dir(id), 'hasil.jpg'), jpeg)
    session.result = 'hasil.jpg'
    session.filter = filter as FilterId
    this.#store.save(session)
    this.#cloud.enqueue(session)
    return session
  }

  /** Cetakan pertama bebas; setelah itu hanya operator. */
  async print(id: string, isOperator: boolean): Promise<StoredSession> {
    const session = this.#store.get(id)
    if (!session.result) throw new AppError('INVALID', 'Hasil belum siap dicetak')
    if (this.#printing.has(id)) throw new AppError('INVALID', 'Sedang mencetak', 409)
    if (session.printAttempts > 0 && !isOperator) {
      throw new AppError('PIN_REQUIRED', 'Cetak ulang memerlukan PIN operator', 403)
    }
    this.#printing.add(id)
    session.printAttempts++
    this.#store.save(session)
    try {
      await this.#printer.print(path.join(this.#store.dir(id), session.result))
      session.printedAt = new Date().toISOString()
      this.#store.save(session)
      return session
    } finally {
      this.#printing.delete(id)
    }
  }

  #editable(id: string): StoredSession {
    const session = this.#store.get(id)
    if (session.result) throw new AppError('INVALID', 'Sesi sudah selesai', 409)
    return session
  }
}

function moveFile(from: string, to: string) {
  try {
    fs.renameSync(from, to)
  } catch (err) {
    // Folder sementara bisa berada di drive lain.
    if ((err as NodeJS.ErrnoException).code !== 'EXDEV') throw err
    fs.copyFileSync(from, to)
    fs.rmSync(from)
  }
}
