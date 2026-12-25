import assert from 'node:assert/strict'
import { test } from 'node:test'
import { detectSlots } from '../src/features/admin/detect-slots.ts'

/** Desain 300 x 450 (skala 1:4 dari cetak) dengan lubang [x, y, w, h]. */
function design(...holes: number[][]) {
  const rgba = new Uint8ClampedArray(300 * 450 * 4).fill(255)
  for (const [x, y, w, h] of holes) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) rgba[(j * 300 + i) * 4 + 3] = 0
  }
  return detectSlots(rgba, 300, 450)
}

test('lubang menjadi slot dengan urutan baca, walau baris tidak persis sejajar', () => {
  const slots = design([160, 20, 100, 100], [20, 25, 100, 100], [20, 160, 100, 100], [160, 155, 100, 100])
  assert.deepEqual(slots.map((s) => [s.x, s.y]), [[74, 94], [634, 74], [74, 634], [634, 614]])
  assert.deepEqual([slots[0].w, slots[0].h], [412, 412])
})

test('hiasan transparan kecil diabaikan dan slot tidak keluar dari kertas', () => {
  assert.deepEqual(design([0, 0, 100, 100], [200, 200, 10, 10]), [{ x: 0, y: 0, w: 406, h: 406 }])
  assert.deepEqual(design(), [])
})
