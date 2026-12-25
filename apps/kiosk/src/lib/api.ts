import type { ApiError, ErrorCode, Frame, FrameInput, Session, SystemStatus } from '@certamen/shared'

export class RequestError extends Error {
  readonly code: ErrorCode | 'OFFLINE'
  constructor(code: ErrorCode | 'OFFLINE', message: string) {
    super(message)
    this.code = code
  }
}

interface Options {
  method?: string
  json?: unknown
  file?: Blob
  token?: string
}

async function request<T>(url: string, { method = 'GET', json, file, token }: Options = {}): Promise<T> {
  const headers: Record<string, string> = {}
  if (json !== undefined) headers['Content-Type'] = 'application/json'
  if (file) headers['Content-Type'] = file.type
  if (token) headers['X-Admin-Token'] = token
  let res: Response
  try {
    res = await fetch(`/api${url}`, { method, headers, body: file ?? (json === undefined ? undefined : JSON.stringify(json)) })
  } catch {
    throw new RequestError('OFFLINE', 'Aplikasi belum siap. Panggil operator.')
  }
  if (res.status === 204) return undefined as T
  const data: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const error = data as ApiError | null
    throw new RequestError(error?.code ?? 'INTERNAL', error?.message ?? 'Terjadi kesalahan pada aplikasi')
  }
  return data as T
}

export const errorMessage = (err: unknown) => (err instanceof Error ? err.message : 'Terjadi kesalahan')

export const api = {
  status: () => request<SystemStatus>('/status'),
  reconnectCamera: () => request<{ ready: boolean }>('/camera/reconnect', { method: 'POST' }),
  webcamFrame: (jpeg: Blob) => request<void>('/camera/webcam-frame', { method: 'POST', file: jpeg }),

  startSession: (frameId: string) => request<Session>('/sessions', { method: 'POST', json: { frameId } }),
  session: (id: string) => request<Session>(`/sessions/${id}`),
  capture: (id: string) => request<{ photo: string }>(`/sessions/${id}/photos`, { method: 'POST' }),
  setPhotos: (id: string, photos: (string | null)[]) =>
    request<Session>(`/sessions/${id}/photos`, { method: 'PUT', json: { photos } }),
  finish: (id: string, filter: string, file: Blob) =>
    request<Session>(`/sessions/${id}/result?filter=${filter}`, { method: 'POST', file }),
  print: (id: string, token?: string) => request<Session>(`/sessions/${id}/print`, { method: 'POST', token }),

  setupPin: (pin: string) => request<{ token: string }>('/admin/setup', { method: 'POST', json: { pin } }),
  login: (pin: string) => request<{ token: string }>('/admin/login', { method: 'POST', json: { pin } }),

  frames: (token?: string) => request<Frame[]>('/frames', { token }),
  createFrame: (frame: FrameInput, token: string) => request<Frame>('/frames', { method: 'POST', json: frame, token }),
  updateFrame: (id: string, frame: FrameInput, token: string) =>
    request<Frame>(`/frames/${id}`, { method: 'PUT', json: frame, token }),
  uploadDesign: (id: string, file: Blob, onTop: boolean, token: string) =>
    request<Frame>(`/frames/${id}/design?onTop=${onTop}`, { method: 'PUT', file, token }),
  deleteFrame: (id: string, token: string) => request<void>(`/frames/${id}`, { method: 'DELETE', token }),
  finishedSessions: (token: string) => request<Session[]>('/sessions', { token }),
}

export const sessionFile = (id: string, name: string) => `/api/sessions/${id}/files/${name}`
/** Nama desain ikut di alamat supaya gambar lama tidak tertahan di cache. */
export const frameDesign = (frame: Frame) =>
  frame.design ? `/api/frames/${frame.id}/design?v=${encodeURIComponent(frame.design)}` : null
export const sessionDesign = (session: Session) =>
  session.frame.design ? sessionFile(session.id, session.frame.design) : null
