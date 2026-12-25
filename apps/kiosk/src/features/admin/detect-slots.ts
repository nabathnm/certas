import { PRINT_HEIGHT, PRINT_WIDTH, type Slot } from '@certamen/shared'

/** Lubang yang lebih kecil dari slot minimum dianggap hiasan. */
const MIN_HOLE = 100
/** Slot dilebihkan sedikit supaya tepi lubang tidak menyisakan garis putih. */
const BLEED = 6

/**
 * Mencari lubang transparan pada desain dan mengembalikannya sebagai slot,
 * urut dari kiri ke kanan lalu ke bawah.
 */
export function detectSlots(rgba: ArrayLike<number>, width: number, height: number): Slot[] {
  const clear = (i: number) => rgba[i * 4 + 3] < 128
  const seen = new Uint8Array(width * height)
  const kx = PRINT_WIDTH / width
  const ky = PRINT_HEIGHT / height
  const holes: Slot[] = []

  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || !clear(start)) continue
    let [x0, x1, y0, y1] = [width, 0, height, 0]
    const stack = [start]
    seen[start] = 1
    const visit = (i: number) => {
      if (seen[i] || !clear(i)) return
      seen[i] = 1
      stack.push(i)
    }
    while (stack.length) {
      const i = stack.pop()!
      const x = i % width
      const y = (i - x) / width
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x + 1)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y + 1)
      if (x > 0) visit(i - 1)
      if (x < width - 1) visit(i + 1)
      if (y > 0) visit(i - width)
      if (y < height - 1) visit(i + width)
    }
    if ((x1 - x0) * kx < MIN_HOLE || (y1 - y0) * ky < MIN_HOLE) continue
    const x = Math.max(0, Math.round(x0 * kx) - BLEED)
    const y = Math.max(0, Math.round(y0 * ky) - BLEED)
    holes.push({
      x,
      y,
      w: Math.min(PRINT_WIDTH, Math.round(x1 * kx) + BLEED) - x,
      h: Math.min(PRINT_HEIGHT, Math.round(y1 * ky) + BLEED) - y,
    })
  }
  return readingOrder(holes)
}

/** Lubang yang titik tengahnya berdekatan dianggap satu baris walau tidak persis sejajar. */
function readingOrder(slots: Slot[]): Slot[] {
  const middle = (s: Slot) => s.y + s.h / 2
  const rows: Slot[][] = []
  for (const slot of [...slots].sort((a, b) => middle(a) - middle(b))) {
    const row = rows.at(-1)
    if (row && middle(slot) - middle(row[0]) < row[0].h / 2) row.push(slot)
    else rows.push([slot])
  }
  return rows.flatMap((row) => row.sort((a, b) => a.x - b.x))
}
