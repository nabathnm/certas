/**
 * Pemeriksaan kamera Canon tanpa membuka aplikasi: npm run camera:check
 * Menyambung, membaca live view, memotret dua kali, dan melaporkan tiap langkah.
 */
import fs from 'node:fs'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { CanonCamera, loadCanonAddon } from '../src/camera/canon.ts'
import { loadConfig } from '../src/config.ts'

const config = loadConfig([])
const camera = new CanonCamera(loadCanonAddon(config.addonPath), path.join(config.dataDir, 'kamera-masuk'))
const outDir = path.join(config.dataDir, 'uji-kamera')
fs.mkdirSync(outDir, { recursive: true })

let ok = false
try {
  if (!(await camera.connect())) throw new Error('Kamera tidak ditemukan. Cek kabel USB, daya, dan tutup EOS Utility.')
  console.log('1. Tersambung')
  if (!camera.startPreview()) throw new Error('Live view tidak bisa dimulai')
  let frames = 0
  for (let i = 0; i < 30; i++) {
    if (camera.readPreview()) frames++
    await sleep(100)
  }
  if (frames === 0) throw new Error('Live view tidak mengirim gambar')
  console.log(`2. Live view: ${frames} frame dalam 3 detik`)
  for (const n of [1, 2]) {
    const started = Date.now()
    const target = path.join(outDir, `uji-${Date.now()}.jpg`)
    fs.renameSync(await camera.capture(), target)
    console.log(`3.${n} Foto tersimpan (${Date.now() - started} ms): ${target}`)
    if (!camera.startPreview()) throw new Error('Live view tidak menyala lagi setelah memotret')
  }
  ok = true
  console.log('Semua langkah kamera berhasil.')
} catch (err) {
  console.error('GAGAL:', (err as Error).message)
} finally {
  camera.close()
}
process.exit(ok ? 0 : 1)
