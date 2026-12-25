import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { AppError } from '../lib/errors.ts'
import type { CameraDriver } from './driver.ts'

interface Options {
  /** Frame yang lebih tua dari ini berarti webcam sudah tidak mengirim. */
  freshMs?: number
  captureTimeoutMs?: number
}

/**
 * Webcam laptop sebagai pengganti kamera Canon saat simulasi. Webcam dibuka oleh
 * antarmuka (useWebcamFeed) yang mengirim frame JPEG ke sini.
 */
export class WebcamCamera implements CameraDriver {
  readonly simulated = true
  /** Diubah lewat /api/dev/simulate untuk meniru kabel terlepas. */
  unplugged = false
  readonly #freshMs: number
  readonly #captureTimeoutMs: number
  #frame: Buffer | null = null
  #frameAt = 0
  #count = 0
  #read = 0

  constructor(options: Options = {}) {
    this.#freshMs = options.freshMs ?? 2000
    this.#captureTimeoutMs = options.captureTimeoutMs ?? 3000
  }

  push(jpeg: Buffer) {
    this.#frame = jpeg
    this.#frameAt = Date.now()
    this.#count++
  }

  async connect() {
    return !this.unplugged && Date.now() - this.#frameAt < this.#freshMs
  }
  startPreview() {
    return !this.unplugged
  }
  stopPreview() {}
  readPreview() {
    // Frame yang sama tidak dikirim dua kali, supaya webcam yang berhenti terdeteksi.
    if (this.unplugged || this.#read === this.#count) return null
    this.#read = this.#count
    return this.#frame
  }

  async capture() {
    const before = this.#count
    const deadline = Date.now() + this.#captureTimeoutMs
    while (this.unplugged || this.#count === before) {
      if (Date.now() > deadline) throw new AppError('CAPTURE_FAILED', 'Webcam tidak mengirim gambar. Coba lagi.', 504)
      await sleep(20)
    }
    const target = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'certamen-')), 'foto.jpg')
    fs.writeFileSync(target, this.#frame!)
    return target
  }
  close() {}
}
