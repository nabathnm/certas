export type FilterId = 'asli' | 'hitam-putih' | 'hangat' | 'sejuk'

export interface Slot {
  x: number
  y: number
  w: number
  h: number
}

export interface Frame {
  id: string
  name: string
  active: boolean
  /** Warna dasar kertas, terlihat bila frame tidak punya gambar desain. */
  background: string
  labelColor: string
  /** Nama berkas desain 4R; null berarti frame polos berwarna. */
  design: string | null
  /** true: desain punya lubang transparan sehingga digambar di atas foto. */
  designOnTop: boolean
  /** Selalu 6 slot, urut dari foto ke-1. */
  slots: Slot[]
}

export type FrameInput = Omit<Frame, 'id' | 'design' | 'designOnTop'>

/** Status unggahan: menunggu folder/internet, selesai, atau sudah dihapus setelah 14 hari. */
export type UploadStatus = 'none' | 'pending' | 'done'

export interface Session {
  id: string
  createdAt: string
  /** Salinan frame saat sesi dimulai, tidak terpengaruh perubahan admin. */
  frame: Frame
  /** Nama berkas foto per slot. */
  photos: (string | null)[]
  filter: FilterId | null
  result: string | null
  printedAt: string | null
  printAttempts: number
  shareUrl: string | null
  upload: UploadStatus
  uploadedAt: string | null
}

export type CameraState = 'ready' | 'disconnected'

export interface SystemStatus {
  /** webcam: antarmuka harus mengirim gambar webcam ke server. */
  camera: { state: CameraState; simulated: boolean; webcam: boolean }
  printer: { simulated: boolean }
  cloud: { enabled: boolean; online: boolean; simulated: boolean }
  admin: { hasPin: boolean }
}

export type ErrorCode =
  | 'CAMERA_DISCONNECTED'
  | 'CAMERA_BUSY'
  | 'CAPTURE_FAILED'
  | 'PRINT_FAILED'
  | 'PIN_REQUIRED'
  | 'PIN_WRONG'
  | 'PIN_LOCKED'
  | 'NOT_FOUND'
  | 'INVALID'
  | 'INTERNAL'

export interface ApiError {
  code: ErrorCode
  message: string
}
