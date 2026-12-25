import path from 'node:path'
import { readJson, writeJson } from '../lib/json-file.ts'
import type { SessionStore, StoredSession } from '../sessions/session-store.ts'
import type { CloudDriver, CloudFolder } from './driver.ts'

const DAY_MS = 24 * 60 * 60_000
export const RETENTION_DAYS = 14

/**
 * Antrean unggah, cadangan folder untuk keadaan offline, dan hapus otomatis.
 * Semua kemajuan dicatat ke disk sehingga dilanjutkan setelah aplikasi dibuka lagi.
 */
export class CloudService {
  readonly #driver: CloudDriver | null
  readonly #store: SessionStore
  readonly #poolFile: string
  readonly #poolSize: number
  readonly #now: () => number
  #pool: CloudFolder[]
  #online = false
  #running: Promise<void> | null = null
  #again = false
  #timers: NodeJS.Timeout[] = []

  constructor(driver: CloudDriver | null, store: SessionStore, dataDir: string, poolSize: number, now = Date.now) {
    this.#driver = driver
    this.#store = store
    this.#poolFile = path.join(dataDir, 'folder-cadangan.json')
    this.#poolSize = poolSize
    this.#now = now
    this.#pool = readJson<CloudFolder[]>(this.#poolFile) ?? []
  }

  get enabled() {
    return this.#driver !== null
  }
  get online() {
    return this.#online
  }
  get simulated() {
    return this.#driver?.simulated ?? false
  }

  start(intervalMs = 15_000) {
    if (!this.#driver) return
    void this.sync()
    void this.cleanup()
    this.#timers = [
      setInterval(() => void this.sync(), intervalMs),
      setInterval(() => void this.cleanup(), 60 * 60_000),
    ]
  }

  stop() {
    this.#timers.forEach(clearInterval)
  }

  /** Dipanggil saat hasil siap. QR langsung tersedia bila masih ada folder cadangan. */
  enqueue(session: StoredSession) {
    session.upload = 'pending'
    if (this.#driver) {
      const folder = this.#pool.shift()
      if (folder) {
        this.#assign(session, folder)
        writeJson(this.#poolFile, this.#pool)
      }
    }
    this.#store.save(session)
    void this.sync()
  }

  /** Satu proses saja yang berjalan; permintaan di tengah proses diulang sesudahnya. */
  sync(): Promise<void> {
    if (!this.#driver) return Promise.resolve()
    if (this.#running) {
      this.#again = true
      return this.#running
    }
    this.#running = this.#syncLoop(this.#driver).finally(() => (this.#running = null))
    return this.#running
  }

  async #syncLoop(driver: CloudDriver) {
    do {
      this.#again = false
      this.#online = await driver.isOnline()
      if (!this.#online) return
      const pending = this.#store.all().filter((s) => s.upload === 'pending').reverse()
      for (const session of pending) {
        try {
          await this.#upload(driver, session)
        } catch (err) {
          console.error(`[unggah] ${session.id} ditunda:`, (err as Error).message)
        }
      }
      await this.#fillPool(driver)
    } while (this.#again)
  }

  async #upload(driver: CloudDriver, session: StoredSession) {
    if (!session.folderId) {
      this.#assign(session, this.#pool.shift() ?? (await driver.createFolder(folderName())))
      writeJson(this.#poolFile, this.#pool)
      this.#store.save(session)
    }
    const files = [session.result, ...new Set(session.photos)].filter((f): f is string => f !== null)
    for (const [index, file] of files.entries()) {
      if (session.uploadedFiles.includes(file)) continue
      const name = index === 0 ? 'Certamen-4R.jpg' : `Foto-${index}.jpg`
      await driver.upload(session.folderId!, name, path.join(this.#store.dir(session.id), file))
      session.uploadedFiles.push(file)
      this.#store.save(session)
    }
    session.upload = 'done'
    session.uploadedAt = new Date(this.#now()).toISOString()
    this.#store.save(session)
  }

  async #fillPool(driver: CloudDriver) {
    try {
      while (this.#pool.length < this.#poolSize) {
        this.#pool.push(await driver.createFolder(folderName()))
        writeJson(this.#poolFile, this.#pool)
      }
    } catch (err) {
      console.error('[drive] Folder cadangan belum lengkap:', (err as Error).message)
    }
  }

  #assign(session: StoredSession, folder: CloudFolder) {
    session.folderId = folder.id
    session.shareUrl = folder.url
  }

  /** Hapus 14 hari setelah berhasil diunggah. Yang gagal dicoba lagi pada putaran berikutnya. */
  async cleanup(): Promise<void> {
    if (!this.#driver) return
    const limit = this.#now() - RETENTION_DAYS * DAY_MS
    for (const session of this.#store.all()) {
      if (session.upload !== 'done' || !session.uploadedAt || Date.parse(session.uploadedAt) > limit) continue
      try {
        if (session.folderId) await this.#driver.deleteFolder(session.folderId)
        this.#store.remove(session.id)
      } catch (err) {
        console.error(`[hapus] ${session.id} ditunda:`, (err as Error).message)
      }
    }
  }
}

function folderName() {
  return `Certamen ${Math.random().toString(36).slice(2, 8).toUpperCase()}`
}
