import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_SLOTS, fillEmptySlots, PRINT_HEIGHT, PRINT_WIDTH, SLOT_COUNT } from '../src/index.ts'

test('dua foto mengisi empat slot kosong dengan pola 1, 2, 1, 2', () => {
  assert.deepEqual(fillEmptySlots(['a', 'b', null, null, null, null]), ['a', 'b', 'a', 'b', 'a', 'b'])
})

test('empat foto mengisi dua slot kosong dengan foto ke-1 dan ke-2', () => {
  assert.deepEqual(fillEmptySlots(['a', 'b', 'c', 'd', null, null]), ['a', 'b', 'c', 'd', 'a', 'b'])
})

test('tanpa foto, slot tetap kosong', () => {
  assert.deepEqual(fillEmptySlots([null, null]), [null, null])
})

test('slot bawaan berjumlah 6 dan berada di dalam kertas', () => {
  assert.equal(DEFAULT_SLOTS.length, SLOT_COUNT)
  for (const s of DEFAULT_SLOTS) {
    assert.ok(s.x >= 0 && s.y >= 0 && s.x + s.w <= PRINT_WIDTH && s.y + s.h <= PRINT_HEIGHT)
  }
})
