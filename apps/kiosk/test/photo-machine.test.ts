import assert from 'node:assert/strict'
import { test } from 'node:test'
import { initialPhotoState, photoReducer, type PhotoEvent, type PhotoState } from '../src/features/session/photo-machine.ts'

const run = (state: PhotoState, ...events: (PhotoEvent | PhotoEvent['type'])[]) =>
  events.reduce((s, e) => photoReducer(s, typeof e === 'string' ? ({ type: e } as PhotoEvent) : e), state)
const captured = (name: string): PhotoEvent => ({ type: 'captured', photo: { name, preview: name } })
const shot = (name: string) => ['shoot', 'tick', 'tick', 'tick', captured(name)] as const
const names = (s: PhotoState) => s.slots.map((p) => p?.name ?? null)

test('enam foto diterima berurutan sampai lengkap', () => {
  let s = initialPhotoState
  for (const n of ['1', '2', '3', '4', '5', '6']) s = run(s, ...shot(n), 'accept')
  assert.equal(s.phase, 'complete')
  assert.deepEqual(names(s), ['1', '2', '3', '4', '5', '6'])
  assert.equal(run(s, 'finish').phase, 'done')
})

test('retake tidak mengisi slot, dan slot lama bisa diulang tanpa kehilangan fotonya', () => {
  let s = run(initialPhotoState, ...shot('x'), 'retake')
  assert.deepEqual([s.phase, s.active, names(s)[0]], ['live', 0, null])
  s = run(s, ...shot('a'), 'accept', ...shot('b'), 'accept', { type: 'select', slot: 0 })
  assert.equal(s.active, 0)
  assert.equal(run(s, 'cancelRetake').active, 2)
  s = run(s, ...shot('c'), 'accept')
  assert.deepEqual([names(s).slice(0, 3), s.active], [['c', 'b', null], 2])
})

test('waktu habis dengan sebagian foto menampilkan layar waktu habis', () => {
  assert.equal(run(initialPhotoState, ...shot('a'), 'accept', 'expire').phase, 'timeup')
})

test('waktu habis tanpa foto memotret otomatis, diulang bila gagal', () => {
  let s = run(initialPhotoState, 'expire')
  assert.equal(s.phase, 'countdown')
  s = run(s, 'tick', 'tick', 'tick', { type: 'failed', message: 'fokus' })
  assert.equal(s.phase, 'countdown')
  s = run(s, 'tick', 'tick', 'tick', captured('auto'))
  assert.deepEqual([s.phase, names(s)[0]], ['timeup', 'auto'])
})

test('waktu habis saat meninjau atau memotret tetap memakai foto itu', () => {
  assert.equal(names(run(initialPhotoState, ...shot('a'), 'expire'))[0], 'a')
  const s = run(initialPhotoState, 'shoot', 'expire', 'tick', 'tick', 'tick', captured('b'))
  assert.deepEqual([s.phase, names(s)[0]], ['timeup', 'b'])
})
