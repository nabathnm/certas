import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import type { CameraDriver } from './driver.ts'

/** Kamera tiruan untuk bekerja tanpa perangkat keras. */
export class SimulatedCamera implements CameraDriver {
  readonly simulated = true
  /** Diubah lewat /api/dev/simulate untuk meniru kabel terlepas. */
  unplugged = false
  readonly #live: Buffer[]
  readonly #photos: string[]
  readonly #delayMs: number
  #shot = 0
  #tick = 0

  constructor(assetsDir: string, delayMs = 600) {
    this.#delayMs = delayMs
    const dir = path.join(assetsDir, 'simulator')
    const pick = (prefix: string) =>
      fs.readdirSync(dir).filter((f) => f.startsWith(prefix)).sort().map((f) => path.join(dir, f))
    this.#live = pick('live-').map((f) => fs.readFileSync(f))
    this.#photos = pick('foto-')
  }

  async connect() {
    return !this.unplugged
  }
  startPreview() {
    return !this.unplugged
  }
  stopPreview() {}
  readPreview() {
    if (this.unplugged) return null
    return this.#live[Math.floor(this.#tick++ / 2) % this.#live.length]
  }
  async capture() {
    await sleep(this.#delayMs)
    const source = this.#photos[this.#shot++ % this.#photos.length]
    const target = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'certamen-')), 'foto.jpg')
    fs.copyFileSync(source, target)
    return target
  }
  close() {}
}
