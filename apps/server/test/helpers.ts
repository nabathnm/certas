import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { TestContext } from 'node:test'

export const ASSETS = path.resolve(import.meta.dirname, '../assets')
export const JPEG = fs.readFileSync(path.join(ASSETS, 'simulator/foto-1.jpg'))

export function tempDir(t: TestContext): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'certamen-test-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}
