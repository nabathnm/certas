import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { SLOT_COUNT, type Frame, type Session } from '@certamen/shared'
import { notFound } from '../lib/errors.ts'
import { readJson, writeJson } from '../lib/json-file.ts'

/** Data tambahan yang tidak dikirim ke layar pengunjung. */
export interface StoredSession extends Session {
  folderId: string | null
  /** Berkas yang sudah terunggah, supaya percobaan ulang tidak membuat duplikat. */
  uploadedFiles: string[]
}

/** Satu folder per sesi: data/sessions/<id>/{session.json, foto, hasil}. */
export class SessionStore {
  readonly #root: string
  readonly #sessions = new Map<string, StoredSession>()

  constructor(dataDir: string) {
    this.#root = path.join(dataDir, 'sessions')
    fs.mkdirSync(this.#root, { recursive: true })
    for (const id of fs.readdirSync(this.#root)) {
      try {
        const session = readJson<StoredSession>(path.join(this.#root, id, 'session.json'))
        if (session) this.#sessions.set(id, session)
      } catch (err) {
        console.error(`[sesi] ${id} tidak terbaca, dilewati:`, err)
      }
    }
  }

  create(frame: Frame, now = new Date()): StoredSession {
    const session: StoredSession = {
      id: randomUUID(),
      createdAt: now.toISOString(),
      frame,
      photos: Array<null>(SLOT_COUNT).fill(null),
      filter: null,
      result: null,
      printedAt: null,
      printAttempts: 0,
      shareUrl: null,
      upload: 'none',
      uploadedAt: null,
      folderId: null,
      uploadedFiles: [],
    }
    fs.mkdirSync(this.dir(session.id), { recursive: true })
    this.save(session)
    return session
  }

  get(id: string): StoredSession {
    const session = this.#sessions.get(id)
    if (!session) throw notFound('Sesi')
    return session
  }

  all(): StoredSession[] {
    return [...this.#sessions.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  save(session: StoredSession): void {
    writeJson(path.join(this.dir(session.id), 'session.json'), session)
    this.#sessions.set(session.id, session)
  }

  remove(id: string): void {
    fs.rmSync(this.dir(id), { recursive: true, force: true })
    this.#sessions.delete(id)
  }

  dir(id: string): string {
    return path.join(this.#root, id)
  }
}
