import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { AppError } from '../lib/errors.ts'

export interface Printer {
  readonly simulated: boolean
  /** Selesai bila cetakan keluar dari antrean; melempar PRINT_FAILED bila gagal. */
  print(file: string): Promise<void>
}

export class WindowsPrinter implements Printer {
  readonly simulated = false
  readonly #name: string
  readonly #copies: number
  readonly #outputFile: string

  /** `outputFile` hanya untuk uji lewat "Microsoft Print to PDF". */
  constructor(name: string, copies: number, outputFile = '') {
    this.#name = name
    this.#copies = copies
    this.#outputFile = outputFile
  }

  async print(file: string): Promise<void> {
    const script = path.join(import.meta.dirname, 'print.ps1')
    const args = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, '-File4R', file]
    args.push('-Copies', String(this.#copies))
    if (this.#name) args.push('-PrinterName', this.#name)
    if (this.#outputFile) args.push('-OutputFile', this.#outputFile)
    const message = await new Promise<string | null>((resolve) => {
      execFile('powershell.exe', args, { timeout: 180_000, windowsHide: true }, (err, stdout, stderr) => {
        if (!err) return resolve(null)
        resolve(stdout.trim().split(/\r?\n/).at(-1) || stderr.trim() || err.message)
      })
    })
    if (message !== null) {
      console.error('[printer]', message)
      throw new AppError('PRINT_FAILED', message, 502)
    }
  }
}

export class SimulatedPrinter implements Printer {
  readonly simulated = true
  failing = false
  readonly #outDir: string
  readonly #delayMs: number

  constructor(outDir: string, delayMs = 2500) {
    this.#delayMs = delayMs
    this.#outDir = outDir
  }

  async print(file: string): Promise<void> {
    await sleep(this.#delayMs)
    if (this.failing) throw new AppError('PRINT_FAILED', 'Simulasi printer gagal', 502)
    fs.mkdirSync(this.#outDir, { recursive: true })
    fs.copyFileSync(file, path.join(this.#outDir, `cetak-${Date.now()}.jpg`))
  }
}
