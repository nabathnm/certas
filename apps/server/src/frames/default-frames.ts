import { DEFAULT_SLOTS, type Frame } from '@certamen/shared'

const plain = (id: string, name: string, background: string, labelColor: string): Frame => ({
  id,
  name,
  active: true,
  background,
  labelColor,
  design: null,
  designOnTop: false,
  slots: DEFAULT_SLOTS,
})

const grid = (xs: number[], ys: number[], w: number, h: number) =>
  ys.flatMap((y) => xs.map((x) => ({ x, y, w, h })))

/**
 * Tiga frame dari Figma aktif sejak awal. Dua desain dari versi sebelumnya ikut
 * disertakan dalam keadaan nonaktif; slotnya sedikit lebih besar dari lubang desain.
 */
export const DEFAULT_FRAMES: Frame[] = [
  plain('klasik', 'Klasik', '#F8F6EF', '#6E4B31'),
  plain('coklat', 'Coklat', '#6E4B31', '#F8F6EF'),
  plain('kuning', 'Kuning', '#FFE500', '#6E4B31'),
  {
    ...plain('certamen-studios', 'Certamen Studios', '#FFFFFF', '#6E4B31'),
    active: false,
    design: 'certamen-studios.png',
    designOnTop: true,
    slots: grid([70, 670], [350, 758, 1166], 463, 364),
  },
  {
    ...plain('hello', 'Hello', '#FFFFFF', '#6E4B31'),
    active: false,
    design: 'hello.png',
    designOnTop: true,
    slots: grid([103, 702], [97, 651, 1205], 397, 400),
  },
]
