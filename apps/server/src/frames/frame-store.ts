import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { PRINT_HEIGHT, PRINT_WIDTH, SLOT_COUNT, type Frame, type FrameInput, type Slot } from '@certamen/shared'
import { AppError, notFound } from '../lib/errors.ts'
import { imageType } from '../lib/image.ts'
import { readJson, writeJson } from '../lib/json-file.ts'
import { DEFAULT_FRAMES } from './default-frames.ts'

const MIN_SLOT = 100
const COLOR = /^#[0-9a-f]{6}$/i

export class FrameStore {
  readonly #dir: string
  readonly #file: string
  #frames: Frame[]

  constructor(dataDir: string, assetsDir: string) {
    this.#dir = path.join(dataDir, 'frames')
    this.#file = path.join(this.#dir, 'frames.json')
    const saved = readJson<Frame[]>(this.#file)
    this.#frames = saved ?? structuredClone(DEFAULT_FRAMES)
    if (!saved) {
      fs.mkdirSync(this.#dir, { recursive: true })
      for (const { design } of this.#frames) {
        if (design) fs.copyFileSync(path.join(assetsDir, 'frames', design), path.join(this.#dir, design))
      }
      this.#save()
    }
  }

  list(): Frame[] {
    return structuredClone(this.#frames)
  }

  get(id: string): Frame {
    const frame = this.#frames.find((f) => f.id === id)
    if (!frame) throw notFound('Frame')
    return structuredClone(frame)
  }

  create(input: unknown): Frame {
    const frame: Frame = { ...parseInput(input), id: randomUUID(), design: null, designOnTop: false }
    this.#frames.push(frame)
    this.#save()
    return structuredClone(frame)
  }

  update(id: string, input: unknown): Frame {
    return this.#replace(id, parseInput(input))
  }

  setDesign(id: string, data: Buffer, designOnTop: boolean): Frame {
    const old = this.get(id).design
    const type = imageType(data)
    if (!type) throw new AppError('INVALID', 'Desain harus berupa PNG atau JPG')
    const design = `${randomUUID()}.${type}`
    fs.writeFileSync(path.join(this.#dir, design), data)
    const frame = this.#replace(id, { design, designOnTop })
    if (old) fs.rmSync(path.join(this.#dir, old), { force: true })
    return frame
  }

  remove(id: string): void {
    const { design } = this.get(id)
    this.#frames = this.#frames.filter((f) => f.id !== id)
    this.#save()
    if (design) fs.rmSync(path.join(this.#dir, design), { force: true })
  }

  designPath(frame: Frame): string | null {
    return frame.design ? path.join(this.#dir, frame.design) : null
  }

  #replace(id: string, patch: Partial<Frame>): Frame {
    const frame = { ...this.get(id), ...patch }
    this.#frames = this.#frames.map((f) => (f.id === id ? frame : f))
    this.#save()
    return structuredClone(frame)
  }

  #save() {
    writeJson(this.#file, this.#frames)
  }
}

function parseInput(input: unknown): FrameInput {
  const v = (input ?? {}) as Partial<Record<keyof FrameInput, unknown>>
  const name = typeof v.name === 'string' ? v.name.trim() : ''
  if (!name || name.length > 40) throw new AppError('INVALID', 'Nama frame wajib diisi, maksimal 40 huruf')
  if (typeof v.active !== 'boolean') throw new AppError('INVALID', 'Status aktif tidak valid')
  if (typeof v.background !== 'string' || !COLOR.test(v.background)) throw new AppError('INVALID', 'Warna tidak valid')
  if (typeof v.labelColor !== 'string' || !COLOR.test(v.labelColor)) throw new AppError('INVALID', 'Warna tidak valid')
  if (!Array.isArray(v.slots) || v.slots.length !== SLOT_COUNT) {
    throw new AppError('INVALID', `Frame harus punya ${SLOT_COUNT} slot foto`)
  }
  const slots = v.slots.map((raw: Partial<Slot> | null): Slot => {
    const [x, y, w, h] = [raw?.x, raw?.y, raw?.w, raw?.h].map((n) => Math.round(Number(n)))
    const inside = x >= 0 && y >= 0 && w >= MIN_SLOT && h >= MIN_SLOT && x + w <= PRINT_WIDTH && y + h <= PRINT_HEIGHT
    if (!inside) throw new AppError('INVALID', 'Posisi slot harus berada di dalam kertas 4R')
    return { x, y, w, h }
  })
  return { name, active: v.active, background: v.background, labelColor: v.labelColor, slots }
}
