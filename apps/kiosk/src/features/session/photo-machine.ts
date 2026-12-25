import { SLOT_COUNT, firstEmptySlot } from '@certamen/shared'

export const COUNTDOWN_SECONDS = 3

export interface Photo {
  /** Nama berkas di server. */
  name: string
  /** Salinan kecil untuk layar. */
  preview: string
}

export interface PhotoState {
  /**
   * live: siap memotret, review: pakai atau retake, complete: 6 slot terisi,
   * timeup: layar waktu habis, done: lanjut ke filter.
   */
  phase: 'live' | 'countdown' | 'capturing' | 'review' | 'complete' | 'timeup' | 'done'
  slots: (Photo | null)[]
  active: number
  candidate: Photo | null
  count: number
  expired: boolean
  message: string | null
}

export type PhotoEvent =
  | { type: 'shoot' }
  | { type: 'tick' }
  | { type: 'captured'; photo: Photo }
  | { type: 'failed'; message: string }
  | { type: 'accept' }
  | { type: 'retake' }
  | { type: 'select'; slot: number }
  | { type: 'cancelRetake' }
  | { type: 'expire' }
  | { type: 'finish' }

export const initialPhotoState: PhotoState = {
  phase: 'live',
  slots: Array<null>(SLOT_COUNT).fill(null),
  active: 0,
  candidate: null,
  count: 0,
  expired: false,
  message: null,
}

const countdown = (s: PhotoState): PhotoState => ({ ...s, phase: 'countdown', count: COUNTDOWN_SECONDS })

/** Menentukan langkah berikutnya setelah isi slot atau waktu berubah. */
function next(s: PhotoState): PhotoState {
  const empty = firstEmptySlot(s.slots)
  if (s.expired) {
    if (empty === -1) return { ...s, phase: 'done' }
    // Belum ada foto sama sekali: kamera mengambil satu foto otomatis.
    if (s.slots.every((p) => p === null)) return countdown({ ...s, active: 0 })
    return { ...s, phase: 'timeup' }
  }
  return empty === -1 ? { ...s, phase: 'complete' } : { ...s, phase: 'live', active: empty }
}

function accept(s: PhotoState): PhotoState {
  const slots = s.slots.map((p, i) => (i === s.active ? s.candidate : p))
  return next({ ...s, slots, candidate: null })
}

export function photoReducer(s: PhotoState, e: PhotoEvent): PhotoState {
  switch (e.type) {
    case 'shoot':
      return s.phase === 'live' ? countdown({ ...s, message: null }) : s
    case 'tick':
      if (s.phase !== 'countdown') return s
      return s.count > 1 ? { ...s, count: s.count - 1 } : { ...s, count: 0, phase: 'capturing' }
    case 'captured': {
      if (s.phase !== 'capturing') return s
      const reviewed: PhotoState = { ...s, phase: 'review', candidate: e.photo, message: null }
      return s.expired ? accept(reviewed) : reviewed
    }
    case 'failed': {
      if (s.phase !== 'capturing') return s
      const failed = { ...s, message: e.message }
      return s.expired ? next(failed) : { ...failed, phase: 'live' }
    }
    case 'accept':
      return s.phase === 'review' ? accept(s) : s
    case 'retake':
      return s.phase === 'review' ? { ...s, phase: 'live', candidate: null } : s
    case 'select':
      if ((s.phase !== 'live' && s.phase !== 'complete') || !s.slots[e.slot]) return s
      return { ...s, phase: 'live', active: e.slot, message: null }
    case 'cancelRetake':
      return s.phase === 'live' ? next({ ...s, message: null }) : s
    case 'expire': {
      if (s.expired) return s
      const expired = { ...s, expired: true }
      // Foto yang sedang ditinjau tetap dipakai; pemotretan yang sudah jalan diselesaikan.
      if (s.phase === 'review') return accept(expired)
      if (s.phase === 'countdown' || s.phase === 'capturing') return expired
      return next(expired)
    }
    case 'finish':
      return s.phase === 'complete' || s.phase === 'timeup' ? { ...s, phase: 'done' } : s
  }
}
