export interface CloudFolder {
  id: string
  url: string
}

export interface CloudDriver {
  readonly simulated: boolean
  isOnline(): Promise<boolean>
  /** Folder baru yang bisa dilihat dan diunduh siapa pun lewat link, tanpa hak ubah. */
  createFolder(name: string): Promise<CloudFolder>
  upload(folderId: string, name: string, file: string): Promise<void>
  /** Tidak melempar bila folder sudah tidak ada. */
  deleteFolder(id: string): Promise<void>
}

export class SimulatedCloud implements CloudDriver {
  readonly simulated = true
  offline = false
  #count = 0

  async isOnline() {
    return !this.offline
  }
  async createFolder() {
    this.#check()
    const id = `simulasi-${Date.now()}-${this.#count++}`
    return { id, url: `https://example.com/certamen/${id}` }
  }
  async upload() {
    this.#check()
  }
  async deleteFolder() {
    this.#check()
  }
  #check() {
    if (this.offline) throw new Error('Simulasi offline')
  }
}
