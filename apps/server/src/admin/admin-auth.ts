import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import path from 'node:path'
import { PIN_MAX_LENGTH, PIN_MIN_LENGTH } from '@certamen/shared'
import { AppError } from '../lib/errors.ts'
import { readJson, writeJson } from '../lib/json-file.ts'

const MAX_FAILURES = 5
const LOCK_MS = 30_000
const TOKEN_MS = 15 * 60_000
const PIN_PATTERN = new RegExp(`^\\d{${PIN_MIN_LENGTH},${PIN_MAX_LENGTH}}$`)

interface StoredPin {
  salt: string
  hash: string
}

/** PIN operator. Disimpan sebagai hash scrypt; hapus data/admin.json untuk membuat PIN baru. */
export class AdminAuth {
  readonly #file: string
  readonly #now: () => number
  #pin: StoredPin | null
  #tokens = new Map<string, number>()
  #failures = 0
  #lockedUntil = 0

  constructor(dataDir: string, now: () => number = Date.now) {
    this.#file = path.join(dataDir, 'admin.json')
    this.#now = now
    this.#pin = readJson<StoredPin>(this.#file)
  }

  get hasPin() {
    return this.#pin !== null
  }

  /** Hanya untuk pemakaian pertama. */
  setup(pin: string): string {
    if (this.#pin) throw new AppError('INVALID', 'PIN sudah dibuat', 409)
    if (!PIN_PATTERN.test(pin)) {
      throw new AppError('INVALID', `PIN harus ${PIN_MIN_LENGTH} sampai ${PIN_MAX_LENGTH} angka`)
    }
    const salt = randomBytes(16).toString('hex')
    this.#pin = { salt, hash: scryptSync(pin, salt, 32).toString('hex') }
    writeJson(this.#file, this.#pin)
    return this.#issueToken()
  }

  login(pin: string): string {
    if (!this.#pin) throw new AppError('INVALID', 'PIN belum dibuat', 409)
    if (this.#now() < this.#lockedUntil) {
      const seconds = Math.ceil((this.#lockedUntil - this.#now()) / 1000)
      throw new AppError('PIN_LOCKED', `Terlalu banyak percobaan. Coba lagi ${seconds} detik.`, 429)
    }
    const hash = scryptSync(pin, this.#pin.salt, 32)
    if (!timingSafeEqual(hash, Buffer.from(this.#pin.hash, 'hex'))) {
      if (++this.#failures >= MAX_FAILURES) {
        this.#failures = 0
        this.#lockedUntil = this.#now() + LOCK_MS
      }
      throw new AppError('PIN_WRONG', 'PIN salah', 401)
    }
    this.#failures = 0
    return this.#issueToken()
  }

  #issueToken(): string {
    const token = randomBytes(24).toString('hex')
    this.#tokens.set(token, this.#now() + TOKEN_MS)
    return token
  }

  isValid(token: string | undefined): boolean {
    const expires = token ? this.#tokens.get(token) : undefined
    if (!token || expires === undefined) return false
    if (expires < this.#now()) {
      this.#tokens.delete(token)
      return false
    }
    this.#tokens.set(token, this.#now() + TOKEN_MS)
    return true
  }
}
