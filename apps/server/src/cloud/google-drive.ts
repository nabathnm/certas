import fs from 'node:fs'
import type { CloudDriver, CloudFolder } from './driver.ts'

export interface GoogleDriveOptions {
  clientId: string
  clientSecret: string
  refreshToken: string
  parentFolderId?: string
  /** Diganti pada pengujian. */
  apiBase?: string
  tokenUrl?: string
}

const JSON_TYPE = { 'Content-Type': 'application/json; charset=UTF-8' }

/**
 * Google Drive REST v3 dengan akun operator (scope drive.file: aplikasi hanya
 * bisa menyentuh berkas buatannya sendiri).
 */
export class GoogleDrive implements CloudDriver {
  readonly simulated = false
  readonly #o: GoogleDriveOptions
  readonly #api: string
  #token = ''
  #tokenExpires = 0

  constructor(options: GoogleDriveOptions) {
    if (!options.clientId || !options.clientSecret || !options.refreshToken) {
      throw new Error('CLOUD_DRIVER=google-drive memerlukan GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, dan GOOGLE_REFRESH_TOKEN')
    }
    this.#o = options
    this.#api = options.apiBase ?? 'https://www.googleapis.com'
  }

  async isOnline(): Promise<boolean> {
    try {
      await this.#request('/drive/v3/about?fields=kind', {}, 8000)
      return true
    } catch (err) {
      console.warn('[drive] Tidak tersambung:', (err as Error).message)
      return false
    }
  }

  async createFolder(name: string): Promise<CloudFolder> {
    const parents = this.#o.parentFolderId ? [this.#o.parentFolderId] : undefined
    const res = await this.#request('/drive/v3/files?fields=id,webViewLink', {
      method: 'POST',
      headers: JSON_TYPE,
      body: JSON.stringify({ name, parents, mimeType: 'application/vnd.google-apps.folder' }),
    })
    const folder = (await res.json()) as { id: string; webViewLink: string }
    await this.#request(`/drive/v3/files/${folder.id}/permissions`, {
      method: 'POST',
      headers: JSON_TYPE,
      body: JSON.stringify({ type: 'anyone', role: 'reader' }),
    })
    return { id: folder.id, url: folder.webViewLink }
  }

  async upload(folderId: string, name: string, file: string): Promise<void> {
    const start = await this.#request('/upload/drive/v3/files?uploadType=resumable', {
      method: 'POST',
      headers: { ...JSON_TYPE, 'X-Upload-Content-Type': 'image/jpeg' },
      body: JSON.stringify({ name, parents: [folderId] }),
    })
    const location = start.headers.get('location')
    if (!location) throw new Error('Drive tidak memberikan alamat unggah')
    const body = await fs.promises.readFile(file)
    await this.#request(location, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body }, 120_000)
  }

  async deleteFolder(id: string): Promise<void> {
    await this.#request(`/drive/v3/files/${id}`, { method: 'DELETE' }, 20_000, [404])
  }

  async #request(url: string, init: RequestInit, timeoutMs = 20_000, allowed: number[] = []): Promise<Response> {
    const res = await fetch(new URL(url, this.#api), {
      ...init,
      headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${await this.#accessToken()}` },
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!res.ok && !allowed.includes(res.status)) {
      if (res.status === 401) this.#tokenExpires = 0
      throw new Error(`Drive ${res.status}: ${(await res.text()).slice(0, 300)}`)
    }
    return res
  }

  async #accessToken(): Promise<string> {
    if (Date.now() < this.#tokenExpires) return this.#token
    const res = await fetch(this.#o.tokenUrl ?? 'https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: this.#o.clientId,
        client_secret: this.#o.clientSecret,
        refresh_token: this.#o.refreshToken,
        grant_type: 'refresh_token',
      }),
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) throw new Error(`Login Google gagal (${res.status}). Jalankan ulang: npm run drive:login`)
    const data = (await res.json()) as { access_token: string; expires_in: number }
    this.#token = data.access_token
    this.#tokenExpires = Date.now() + (data.expires_in - 60) * 1000
    return this.#token
  }
}
