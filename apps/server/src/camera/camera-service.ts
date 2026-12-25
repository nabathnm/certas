import type { CameraState } from '@certamen/shared'
import { AppError } from '../lib/errors.ts'
import type { CameraDriver } from './driver.ts'

type Listener = (jpeg: Buffer) => void

interface Options {
  frameMs?: number
  /** Tanpa frame selama ini, kamera dianggap terputus. */
  lostAfterMs?: number
  reconnectMs?: number
}

/**
 * Satu-satunya pemilik kamera. Live view dibaca sekali lalu dibagikan ke semua
 * penonton, dan hanya satu pengambilan foto yang boleh berjalan.
 */
export class CameraService {
  readonly #driver: CameraDriver
  readonly #listeners = new Set<Listener>()
  readonly #options: Required<Options>
  #state: CameraState = 'disconnected'
  #capturing = false
  #connecting: Promise<boolean> | null = null
  #timer: NodeJS.Timeout | null = null
  #lastFrameAt = 0
  #lastConnectAt = 0

  constructor(driver: CameraDriver, options: Options = {}) {
    this.#driver = driver
    this.#options = { frameMs: 100, lostAfterMs: 5000, reconnectMs: 3000, ...options }
  }

  get state() {
    return this.#state
  }
  get simulated() {
    return this.#driver.simulated
  }

  connect(): Promise<boolean> {
    if (this.#capturing) return Promise.resolve(this.#state === 'ready')
    this.#connecting ??= this.#doConnect().finally(() => (this.#connecting = null))
    return this.#connecting
  }

  async #doConnect(): Promise<boolean> {
    this.#lastConnectAt = Date.now()
    let ok = false
    try {
      ok = await this.#driver.connect()
      if (ok && this.#listeners.size > 0) ok = this.#driver.startPreview()
    } catch (err) {
      console.error('[kamera] Gagal menyambung:', err)
      ok = false
    }
    this.#lastFrameAt = Date.now()
    this.#setState(ok ? 'ready' : 'disconnected')
    return ok
  }

  #setState(state: CameraState) {
    if (state !== this.#state) console.log('[kamera] Status:', state)
    this.#state = state
  }

  watch(listener: Listener): () => void {
    this.#listeners.add(listener)
    if (this.#listeners.size === 1) {
      this.#lastFrameAt = Date.now()
      if (this.#state === 'ready' && !this.#capturing && !this.#driver.startPreview()) this.#setState('disconnected')
      this.#timer = setInterval(() => this.#tick(), this.#options.frameMs)
    }
    return () => {
      if (!this.#listeners.delete(listener) || this.#listeners.size > 0) return
      if (this.#timer) clearInterval(this.#timer)
      this.#timer = null
      if (this.#state === 'ready' && !this.#capturing) this.#driver.stopPreview()
    }
  }

  #tick() {
    if (this.#capturing || this.#connecting) return
    const now = Date.now()
    if (this.#state === 'disconnected') {
      if (now - this.#lastConnectAt >= this.#options.reconnectMs) void this.connect()
      return
    }
    const frame = this.#driver.readPreview()
    if (frame) {
      this.#lastFrameAt = now
      for (const listener of this.#listeners) listener(frame)
    } else if (now - this.#lastFrameAt > this.#options.lostAfterMs) {
      this.#setState('disconnected')
    }
  }

  async capture(): Promise<string> {
    if (this.#capturing) throw new AppError('CAMERA_BUSY', 'Kamera sedang memotret', 409)
    if (this.#connecting) await this.#connecting
    if (this.#state !== 'ready') throw new AppError('CAMERA_DISCONNECTED', 'Kamera tidak terhubung', 503)
    // Diperiksa ulang karena permintaan lain bisa masuk saat menunggu koneksi.
    if (this.#capturing) throw new AppError('CAMERA_BUSY', 'Kamera sedang memotret', 409)
    this.#capturing = true
    try {
      return await this.#driver.capture()
    } finally {
      this.#capturing = false
      this.#lastFrameAt = Date.now()
      // Addon mematikan live view saat memotret, jadi dinyalakan lagi di sini.
      if (this.#listeners.size > 0 && !this.#driver.startPreview()) this.#setState('disconnected')
    }
  }

  close() {
    if (this.#timer) clearInterval(this.#timer)
    this.#listeners.clear()
    this.#driver.close()
  }
}
