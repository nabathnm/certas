import type { FilterId, Slot } from './types.ts'

/** Cetak 4R (4 x 6 inci) pada 300 DPI. Semua koordinat slot memakai satuan ini. */
export const PRINT_WIDTH = 1200
export const PRINT_HEIGHT = 1800

export const SLOT_COUNT = 6
export const SESSION_SECONDS = 5 * 60

export const PIN_MIN_LENGTH = 4
export const PIN_MAX_LENGTH = 6

/** Posisi slot pada desain Figma "Frame 4R", diskalakan ke ukuran cetak. */
export const DEFAULT_SLOTS: Slot[] = [84, 596, 1108].flatMap((y) =>
  [84, 642].map((x) => ({ x, y, w: 474, h: 428 })),
)

/**
 * `css` dipakai untuk pratinjau dan canvas cetak sekaligus,
 * supaya hasil cetak sama dengan yang dilihat pengunjung.
 */
export const FILTERS: { id: FilterId; label: string; css: string }[] = [
  { id: 'asli', label: 'Asli', css: 'none' },
  { id: 'hitam-putih', label: 'Hitam putih', css: 'grayscale(1) contrast(1.05)' },
  { id: 'hangat', label: 'Hangat', css: 'sepia(0.35) saturate(1.3) brightness(1.03)' },
  { id: 'sejuk', label: 'Sejuk', css: 'saturate(0.9) hue-rotate(12deg) brightness(1.04)' },
]
