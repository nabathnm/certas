import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { AppError } from '../lib/errors.ts'
import type { CameraDriver } from './driver.ts'

/** Fungsi yang diekspor native/canon-addon/camera.cc. */
export interface CanonAddon {
  initCamera(dir: string): string
  capturePhoto(): string
  recoverCamera(): string
  closeCamera(): string
  pumpMessages(): void
  isTransferDone(): boolean
  startLiveView(): string
  stopLiveView(): string
  getLiveViewFrame(): Buffer | null
}

export function loadCanonAddon(addonPath: string): CanonAddon {
  return createRequire(import.meta.url)(addonPath) as CanonAddon
}

interface Options {
  transferTimeoutMs?: number
  pollMs?: number
}

export class CanonCamera implements CameraDriver {
  readonly simulated = false
  readonly #addon: CanonAddon
  readonly #incoming: string
  readonly #timeout: number
  readonly #poll: number
  readonly #pump: NodeJS.Timeout

  constructor(addon: CanonAddon, incomingDir: string, options: Options = {}) {
    this.#addon = addon
    this.#incoming = incomingDir
    this.#timeout = options.transferTimeoutMs ?? 30_000
    this.#poll = options.pollMs ?? 100
    // Event EDSDK di Windows hanya terkirim bila pesan jendela terus dipompa.
    this.#pump = setInterval(() => addon.pumpMessages(), 50)
    this.#pump.unref()
  }

  async connect(): Promise<boolean> {
    fs.mkdirSync(this.#incoming, { recursive: true })
    const result = this.#addon.initCamera(this.#incoming)
    if (result !== 'Camera Ready') console.warn('[kamera]', result)
    return result === 'Camera Ready'
  }

  startPreview(): boolean {
    const result = this.#addon.startLiveView()
    return result === 'Live View Started' || result === 'Live View Already Running'
  }

  stopPreview(): void {
    this.#addon.stopLiveView()
  }

  readPreview(): Buffer | null {
    const frame = this.#addon.getLiveViewFrame()
    return frame && frame.length > 0 ? frame : null
  }

  async capture(): Promise<string> {
    // Kamera memakai nama IMG_0001.JPG berulang setelah penomoran direset.
    // Folder masuk selalu dikosongkan dan hasilnya dipindah ke folder sesi,
    // sehingga foto sesi sebelumnya tidak pernah tertimpa.
    for (const name of fs.readdirSync(this.#incoming)) fs.rmSync(path.join(this.#incoming, name))

    const result = this.#addon.capturePhoto()
    if (result !== 'Capture Triggered') {
      this.#addon.recoverCamera()
      const focus = /AF_NG/.test(result)
      throw new AppError(
        'CAPTURE_FAILED',
        focus ? 'Kamera belum fokus. Coba bergeser sedikit lalu ambil lagi.' : `Gagal memotret: ${result}`,
        502,
      )
    }

    const deadline = Date.now() + this.#timeout
    while (Date.now() < deadline) {
      this.#addon.pumpMessages()
      if (this.#addon.isTransferDone()) {
        const files = fs.readdirSync(this.#incoming)
        const jpeg = files.find((f) => /\.jpe?g$/i.test(f))
        if (jpeg) return path.join(this.#incoming, jpeg)
        // Mode RAW+JPEG mengirim dua berkas; tunggu JPEG-nya sampai batas waktu.
        console.warn('[kamera] Berkas bukan JPEG:', files.join(', '))
      }
      await sleep(this.#poll)
    }
    throw new AppError('CAPTURE_FAILED', 'Foto JPEG tidak diterima dari kamera. Periksa kualitas gambar kamera.', 504)
  }

  close(): void {
    clearInterval(this.#pump)
    this.#addon.closeCamera()
  }
}
