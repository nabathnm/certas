/** Kontrak yang harus dipenuhi setiap kamera. Tambah merek lain dengan membuat driver baru. */
export interface CameraDriver {
  readonly simulated: boolean
  /** true bila kamera siap dipakai. Aman dipanggil berulang untuk menyambung ulang. */
  connect(): Promise<boolean>
  startPreview(): boolean
  stopPreview(): void
  /** Satu frame JPEG, atau null bila belum tersedia. */
  readPreview(): Buffer | null
  /** Memotret dan mengembalikan path JPEG sementara. Pemanggil wajib memindahkannya. */
  capture(): Promise<string>
  close(): void
}
